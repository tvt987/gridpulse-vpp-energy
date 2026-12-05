namespace GridPulse.Core.Models;

public static class GridConstants
{
    public const double NominalFrequencyHz = 50.00;
    public const double UflsTripHz = 49.20;
    public const double OverFreqTripHz = 50.80;
    public const double WarningLowHz = 49.50;
    public const double WarningHighHz = 50.50;
    public const double MaxSafeRocofHzPerSec = 1.00;
    public const double MinSocPct = 10.0;
    public const double MaxSocPct = 95.0;
    public const double MaxSyntheticInertiaResponseMs = 140.0;
    public const double GasCarbonIntensityTonnesPerMwh = 0.42;
    public const double BessDischargeEfficiency = 0.94;
    public const double BessChargeEfficiency = 0.94;
    public const int MinEvChargerCount = 2000;
    public const int MaxEvChargerCount = 50000;
    public const double MinCommuterSocFloorPct = 60.0;
    public const double V2gInverterEfficiency = 0.92;
    public const double V2gRoundTripRechargeEfficiency = 0.85;
    public const double V2gBatteryDegradationUsdPerMwh = 18.0;
    public const double V2gOwnerRevenueShare = 0.78;
    public const double MinBlackStartBessSocPct = 25.0;
    public const double MaxSyncCheckPhaseErrorDeg = 5.0;
    public const double MaxSafeTransformerInrushPu = 1.45;
    public const double NegativeLmpCurtailmentFloorUsd = -18.0;
    public const int AnnualCongestedSolarHours = 1400;
}

public enum DisturbanceType
{
    NONE,
    N1_TIELINE_TRIP,
    AI_LOAD_SURGE,
    SOLAR_CLOUD_FRONT,
    LOAD_REJECTION
}

public enum GridStabilityStatus
{
    NOMINAL,
    STABILIZED_FCR,
    FREQUENCY_WARNING,
    UFLS_TRIP,
    OVER_FREQ_TRIP
}

public sealed record SwingSimulationRequest(
    double SolarPvMw = 240.0,
    double OffshoreWindMw = 260.0,
    double GasPeakerMw = 180.0,
    double GasPeakerMaxMw = 300.0,
    double TieLineImportMw = 120.0,
    double BaseLoadMw = 650.0,
    double AiDataCenterBaseMw = 150.0,
    double BessPowerRatingMw = 300.0,
    double BessCapacityMwh = 600.0,
    double BessInitialSocPct = 72.0,
    bool BessFcrEnabled = true,
    double BessSyntheticInertiaH = 4.5,
    double BessResponseTauSec = 0.09,
    double EvV2gCapacityMw = 60.0,
    bool EvV2gEnabled = true,
    double SystemBaseMva = 1000.0,
    double SynchronousInertiaH = 3.6,
    double DampingD = 1.8,
    DisturbanceType DisturbanceType = DisturbanceType.AI_LOAD_SURGE,
    double DisturbanceMagnitudeMw = 350.0,
    double DisturbanceStartSec = 2.0,
    double DurationSec = 20.0,
    double TimeStepSec = 0.05
);

public sealed record SwingTelemetryPoint(
    double TimeSec,
    double FrequencyHz,
    double RocofHzPerSec,
    double MechanicalPowerMw,
    double ElectricalLoadMw,
    double BessOutputMw,
    double EvV2gOutputMw,
    double GasGovernorMw,
    double BessSocPct,
    double EffectiveInertiaH
);

public sealed record SwingSimulationResult(
    GridStabilityStatus Status,
    double NominalFrequencyHz,
    double NadirFrequencyHz,
    double ZenithFrequencyHz,
    double FinalFrequencyHz,
    double MaxAbsRocofHzPerSec,
    bool UflsTriggered,
    bool OverFreqTriggered,
    double? TripTimeSec,
    double UflsLoadShedMw,
    double PeakBessDispatchMw,
    double PeakEvV2gDispatchMw,
    double BessResponseTimeMs,
    double InitialBessSocPct,
    double FinalBessSocPct,
    double MinBessSocPct,
    double MaxBessSocPct,
    double EffectiveInertiaH,
    bool Ieee1547Compliant,
    IReadOnlyList<SwingTelemetryPoint> Series
);

public sealed record TransmissionLineState(
    string LineId,
    string Name,
    string FromBus,
    string ToBus,
    double CapacityMw,
    double PreFaultFlowMw,
    double PostFaultFlowMw,
    double LoadingPct,
    bool IsTripped,
    bool IsOverloaded
);

public sealed record ContingencyRequest(
    string TrippedLineId = "L1_TIELINE_NORTH",
    double SolarPvMw = 240.0,
    double OffshoreWindMw = 260.0,
    double GasPeakerMw = 180.0,
    double TieLineImportMw = 260.0,
    double BaseLoadMw = 650.0,
    double AiDataCenterMw = 290.0,
    double BessPowerRatingMw = 300.0,
    double BessCapacityMwh = 600.0,
    double BessInitialSocPct = 72.0,
    bool BessFcrEnabled = true,
    bool EvV2gEnabled = true
);

