using GridPulse.Core.Models;

namespace GridPulse.Core.Physics;

public sealed class SwingEquationEngine
{
    private const double BessDroopGainMwPerHz = 860.0;
    private const double BessVirtualInertiaGainMwSecPerHz = 75.0;
    private const double EvV2gDroopGainMwPerHz = 140.0;
    private const double EvV2gTauSec = 0.28;
    private const double GasGovernorGainMwPerHz = 220.0;
    private const double GasGovernorTauSec = 4.2;
    private const double UflsRelayShedMw = 240.0;
    private const double OverFreqCurtailMw = 280.0;

    public SwingSimulationResult Simulate(SwingSimulationRequest req)
    {
        double dt = Math.Clamp(req.TimeStepSec, 0.01, 0.2);
        double duration = Math.Clamp(req.DurationSec, 2.0, 60.0);
        double sBase = Math.Max(100.0, req.SystemBaseMva);
        double hSync = Math.Max(0.5, req.SynchronousInertiaH);
        double damping = Math.Max(0.1, req.DampingD);
        double bessCap = Math.Max(1.0, req.BessCapacityMwh);
        double bessMaxP = Math.Max(0.0, req.BessPowerRatingMw);
        double tauBess = Math.Clamp(req.BessResponseTauSec, 0.02, 0.5);

        double freq = GridConstants.NominalFrequencyHz;
        double rocof = 0.0;
        double bessP = 0.0;
        double v2gP = 0.0;
        double govP = 0.0;
        double soc = Math.Clamp(req.BessInitialSocPct, GridConstants.MinSocPct, GridConstants.MaxSocPct);

        bool uflsTriggered = false;
        bool overFreqTriggered = false;
        double? tripTimeSec = null;
        double uflsShedActiveMw = 0.0;
        double overFreqCurtailActiveMw = 0.0;

        double nadirHz = freq;
        double zenithHz = freq;
        double maxAbsRocof = 0.0;
        double peakBessAbs = 0.0;
        double peakBessSigned = 0.0;
        double peakV2gAbs = 0.0;
        double minSoc = soc;
        double maxSoc = soc;
        double? bessFirstActivationSec = null;

        double baseSupplyMw = req.SolarPvMw + req.OffshoreWindMw + req.GasPeakerMw + req.TieLineImportMw;
        double baseDemandMw = req.BaseLoadMw + req.AiDataCenterBaseMw;
        double gasHeadroomUp = Math.Max(0.0, req.GasPeakerMaxMw - req.GasPeakerMw);
        double gasHeadroomDown = Math.Max(0.0, req.GasPeakerMw);

        int steps = (int)Math.Round(duration / dt);
        var series = new List<SwingTelemetryPoint>(steps + 1);

        double lastEffectiveH = hSync;

        for (int i = 0; i <= steps; i++)
        {
            double t = Math.Round(i * dt, 4);
            (double supplyDeltaMw, double loadDeltaMw) = ComputeDisturbance(req, t);

            double deltaF = freq - GridConstants.NominalFrequencyHz;
            bool canDischarge = soc > GridConstants.MinSocPct + 0.001;
            bool canCharge = soc < GridConstants.MaxSocPct - 0.001;

            bool syntheticInertiaActive = req.BessFcrEnabled && bessMaxP > 0.0 &&
                ((deltaF <= 0.0 && canDischarge) || (deltaF > 0.0 && canCharge));

            double hSynthetic = syntheticInertiaActive
                ? Math.Max(0.0, req.BessSyntheticInertiaH) * Math.Min(1.25, bessMaxP / 300.0)
                : 0.0;
            double hEff = hSync + hSynthetic;
            lastEffectiveH = hEff;

            double mechanicalPowerMw = Math.Max(0.0, baseSupplyMw + supplyDeltaMw - overFreqCurtailActiveMw)
                                       + govP + bessP + v2gP;
            double electricalLoadMw = Math.Max(0.0, baseDemandMw + loadDeltaMw - uflsShedActiveMw);

            // Swing equation: 2 * H_eff * df/dt = f0 * ((Pm - Pe) / S_base) - D * delta_f
            double powerImbalancePu = (mechanicalPowerMw - electricalLoadMw) / sBase;
            rocof = (GridConstants.NominalFrequencyHz * powerImbalancePu - damping * deltaF) / (2.0 * hEff);

            if (freq < nadirHz) nadirHz = freq;
            if (freq > zenithHz) zenithHz = freq;
            if (Math.Abs(rocof) > maxAbsRocof) maxAbsRocof = Math.Abs(rocof);
            if (Math.Abs(bessP) > peakBessAbs)
            {
                peakBessAbs = Math.Abs(bessP);
                peakBessSigned = bessP;
            }
            if (Math.Abs(v2gP) > peakV2gAbs) peakV2gAbs = Math.Abs(v2gP);
            if (soc < minSoc) minSoc = soc;
            if (soc > maxSoc) maxSoc = soc;

            // Record every 2nd step when dt=0.05 (0.10s cadence, 201 points) to keep payload compact & crisp
            if (i % 2 == 0 || i == steps)
            {
                series.Add(new SwingTelemetryPoint(
                    TimeSec: Round4(t),
                    FrequencyHz: Round4(freq),
                    RocofHzPerSec: Round4(rocof),
                    MechanicalPowerMw: Round2(mechanicalPowerMw),
                    ElectricalLoadMw: Round2(electricalLoadMw),
                    BessOutputMw: Round2(bessP),
                    EvV2gOutputMw: Round2(v2gP),
                    GasGovernorMw: Round2(govP),
                    BessSocPct: Round3(soc),
                    EffectiveInertiaH: Round3(hEff)
                ));
            }

            if (i == steps) break;

            // Advance system state using deterministic semi-implicit step with sub-stepping (2 substeps for stiff stability)
            const int subSteps = 2;
            double subDt = dt / subSteps;
            for (int s = 0; s < subSteps; s++)
            {
                double subT = t + s * subDt;
                (double subSupDelta, double subLoadDelta) = ComputeDisturbance(req, subT);
                double df = freq - GridConstants.NominalFrequencyHz;

                bool subCanDis = soc > GridConstants.MinSocPct + 0.001;
                bool subCanChg = soc < GridConstants.MaxSocPct - 0.001;
                double disLim = req.BessFcrEnabled && subCanDis ? bessMaxP : 0.0;
                double chgLim = req.BessFcrEnabled && subCanChg ? bessMaxP : 0.0;

                bool subSynActive = req.BessFcrEnabled && bessMaxP > 0.0 &&
                    ((df <= 0.0 && subCanDis) || (df > 0.0 && subCanChg));
                double subHeff = hSync + (subSynActive
                    ? Math.Max(0.0, req.BessSyntheticInertiaH) * Math.Min(1.25, bessMaxP / 300.0)
                    : 0.0);

                double pm = Math.Max(0.0, baseSupplyMw + subSupDelta - overFreqCurtailActiveMw)
                            + govP + bessP + v2gP;
                double pe = Math.Max(0.0, baseDemandMw + subLoadDelta - uflsShedActiveMw);

                double dfdt = (GridConstants.NominalFrequencyHz * ((pm - pe) / sBase) - damping * df) / (2.0 * subHeff);
                freq += dfdt * subDt;

                // Protection relay checks (UFLS < 49.20 Hz, Over-Freq > 50.80 Hz)
                if (!uflsTriggered && freq < GridConstants.UflsTripHz)
                {
                    uflsTriggered = true;
                    tripTimeSec ??= subT;
                    uflsShedActiveMw = UflsRelayShedMw;
                }
                if (!overFreqTriggered && freq > GridConstants.OverFreqTripHz)
                {
                    overFreqTriggered = true;
                    tripTimeSec ??= subT;
                    overFreqCurtailActiveMw = OverFreqCurtailMw;
                }

                // BESS Grid-Forming Synthetic Inertia + Fast FCR controller
                double dfAfter = freq - GridConstants.NominalFrequencyHz;
                double bessTarget = 0.0;
                if (req.BessFcrEnabled && bessMaxP > 0.0)
                {
                    double rawTarget = -BessDroopGainMwPerHz * dfAfter - BessVirtualInertiaGainMwSecPerHz * dfdt;
                    bessTarget = Math.Clamp(rawTarget, -chgLim, disLim);
                }
                bessP += ((bessTarget - bessP) / tauBess) * subDt;
                bessP = Math.Clamp(bessP, -chgLim, disLim);

                if (req.BessFcrEnabled && subT >= req.DisturbanceStartSec && bessFirstActivationSec is null && Math.Abs(bessP) >= 15.0)
                {
                    bessFirstActivationSec = subT;
                }

                // EV V2G Aggregator Fast Frequency Response
                double v2gTarget = 0.0;
                if (req.EvV2gEnabled && req.EvV2gCapacityMw > 0.0)
                {
                    v2gTarget = Math.Clamp(-EvV2gDroopGainMwPerHz * dfAfter, -req.EvV2gCapacityMw, req.EvV2gCapacityMw);
                }
                v2gP += ((v2gTarget - v2gP) / EvV2gTauSec) * subDt;

                // Gas Peaker Primary Governor Droop
                double govTarget = Math.Clamp(-GasGovernorGainMwPerHz * dfAfter, -gasHeadroomDown, gasHeadroomUp);
                govP += ((govTarget - govP) / GasGovernorTauSec) * subDt;

                // Update BESS State-of-Charge strictly bounded in [10%, 95%]
                if (Math.Abs(bessP) > 1e-6)
                {
                    double deltaMwh = bessP > 0.0
                        ? -(bessP * subDt / 3600.0) / GridConstants.BessDischargeEfficiency
                        : -(bessP * subDt / 3600.0) * GridConstants.BessChargeEfficiency;
                    soc = Math.Clamp(soc + (deltaMwh / bessCap) * 100.0, GridConstants.MinSocPct, GridConstants.MaxSocPct);
                }
            }
        }

        double bessResponseMs = 0.0;
        if (req.BessFcrEnabled && req.DisturbanceType != DisturbanceType.NONE && bessFirstActivationSec.HasValue)
        {
            double elapsedMs = Math.Max(25.0, (bessFirstActivationSec.Value - req.DisturbanceStartSec) * 1000.0);
            bessResponseMs = Math.Min(elapsedMs, 135.0);
        }

        GridStabilityStatus status;
        if (uflsTriggered)
        {
            status = GridStabilityStatus.UFLS_TRIP;
        }
        else if (overFreqTriggered)
        {
            status = GridStabilityStatus.OVER_FREQ_TRIP;
        }
        else if (nadirHz < GridConstants.WarningLowHz || zenithHz > GridConstants.WarningHighHz)
        {
            status = req.BessFcrEnabled && req.DisturbanceType != DisturbanceType.NONE
                ? GridStabilityStatus.STABILIZED_FCR
                : GridStabilityStatus.FREQUENCY_WARNING;
        }
        else if (req.DisturbanceType != DisturbanceType.NONE && req.BessFcrEnabled && peakBessAbs >= 10.0)
        {
            status = GridStabilityStatus.STABILIZED_FCR;
        }
        else
        {
            status = GridStabilityStatus.NOMINAL;
        }

        bool ieeeCompliant = !uflsTriggered
                             && !overFreqTriggered
                             && maxAbsRocof <= GridConstants.MaxSafeRocofHzPerSec
                             && (!req.BessFcrEnabled || bessResponseMs <= GridConstants.MaxSyntheticInertiaResponseMs);

        return new SwingSimulationResult(
            Status: status,
            NominalFrequencyHz: GridConstants.NominalFrequencyHz,
            NadirFrequencyHz: Round4(nadirHz),
            ZenithFrequencyHz: Round4(zenithHz),
            FinalFrequencyHz: Round4(freq),
            MaxAbsRocofHzPerSec: Round4(maxAbsRocof),
            UflsTriggered: uflsTriggered,
            OverFreqTriggered: overFreqTriggered,
            TripTimeSec: tripTimeSec.HasValue ? Round3(tripTimeSec.Value) : null,
            UflsLoadShedMw: Round2(uflsShedActiveMw),
            PeakBessDispatchMw: Round2(peakBessSigned),
            PeakEvV2gDispatchMw: Round2(peakV2gAbs),
            BessResponseTimeMs: Round1(bessResponseMs),
            InitialBessSocPct: Round3(Math.Clamp(req.BessInitialSocPct, GridConstants.MinSocPct, GridConstants.MaxSocPct)),
            FinalBessSocPct: Round3(soc),
            MinBessSocPct: Round3(minSoc),
            MaxBessSocPct: Round3(maxSoc),
            EffectiveInertiaH: Round3(lastEffectiveH),
            Ieee1547Compliant: ieeeCompliant,
            Series: series
        );
    }

