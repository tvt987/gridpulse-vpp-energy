using GridPulse.Core.Models;
using GridPulse.Core.Physics;

namespace GridPulse.Tests;

public sealed class V2gBlackStartTests
{
    private readonly V2gBlackStartEngine _engine = new();

    [Fact]
    public void NominalV2gFleetAndGfmBess_Completes4StageBlackStartIn180s()
    {
        var result = _engine.Simulate(new V2gBlackStartRequest(
            ConnectedEvCount: 18000,
            ChargerPowerKw: 11.0,
            FleetInitialSocPct: 78.0,
            CommuterSocFloorPct: 60.0,
            GridFormingBessMw: 280.0,
            GridFormingBessSocPct: 74.0,
            CriticalLoadMw: 180.0,
            FullMicrogridLoadMw: 620.0
        ));

        Assert.Equal(BlackStartOverallStatus.RESTORED_NOMINAL, result.RestorationStatus);
        Assert.Equal(180.0, result.TotalRestorationTimeSec);
        Assert.Equal(100.0, result.RestoredLoadPct);
        Assert.True(result.SyncCheckPassed);
        Assert.True(result.Ieee1547BlackStartCompliant);
        Assert.Equal(4, result.Stages.Count);
        Assert.All(result.Stages, s => Assert.Equal(BlackStartStageStatus.PASSED, s.Status));
        Assert.True(result.V2gFleet.DispatchableV2gPowerMw > 45.0);
        Assert.True(result.V2gFleet.PostDispatchSocPct >= 60.0);
        Assert.False(result.V2gFleet.SocFloorViolated);
    }

    [Fact]
    public void CommuterSocFloorGuard_AlwaysEnforcesAtLeast60Percent()
    {
        var result = _engine.Simulate(new V2gBlackStartRequest(
            ConnectedEvCount: 25000,
            FleetInitialSocPct: 80.0,
            CommuterSocFloorPct: 35.0, // Below regulatory commuter departure floor
            DispatchDurationHours: 6.0
        ));

        Assert.Equal(GridConstants.MinCommuterSocFloorPct, result.V2gFleet.EnforcedSocFloorPct);
        Assert.True(result.V2gFleet.PostDispatchSocPct >= GridConstants.MinCommuterSocFloorPct);
        Assert.False(result.V2gFleet.SocFloorViolated);
    }

    [Fact]
    public void EvFleetBelowCommuterFloor_DispatchesZeroAndActivatesGuard()
    {
        var result = _engine.Simulate(new V2gBlackStartRequest(
            ConnectedEvCount: 20000,
            FleetInitialSocPct: 55.0,
            CommuterSocFloorPct: 60.0
        ));

        Assert.Equal(0.0, result.V2gFleet.DispatchableV2gPowerMw);
        Assert.Equal(0.0, result.V2gFleet.DispatchedEnergyMwh);
        Assert.Equal(0.0, result.V2gFleet.OwnerDailyPayoutUsd);
        Assert.True(result.V2gFleet.SocFloorGuardActive);
        Assert.False(result.V2gFleet.SocFloorViolated);
        Assert.Equal(55.0, result.V2gFleet.PostDispatchSocPct);
    }

    [Fact]
    public void LongDurationV2gDispatch_EnergyLimitsPowerToPreserveSocFloor()
    {
        var result = _engine.Simulate(new V2gBlackStartRequest(
            ConnectedEvCount: 30000,
            ChargerPowerKw: 22.0,
            AvgBatteryKwh: 65.0,
            FleetInitialSocPct: 72.0,
            CommuterSocFloorPct: 65.0,
            DispatchDurationHours: 5.0
        ));

        Assert.True(result.V2gFleet.SocFloorGuardActive);
        Assert.True(result.V2gFleet.DispatchableV2gPowerMw < result.V2gFleet.InverterPowerCeilingMw);
        Assert.True(result.V2gFleet.PostDispatchSocPct >= 65.0);
        Assert.False(result.V2gFleet.SocFloorViolated);
    }

