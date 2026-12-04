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
