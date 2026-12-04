using GridPulse.Core.Models;
using GridPulse.Core.Physics;

namespace GridPulse.Tests;

public sealed class NodalLmpTests
{
    private readonly NodalLmpEngine _engine = new();

    [Fact]
    public void ExactLmpAdditiveDecomposition_HoldsAcrossAll5Buses()
    {
        var result = _engine.Analyze(new NodalLmpRequest());

        Assert.Equal(5, result.Buses.Count);
        Assert.Equal(4, result.Constraints.Count);
        Assert.All(result.Buses, bus =>
        {
            double expected = Math.Round(bus.EnergyComponentUsd + bus.CongestionComponentUsd + bus.LossComponentUsd, 2);
            Assert.Equal(expected, bus.TotalLmpUsdPerMwh, 2);
        });
    }

    [Fact]
    public void ReferenceSlackBus_HasZeroCongestionAndZeroLossComponent()
    {
        var result = _engine.Analyze(new NodalLmpRequest());
        var slack = Assert.Single(result.Buses, b => b.BusId == "BUS1_SUBSTATION");

        Assert.Equal(0.0, slack.CongestionComponentUsd);
        Assert.Equal(0.0, slack.LossComponentUsd);
        Assert.Equal(result.SystemEnergyPriceUsd, slack.TotalLmpUsdPerMwh);
    }

    [Fact]
    public void DefaultSitingWithTrappedSolar_TriggersNegativeLmpAndCurtailment()
    {
        var result = _engine.Analyze(new NodalLmpRequest(
            SolarInjectionMw: 310.0,
            SolarFeederLimitMw: 190.0,
            BessSitingBus: BessSitingBus.BUS4_BESS_DEFAULT
        ));

        Assert.True(result.NegativePriceDetected);
        Assert.True(result.SolarBusLmpUsd <= GridConstants.NegativeLmpCurtailmentFloorUsd);
        Assert.Equal(120.0, result.TotalCurtailmentMw, 1);
        Assert.True(result.BindingConstraintCount >= 1);
        var l2 = Assert.Single(result.Constraints, c => c.LineId == "L2_SOLAR_FEEDER");
        Assert.True(l2.IsBinding);
        Assert.True(l2.ShadowPriceUsdPerMwh > 90.0);
    }

    [Fact]
    public void RelocatingBessToCongestedSolarBus_EliminatesCurtailmentAndRecoversPositiveLmp()
    {
        var baseline = _engine.Analyze(new NodalLmpRequest(
            SolarInjectionMw: 310.0,
            SolarFeederLimitMw: 190.0,
            BessDispatchMw: 140.0,
            BessSitingBus: BessSitingBus.BUS4_BESS_DEFAULT
        ));
        var relocated = _engine.Analyze(new NodalLmpRequest(
            SolarInjectionMw: 310.0,
            SolarFeederLimitMw: 190.0,
            BessDispatchMw: 140.0,
            BessSitingBus: BessSitingBus.BUS2_SOLAR_CONGESTED
        ));

        Assert.True(baseline.NegativePriceDetected);
        Assert.Equal(120.0, baseline.TotalCurtailmentMw, 1);

        Assert.False(relocated.NegativePriceDetected);
        Assert.Equal(0.0, relocated.TotalCurtailmentMw);
        Assert.Equal(120.0, relocated.CurtailmentRecoveredMw, 1);
        Assert.True(relocated.SolarBusLmpUsd > 70.0);
        Assert.True(relocated.MaxNodalSpreadUsd < baseline.MaxNodalSpreadUsd - 80.0);
        Assert.True(relocated.AnnualizedCurtailmentSavingsUsd > 10_000_000.0);
    }

    [Fact]
    public void PartialBessCapacityAtSolarBus_RecoversProportionalCurtailment()
    {
        var result = _engine.Analyze(new NodalLmpRequest(
            SolarInjectionMw: 310.0,
            SolarFeederLimitMw: 190.0,
            BessDispatchMw: 50.0,
            BessSitingBus: BessSitingBus.BUS2_SOLAR_CONGESTED
        ));

        Assert.Equal(70.0, result.TotalCurtailmentMw, 1);
        Assert.Equal(50.0, result.CurtailmentRecoveredMw, 1);
        Assert.True(result.NegativePriceDetected);
    }