    [Fact]
    public void EvFleetScaling_2000To50000Chargers_ScalesPowerAndRevenueMonotonically()
    {
        var small = _engine.Simulate(new V2gBlackStartRequest(ConnectedEvCount: 2000));
        var mid = _engine.Simulate(new V2gBlackStartRequest(ConnectedEvCount: 20000));
        var mega = _engine.Simulate(new V2gBlackStartRequest(ConnectedEvCount: 50000));

        Assert.Equal(2000, small.V2gFleet.ConnectedEvCount);
        Assert.Equal(50000, mega.V2gFleet.ConnectedEvCount);
        Assert.True(small.V2gFleet.DispatchableV2gPowerMw < mid.V2gFleet.DispatchableV2gPowerMw);
        Assert.True(mid.V2gFleet.DispatchableV2gPowerMw < mega.V2gFleet.DispatchableV2gPowerMw);
        Assert.True(mega.V2gFleet.TotalFleetDailyRevenueUsd > small.V2gFleet.TotalFleetDailyRevenueUsd * 20.0);
        Assert.Equal(small.V2gFleet.OwnerDailyPayoutUsd, mega.V2gFleet.OwnerDailyPayoutUsd, 1);
    }

    [Fact]
    public void V2gPeakShavingEconomics_SplitsRevenue78_22AndCalculatesCo2Avoided()
    {
        var result = _engine.Simulate(new V2gBlackStartRequest(
            ConnectedEvCount: 24000,
            PeakTariffUsdPerMwh: 260.0,
            OffPeakChargeUsdPerMwh: 45.0
        ));

        double totalOwnerPool = result.V2gFleet.TotalFleetDailyRevenueUsd * GridConstants.V2gOwnerRevenueShare;
        double expectedMargin = result.V2gFleet.TotalFleetDailyRevenueUsd * (1.0 - GridConstants.V2gOwnerRevenueShare);

        Assert.True(result.V2gFleet.OwnerDailyPayoutUsd > 1.0);
        Assert.True(result.V2gFleet.OwnerMonthlyPayoutUsd > 22.0);
        Assert.Equal(Math.Round(expectedMargin, 2), result.V2gFleet.AggregatorDailyMarginUsd, 1);
        Assert.Equal(Math.Round(totalOwnerPool / result.V2gFleet.EnrolledEvCount, 2), result.V2gFleet.OwnerDailyPayoutUsd, 1);
        Assert.True(result.V2gFleet.Co2AvoidedTonnes > 50.0);
    }

    [Fact]
    public void CompressedTariffSpread_BelowDegradationCost_NeverProducesNegativePayout()
    {
        var result = _engine.Simulate(new V2gBlackStartRequest(
            PeakTariffUsdPerMwh: 60.0,
            OffPeakChargeUsdPerMwh: 55.0
        ));

        Assert.Equal(0.0, result.V2gFleet.NetArbitrageSpreadUsdPerMwh);
        Assert.Equal(0.0, result.V2gFleet.TotalFleetDailyRevenueUsd);
        Assert.Equal(0.0, result.V2gFleet.OwnerDailyPayoutUsd);
    }

    [Fact]
    public void LowGfmBessSocBelow25Pct_AbortsStage2SoftStartEnergization()
    {
        var result = _engine.Simulate(new V2gBlackStartRequest(
            GridFormingBessSocPct: 18.0,
            GridFormingBessMw: 300.0,
            CriticalLoadMw: 160.0
        ));

        Assert.Equal(BlackStartOverallStatus.BLACKSTART_ABORTED, result.RestorationStatus);
        Assert.Equal(BlackStartStageStatus.ABORTED, result.Stages[1].Status);
        Assert.Equal(BlackStartStageStatus.ABORTED, result.Stages[2].Status);
        Assert.Equal(BlackStartStageStatus.ABORTED, result.Stages[3].Status);
        Assert.False(result.Ieee1547BlackStartCompliant);
        Assert.Equal(0.0, result.RestoredLoadPct);
    }

