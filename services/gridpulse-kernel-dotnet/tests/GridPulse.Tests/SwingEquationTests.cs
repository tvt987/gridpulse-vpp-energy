using GridPulse.Core.Models;
using GridPulse.Core.Physics;

namespace GridPulse.Tests;

public sealed class SwingEquationTests
{
    private readonly SwingEquationEngine _engine = new();

    [Fact]
    public void BalancedMicrogrid_WithNoDisturbance_HoldsNominal50Hz()
    {
        var req = new SwingSimulationRequest(
            DisturbanceType: DisturbanceType.NONE,
            DisturbanceMagnitudeMw: 0.0
        );

        var result = _engine.Simulate(req);

        Assert.Equal(GridStabilityStatus.NOMINAL, result.Status);
        Assert.InRange(result.NadirFrequencyHz, 49.999, 50.001);
        Assert.InRange(result.ZenithFrequencyHz, 49.999, 50.001);
        Assert.InRange(result.MaxAbsRocofHzPerSec, 0.0, 0.001);
        Assert.False(result.UflsTriggered);
        Assert.False(result.OverFreqTriggered);
        Assert.True(result.Ieee1547Compliant);
    }

    [Fact]
    public void AiDataCenter350MwSurge_WithoutBess_TriggersUflsBlackout()
    {
        var req = new SwingSimulationRequest(
            BessFcrEnabled: false,
            EvV2gEnabled: false,
            DisturbanceType: DisturbanceType.AI_LOAD_SURGE,
            DisturbanceMagnitudeMw: 350.0
        );

        var result = _engine.Simulate(req);

        Assert.True(result.UflsTriggered);
        Assert.Equal(GridStabilityStatus.UFLS_TRIP, result.Status);
        Assert.True(result.NadirFrequencyHz < GridConstants.UflsTripHz);
        Assert.NotNull(result.TripTimeSec);
        Assert.True(result.UflsLoadShedMw > 0.0);
        Assert.False(result.Ieee1547Compliant);
    }

    [Fact]
    public void AiDataCenter350MwSurge_WithBessSyntheticInertia_PreventsUflsTrip()
    {
        var req = new SwingSimulationRequest(
            BessFcrEnabled: true,
            EvV2gEnabled: true,
            BessPowerRatingMw: 300.0,
            BessInitialSocPct: 72.0,
            DisturbanceType: DisturbanceType.AI_LOAD_SURGE,
            DisturbanceMagnitudeMw: 350.0
        );

        var result = _engine.Simulate(req);

        Assert.False(result.UflsTriggered);
        Assert.False(result.OverFreqTriggered);
        Assert.True(result.NadirFrequencyHz > GridConstants.UflsTripHz);
        Assert.Equal(GridStabilityStatus.STABILIZED_FCR, result.Status);
        Assert.True(result.PeakBessDispatchMw > 180.0);
        Assert.True(result.BessResponseTimeMs > 0.0 && result.BessResponseTimeMs < GridConstants.MaxSyntheticInertiaResponseMs);
    }

    [Fact]
    public void N1TieLineTrip_WithoutBess_TriggersUfls_WhileWithBessStabilizes()
    {
        var baseReq = new SwingSimulationRequest(
            TieLineImportMw: 260.0,
            BaseLoadMw: 790.0,
            AiDataCenterBaseMw: 150.0,
            DisturbanceType: DisturbanceType.N1_TIELINE_TRIP,
            DisturbanceMagnitudeMw: 260.0
        );

        var withoutBess = _engine.Simulate(baseReq with { BessFcrEnabled = false, EvV2gEnabled = false });
        var withBess = _engine.Simulate(baseReq with { BessFcrEnabled = true, EvV2gEnabled = true });

        Assert.True(withoutBess.UflsTriggered);
        Assert.False(withBess.UflsTriggered);
        Assert.True(withBess.NadirFrequencyHz > withoutBess.NadirFrequencyHz + 0.35);
        Assert.True(withBess.MaxAbsRocofHzPerSec < withoutBess.MaxAbsRocofHzPerSec);
    }

    [Fact]
    public void OverFrequencyLoadRejection_WithoutBess_TriggersOverFreqTrip()
    {
        var req = new SwingSimulationRequest(
            BessFcrEnabled: false,
            EvV2gEnabled: false,
            DisturbanceType: DisturbanceType.LOAD_REJECTION,
            DisturbanceMagnitudeMw: 320.0
        );

        var result = _engine.Simulate(req);

        Assert.True(result.OverFreqTriggered);
        Assert.Equal(GridStabilityStatus.OVER_FREQ_TRIP, result.Status);
        Assert.True(result.ZenithFrequencyHz > GridConstants.OverFreqTripHz);
    }

    [Fact]
    public void OverFrequencyLoadRejection_WithBessChargingAbsorption_PreventsTrip()
    {
        var req = new SwingSimulationRequest(
            BessFcrEnabled: true,
            EvV2gEnabled: true,
            BessInitialSocPct: 50.0,
            DisturbanceType: DisturbanceType.LOAD_REJECTION,
            DisturbanceMagnitudeMw: 300.0
        );

        var result = _engine.Simulate(req);

        Assert.False(result.OverFreqTriggered);
        Assert.True(result.ZenithFrequencyHz < GridConstants.OverFreqTripHz);
        Assert.True(result.PeakBessDispatchMw < -100.0); // Negative = charging absorption
        Assert.True(result.FinalBessSocPct > result.InitialBessSocPct);
    }

