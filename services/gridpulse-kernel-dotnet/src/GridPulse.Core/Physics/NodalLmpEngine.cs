using GridPulse.Core.Models;

namespace GridPulse.Core.Physics;

/// <summary>
/// Deterministic 5-Bus DC-OPF Nodal Locational Marginal Pricing (LMP) Congestion,
/// Marginal Resistive Loss, and Renewable Curtailment Engine.
/// Enforces exact LMP decomposition: LMP_i = Energy + Congestion_i + Loss_i.
/// </summary>
public sealed class NodalLmpEngine
{
    private const double WindCableLimitMw = 320.0;
    private const double BessDirectLimitMw = 360.0;

    public NodalLmpResult Analyze(NodalLmpRequest? request = null)
    {
        var req = request ?? new NodalLmpRequest();
        var active = EvaluateSingleSiting(req, req.BessSitingBus);
        var baseline = req.BessSitingBus == BessSitingBus.BUS4_BESS_DEFAULT
            ? active.Summary
            : EvaluateSingleSiting(req, BessSitingBus.BUS4_BESS_DEFAULT).Summary;
        var relocatedSolar = req.BessSitingBus == BessSitingBus.BUS2_SOLAR_CONGESTED
            ? active.Summary
            : EvaluateSingleSiting(req, BessSitingBus.BUS2_SOLAR_CONGESTED).Summary;

        double curtailmentRecovered = Math.Max(0.0, baseline.CurtailedRenewableMw - active.Summary.CurtailedRenewableMw);
        double potentialRecoveryMw = Math.Max(0.0, baseline.CurtailedRenewableMw - relocatedSolar.CurtailedRenewableMw);
        double hourlySavings = Math.Max(0.0, baseline.HourlyCurtailmentLossUsd - relocatedSolar.HourlyCurtailmentLossUsd);
        double annualizedSavings = Math.Round(hourlySavings * GridConstants.AnnualCongestedSolarHours, 2);

        string verdict = req.BessSitingBus switch
        {
            BessSitingBus.BUS2_SOLAR_CONGESTED when active.Summary.CurtailedRenewableMw <= 0.1 && baseline.CurtailedRenewableMw > 0.1 =>
                $"OPTIMAL SOLAR SITING: Relocating {req.BessDispatchMw:F0} MW BESS to BUS2_SOLAR eliminated {baseline.CurtailedRenewableMw:F1} MW curtailment and lifted Solar LMP from ${baseline.SolarBusLmpUsd:F2} to ${active.Summary.SolarBusLmpUsd:F2}/MWh.",
            BessSitingBus.BUS2_SOLAR_CONGESTED =>
                $"SOLAR-CO-LOCATED BESS: Recovered {curtailmentRecovered:F1} MW of trapped PV behind L2_SOLAR_FEEDER; Solar Bus LMP is ${active.Summary.SolarBusLmpUsd:F2}/MWh.",
            BessSitingBus.BUS5_AI_CAMPUS =>
                $"LOAD-POCKET SITING: BESS at BUS5_AI_CAMPUS relieved L5_AI_MAIN feeder congestion (AI Campus LMP ${active.Summary.AiCampusLmpUsd:F2}/MWh), while BUS2_SOLAR still curtails {active.Summary.CurtailedRenewableMw:F1} MW.",
            _ when active.Summary.CurtailedRenewableMw > 0.1 =>
                $"CONGESTION ALERT: L2_SOLAR_FEEDER binding traps {active.Summary.CurtailedRenewableMw:F1} MW solar at negative LMP (${active.Summary.SolarBusLmpUsd:F2}/MWh). Relocate BESS to BUS2_SOLAR to recover {potentialRecoveryMw:F1} MW.",
            _ =>
                $"UNCONGESTED NOMINAL: All 5 buses clear with positive LMP (${active.Summary.SolarBusLmpUsd:F2} to ${active.Summary.AiCampusLmpUsd:F2}/MWh) and 0 MW curtailment."
        };

        return new NodalLmpResult(
            ActiveSitingBus: req.BessSitingBus,
            SystemEnergyPriceUsd: active.SystemEnergyUsd,
            SolarBusLmpUsd: active.Summary.SolarBusLmpUsd,
            AiCampusLmpUsd: active.Summary.AiCampusLmpUsd,
            MaxNodalSpreadUsd: active.Summary.MaxNodalSpreadUsd,
            TotalCurtailmentMw: active.Summary.CurtailedRenewableMw,
            CurtailmentRecoveredMw: Math.Round(curtailmentRecovered, 2),
            NegativePriceDetected: active.Buses.Any(b => b.TotalLmpUsdPerMwh < 0.0),
            BindingConstraintCount: active.Constraints.Count(c => c.IsBinding),
            HourlyCongestionRentUsd: active.Summary.HourlyCongestionRentUsd,
            AnnualizedCurtailmentSavingsUsd: annualizedSavings,
            Buses: active.Buses,
            Constraints: active.Constraints,
            BaselineDefaultSiting: baseline,
            RelocatedSolarSiting: relocatedSolar,
            OptimizationVerdict: verdict
        );
    }