public sealed record ContingencyOutcomeSummary(
    GridStabilityStatus Status,
    double NadirFrequencyHz,
    double MaxAbsRocofHzPerSec,
    bool UflsTriggered,
    double PeakBessDispatchMw,
    double BessResponseTimeMs,
    bool Ieee1547Compliant
);

public sealed record ContingencyAnalysisResult(
    string TrippedLineId,
    double PowerDeficitMw,
    double MaxLineLoadingPct,
    int OverloadedLineCount,
    IReadOnlyList<TransmissionLineState> Lines,
    ContingencyOutcomeSummary WithoutBess,
    ContingencyOutcomeSummary WithBess,
    SwingSimulationResult ActiveSimulation,
    string Recommendation
);

public sealed record Dispatch24hRequest(
    double SolarPeakMw = 320.0,
    double WindBaseMw = 180.0,
    double BaseLoadPeakMw = 520.0,
    double AiDataCenterMw = 180.0,
    double BessPowerMw = 250.0,
    double BessCapacityMwh = 600.0,
    double InitialSocPct = 45.0,
    double MinSocPct = GridConstants.MinSocPct,
    double MaxSocPct = GridConstants.MaxSocPct,
    double RoundTripEfficiency = 0.88
);

public sealed record HourlyDispatchPoint(
    int Hour,
    string Label,
    double GrossLoadMw,
    double SolarMw,
    double WindMw,
    double NetLoadBeforeBessMw,
    double NetLoadAfterBessMw,
    double LmpUsdPerMwh,
    double BessPowerMw,
    double BessSocPct,
    double GasPeakerMw,
    double HourlyRevenueUsd,
    double Co2AvoidedTonnes
);

public sealed record Dispatch24hResult(
    double TotalDailyProfitUsd,
    double TotalChargeCostUsd,
    double TotalDischargeRevenueUsd,
    double TotalEnergyChargedMwh,
    double TotalEnergyDischargedMwh,
    double GasPeakerDisplacedMwh,
    double Co2AvoidedTonnes,
    double PeakNetLoadBeforeBessMw,
    double PeakNetLoadAfterBessMw,
    double PeakShavingMw,
    double SolarCurtailmentAvoidedMwh,
    double MinSocReachedPct,
    double MaxSocReachedPct,
    double FinalSocPct,
    IReadOnlyList<HourlyDispatchPoint> Schedule
);

public enum BlackStartStageCode
{
    ISLANDING,
    SOFT_START_ENERGIZATION,
    FEEDER_SYNCHRONIZATION,
    FULL_LOAD_PICKUP
}

public enum BlackStartStageStatus
{
    PASSED,
    DEGRADED,
    ABORTED
}

public enum BlackStartOverallStatus
{
    RESTORED_NOMINAL,
    PARTIAL_ISLAND_HOLD,
    BLACKSTART_ABORTED
}

public sealed record V2gBlackStartRequest(
    int ConnectedEvCount = 18000,
    double ChargerPowerKw = 11.0,
    double AvgBatteryKwh = 75.0,
    double FleetInitialSocPct = 78.0,
    double CommuterSocFloorPct = 60.0,
    double V2gParticipationPct = 72.0,
    double DispatchDurationHours = 3.0,
    double PeakTariffUsdPerMwh = 215.0,
    double OffPeakChargeUsdPerMwh = 48.0,
    double GridFormingBessMw = 280.0,
    double GridFormingBessSocPct = 74.0,
    double CriticalLoadMw = 180.0,
    double FullMicrogridLoadMw = 620.0,
    bool BlackStartFaultInjected = false
);

public sealed record V2gFleetDispatchSummary(
    int ConnectedEvCount,
    int EnrolledEvCount,
    int Iso15118ActiveSessions,
    double EnforcedSocFloorPct,
    double FleetInitialSocPct,
    double PostDispatchSocPct,
    bool SocFloorGuardActive,
    bool SocFloorViolated,
    double InverterPowerCeilingMw,
    double DispatchableV2gPowerMw,
    double DispatchedEnergyMwh,
    double NetArbitrageSpreadUsdPerMwh,
    double TotalFleetDailyRevenueUsd,
    double OwnerDailyPayoutUsd,
    double OwnerMonthlyPayoutUsd,
    double AggregatorDailyMarginUsd,
    double Co2AvoidedTonnes
);

public sealed record BlackStartStageReport(
    int StageIndex,
    BlackStartStageCode Code,
    string Name,
    double StartSec,
    double EndSec,
    double TargetVoltagePu,
    double AchievedVoltagePu,
    double FrequencyHz,
    double PhaseErrorDeg,
    double PeakInrushPu,
    double EnergizedLoadMw,
    double GfmCapacityAvailableMw,
    BlackStartStageStatus Status,
    string InterlockSummary
);

public sealed record BlackStartTimelinePoint(
    double TimeSec,
    BlackStartStageCode StageCode,
    double VoltagePu,
    double FrequencyHz,
    double RestoredLoadMw,
    double BessGfmOutputMw,
    double EvV2gSupportMw,
    double InrushCurrentPu
);

