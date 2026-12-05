using System.Text.Json;
using System.Text.Json.Serialization;
using GridPulse.Core.Models;
using GridPulse.Core.Physics;

namespace GridPulse.Tests;

public sealed class GoldenVectorsParityTests
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private static readonly JsonDocument VectorsDoc = LoadGoldenVectors();

    private readonly SwingEquationEngine _swing = new();
    private readonly ContingencyAnalyzer _contingency;
    private readonly EconomicDispatchOptimizer _dispatch = new();
    private readonly BessThermalModel _thermal = new();
    private readonly MeritOrderDispatchEngine _merit = new();
    private readonly V2gBlackStartEngine _v2g = new();
    private readonly NodalLmpEngine _lmp = new();

    public GoldenVectorsParityTests()
    {
        _contingency = new ContingencyAnalyzer(_swing);
    }

    private static JsonDocument LoadGoldenVectors()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            string candidate = Path.Combine(dir.FullName, "tests", "golden_vectors.json");
            if (File.Exists(candidate))
            {
                return JsonDocument.Parse(File.ReadAllText(candidate));
            }
            dir = dir.Parent;
        }
        throw new FileNotFoundException("Could not locate shared tests/golden_vectors.json from test output directory.");
    }

    public static IEnumerable<object[]> SwingCases()
    {
        foreach (var item in VectorsDoc.RootElement.GetProperty("swingCases").EnumerateArray())
        {
            yield return [item.GetProperty("id").GetString()!, item.GetRawText()];
        }
    }

    public static IEnumerable<object[]> ContingencyCases()
    {
        foreach (var item in VectorsDoc.RootElement.GetProperty("contingencyCases").EnumerateArray())
        {
            yield return [item.GetProperty("id").GetString()!, item.GetRawText()];
        }
    }

    public static IEnumerable<object[]> Dispatch24hCases()
    {
        foreach (var item in VectorsDoc.RootElement.GetProperty("dispatch24hCases").EnumerateArray())
        {
            yield return [item.GetProperty("id").GetString()!, item.GetRawText()];
        }
    }

    public static IEnumerable<object[]> BessThermalCases()
    {
        foreach (var item in VectorsDoc.RootElement.GetProperty("bessThermalCases").EnumerateArray())
        {
            yield return [item.GetProperty("id").GetString()!, item.GetRawText()];
        }
    }

    public static IEnumerable<object[]> MeritOrderCases()
    {
        foreach (var item in VectorsDoc.RootElement.GetProperty("meritOrderCases").EnumerateArray())
        {
            yield return [item.GetProperty("id").GetString()!, item.GetRawText()];
        }
    }

    public static IEnumerable<object[]> V2gBlackStartCases()
    {
        foreach (var item in VectorsDoc.RootElement.GetProperty("v2gBlackStartCases").EnumerateArray())
        {
            yield return [item.GetProperty("id").GetString()!, item.GetRawText()];
        }
    }

    public static IEnumerable<object[]> NodalLmpCases()
    {
        foreach (var item in VectorsDoc.RootElement.GetProperty("nodalLmpCases").EnumerateArray())
        {
            yield return [item.GetProperty("id").GetString()!, item.GetRawText()];
        }
    }

    [Fact]
    public void BusHierarchy_MatchesExact6CorridorSourceVerifiedCapacities()
    {
        var analysis = _contingency.Analyze(new ContingencyRequest());
        var expectedList = VectorsDoc.RootElement.GetProperty("busHierarchy").EnumerateArray().ToList();

        Assert.Equal(6, expectedList.Count);
        Assert.Equal(6, analysis.Lines.Count);

        foreach (var exp in expectedList)
        {
            string lineId = exp.GetProperty("lineId").GetString()!;
            double capMw = exp.GetProperty("capacityMw").GetDouble();
            string fromBus = exp.GetProperty("fromBus").GetString()!;
            string toBus = exp.GetProperty("toBus").GetString()!;

            var actual = Assert.Single(analysis.Lines, l => l.LineId == lineId);
            Assert.Equal(capMw, actual.CapacityMw, 1);
            Assert.Equal(fromBus, actual.FromBus);
            Assert.Equal(toBus, actual.ToBus);
        }
    }

    [Theory]
    [MemberData(nameof(SwingCases))]
    public void SwingEquation_MatchesGoldenVectorsExactParity(string caseId, string rawJson)
    {
        _ = caseId;
        using var doc = JsonDocument.Parse(rawJson);
        var req = JsonSerializer.Deserialize<SwingSimulationRequest>(doc.RootElement.GetProperty("request").GetRawText(), JsonOpts)!;
        var exp = doc.RootElement.GetProperty("expected");

        var actual = _swing.Simulate(req);

        Assert.Equal(exp.GetProperty("status").GetString(), actual.Status.ToString());
        Assert.Equal(exp.GetProperty("nadirFrequencyHz").GetDouble(), actual.NadirFrequencyHz, 3);
        Assert.Equal(exp.GetProperty("zenithFrequencyHz").GetDouble(), actual.ZenithFrequencyHz, 3);
        Assert.Equal(exp.GetProperty("finalFrequencyHz").GetDouble(), actual.FinalFrequencyHz, 3);
        Assert.Equal(exp.GetProperty("maxAbsRocofHzPerSec").GetDouble(), actual.MaxAbsRocofHzPerSec, 3);
        Assert.Equal(exp.GetProperty("uflsTriggered").GetBoolean(), actual.UflsTriggered);
        Assert.Equal(exp.GetProperty("overFreqTriggered").GetBoolean(), actual.OverFreqTriggered);
        Assert.Equal(exp.GetProperty("peakBessDispatchMw").GetDouble(), actual.PeakBessDispatchMw, 1);
        Assert.Equal(exp.GetProperty("bessResponseTimeMs").GetDouble(), actual.BessResponseTimeMs, 1);
        Assert.Equal(exp.GetProperty("finalBessSocPct").GetDouble(), actual.FinalBessSocPct, 2);
        Assert.Equal(exp.GetProperty("effectiveInertiaH").GetDouble(), actual.EffectiveInertiaH, 2);
        Assert.Equal(exp.GetProperty("ieee1547Compliant").GetBoolean(), actual.Ieee1547Compliant);
    }

    [Theory]
    [MemberData(nameof(ContingencyCases))]
    public void ContingencyAnalyzer_MatchesGoldenVectorsExactParity(string caseId, string rawJson)
    {
        _ = caseId;
        using var doc = JsonDocument.Parse(rawJson);
        var req = JsonSerializer.Deserialize<ContingencyRequest>(doc.RootElement.GetProperty("request").GetRawText(), JsonOpts)!;
        var exp = doc.RootElement.GetProperty("expected");

        var actual = _contingency.Analyze(req);

        Assert.Equal(exp.GetProperty("trippedLineId").GetString(), actual.TrippedLineId);
        Assert.Equal(exp.GetProperty("powerDeficitMw").GetDouble(), actual.PowerDeficitMw, 1);
        Assert.Equal(exp.GetProperty("maxLineLoadingPct").GetDouble(), actual.MaxLineLoadingPct, 1);
        Assert.Equal(exp.GetProperty("overloadedLineCount").GetInt32(), actual.OverloadedLineCount);
        Assert.Equal(exp.GetProperty("withoutBessNadirHz").GetDouble(), actual.WithoutBess.NadirFrequencyHz, 3);
        Assert.Equal(exp.GetProperty("withBessNadirHz").GetDouble(), actual.WithBess.NadirFrequencyHz, 3);
        Assert.Equal(exp.GetProperty("withoutBessUfls").GetBoolean(), actual.WithoutBess.UflsTriggered);
        Assert.Equal(exp.GetProperty("withBessUfls").GetBoolean(), actual.WithBess.UflsTriggered);
    }

    [Theory]
    [MemberData(nameof(Dispatch24hCases))]
    public void EconomicDispatchBellmanDp_MatchesGoldenVectorsExactParity(string caseId, string rawJson)
    {
        _ = caseId;
        using var doc = JsonDocument.Parse(rawJson);
        var req = JsonSerializer.Deserialize<Dispatch24hRequest>(doc.RootElement.GetProperty("request").GetRawText(), JsonOpts)!;
        var exp = doc.RootElement.GetProperty("expected");

        var actual = _dispatch.Optimize(req);

        Assert.Equal(exp.GetProperty("totalDailyProfitUsd").GetDouble(), actual.TotalDailyProfitUsd, 1);
        Assert.Equal(exp.GetProperty("totalChargeCostUsd").GetDouble(), actual.TotalChargeCostUsd, 1);
        Assert.Equal(exp.GetProperty("totalDischargeRevenueUsd").GetDouble(), actual.TotalDischargeRevenueUsd, 1);
        Assert.Equal(exp.GetProperty("peakNetLoadBeforeBessMw").GetDouble(), actual.PeakNetLoadBeforeBessMw, 1);
        Assert.Equal(exp.GetProperty("peakNetLoadAfterBessMw").GetDouble(), actual.PeakNetLoadAfterBessMw, 1);
        Assert.Equal(exp.GetProperty("peakShavingMw").GetDouble(), actual.PeakShavingMw, 1);
        Assert.Equal(exp.GetProperty("co2AvoidedTonnes").GetDouble(), actual.Co2AvoidedTonnes, 1);
        Assert.Equal(exp.GetProperty("minSocReachedPct").GetDouble(), actual.MinSocReachedPct, 1);
        Assert.Equal(exp.GetProperty("maxSocReachedPct").GetDouble(), actual.MaxSocReachedPct, 1);
        Assert.Equal(exp.GetProperty("finalSocPct").GetDouble(), actual.FinalSocPct, 1);
    }

    [Theory]
    [MemberData(nameof(BessThermalCases))]
    public void BessThermalModel_MatchesGoldenVectorsExactParity(string caseId, string rawJson)
    {
        _ = caseId;
        using var doc = JsonDocument.Parse(rawJson);
        var req = JsonSerializer.Deserialize<BessThermalRequest>(doc.RootElement.GetProperty("request").GetRawText(), JsonOpts)!;
        var exp = doc.RootElement.GetProperty("expected");

        var actual = _thermal.Evaluate(req);

        Assert.Equal(exp.GetProperty("socPct").GetDouble(), actual.SocPct, 2);
        Assert.Equal(exp.GetProperty("cRate").GetDouble(), actual.CRate, 3);
        Assert.Equal(exp.GetProperty("powerLossMw").GetDouble(), actual.PowerLossMw, 3);
        Assert.Equal(exp.GetProperty("heatGenerationKw").GetDouble(), actual.HeatGenerationKw, 1);
        Assert.Equal(exp.GetProperty("effectiveCoolingKw").GetDouble(), actual.EffectiveCoolingKw, 1);
        Assert.Equal(exp.GetProperty("peakCellTempC").GetDouble(), actual.PeakCellTempC, 2);
        Assert.Equal(exp.GetProperty("coolantDeltaTC").GetDouble(), actual.CoolantDeltaTC, 2);
        Assert.Equal(exp.GetProperty("derateFactor").GetDouble(), actual.DerateFactor, 3);
        Assert.Equal(exp.GetProperty("arrheniusWearMultiplier").GetDouble(), actual.ArrheniusWearMultiplier, 3);
        Assert.Equal(exp.GetProperty("status").GetString(), actual.Status.ToString());
    }

    [Theory]
    [MemberData(nameof(MeritOrderCases))]
    public void MeritOrderDispatch_MatchesGoldenVectorsExactParity(string caseId, string rawJson)
    {
        _ = caseId;
        using var doc = JsonDocument.Parse(rawJson);
        var req = JsonSerializer.Deserialize<MeritOrderDispatchRequest>(doc.RootElement.GetProperty("request").GetRawText(), JsonOpts)!;
        var exp = doc.RootElement.GetProperty("expected");

        var actual = _merit.Evaluate(req);

        Assert.Equal(exp.GetProperty("servedDemandMw").GetDouble(), actual.ServedDemandMw, 1);
        Assert.Equal(exp.GetProperty("unservedDemandMw").GetDouble(), actual.UnservedDemandMw, 1);
        Assert.Equal(exp.GetProperty("clearingPriceUsdPerMwh").GetDouble(), actual.ClearingPriceUsdPerMwh, 2);
        Assert.Equal(exp.GetProperty("blendedLcoeUsdPerMwh").GetDouble(), actual.BlendedLcoeUsdPerMwh, 2);
        Assert.Equal(exp.GetProperty("renewableSharePct").GetDouble(), actual.RenewableSharePct, 1);
        Assert.Equal(exp.GetProperty("totalHourlyCostUsd").GetDouble(), actual.TotalHourlyCostUsd, 2);
        Assert.Equal(exp.GetProperty("hourlyCarbonTonnes").GetDouble(), actual.HourlyCarbonTonnes, 2);
        Assert.Equal(exp.GetProperty("annualizedArbitragePnlUsd").GetDouble(), actual.AnnualizedArbitragePnlUsd, 2);
        Assert.Equal(exp.GetProperty("simplePaybackYears").GetDouble(), actual.SimplePaybackYears, 2);
    }

    [Theory]
    [MemberData(nameof(V2gBlackStartCases))]
    public void V2gBlackStart_MatchesGoldenVectorsExactParity(string caseId, string rawJson)
    {
        _ = caseId;
        using var doc = JsonDocument.Parse(rawJson);
        var req = JsonSerializer.Deserialize<V2gBlackStartRequest>(doc.RootElement.GetProperty("request").GetRawText(), JsonOpts)!;
        var exp = doc.RootElement.GetProperty("expected");

        var actual = _v2g.Simulate(req);

        Assert.Equal(exp.GetProperty("restorationStatus").GetString(), actual.RestorationStatus.ToString());
        Assert.Equal(exp.GetProperty("totalRestorationTimeSec").GetDouble(), actual.TotalRestorationTimeSec, 1);
        Assert.Equal(exp.GetProperty("restoredLoadPct").GetDouble(), actual.RestoredLoadPct, 1);
        Assert.Equal(exp.GetProperty("peakTransformerInrushPu").GetDouble(), actual.PeakTransformerInrushPu, 3);
        Assert.Equal(exp.GetProperty("maxSyncPhaseErrorDeg").GetDouble(), actual.MaxSyncPhaseErrorDeg, 2);
        Assert.Equal(exp.GetProperty("syncCheckPassed").GetBoolean(), actual.SyncCheckPassed);
        Assert.Equal(exp.GetProperty("ieee1547BlackStartCompliant").GetBoolean(), actual.Ieee1547BlackStartCompliant);
        Assert.Equal(exp.GetProperty("dispatchableV2gPowerMw").GetDouble(), actual.V2gFleet.DispatchableV2gPowerMw, 1);
        Assert.Equal(exp.GetProperty("postDispatchSocPct").GetDouble(), actual.V2gFleet.PostDispatchSocPct, 2);
        Assert.Equal(exp.GetProperty("ownerMonthlyPayoutUsd").GetDouble(), actual.V2gFleet.OwnerMonthlyPayoutUsd, 2);
    }

    [Theory]
    [MemberData(nameof(NodalLmpCases))]
    public void NodalLmp_MatchesGoldenVectorsExactParity(string caseId, string rawJson)
    {
        _ = caseId;
        using var doc = JsonDocument.Parse(rawJson);
        var req = JsonSerializer.Deserialize<NodalLmpRequest>(doc.RootElement.GetProperty("request").GetRawText(), JsonOpts)!;
        var exp = doc.RootElement.GetProperty("expected");

        var actual = _lmp.Analyze(req);

        Assert.Equal(exp.GetProperty("systemEnergyPriceUsd").GetDouble(), actual.SystemEnergyPriceUsd, 2);
        Assert.Equal(exp.GetProperty("solarBusLmpUsd").GetDouble(), actual.SolarBusLmpUsd, 2);
        Assert.Equal(exp.GetProperty("aiCampusLmpUsd").GetDouble(), actual.AiCampusLmpUsd, 2);
        Assert.Equal(exp.GetProperty("maxNodalSpreadUsd").GetDouble(), actual.MaxNodalSpreadUsd, 2);
        Assert.Equal(exp.GetProperty("totalCurtailmentMw").GetDouble(), actual.TotalCurtailmentMw, 1);
        Assert.Equal(exp.GetProperty("curtailmentRecoveredMw").GetDouble(), actual.CurtailmentRecoveredMw, 1);
        Assert.Equal(exp.GetProperty("negativePriceDetected").GetBoolean(), actual.NegativePriceDetected);
        Assert.Equal(exp.GetProperty("bindingConstraintCount").GetInt32(), actual.BindingConstraintCount);
        Assert.Equal(exp.GetProperty("hourlyCongestionRentUsd").GetDouble(), actual.HourlyCongestionRentUsd, 2);
        Assert.Equal(exp.GetProperty("annualizedCurtailmentSavingsUsd").GetDouble(), actual.AnnualizedCurtailmentSavingsUsd, 2);
    }

    [Fact]
    public void BessThermal_IncreasesTemperatureMonotonicallyWithCRate()
    {
        var lowC = _thermal.Evaluate(new BessThermalRequest(DispatchPowerMw: 120.0, BessCapacityMwh: 600.0));
        var midC = _thermal.Evaluate(new BessThermalRequest(DispatchPowerMw: 300.0, BessCapacityMwh: 600.0));
        var highC = _thermal.Evaluate(new BessThermalRequest(DispatchPowerMw: 480.0, BessCapacityMwh: 400.0, EventDurationSec: 600.0));

        Assert.True(lowC.CRate < midC.CRate);
        Assert.True(midC.CRate < highC.CRate);
        Assert.True(lowC.PeakCellTempC < midC.PeakCellTempC);
        Assert.True(midC.PeakCellTempC < highC.PeakCellTempC);
        Assert.True(lowC.ArrheniusWearMultiplier < highC.ArrheniusWearMultiplier);
    }

    [Fact]
    public void MeritOrder_OrdersUnitsStrictlyByAscendingMarginalCostAndReportsUnservedDeficit()
    {
        var res = _merit.Evaluate(new MeritOrderDispatchRequest(
            DemandMw: 1450.0,
            SolarAvailMw: 200.0,
            WindAvailMw: 200.0,
            BessAvailMw: 200.0,
            TieLineAvailMw: 200.0,
            GasPeakerAvailMw: 250.0
        ));

        Assert.Equal(1050.0, res.ServedDemandMw, 1);
        Assert.Equal(400.0, res.UnservedDemandMw, 1);
        for (int i = 1; i < res.Stack.Count; i++)
        {
            Assert.True(res.Stack[i].MarginalCostUsdPerMwh >= res.Stack[i - 1].MarginalCostUsdPerMwh);
        }
    }
}