    [Fact]
    public void BessSocNeverDropsBelow10PercentMinimumBound()
    {
        var req = new SwingSimulationRequest(
            BessFcrEnabled: true,
            BessCapacityMwh: 5.0, // Intentionally tiny battery to hit lower bound fast
            BessPowerRatingMw: 300.0,
            BessInitialSocPct: 10.2,
            DisturbanceType: DisturbanceType.AI_LOAD_SURGE,
            DisturbanceMagnitudeMw: 300.0,
            DurationSec: 30.0
        );

        var result = _engine.Simulate(req);

        Assert.True(result.MinBessSocPct >= GridConstants.MinSocPct);
        Assert.True(result.FinalBessSocPct >= GridConstants.MinSocPct);
        Assert.All(result.Series, pt => Assert.InRange(pt.BessSocPct, GridConstants.MinSocPct, GridConstants.MaxSocPct));
    }

    [Fact]
    public void BessSocNeverExceeds95PercentMaximumBound()
    {
        var req = new SwingSimulationRequest(
            BessFcrEnabled: true,
            BessCapacityMwh: 5.0, // Tiny battery hits upper bound fast
            BessPowerRatingMw: 300.0,
            BessInitialSocPct: 94.8,
            DisturbanceType: DisturbanceType.LOAD_REJECTION,
            DisturbanceMagnitudeMw: 280.0,
            DurationSec: 30.0
        );

        var result = _engine.Simulate(req);

        Assert.True(result.MaxBessSocPct <= GridConstants.MaxSocPct);
        Assert.True(result.FinalBessSocPct <= GridConstants.MaxSocPct);
        Assert.All(result.Series, pt => Assert.InRange(pt.BessSocPct, GridConstants.MinSocPct, GridConstants.MaxSocPct));
    }

    [Fact]
    public void DepletedBessAt10Percent_CannotDischargeIntoUnderFrequencyEvent()
    {
        var req = new SwingSimulationRequest(
            BessFcrEnabled: true,
            BessInitialSocPct: 10.0,
            EvV2gEnabled: false,
            DisturbanceType: DisturbanceType.AI_LOAD_SURGE,
            DisturbanceMagnitudeMw: 320.0
        );

        var result = _engine.Simulate(req);

        Assert.True(result.PeakBessDispatchMw <= 0.01);
        Assert.True(result.UflsTriggered);
    }

    [Fact]
    public void SolarCloudFrontRamp_ProducesSmootherRocofThanInstantTieLineTrip()
    {
        var cloud = _engine.Simulate(new SwingSimulationRequest(
            BessFcrEnabled: true,
            DisturbanceType: DisturbanceType.SOLAR_CLOUD_FRONT,
            DisturbanceMagnitudeMw: 200.0
        ));

        var trip = _engine.Simulate(new SwingSimulationRequest(
            BessFcrEnabled: true,
            DisturbanceType: DisturbanceType.N1_TIELINE_TRIP,
            DisturbanceMagnitudeMw: 200.0
        ));

        Assert.True(cloud.MaxAbsRocofHzPerSec < trip.MaxAbsRocofHzPerSec);
        Assert.False(cloud.UflsTriggered);
    }

    [Fact]
    public void HigherSyntheticInertia_ReducesPeakRocofProportionally()
    {
        var lowH = _engine.Simulate(new SwingSimulationRequest(
            BessFcrEnabled: true,
            BessSyntheticInertiaH: 1.5,
            DisturbanceType: DisturbanceType.N1_TIELINE_TRIP,
            DisturbanceMagnitudeMw: 220.0
        ));

        var highH = _engine.Simulate(new SwingSimulationRequest(
            BessFcrEnabled: true,
            BessSyntheticInertiaH: 6.0,
            DisturbanceType: DisturbanceType.N1_TIELINE_TRIP,
            DisturbanceMagnitudeMw: 220.0
        ));

        Assert.True(highH.MaxAbsRocofHzPerSec < lowH.MaxAbsRocofHzPerSec);
        Assert.True(highH.EffectiveInertiaH > lowH.EffectiveInertiaH);
    }

    [Fact]
    public void SimulationIsDeterministic_AcrossRepeatedInvocations()
    {
        var req = new SwingSimulationRequest(
            DisturbanceType: DisturbanceType.AI_LOAD_SURGE,
            DisturbanceMagnitudeMw: 350.0,
            BessFcrEnabled: true
        );

        var run1 = _engine.Simulate(req);
        var run2 = _engine.Simulate(req);

        Assert.Equal(run1.NadirFrequencyHz, run2.NadirFrequencyHz);
        Assert.Equal(run1.MaxAbsRocofHzPerSec, run2.MaxAbsRocofHzPerSec);
        Assert.Equal(run1.FinalBessSocPct, run2.FinalBessSocPct);
        Assert.Equal(run1.Series.Count, run2.Series.Count);
    }
}