public sealed record V2gBlackStartResult(
    BlackStartOverallStatus RestorationStatus,
    double TotalRestorationTimeSec,
    double RestoredLoadPct,
    double PeakTransformerInrushPu,
    double MaxSyncPhaseErrorDeg,
    bool SyncCheckPassed,
    bool Ieee1547BlackStartCompliant,
    V2gFleetDispatchSummary V2gFleet,
    IReadOnlyList<BlackStartStageReport> Stages,
    IReadOnlyList<BlackStartTimelinePoint> Timeline,
    string ComplianceVerdict
);

public enum BessSitingBus
{
    BUS4_BESS_DEFAULT,
    BUS2_SOLAR_CONGESTED,
    BUS5_AI_CAMPUS
}

public enum NodalBusStatus
{
    NEGATIVE_CURTAILED,
    CONGESTED_HIGH,
    OPTIMAL_RELIEVED,
    NOMINAL
}

public sealed record NodalLmpRequest(
    double SolarInjectionMw = 310.0,
    double OffshoreWindMw = 240.0,
    double GasPeakerMarginalCostUsd = 92.0,
    double AiDataCenterLoadMw = 310.0,
    double MetroBaseLoadMw = 520.0,
    double SolarFeederLimitMw = 190.0,
    double AiFeederLimitMw = 420.0,
    double BessDispatchMw = 140.0,
    BessSitingBus BessSitingBus = BessSitingBus.BUS4_BESS_DEFAULT
);

public sealed record BusLmpNode(
    string BusId,
    string BusName,
    double NetInjectionMw,
    double EnergyComponentUsd,
    double CongestionComponentUsd,
    double LossComponentUsd,
    double TotalLmpUsdPerMwh,
    double CurtailmentMw,
    NodalBusStatus Status
);

public sealed record CorridorConstraint(
    string LineId,
    string CorridorName,
    string FromBus,
    string ToBus,
    double FlowMw,
    double ThermalLimitMw,
    double LoadingPct,
    bool IsBinding,
    double ShadowPriceUsdPerMwh
);

public sealed record NodalLmpComparisonSummary(
    BessSitingBus SitingBus,
    double SolarBusLmpUsd,
    double AiCampusLmpUsd,
    double MaxNodalSpreadUsd,
    double CurtailedRenewableMw,
    double HourlyCongestionRentUsd,
    double HourlyCurtailmentLossUsd
);

public sealed record NodalLmpResult(
    BessSitingBus ActiveSitingBus,
    double SystemEnergyPriceUsd,
    double SolarBusLmpUsd,
    double AiCampusLmpUsd,
    double MaxNodalSpreadUsd,
    double TotalCurtailmentMw,
    double CurtailmentRecoveredMw,
    bool NegativePriceDetected,
    int BindingConstraintCount,
    double HourlyCongestionRentUsd,
    double AnnualizedCurtailmentSavingsUsd,
    IReadOnlyList<BusLmpNode> Buses,
    IReadOnlyList<CorridorConstraint> Constraints,
    NodalLmpComparisonSummary BaselineDefaultSiting,
    NodalLmpComparisonSummary RelocatedSolarSiting,
    string OptimizationVerdict
);

public enum BessThermalStatus
{
    NOMINAL,
    DERATING,
    THERMAL_TRIP
}

public sealed record BessThermalRequest(
    double DispatchPowerMw = 240.0,
    double BessCapacityMwh = 600.0,
    double SocPct = 72.0,
    double AmbientTempC = 28.0,
    double ChillerCoolingKw = 12000.0,
    double EventDurationSec = 120.0
);

public sealed record BessThermalResult(
    double SocPct,
    double CRate,
    double PowerLossMw,
    double HeatGenerationKw,
    double EffectiveCoolingKw,
    double PeakCellTempC,
    double CoolantDeltaTC,
    double DerateFactor,
    double ArrheniusWearMultiplier,
    BessThermalStatus Status
);

public sealed record MeritOrderDispatchRequest(
    double DemandMw = 800.0,
    double SolarAvailMw = 240.0,
    double WindAvailMw = 260.0,
    double BessAvailMw = 250.0,
    double TieLineAvailMw = 180.0,
    double GasPeakerAvailMw = 300.0,
    double GasMarginalCostUsd = 118.0,
    double BessLcosUsd = 64.0,
    double DailyArbitrageProfitUsd = 28500.0,
    double BessCapexMillionUsd = 180.0
);

public sealed record MeritOrderUnitDispatch(
    string UnitId,
    string Label,
    double AvailableMw,
    double DispatchedMw,
    double MarginalCostUsdPerMwh,
    double HourlyCostUsd,
    double CarbonTonnes,
    double UtilizationPct
);

public sealed record MeritOrderDispatchResult(
    double DemandMw,
    double ServedDemandMw,
    double UnservedDemandMw,
    double ClearingPriceUsdPerMwh,
    double BlendedLcoeUsdPerMwh,
    double RenewableSharePct,
    double TotalHourlyCostUsd,
    double HourlyCarbonTonnes,
    double AnnualizedArbitragePnlUsd,
    double SimplePaybackYears,
    IReadOnlyList<MeritOrderUnitDispatch> Stack
);
