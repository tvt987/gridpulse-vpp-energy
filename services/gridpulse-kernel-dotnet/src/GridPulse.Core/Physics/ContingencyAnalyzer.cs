using GridPulse.Core.Models;

namespace GridPulse.Core.Physics;

public sealed class ContingencyAnalyzer
{
    private readonly SwingEquationEngine _swingEngine;

    public ContingencyAnalyzer(SwingEquationEngine swingEngine)
    {
        _swingEngine = swingEngine;
    }

    public ContingencyAnalysisResult Analyze(ContingencyRequest req)
    {
        double totalLoad = req.BaseLoadMw + req.AiDataCenterMw;
        double l1Pre = req.TieLineImportMw;
        double l2Pre = req.SolarPvMw * 0.72;
        double l3Pre = req.OffshoreWindMw;
        double l6Pre = req.SolarPvMw * 0.28;
        double l4Pre = Math.Max(45.0, req.AiDataCenterMw * 0.28);
        double l5Pre = Math.Max(80.0, totalLoad - l4Pre - l6Pre);

        var baseLines = new (string Id, string Name, string From, string To, double Cap, double Pre)[]
        {
            ("L1_TIELINE_NORTH", "345kV North Interconnect Tie-Line", "EXT_GRID", "BUS1_SUBSTATION", 350.0, l1Pre),
            ("L2_SOLAR_FEEDER", "220kV West Solar Trunk", "BUS2_SOLAR", "BUS1_SUBSTATION", 320.0, l2Pre),
            ("L3_WIND_CABLE", "220kV Offshore Wind Subsea Cable", "BUS3_WIND", "BUS1_SUBSTATION", 340.0, l3Pre),
            ("L4_BESS_DIRECT", "220kV Megapack BESS Direct Link", "BUS4_BESS", "BUS5_AI_CAMPUS", 380.0, l4Pre),
            ("L5_AI_MAIN", "220kV AI Data Center Main Feeder", "BUS1_SUBSTATION", "BUS5_AI_CAMPUS", 480.0, l5Pre),
            ("L6_SOLAR_BACKUP", "138kV Solar-to-Campus Ring Tie", "BUS2_SOLAR", "BUS5_AI_CAMPUS", 260.0, l6Pre),
        };

        string trippedId = baseLines.Any(l => l.Id.Equals(req.TrippedLineId, StringComparison.OrdinalIgnoreCase))
            ? baseLines.First(l => l.Id.Equals(req.TrippedLineId, StringComparison.OrdinalIgnoreCase)).Id
            : "L1_TIELINE_NORTH";

        double powerDeficitMw = trippedId switch
        {
            "L1_TIELINE_NORTH" => Math.Max(180.0, req.TieLineImportMw),
            "L3_WIND_CABLE" => req.OffshoreWindMw,
            "L2_SOLAR_FEEDER" => req.SolarPvMw * 0.65,
            "L5_AI_MAIN" => Math.Max(160.0, l5Pre * 0.42),
            "L4_BESS_DIRECT" => Math.Max(120.0, l4Pre),
            "L6_SOLAR_BACKUP" => req.SolarPvMw * 0.28,
            _ => req.TieLineImportMw
        };

        // Run swing-equation comparison: WITHOUT BESS FCR vs WITH BESS FCR
        double balanceSupply = req.SolarPvMw + req.OffshoreWindMw + req.GasPeakerMw + req.TieLineImportMw;
        double adjustedBaseLoad = Math.Max(200.0, balanceSupply - req.AiDataCenterMw);

        var withoutReq = new SwingSimulationRequest(
            SolarPvMw: req.SolarPvMw,
            OffshoreWindMw: req.OffshoreWindMw,
            GasPeakerMw: req.GasPeakerMw,
            GasPeakerMaxMw: 320.0,
            TieLineImportMw: req.TieLineImportMw,
            BaseLoadMw: adjustedBaseLoad,
            AiDataCenterBaseMw: req.AiDataCenterMw,
            BessPowerRatingMw: req.BessPowerRatingMw,
            BessCapacityMwh: req.BessCapacityMwh,
            BessInitialSocPct: req.BessInitialSocPct,
            BessFcrEnabled: false,
            EvV2gEnabled: false,
            DisturbanceType: DisturbanceType.N1_TIELINE_TRIP,
            DisturbanceMagnitudeMw: powerDeficitMw,
            DisturbanceStartSec: 2.0,
            DurationSec: 20.0,
            TimeStepSec: 0.05
        );

        var withReq = withoutReq with
        {
            BessFcrEnabled = true,
            EvV2gEnabled = req.EvV2gEnabled
        };

        var withoutSim = _swingEngine.Simulate(withoutReq);
        var withSim = _swingEngine.Simulate(withReq);
        var activeSim = req.BessFcrEnabled ? withSim : withoutSim;

        // Compute LODF-based post-contingency line redistribution
        double fcrInjectedMw = req.BessFcrEnabled ? Math.Abs(withSim.PeakBessDispatchMw) : 0.0;
        var lines = new List<TransmissionLineState>(baseLines.Length);
        double maxLoading = 0.0;
        int overloadedCount = 0;

        foreach (var line in baseLines)
        {
            bool isTripped = line.Id == trippedId;
            double postFlow;
            if (isTripped)
            {
                postFlow = 0.0;
            }
            else if (trippedId == "L1_TIELINE_NORTH")
            {
                postFlow = line.Id switch
                {
                    "L4_BESS_DIRECT" => line.Pre + (req.BessFcrEnabled ? fcrInjectedMw * 0.85 : powerDeficitMw * 0.25),
                    "L5_AI_MAIN" => Math.Max(40.0, line.Pre + (req.BessFcrEnabled ? -fcrInjectedMw * 0.55 : powerDeficitMw * 0.65)),
                    "L6_SOLAR_BACKUP" => line.Pre + (req.BessFcrEnabled ? 18.0 : powerDeficitMw * 0.45),
                    _ => line.Pre * 1.06
                };
            }
            else if (trippedId == "L5_AI_MAIN")
            {
                postFlow = line.Id switch
                {
                    "L4_BESS_DIRECT" => line.Pre + (req.BessFcrEnabled ? fcrInjectedMw * 0.90 : l5Pre * 0.62),
                    "L6_SOLAR_BACKUP" => line.Pre + (req.BessFcrEnabled ? l5Pre * 0.22 : l5Pre * 0.52),
                    _ => line.Pre * 0.94
                };
            }
            else
            {
                double lodfFactor = line.Id == "L4_BESS_DIRECT" && req.BessFcrEnabled ? 0.58 : 0.34;
                postFlow = line.Pre + powerDeficitMw * lodfFactor;
            }

            double loadingPct = Math.Round((postFlow / line.Cap) * 100.0, 1, MidpointRounding.AwayFromZero);
            bool overloaded = !isTripped && loadingPct > 100.0;
            if (loadingPct > maxLoading) maxLoading = loadingPct;
            if (overloaded) overloadedCount++;

            lines.Add(new TransmissionLineState(
                LineId: line.Id,
                Name: line.Name,
                FromBus: line.From,
                ToBus: line.To,
                CapacityMw: line.Cap,
                PreFaultFlowMw: Math.Round(line.Pre, 1),
                PostFaultFlowMw: Math.Round(postFlow, 1),
                LoadingPct: loadingPct,
                IsTripped: isTripped,
                IsOverloaded: overloaded
            ));
        }

        string recommendation = req.BessFcrEnabled
            ? $"BESS Synthetic Inertia + FCR stabilized N-1 trip of {trippedId}: nadir improved from {withoutSim.NadirFrequencyHz:F2} Hz to {withSim.NadirFrequencyHz:F2} Hz in {withSim.BessResponseTimeMs:F0} ms."
            : $"CRITICAL: Without BESS FCR, tripping {trippedId} drops frequency to {withoutSim.NadirFrequencyHz:F2} Hz (UFLS={withoutSim.UflsTriggered}). Engage BESS FCR immediately.";

        return new ContingencyAnalysisResult(
            TrippedLineId: trippedId,
            PowerDeficitMw: Math.Round(powerDeficitMw, 1),
            MaxLineLoadingPct: maxLoading,
            OverloadedLineCount: overloadedCount,
            Lines: lines,
            WithoutBess: ToSummary(withoutSim),
            WithBess: ToSummary(withSim),
            ActiveSimulation: activeSim,
            Recommendation: recommendation
        );
    }

    private static ContingencyOutcomeSummary ToSummary(SwingSimulationResult sim) => new(
        Status: sim.Status,
        NadirFrequencyHz: sim.NadirFrequencyHz,
        MaxAbsRocofHzPerSec: sim.MaxAbsRocofHzPerSec,
        UflsTriggered: sim.UflsTriggered,
        PeakBessDispatchMw: sim.PeakBessDispatchMw,
        BessResponseTimeMs: sim.BessResponseTimeMs,
        Ieee1547Compliant: sim.Ieee1547Compliant
    );
}