    [Fact]
    public void InsufficientGfmBessPowerForCriticalInrushMargin_AbortsStage2()
    {
        var result = _engine.Simulate(new V2gBlackStartRequest(
            GridFormingBessMw: 150.0,
            GridFormingBessSocPct: 80.0,
            CriticalLoadMw: 160.0 // Exceeds 150 / 1.10 headroom
        ));

        Assert.Equal(BlackStartOverallStatus.BLACKSTART_ABORTED, result.RestorationStatus);
        Assert.Equal(BlackStartStageStatus.ABORTED, result.Stages[1].Status);
        Assert.Contains("inrush margin", result.Stages[1].InterlockSummary, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void InjectedStage3SyncFault_BlocksSyncRelayAndHoldsCriticalIsland()
    {
        var result = _engine.Simulate(new V2gBlackStartRequest(
            ConnectedEvCount: 20000,
            GridFormingBessMw: 280.0,
            CriticalLoadMw: 180.0,
            FullMicrogridLoadMw: 620.0,
            BlackStartFaultInjected: true
        ));

        Assert.Equal(BlackStartOverallStatus.PARTIAL_ISLAND_HOLD, result.RestorationStatus);
        Assert.Equal(BlackStartStageStatus.PASSED, result.Stages[1].Status);
        Assert.Equal(BlackStartStageStatus.DEGRADED, result.Stages[2].Status);
        Assert.Equal(BlackStartStageStatus.ABORTED, result.Stages[3].Status);
        Assert.False(result.SyncCheckPassed);
        Assert.True(result.MaxSyncPhaseErrorDeg > GridConstants.MaxSyncCheckPhaseErrorDeg);
        Assert.True(result.PeakTransformerInrushPu > GridConstants.MaxSafeTransformerInrushPu);
        Assert.False(result.Ieee1547BlackStartCompliant);
    }

    [Fact]
    public void ExpandingEvV2gFleet_UpgradesPartialIslandHoldToFullNominalRestoration()
    {
        var smallFleet = _engine.Simulate(new V2gBlackStartRequest(
            ConnectedEvCount: 2000,
            GridFormingBessMw: 240.0,
            CriticalLoadMw: 160.0,
            FullMicrogridLoadMw: 620.0
        ));

        var largeFleet = _engine.Simulate(new V2gBlackStartRequest(
            ConnectedEvCount: 45000,
            GridFormingBessMw: 240.0,
            CriticalLoadMw: 160.0,
            FullMicrogridLoadMw: 620.0
        ));

        Assert.Equal(BlackStartOverallStatus.PARTIAL_ISLAND_HOLD, smallFleet.RestorationStatus);
        Assert.Equal(BlackStartOverallStatus.RESTORED_NOMINAL, largeFleet.RestorationStatus);
        Assert.True(largeFleet.RestoredLoadPct > smallFleet.RestoredLoadPct);
        Assert.True(largeFleet.Ieee1547BlackStartCompliant);
    }

    [Fact]
    public void BlackStartTimeline_Emits37DeterministicPointsAcrossAllFourStages()
    {
        var req = new V2gBlackStartRequest(ConnectedEvCount: 22000);
        var a = _engine.Simulate(req);
        var b = _engine.Simulate(req);

        Assert.Equal(37, a.Timeline.Count);
        Assert.Equal(0.0, a.Timeline[0].TimeSec);
        Assert.Equal(180.0, a.Timeline[^1].TimeSec);
        Assert.Equal(BlackStartStageCode.ISLANDING, a.Timeline[0].StageCode);
        Assert.Equal(BlackStartStageCode.FULL_LOAD_PICKUP, a.Timeline[^1].StageCode);
        Assert.Equal(a.V2gFleet.TotalFleetDailyRevenueUsd, b.V2gFleet.TotalFleetDailyRevenueUsd);
        Assert.Equal(a.Timeline[^1].RestoredLoadMw, b.Timeline[^1].RestoredLoadMw);
    }
}