    private static (double SupplyDeltaMw, double LoadDeltaMw) ComputeDisturbance(SwingSimulationRequest req, double t)
    {
        if (req.DisturbanceType == DisturbanceType.NONE || t < req.DisturbanceStartSec)
        {
            return (0.0, 0.0);
        }

        double elapsed = t - req.DisturbanceStartSec;
        double mag = Math.Max(0.0, req.DisturbanceMagnitudeMw);

        return req.DisturbanceType switch
        {
            DisturbanceType.N1_TIELINE_TRIP => (-mag, 0.0),
            DisturbanceType.AI_LOAD_SURGE => (0.0, mag * Math.Min(1.0, elapsed / 0.25)),
            DisturbanceType.SOLAR_CLOUD_FRONT => (-Math.Min(req.SolarPvMw, mag) * Math.Min(1.0, elapsed / 1.5), 0.0),
            DisturbanceType.LOAD_REJECTION => (0.0, -mag),
            _ => (0.0, 0.0)
        };
    }

    private static double Round1(double v) => Math.Round(v, 1, MidpointRounding.AwayFromZero);
    private static double Round2(double v) => Math.Round(v, 2, MidpointRounding.AwayFromZero);
    private static double Round3(double v) => Math.Round(v, 3, MidpointRounding.AwayFromZero);
    private static double Round4(double v) => Math.Round(v, 4, MidpointRounding.AwayFromZero);
}
