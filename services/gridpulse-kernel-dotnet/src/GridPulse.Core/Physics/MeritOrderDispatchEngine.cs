using GridPulse.Core.Models;

namespace GridPulse.Core.Physics;

/// <summary>
/// Deterministic Merit-Order Economic Dispatch, Blended LCOE &amp; BESS Arbitrage PnL Engine.
/// Exact mathematical parity with TypeScript twin in web/gridpulse-scada/src/engines/gridEngine.ts.
/// </summary>
public sealed class MeritOrderDispatchEngine
{
    private const double SolarLcoeUsd = 24.0;
    private const double WindLcoeUsd = 38.0;
    private const double TieLineCostUsd = 78.0;
    private const double TieLineCarbonIntensity = 0.19;
    private const double ActiveTradingDaysPerYear = 340.0;

    public MeritOrderDispatchResult Evaluate(MeritOrderDispatchRequest? request = null)
    {
        var req = request ?? new MeritOrderDispatchRequest();
        double demandMw = Math.Max(0.0, req.DemandMw);
        double bessLcos = Math.Clamp(req.BessLcosUsd, 25.0, 220.0);
        double gasCost = Math.Clamp(req.GasMarginalCostUsd, 40.0, 320.0);

        var rawUnits = new (string Id, string Label, double AvailMw, double MarginalCostUsd, double CarbonIntensity, bool IsRenewable)[]
        {
            ("SOLAR_PV", "Utility Solar PV (BUS2)", Math.Max(0.0, req.SolarAvailMw), SolarLcoeUsd, 0.0, true),
            ("OFFSHORE_WIND", "Offshore Wind Park (BUS3)", Math.Max(0.0, req.WindAvailMw), WindLcoeUsd, 0.0, true),
            ("MEGAPACK_BESS", "Megapack BESS LCOS (BUS4)", Math.Max(0.0, req.BessAvailMw), bessLcos, 0.0, false),
            ("TIELINE_IMPORT", "345kV North Tie-Line (L1)", Math.Max(0.0, req.TieLineAvailMw), TieLineCostUsd, TieLineCarbonIntensity, false),
            ("GAS_PEAKER_OCGT", "OCGT Gas Peaker (BUS1)", Math.Max(0.0, req.GasPeakerAvailMw), gasCost, GridConstants.GasCarbonIntensityTonnesPerMwh, false),
        };

        var ordered = rawUnits
            .Select((u, idx) => (Unit: u, OriginalIndex: idx))
            .OrderBy(x => x.Unit.MarginalCostUsd)
            .ThenBy(x => x.OriginalIndex)
            .Select(x => x.Unit)
            .ToArray();

        double remaining = demandMw;
        double servedMw = 0.0;
        double renewableMw = 0.0;
        double totalHourlyCostUsd = 0.0;
        double hourlyCarbonTonnes = 0.0;
        double clearingPriceUsd = 0.0;

        var stack = new List<MeritOrderUnitDispatch>(ordered.Length);
        foreach (var unit in ordered)
        {
            double dispatched = Math.Min(remaining, unit.AvailMw);
            remaining -= dispatched;
            servedMw += dispatched;
            if (unit.IsRenewable) renewableMw += dispatched;

            double unitCost = dispatched * unit.MarginalCostUsd;
            totalHourlyCostUsd += unitCost;
            hourlyCarbonTonnes += dispatched * unit.CarbonIntensity;

            bool isMarginal = dispatched > 1e-6;
            if (isMarginal)
            {
                clearingPriceUsd = unit.MarginalCostUsd;
            }

            stack.Add(new MeritOrderUnitDispatch(
                UnitId: unit.Id,
                Label: unit.Label,
                AvailableMw: Round1(unit.AvailMw),
                DispatchedMw: Round1(dispatched),
                MarginalCostUsdPerMwh: Round2(unit.MarginalCostUsd),
                HourlyCostUsd: Round2(unitCost),
                CarbonTonnes: Round2(dispatched * unit.CarbonIntensity),
                UtilizationPct: unit.AvailMw > 1e-6 ? Round1((dispatched / unit.AvailMw) * 100.0) : 0.0
            ));
        }

        double blendedLcoe = servedMw > 1e-6 ? totalHourlyCostUsd / servedMw : 0.0;
        double renewableShare = servedMw > 1e-6 ? (renewableMw / servedMw) * 100.0 : 0.0;
        double dailyProfit = Math.Max(0.0, req.DailyArbitrageProfitUsd);
        double annualizedPnl = dailyProfit * ActiveTradingDaysPerYear;
        double capexUsd = Math.Max(1.0, req.BessCapexMillionUsd) * 1_000_000.0;
        double paybackYears = annualizedPnl > 1.0 ? capexUsd / annualizedPnl : 99.9;

        return new MeritOrderDispatchResult(
            DemandMw: Round1(demandMw),
            ServedDemandMw: Round1(servedMw),
            UnservedDemandMw: Round1(Math.Max(0.0, demandMw - servedMw)),
            ClearingPriceUsdPerMwh: Round2(clearingPriceUsd),
            BlendedLcoeUsdPerMwh: Round2(blendedLcoe),
            RenewableSharePct: Round1(renewableShare),
            TotalHourlyCostUsd: Round2(totalHourlyCostUsd),
            HourlyCarbonTonnes: Round2(hourlyCarbonTonnes),
            AnnualizedArbitragePnlUsd: Round2(annualizedPnl),
            SimplePaybackYears: Round2(paybackYears),
            Stack: stack
        );
    }

    private static double Round1(double v) => Math.Round(v, 1, MidpointRounding.AwayFromZero);
    private static double Round2(double v) => Math.Round(v, 2, MidpointRounding.AwayFromZero);
}
