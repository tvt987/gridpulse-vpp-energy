using GridPulse.Core.Models;

namespace GridPulse.Core.Physics;

/// <summary>
/// Deterministic ISO 15118-20 EV V2G Aggregator &amp; 4-Stage Grid-Forming Inverter (GFM)
/// Black-Start Restoration Sequence engine.
/// </summary>
public sealed class V2gBlackStartEngine
{
    private const double AuxiliaryDerPostSyncMw = 340.0;
    private const double PeakWeekdaysPerMonth = 22.0;

    public V2gBlackStartResult Simulate(V2gBlackStartRequest? request = null)
    {
        var req = request ?? new V2gBlackStartRequest();

        int connectedEvs = Math.Clamp(req.ConnectedEvCount, GridConstants.MinEvChargerCount, GridConstants.MaxEvChargerCount);
        double chargerKw = Math.Clamp(req.ChargerPowerKw, 3.7, 50.0);
        double avgBatteryKwh = Math.Clamp(req.AvgBatteryKwh, 30.0, 150.0);
        double initialSoc = Math.Clamp(req.FleetInitialSocPct, 20.0, 95.0);
        double enforcedFloor = Math.Clamp(req.CommuterSocFloorPct, GridConstants.MinCommuterSocFloorPct, 90.0);
        double participationPct = Math.Clamp(req.V2gParticipationPct, 10.0, 100.0);
        double durationHours = Math.Clamp(req.DispatchDurationHours, 0.5, 6.0);
        double peakTariff = Math.Clamp(req.PeakTariffUsdPerMwh, 40.0, 600.0);
        double offPeakTariff = Math.Clamp(req.OffPeakChargeUsdPerMwh, 5.0, 200.0);

        double gfmBessMw = Math.Clamp(req.GridFormingBessMw, 40.0, 500.0);
        double gfmBessSoc = Math.Clamp(req.GridFormingBessSocPct, 10.0, 95.0);
        double criticalLoadMw = Math.Clamp(req.CriticalLoadMw, 40.0, 450.0);
        double fullLoadMw = Math.Clamp(Math.Max(req.FullMicrogridLoadMw, criticalLoadMw), 100.0, 1100.0);

        // --- Part A: ISO 15118-20 EV V2G Fleet Aggregation ---
        int enrolledEvs = (int)Math.Round(connectedEvs * (participationPct / 100.0));
        int isoSessions = (int)Math.Round(enrolledEvs * 0.96); // 96% TLS 1.3 ISO 15118-20 handshake availability
        double usableSocHeadroomPct = Math.Max(0.0, initialSoc - enforcedFloor);
        double fleetBatteryMwh = (enrolledEvs * avgBatteryKwh) / 1000.0;

        double inverterCeilingMw = (enrolledEvs * chargerKw * GridConstants.V2gInverterEfficiency) / 1000.0;
        double maxUsableEnergyMwh = fleetBatteryMwh * (usableSocHeadroomPct / 100.0) * GridConstants.V2gInverterEfficiency;
        double energyLimitedMw = maxUsableEnergyMwh / durationHours;

        double dispatchablePowerMw = Math.Min(inverterCeilingMw, energyLimitedMw);
        double dispatchedEnergyMwh = dispatchablePowerMw * durationHours;

        double socDrawPct = fleetBatteryMwh > 1e-6
            ? (dispatchedEnergyMwh / GridConstants.V2gInverterEfficiency / fleetBatteryMwh) * 100.0
            : 0.0;

        double postDispatchSoc = usableSocHeadroomPct <= 1e-6
            ? initialSoc
            : Math.Max(enforcedFloor, initialSoc - socDrawPct);

        bool socFloorGuardActive = usableSocHeadroomPct <= 1e-6 || energyLimitedMw < inverterCeilingMw - 1e-6;
        bool socFloorViolated = dispatchedEnergyMwh > 1e-6 && postDispatchSoc < enforcedFloor - 1e-4;

        double netSpread = Math.Max(
            0.0,
            peakTariff - (offPeakTariff / GridConstants.V2gRoundTripRechargeEfficiency) - GridConstants.V2gBatteryDegradationUsdPerMwh
        );
        double totalDailyRevenue = dispatchedEnergyMwh * netSpread;
        double ownerDailyPayout = enrolledEvs > 0
            ? (totalDailyRevenue * GridConstants.V2gOwnerRevenueShare) / enrolledEvs
            : 0.0;
        double ownerMonthlyPayout = ownerDailyPayout * PeakWeekdaysPerMonth;
        double aggregatorDailyMargin = totalDailyRevenue * (1.0 - GridConstants.V2gOwnerRevenueShare);
        double co2AvoidedTonnes = dispatchedEnergyMwh * GridConstants.GasCarbonIntensityTonnesPerMwh;

        var v2gSummary = new V2gFleetDispatchSummary(
            ConnectedEvCount: connectedEvs,
            EnrolledEvCount: enrolledEvs,
            Iso15118ActiveSessions: isoSessions,
            EnforcedSocFloorPct: Math.Round(enforcedFloor, 1),
            FleetInitialSocPct: Math.Round(initialSoc, 1),
            PostDispatchSocPct: Math.Round(postDispatchSoc, 2),
            SocFloorGuardActive: socFloorGuardActive,
            SocFloorViolated: socFloorViolated,
            InverterPowerCeilingMw: Math.Round(inverterCeilingMw, 2),
            DispatchableV2gPowerMw: Math.Round(dispatchablePowerMw, 2),
            DispatchedEnergyMwh: Math.Round(dispatchedEnergyMwh, 2),
            NetArbitrageSpreadUsdPerMwh: Math.Round(netSpread, 2),
            TotalFleetDailyRevenueUsd: Math.Round(totalDailyRevenue, 2),
            OwnerDailyPayoutUsd: Math.Round(ownerDailyPayout, 2),
            OwnerMonthlyPayoutUsd: Math.Round(ownerMonthlyPayout, 2),
            AggregatorDailyMarginUsd: Math.Round(aggregatorDailyMargin, 2),
            Co2AvoidedTonnes: Math.Round(co2AvoidedTonnes, 2)
        );

        // --- Part B: 4-Stage Grid-Forming Inverter Black-Start Sequence ---
        var stages = new List<BlackStartStageReport>(4);

        // Stage 1: Islanding & Dead-Bus Interlock (0s -> 15s)
        stages.Add(new BlackStartStageReport(
            StageIndex: 1,
            Code: BlackStartStageCode.ISLANDING,
            Name: "Tie-Line Isolation & Dead-Bus Verification",
            StartSec: 0.0,
            EndSec: 15.0,
            TargetVoltagePu: 0.0,
            AchievedVoltagePu: 0.0,
            FrequencyHz: 0.0,
            PhaseErrorDeg: 0.0,
            PeakInrushPu: 0.0,
            EnergizedLoadMw: 0.0,
            GfmCapacityAvailableMw: Math.Round(gfmBessMw, 1),
            Status: BlackStartStageStatus.PASSED,
            InterlockSummary: "52-L1 tie-line OPEN; dead-bus confirmed (<0.02 pu); GFM VSM oscillator armed."
        ));

        // Stage 2: Soft-Start Energization (15s -> 45s)
        bool hasBlackStartSoc = gfmBessSoc >= GridConstants.MinBlackStartBessSocPct;
        bool hasCriticalHeadroom = gfmBessMw >= criticalLoadMw * 1.10;
        bool stage2Passed = hasBlackStartSoc && hasCriticalHeadroom;
        double stage2Inrush = Math.Round(1.16 + (criticalLoadMw / Math.Max(1.0, gfmBessMw)) * 0.24, 3);

        stages.Add(new BlackStartStageReport(
            StageIndex: 2,
            Code: BlackStartStageCode.SOFT_START_ENERGIZATION,
            Name: "GFM Soft-Start Ramp & Critical Bus Pick-Up",
            StartSec: 15.0,
            EndSec: 45.0,
            TargetVoltagePu: 1.0,
            AchievedVoltagePu: stage2Passed ? 0.996 : 0.34,
            FrequencyHz: stage2Passed ? 50.00 : 48.10,
            PhaseErrorDeg: stage2Passed ? 0.4 : 12.5,
            PeakInrushPu: stage2Passed ? stage2Inrush : Math.Round(Math.Max(1.75, stage2Inrush), 3),
            EnergizedLoadMw: stage2Passed ? Math.Round(criticalLoadMw, 1) : 0.0,
            GfmCapacityAvailableMw: Math.Round(gfmBessMw, 1),
            Status: stage2Passed ? BlackStartStageStatus.PASSED : BlackStartStageStatus.ABORTED,
            InterlockSummary: stage2Passed
                ? $"Closed-loop V/f soft ramp locked 50.00 Hz; inrush {stage2Inrush:F2} pu (<1.45 pu); critical {criticalLoadMw:F0} MW energized."
                : !hasBlackStartSoc
                    ? $"ABORTED: GFM BESS SoC {gfmBessSoc:F1}% below 25.0% black-start reserve threshold."
                    : $"ABORTED: GFM BESS {gfmBessMw:F0} MW lacks 10% inrush margin for {criticalLoadMw:F0} MW critical load."
        ));

        // Stage 3: Feeder Synchronization (45s -> 105s)
        double syncPoolMw = gfmBessMw + dispatchablePowerMw;
        double nominalPhaseErr = Math.Round(1.25 + (criticalLoadMw / Math.Max(120.0, syncPoolMw)) * 2.1, 2);
        double stage3PhaseErr = !stage2Passed
            ? 18.0
            : req.BlackStartFaultInjected
                ? 8.4
                : nominalPhaseErr;
        double stage3Inrush = !stage2Passed
            ? 0.0
            : req.BlackStartFaultInjected
                ? 1.82
                : Math.Round(1.12 + (dispatchablePowerMw / Math.Max(200.0, syncPoolMw)) * 0.16, 3);

        bool syncCheckPassed = stage2Passed && !req.BlackStartFaultInjected && stage3PhaseErr <= GridConstants.MaxSyncCheckPhaseErrorDeg;
        BlackStartStageStatus stage3Status = !stage2Passed
            ? BlackStartStageStatus.ABORTED
            : syncCheckPassed
                ? BlackStartStageStatus.PASSED
                : BlackStartStageStatus.DEGRADED;

        double stage3LoadMw = !stage2Passed
            ? 0.0
            : syncCheckPassed
                ? Math.Round(Math.Min(fullLoadMw, criticalLoadMw + Math.Min(160.0, (fullLoadMw - criticalLoadMw) * 0.45)), 1)
                : Math.Round(criticalLoadMw, 1);

        stages.Add(new BlackStartStageReport(
            StageIndex: 3,
            Code: BlackStartStageCode.FEEDER_SYNCHRONIZATION,
            Name: "25-SYNC Feeder & ISO 15118-20 EV V2G Synchronization",
            StartSec: 45.0,
            EndSec: 105.0,
            TargetVoltagePu: 1.0,
            AchievedVoltagePu: !stage2Passed ? 0.0 : syncCheckPassed ? 0.994 : 0.962,
            FrequencyHz: !stage2Passed ? 0.0 : syncCheckPassed ? 49.98 : 49.76,
            PhaseErrorDeg: stage3PhaseErr,
            PeakInrushPu: stage3Inrush,
            EnergizedLoadMw: stage3LoadMw,
            GfmCapacityAvailableMw: Math.Round(gfmBessMw + dispatchablePowerMw + (syncCheckPassed ? AuxiliaryDerPostSyncMw : 0.0), 1),
            Status: stage3Status,
            InterlockSummary: !stage2Passed
                ? "LOCKED OUT: Stage 2 energization aborted; feeder sync relay 25-SYNC held open."
                : syncCheckPassed
                    ? $"25-SYNC closed at Δθ={stage3PhaseErr:F2}° (<=5.0°); {isoSessions:N0} EV V2G chargers (+{dispatchablePowerMw:F1} MW) synchronized."
                    : $"SYNC BLOCKED: Fault injected Δθ={stage3PhaseErr:F2}° (>5.0°) & inrush {stage3Inrush:F2} pu; island holding critical bus."
        ));

        // Stage 4: Full Load Pick-Up (105s -> 180s)
        double totalSyncCapacityMw = gfmBessMw + dispatchablePowerMw + AuxiliaryDerPostSyncMw;
        bool hasFullReserve = totalSyncCapacityMw >= fullLoadMw * 1.05;
        bool stage4Passed = syncCheckPassed && hasFullReserve;
        BlackStartStageStatus stage4Status = !stage2Passed || !syncCheckPassed
            ? BlackStartStageStatus.ABORTED
            : stage4Passed
                ? BlackStartStageStatus.PASSED
                : BlackStartStageStatus.DEGRADED;

        double stage4LoadMw = !stage2Passed
            ? 0.0
            : !syncCheckPassed
                ? Math.Round(criticalLoadMw, 1)
                : stage4Passed
                    ? Math.Round(fullLoadMw, 1)
                    : Math.Round(Math.Min(fullLoadMw, totalSyncCapacityMw * 0.95), 1);

        stages.Add(new BlackStartStageReport(
            StageIndex: 4,
            Code: BlackStartStageCode.FULL_LOAD_PICKUP,
            Name: "Staged Cold-Load Pick-Up & AI Campus Reconnection",
            StartSec: 105.0,
            EndSec: 180.0,
            TargetVoltagePu: 1.0,
            AchievedVoltagePu: !stage2Passed ? 0.0 : stage4Passed ? 0.995 : 0.955,
            FrequencyHz: !stage2Passed ? 0.0 : stage4Passed ? 50.00 : 49.84,
            PhaseErrorDeg: stage4Passed ? 0.6 : stage3PhaseErr,
            PeakInrushPu: stage4Passed ? 1.21 : stage3Inrush,
            EnergizedLoadMw: stage4LoadMw,
            GfmCapacityAvailableMw: Math.Round(totalSyncCapacityMw, 1),
            Status: stage4Status,
            InterlockSummary: !stage2Passed
                ? "ABORTED: Dead-bus island; dispatch mobile black-start unit or recharge BESS."
                : !syncCheckPassed
                    ? "DEFERRED: Holding critical load island pending feeder sync fault clearance."
                    : stage4Passed
                        ? $"100% microgrid restored ({fullLoadMw:F0} MW) with {totalSyncCapacityMw - fullLoadMw:F0} MW spinning/V2G reserve."
                        : $"PARTIAL PICK-UP: Restored {stage4LoadMw:F0}/{fullLoadMw:F0} MW; increase EV V2G fleet or GFM BESS for 5% reserve margin."
        ));

        // Build deterministic 37-point timeline (0s .. 180s in 5s steps)
        var timeline = new List<BlackStartTimelinePoint>(37);
        for (int t = 0; t <= 180; t += 5)
        {
            BlackStartStageCode code = t < 15
                ? BlackStartStageCode.ISLANDING
                : t < 45
                    ? BlackStartStageCode.SOFT_START_ENERGIZATION
                    : t < 105
                        ? BlackStartStageCode.FEEDER_SYNCHRONIZATION
                        : BlackStartStageCode.FULL_LOAD_PICKUP;

            double vPu = 0.0;
            double fHz = 0.0;
            double loadMw = 0.0;
            double bessOut = 0.0;
            double v2gOut = 0.0;
            double inrushPu = 0.0;

            if (t >= 15 && t < 45)
            {
                double u = (t - 15.0) / 30.0;
                if (stage2Passed)
                {
                    vPu = Math.Min(1.0, u * 1.15);
                    fHz = 49.65 + 0.35 * u;
                    loadMw = criticalLoadMw * Math.Clamp((u - 0.25) / 0.75, 0.0, 1.0);
                    bessOut = loadMw;
                    inrushPu = Math.Abs(t - 25) <= 5 ? stage2Inrush : 1.0 + 0.12 * u;
                }
                else
                {
                    vPu = t <= 25 ? 0.34 * u : 0.0;
                    fHz = t <= 25 ? 48.1 : 0.0;
                    inrushPu = t == 25 ? Math.Max(1.75, stage2Inrush) : 0.0;
                }
            }
            else if (t >= 45 && t < 105 && stage2Passed)
            {
                double u = (t - 45.0) / 60.0;
                if (syncCheckPassed)
                {
                    vPu = 0.992 + 0.004 * Math.Sin(u * Math.PI);
                    fHz = 49.94 + 0.06 * u;
                    loadMw = criticalLoadMw + (stage3LoadMw - criticalLoadMw) * u;
                    v2gOut = dispatchablePowerMw * Math.Clamp(u * 1.15, 0.0, 1.0);
                    bessOut = Math.Max(20.0, loadMw - v2gOut * 0.65);
                    inrushPu = t == 65 ? stage3Inrush : 1.02;
                }
                else
                {
                    vPu = t == 65 ? 0.93 : 0.962;
                    fHz = t == 65 ? 49.62 : 49.76;
                    loadMw = criticalLoadMw;
                    bessOut = criticalLoadMw;
                    v2gOut = 0.0;
                    inrushPu = t == 65 ? stage3Inrush : 1.05;
                }
            }
            else if (t >= 105 && stage2Passed)
            {
                double u = (t - 105.0) / 75.0;
                if (syncCheckPassed)
                {
                    vPu = stage4Passed ? 0.995 : 0.955 + 0.01 * (1.0 - u);
                    fHz = stage4Passed ? 49.96 + 0.04 * u : 49.84;
                    loadMw = stage3LoadMw + (stage4LoadMw - stage3LoadMw) * u;
                    v2gOut = dispatchablePowerMw;
                    double derSupport = AuxiliaryDerPostSyncMw * u;
                    bessOut = Math.Clamp(loadMw - v2gOut - derSupport * 0.75, 25.0, gfmBessMw);
                    inrushPu = t == 120 ? 1.21 : 1.0;
                }
                else
                {
                    vPu = 0.962;
                    fHz = 49.76;
                    loadMw = criticalLoadMw;
                    bessOut = criticalLoadMw;
                    v2gOut = 0.0;
                    inrushPu = 1.0;
                }
            }

            timeline.Add(new BlackStartTimelinePoint(
                TimeSec: t,
                StageCode: code,
                VoltagePu: Math.Round(vPu, 3),
                FrequencyHz: Math.Round(fHz, 3),
                RestoredLoadMw: Math.Round(loadMw, 1),
                BessGfmOutputMw: Math.Round(bessOut, 1),
                EvV2gSupportMw: Math.Round(v2gOut, 1),
                InrushCurrentPu: Math.Round(inrushPu, 3)
            ));
        }

        BlackStartOverallStatus overallStatus = !stage2Passed
            ? BlackStartOverallStatus.BLACKSTART_ABORTED
            : stage4Passed
                ? BlackStartOverallStatus.RESTORED_NOMINAL
                : BlackStartOverallStatus.PARTIAL_ISLAND_HOLD;

        double restoredLoadPct = fullLoadMw > 0.0 ? Math.Round((stage4LoadMw / fullLoadMw) * 100.0, 1) : 0.0;
        double peakInrush = stages.Max(s => s.PeakInrushPu);
        double maxPhaseErr = stages.Max(s => s.PhaseErrorDeg);
        bool ieeeCompliant = overallStatus == BlackStartOverallStatus.RESTORED_NOMINAL
            && syncCheckPassed
            && peakInrush <= GridConstants.MaxSafeTransformerInrushPu
            && !socFloorViolated;

        double totalTimeSec = overallStatus == BlackStartOverallStatus.BLACKSTART_ABORTED
            ? 30.0
            : overallStatus == BlackStartOverallStatus.PARTIAL_ISLAND_HOLD && !syncCheckPassed
                ? 65.0
                : 180.0;

        string verdict = overallStatus switch
        {
            BlackStartOverallStatus.RESTORED_NOMINAL =>
                $"IEEE 1547 / ISO 15118-20 PASS: Full {fullLoadMw:F0} MW microgrid restored in 180s using {gfmBessMw:F0} MW GFM BESS + {enrolledEvs:N0} EVs ({dispatchablePowerMw:F1} MW V2G, post-SoC {postDispatchSoc:F1}% >= {enforcedFloor:F0}% floor).",
            BlackStartOverallStatus.PARTIAL_ISLAND_HOLD =>
                $"ISLAND HOLD ({restoredLoadPct:F1}% LOAD): Critical bus energized at {stage4LoadMw:F0} MW; sync-check or full-load reserve constraint blocked 100% pick-up.",
            _ =>
                $"BLACK-START ABORTED AT t=30s: GFM BESS failed Stage-2 energization interlock (SoC={gfmBessSoc:F1}%, GFM={gfmBessMw:F0} MW vs Critical={criticalLoadMw:F0} MW)."
        };

        return new V2gBlackStartResult(
            RestorationStatus: overallStatus,
            TotalRestorationTimeSec: totalTimeSec,
            RestoredLoadPct: restoredLoadPct,
            PeakTransformerInrushPu: Math.Round(peakInrush, 3),
            MaxSyncPhaseErrorDeg: Math.Round(maxPhaseErr, 2),
            SyncCheckPassed: syncCheckPassed,
            Ieee1547BlackStartCompliant: ieeeCompliant,
            V2gFleet: v2gSummary,
            Stages: stages,
            Timeline: timeline,
            ComplianceVerdict: verdict
        );
    }
}