    private static (
        double SystemEnergyUsd,
        IReadOnlyList<BusLmpNode> Buses,
        IReadOnlyList<CorridorConstraint> Constraints,
        NodalLmpComparisonSummary Summary
    ) EvaluateSingleSiting(NodalLmpRequest req, BessSitingBus siting)
    {
        double solarMw = Math.Clamp(req.SolarInjectionMw, 20.0, 500.0);
        double windMw = Math.Clamp(req.OffshoreWindMw, 20.0, 450.0);
        double gasCost = Math.Clamp(req.GasPeakerMarginalCostUsd, 35.0, 260.0);
        double aiLoadMw = Math.Clamp(req.AiDataCenterLoadMw, 40.0, 550.0);
        double metroLoadMw = Math.Clamp(req.MetroBaseLoadMw, 200.0, 950.0);
        double solarLimit = Math.Clamp(req.SolarFeederLimitMw, 60.0, 450.0);
        double aiLimit = Math.Clamp(req.AiFeederLimitMw, 140.0, 650.0);
        double bessMw = Math.Clamp(req.BessDispatchMw, 0.0, 350.0);

        // 1. Solar Bus (BUS2) export & curtailment behind L2_SOLAR_FEEDER
        double bessAbsorbAtSolar = siting == BessSitingBus.BUS2_SOLAR_CONGESTED
            ? Math.Min(bessMw, Math.Max(0.0, solarMw - solarLimit * 0.90))
            : 0.0;
        double solarExportAttempt = Math.Max(0.0, solarMw - bessAbsorbAtSolar);
        double solarCurtailedMw = Math.Max(0.0, solarExportAttempt - solarLimit);
        double l2FlowMw = Math.Min(solarExportAttempt, solarLimit);
        bool l2Binding = solarCurtailedMw > 0.05;

        // 2. Wind Bus (BUS3) export behind L3_WIND_CABLE
        double windCurtailedMw = Math.Max(0.0, windMw - WindCableLimitMw);
        double l3FlowMw = Math.Min(windMw, WindCableLimitMw);
        bool l3Binding = windCurtailedMw > 0.05;

        // 3. System Marginal Energy Component (lambda at reference slack BUS1_SUBSTATION)
        double deliveredRenewableMw = l2FlowMw + l3FlowMw;
        double totalDemandMw = metroLoadMw + aiLoadMw;
        double netThermalNeedMw = Math.Max(0.0, totalDemandMw - deliveredRenewableMw);
        double systemEnergy = Math.Round(
            Math.Clamp(gasCost * (0.78 + 0.38 * (netThermalNeedMw / 500.0)), 38.0, 240.0),
            2
        );

        // 4. AI Campus Feeder (L5_AI_MAIN) flow & congestion
        double bessReliefAtAi = siting == BessSitingBus.BUS5_AI_CAMPUS
            ? bessMw
            : siting == BessSitingBus.BUS4_BESS_DEFAULT
                ? bessMw * 0.35
                : bessMw * 0.30;
        double l5AttemptFlow = Math.Max(40.0, aiLoadMw + metroLoadMw * 0.34 - bessReliefAtAi);
        double l5ExcessMw = Math.Max(0.0, l5AttemptFlow - aiLimit);
        double l5FlowMw = Math.Min(l5AttemptFlow, aiLimit);
        bool l5Binding = l5ExcessMw > 0.05;
        double l5ShadowPrice = l5Binding
            ? Math.Round(28.0 + Math.Min(110.0, l5ExcessMw * 1.65), 2)
            : 0.0;

        // 5. BESS Direct Link (L4_BESS_DIRECT) flow
        double l4FlowMw = siting switch
        {
            BessSitingBus.BUS4_BESS_DEFAULT => Math.Min(BessDirectLimitMw, 45.0 + bessMw * 0.85),
            BessSitingBus.BUS5_AI_CAMPUS => Math.Min(BessDirectLimitMw, 35.0 + bessMw * 0.25),
            _ => Math.Min(BessDirectLimitMw, 40.0 + bessAbsorbAtSolar * 0.35)
        };
        bool l4Binding = l4FlowMw >= BessDirectLimitMw - 0.1;
        double l4ShadowPrice = l4Binding ? 18.0 : 0.0;

        // 6. Marginal Resistive Loss Factors (sending buses negative LF, load pockets positive LF, slack 0.0)
        double bus1Loss = 0.0;
        double bus2Loss = Math.Round(-systemEnergy * (l2FlowMw / Math.Max(1.0, solarLimit)) * 0.032, 2);
        double bus3Loss = Math.Round(-systemEnergy * (l3FlowMw / WindCableLimitMw) * 0.026, 2);
        double bus4Loss = Math.Round(systemEnergy * (siting == BessSitingBus.BUS2_SOLAR_CONGESTED ? 0.012 : 0.018), 2);
        double bus5Loss = Math.Round(systemEnergy * (l5FlowMw / Math.Max(1.0, aiLimit)) * 0.045, 2);

        // 7. Congestion Components & Exact Additive LMP = Energy + Congestion + Loss
        double l2ShadowPrice = 0.0;
        double bus2Congestion = 0.0;
        if (l2Binding)
        {
            double targetNegativeLmp = Math.Round(
                GridConstants.NegativeLmpCurtailmentFloorUsd - Math.Min(12.0, solarCurtailedMw * 0.05),
                2
            );
            bus2Congestion = Math.Round(targetNegativeLmp - systemEnergy - bus2Loss, 2);
            l2ShadowPrice = Math.Round(Math.Abs(bus2Congestion), 2);
        }

        double l3ShadowPrice = 0.0;
        double bus3Congestion = 0.0;
        if (l3Binding)
        {
            double targetWindLmp = Math.Round(-12.0 - Math.Min(10.0, windCurtailedMw * 0.04), 2);
            bus3Congestion = Math.Round(targetWindLmp - systemEnergy - bus3Loss, 2);
            l3ShadowPrice = Math.Round(Math.Abs(bus3Congestion), 2);
        }

        double bus4Congestion = l5Binding ? Math.Round(l5ShadowPrice * 0.28, 2) : 0.0;
        double bus5Congestion = l5Binding ? l5ShadowPrice : 0.0;

        double bus1Lmp = Math.Round(systemEnergy + 0.0 + bus1Loss, 2);
        double bus2Lmp = Math.Round(systemEnergy + bus2Congestion + bus2Loss, 2);
        double bus3Lmp = Math.Round(systemEnergy + bus3Congestion + bus3Loss, 2);
        double bus4Lmp = Math.Round(systemEnergy + bus4Congestion + bus4Loss, 2);
        double bus5Lmp = Math.Round(systemEnergy + bus5Congestion + bus5Loss, 2);

        NodalBusStatus bus2Status = bus2Lmp < 0.0
            ? NodalBusStatus.NEGATIVE_CURTAILED
            : siting == BessSitingBus.BUS2_SOLAR_CONGESTED && bessAbsorbAtSolar > 1.0
                ? NodalBusStatus.OPTIMAL_RELIEVED
                : NodalBusStatus.NOMINAL;

        NodalBusStatus bus5Status = l5Binding
            ? NodalBusStatus.CONGESTED_HIGH
            : siting == BessSitingBus.BUS5_AI_CAMPUS
                ? NodalBusStatus.OPTIMAL_RELIEVED
                : NodalBusStatus.NOMINAL;

        var buses = new List<BusLmpNode>
        {
            new(
                BusId: "BUS1_SUBSTATION",
                BusName: "345kV HV Slack Substation",
                NetInjectionMw: Math.Round(netThermalNeedMw - metroLoadMw * 0.66, 1),
                EnergyComponentUsd: systemEnergy,
                CongestionComponentUsd: 0.0,
                LossComponentUsd: bus1Loss,
                TotalLmpUsdPerMwh: bus1Lmp,
                CurtailmentMw: 0.0,
                Status: NodalBusStatus.NOMINAL
            ),
            new(
                BusId: "BUS2_SOLAR",
                BusName: "220kV West Utility Solar Farm",
                NetInjectionMw: Math.Round(l2FlowMw, 1),
                EnergyComponentUsd: systemEnergy,
                CongestionComponentUsd: bus2Congestion,
                LossComponentUsd: bus2Loss,
                TotalLmpUsdPerMwh: bus2Lmp,
                CurtailmentMw: Math.Round(solarCurtailedMw, 1),
                Status: bus2Status
            ),
            new(
                BusId: "BUS3_WIND",
                BusName: "220kV Offshore Wind Park",
                NetInjectionMw: Math.Round(l3FlowMw, 1),
                EnergyComponentUsd: systemEnergy,
                CongestionComponentUsd: bus3Congestion,
                LossComponentUsd: bus3Loss,
                TotalLmpUsdPerMwh: bus3Lmp,
                CurtailmentMw: Math.Round(windCurtailedMw, 1),
                Status: bus3Lmp < 0.0 ? NodalBusStatus.NEGATIVE_CURTAILED : NodalBusStatus.NOMINAL
            ),
            new(
                BusId: "BUS4_BESS",
                BusName: "220kV Megapack BESS & V2G Hub",
                NetInjectionMw: Math.Round(siting == BessSitingBus.BUS4_BESS_DEFAULT ? bessMw : 0.0, 1),
                EnergyComponentUsd: systemEnergy,
                CongestionComponentUsd: bus4Congestion,
                LossComponentUsd: bus4Loss,
                TotalLmpUsdPerMwh: bus4Lmp,
                CurtailmentMw: 0.0,
                Status: bus4Congestion > 20.0 ? NodalBusStatus.CONGESTED_HIGH : NodalBusStatus.NOMINAL
            ),
            new(
                BusId: "BUS5_AI_CAMPUS",
                BusName: "220kV Hyperscale AI Data Center",
                NetInjectionMw: Math.Round(-(aiLoadMw + metroLoadMw * 0.34), 1),
                EnergyComponentUsd: systemEnergy,
                CongestionComponentUsd: bus5Congestion,
                LossComponentUsd: bus5Loss,
                TotalLmpUsdPerMwh: bus5Lmp,
                CurtailmentMw: 0.0,
                Status: bus5Status
            )
        };

        var constraints = new List<CorridorConstraint>
        {
            new(
                LineId: "L2_SOLAR_FEEDER",
                CorridorName: "220kV West Solar Trunk",
                FromBus: "BUS2_SOLAR",
                ToBus: "BUS1_SUBSTATION",
                FlowMw: Math.Round(l2FlowMw, 1),
                ThermalLimitMw: Math.Round(solarLimit, 1),
                LoadingPct: Math.Round((l2FlowMw / solarLimit) * 100.0, 1),
                IsBinding: l2Binding,
                ShadowPriceUsdPerMwh: l2ShadowPrice
            ),
            new(
                LineId: "L3_WIND_CABLE",
                CorridorName: "220kV Offshore Wind Subsea Cable",
                FromBus: "BUS3_WIND",
                ToBus: "BUS1_SUBSTATION",
                FlowMw: Math.Round(l3FlowMw, 1),
                ThermalLimitMw: WindCableLimitMw,
                LoadingPct: Math.Round((l3FlowMw / WindCableLimitMw) * 100.0, 1),
                IsBinding: l3Binding,
                ShadowPriceUsdPerMwh: l3ShadowPrice
            ),
            new(
                LineId: "L4_BESS_DIRECT",
                CorridorName: "220kV Megapack BESS Direct Link",
                FromBus: "BUS4_BESS",
                ToBus: "BUS5_AI_CAMPUS",
                FlowMw: Math.Round(l4FlowMw, 1),
                ThermalLimitMw: BessDirectLimitMw,
                LoadingPct: Math.Round((l4FlowMw / BessDirectLimitMw) * 100.0, 1),
                IsBinding: l4Binding,
                ShadowPriceUsdPerMwh: l4ShadowPrice
            ),
            new(
                LineId: "L5_AI_MAIN",
                CorridorName: "220kV AI Data Center Main Feeder",
                FromBus: "BUS1_SUBSTATION",
                ToBus: "BUS5_AI_CAMPUS",
                FlowMw: Math.Round(l5FlowMw, 1),
                ThermalLimitMw: Math.Round(aiLimit, 1),
                LoadingPct: Math.Round((l5FlowMw / aiLimit) * 100.0, 1),
                IsBinding: l5Binding,
                ShadowPriceUsdPerMwh: l5ShadowPrice
            )
        };

        double minLmp = buses.Min(b => b.TotalLmpUsdPerMwh);
        double maxLmp = buses.Max(b => b.TotalLmpUsdPerMwh);
        double maxSpread = Math.Round(maxLmp - minLmp, 2);
        double totalCurtailed = Math.Round(solarCurtailedMw + windCurtailedMw, 2);
        double congestionRent = Math.Round(
            l2ShadowPrice * l2FlowMw + l3ShadowPrice * l3FlowMw + l5ShadowPrice * l5FlowMw + l4ShadowPrice * l4FlowMw,
            2
        );
        // Economic value lost per hour when zero-marginal-cost renewable MWh is curtailed instead of displacing system energy
        double hourlyCurtailmentLoss = Math.Round(totalCurtailed * systemEnergy, 2);

        var summary = new NodalLmpComparisonSummary(
            SitingBus: siting,
            SolarBusLmpUsd: bus2Lmp,
            AiCampusLmpUsd: bus5Lmp,
            MaxNodalSpreadUsd: maxSpread,
            CurtailedRenewableMw: totalCurtailed,
            HourlyCongestionRentUsd: congestionRent,
            HourlyCurtailmentLossUsd: hourlyCurtailmentLoss
        );

        return (systemEnergy, buses, constraints, summary);
    }
}
