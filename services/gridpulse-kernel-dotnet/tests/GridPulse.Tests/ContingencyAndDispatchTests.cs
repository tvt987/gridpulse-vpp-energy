using GridPulse.Core.Models;
using GridPulse.Core.Physics;

namespace GridPulse.Tests;

public sealed class ContingencyAndDispatchTests
{
    private readonly SwingEquationEngine _swing = new();
    private readonly ContingencyAnalyzer _contingency;
    private readonly EconomicDispatchOptimizer _optimizer = new();

    public ContingencyAndDispatchTests()
    {
        _contingency = new ContingencyAnalyzer(_swing);
    }

    [Fact]
    public void N1TieLineContingency_MarksTrippedLineZeroFlowAndComparesFcrOutcomes()
    {
        var result = _contingency.Analyze(new ContingencyRequest(
            TrippedLineId: "L1_TIELINE_NORTH",
            TieLineImportMw: 260.0,
            BessFcrEnabled: true
        ));

        var trippedLine = Assert.Single(result.Lines, l => l.LineId == "L1_TIELINE_NORTH");
        Assert.True(trippedLine.IsTripped);
        Assert.Equal(0.0, trippedLine.PostFaultFlowMw);
        Assert.True(result.WithoutBess.UflsTriggered);
        Assert.False(result.WithBess.UflsTriggered);
        Assert.True(result.WithBess.NadirFrequencyHz > result.WithoutBess.NadirFrequencyHz);
        Assert.Contains("stabilized", result.Recommendation, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void N1MainFeederContingency_WithoutBess_OverloadsBackupLines()
    {
        var result = _contingency.Analyze(new ContingencyRequest(
            TrippedLineId: "L5_AI_MAIN",
            BaseLoadMw: 680.0,
            AiDataCenterMw: 320.0,
            BessFcrEnabled: false
        ));

        Assert.True(result.OverloadedLineCount >= 1);
        Assert.True(result.MaxLineLoadingPct > 100.0);
        Assert.Contains("CRITICAL", result.Recommendation);
    }

    [Fact]
    public void Dispatch24h_Returns24HourlyPointsAndStrictlyRespectsSocBounds()
    {
        var result = _optimizer.Optimize(new Dispatch24hRequest());

        Assert.Equal(24, result.Schedule.Count);
        Assert.True(result.MinSocReachedPct >= GridConstants.MinSocPct);
        Assert.True(result.MaxSocReachedPct <= GridConstants.MaxSocPct);
        Assert.All(result.Schedule, h => Assert.InRange(h.BessSocPct, GridConstants.MinSocPct, GridConstants.MaxSocPct));
    }

    [Fact]
    public void Dispatch24h_EnforcesCyclicSocSustainabilityAndEarnsPositiveArbitrageProfit()
    {
        var req = new Dispatch24hRequest(InitialSocPct: 45.0, SolarPeakMw: 340.0, BessPowerMw: 250.0, BessCapacityMwh: 600.0);
        var result = _optimizer.Optimize(req);

        Assert.True(result.FinalSocPct >= req.InitialSocPct);
        Assert.True(result.TotalDailyProfitUsd > 15000.0, $"Expected >$15k daily arbitrage profit, got {result.TotalDailyProfitUsd}");
        Assert.True(result.TotalDischargeRevenueUsd > result.TotalChargeCostUsd);
        Assert.Equal(Math.Round(result.TotalDischargeRevenueUsd - result.TotalChargeCostUsd, 2), result.TotalDailyProfitUsd, 1);
    }

    [Fact]
    public void Dispatch24h_ChargesDuringMiddaySolarBellyAndDischargesDuringEveningPeak()
    {
        var result = _optimizer.Optimize(new Dispatch24hRequest(SolarPeakMw: 360.0));

        double middayChargeMw = result.Schedule
            .Where(h => h.Hour is >= 10 and <= 14 && h.BessPowerMw < 0)
            .Sum(h => -h.BessPowerMw);

        double eveningDischargeMw = result.Schedule
            .Where(h => h.Hour is >= 17 and <= 21 && h.BessPowerMw > 0)
            .Sum(h => h.BessPowerMw);

        Assert.True(middayChargeMw > 100.0, "Expected BESS to absorb midday solar belly energy.");
        Assert.True(eveningDischargeMw > 100.0, "Expected BESS to discharge during evening peak neck.");
    }

    [Fact]
    public void Dispatch24h_ReducesEveningPeakNetLoadAndAvoidsCo2()
    {
        var result = _optimizer.Optimize(new Dispatch24hRequest());

        Assert.True(result.PeakShavingMw > 50.0);
        Assert.True(result.PeakNetLoadAfterBessMw < result.PeakNetLoadBeforeBessMw);
        Assert.True(result.GasPeakerDisplacedMwh > 100.0);
        Assert.True(result.Co2AvoidedTonnes > 40.0);
    }

    [Fact]
    public void Dispatch24h_ZeroPowerBess_ProducesZeroDispatchAndZeroProfit()
    {
        var result = _optimizer.Optimize(new Dispatch24hRequest(BessPowerMw: 0.0));

        Assert.Equal(0.0, result.TotalDailyProfitUsd);
        Assert.Equal(0.0, result.TotalEnergyChargedMwh);
        Assert.Equal(0.0, result.TotalEnergyDischargedMwh);
        Assert.All(result.Schedule, h => Assert.Equal(0.0, h.BessPowerMw));
    }

    [Fact]
    public void Dispatch24h_NeverExceedsRatedBessInverterPowerLimit()
    {
        const double maxMw = 150.0;
        var result = _optimizer.Optimize(new Dispatch24hRequest(BessPowerMw: maxMw, BessCapacityMwh: 600.0));

        Assert.All(result.Schedule, h => Assert.InRange(h.BessPowerMw, -maxMw - 0.5, maxMw + 0.5));
    }
}