    [Fact]
    public void MarginalLossFactors_AreNegativeAtExportBusesAndPositiveAtDistantAiLoadBus()
    {
        var result = _engine.Analyze(new NodalLmpRequest(
            SolarInjectionMw: 180.0,
            SolarFeederLimitMw: 240.0,
            AiDataCenterLoadMw: 240.0,
            AiFeederLimitMw: 460.0
        ));

        var solar = Assert.Single(result.Buses, b => b.BusId == "BUS2_SOLAR");
        var wind = Assert.Single(result.Buses, b => b.BusId == "BUS3_WIND");
        var ai = Assert.Single(result.Buses, b => b.BusId == "BUS5_AI_CAMPUS");

        Assert.True(solar.LossComponentUsd < 0.0);
        Assert.True(wind.LossComponentUsd < 0.0);
        Assert.True(ai.LossComponentUsd > 0.0);
        Assert.True(ai.TotalLmpUsdPerMwh > solar.TotalLmpUsdPerMwh);
    }

    [Fact]
    public void BindingAiFeederConstraint_RaisesAiCampusLmpWithPositiveShadowPrice()
    {
        var result = _engine.Analyze(new NodalLmpRequest(
            AiDataCenterLoadMw: 360.0,
            MetroBaseLoadMw: 540.0,
            AiFeederLimitMw: 380.0,
            BessDispatchMw: 100.0,
            BessSitingBus: BessSitingBus.BUS4_BESS_DEFAULT
        ));

        var l5 = Assert.Single(result.Constraints, c => c.LineId == "L5_AI_MAIN");
        var aiBus = Assert.Single(result.Buses, b => b.BusId == "BUS5_AI_CAMPUS");

        Assert.True(l5.IsBinding);
        Assert.True(l5.ShadowPriceUsdPerMwh > 40.0);
        Assert.Equal(NodalBusStatus.CONGESTED_HIGH, aiBus.Status);
        Assert.True(aiBus.TotalLmpUsdPerMwh > result.SystemEnergyPriceUsd + 40.0);
    }

    [Fact]
    public void SitingBessAtAiCampus_RelievesAiFeederCongestionAndDropsAiLmp()
    {
        var defaultSiting = _engine.Analyze(new NodalLmpRequest(
            AiDataCenterLoadMw: 320.0,
            MetroBaseLoadMw: 520.0,
            AiFeederLimitMw: 420.0,
            BessDispatchMw: 140.0,
            BessSitingBus: BessSitingBus.BUS4_BESS_DEFAULT
        ));
        var aiSiting = _engine.Analyze(new NodalLmpRequest(
            AiDataCenterLoadMw: 320.0,
            MetroBaseLoadMw: 520.0,
            AiFeederLimitMw: 420.0,
            BessDispatchMw: 140.0,
            BessSitingBus: BessSitingBus.BUS5_AI_CAMPUS
        ));

        var l5After = Assert.Single(aiSiting.Constraints, c => c.LineId == "L5_AI_MAIN");
        Assert.False(l5After.IsBinding);
        Assert.True(aiSiting.AiCampusLmpUsd < defaultSiting.AiCampusLmpUsd - 25.0);
    }

    [Fact]
    public void UncongestedGrid_ClearsWithZeroCurtailmentZeroShadowPricesAndPositiveLmp()
    {
        var result = _engine.Analyze(new NodalLmpRequest(
            SolarInjectionMw: 160.0,
            OffshoreWindMw: 200.0,
            SolarFeederLimitMw: 280.0,
            AiDataCenterLoadMw: 180.0,
            AiFeederLimitMw: 500.0
        ));

        Assert.False(result.NegativePriceDetected);
        Assert.Equal(0.0, result.TotalCurtailmentMw);
        Assert.Equal(0, result.BindingConstraintCount);
        Assert.Equal(0.0, result.HourlyCongestionRentUsd);
        Assert.All(result.Buses, b => Assert.True(b.TotalLmpUsdPerMwh > 40.0));
    }

    [Fact]
    public void OffshoreWindExceedingSubseaCableLimit_TriggersWindCurtailmentAndNegativeLmp()
    {
        var result = _engine.Analyze(new NodalLmpRequest(
            OffshoreWindMw: 390.0, // Exceeds 320 MW L3 subsea cable limit
            SolarInjectionMw: 150.0,
            SolarFeederLimitMw: 250.0
        ));

        var l3 = Assert.Single(result.Constraints, c => c.LineId == "L3_WIND_CABLE");
        var windBus = Assert.Single(result.Buses, b => b.BusId == "BUS3_WIND");

        Assert.True(l3.IsBinding);
        Assert.Equal(70.0, windBus.CurtailmentMw, 1);
        Assert.True(windBus.TotalLmpUsdPerMwh < 0.0);
        Assert.Equal(NodalBusStatus.NEGATIVE_CURTAILED, windBus.Status);
    }

    [Fact]
    public void HigherGasPeakerMarginalCost_RaisesSystemEnergyLmpMonotonically()
    {
        var lowGas = _engine.Analyze(new NodalLmpRequest(GasPeakerMarginalCostUsd: 65.0));
        var highGas = _engine.Analyze(new NodalLmpRequest(GasPeakerMarginalCostUsd: 145.0));

        Assert.True(highGas.SystemEnergyPriceUsd > lowGas.SystemEnergyPriceUsd + 50.0);
        Assert.True(highGas.AiCampusLmpUsd > lowGas.AiCampusLmpUsd + 50.0);
    }

    [Fact]
    public void CongestionRent_IncreasesWhenSolarFeederLimitTightens()
    {
        var relaxed = _engine.Analyze(new NodalLmpRequest(SolarInjectionMw: 310.0, SolarFeederLimitMw: 320.0));
        var tight = _engine.Analyze(new NodalLmpRequest(SolarInjectionMw: 310.0, SolarFeederLimitMw: 170.0));

        Assert.True(tight.HourlyCongestionRentUsd > relaxed.HourlyCongestionRentUsd + 10000.0);
    }

    [Fact]
    public void ComparisonSummaries_AlwaysProvideBaselineVsRelocatedSolarBenchmark()
    {
        var result = _engine.Analyze(new NodalLmpRequest(BessSitingBus: BessSitingBus.BUS4_BESS_DEFAULT));

        Assert.Equal(BessSitingBus.BUS4_BESS_DEFAULT, result.BaselineDefaultSiting.SitingBus);
        Assert.Equal(BessSitingBus.BUS2_SOLAR_CONGESTED, result.RelocatedSolarSiting.SitingBus);
        Assert.True(result.BaselineDefaultSiting.CurtailedRenewableMw > result.RelocatedSolarSiting.CurtailedRenewableMw);
        Assert.True(result.RelocatedSolarSiting.SolarBusLmpUsd > result.BaselineDefaultSiting.SolarBusLmpUsd);
    }

    [Fact]
    public void NodalLmpAnalysis_Is100PercentDeterministic()
    {
        var req = new NodalLmpRequest(SolarInjectionMw: 330.0, BessDispatchMw: 120.0, BessSitingBus: BessSitingBus.BUS2_SOLAR_CONGESTED);
        var a = _engine.Analyze(req);
        var b = _engine.Analyze(req);

        Assert.Equal(a.SolarBusLmpUsd, b.SolarBusLmpUsd);
        Assert.Equal(a.AiCampusLmpUsd, b.AiCampusLmpUsd);
        Assert.Equal(a.MaxNodalSpreadUsd, b.MaxNodalSpreadUsd);
        Assert.Equal(a.AnnualizedCurtailmentSavingsUsd, b.AnnualizedCurtailmentSavingsUsd);
    }
}
