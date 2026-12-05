using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using GridPulse.Core.Models;
using Microsoft.AspNetCore.Mvc.Testing;

namespace GridPulse.Tests;

public sealed class GridApiIntegrationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;
    private readonly JsonSerializerOptions _jsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    public GridApiIntegrationTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task HealthEndpoint_ReturnsHealthyWithStandardsMetadata()
    {
        var response = await _client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("healthy", body);
        Assert.Contains("3.0.0", body);
        Assert.Contains("gridpulse-kernel-dotnet", body);
        Assert.Contains("IEEE 1547-2018", body);
        Assert.Contains("ISO 15118-20", body);
        Assert.Contains("DC-OPF Nodal LMP", body);
    }

    [Fact]
    public async Task SimulateSwingEndpoint_ReturnsValidPhysicsResult()
    {
        var payload = new SwingSimulationRequest(
            DisturbanceType: DisturbanceType.AI_LOAD_SURGE,
            DisturbanceMagnitudeMw: 350.0,
            BessFcrEnabled: true
        );

        var response = await _client.PostAsJsonAsync("/api/v1/grid/simulate-swing", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<SwingSimulationResult>(_jsonOptions);
        Assert.NotNull(result);
        Assert.False(result.UflsTriggered);
        Assert.Equal(GridStabilityStatus.STABILIZED_FCR, result.Status);
        Assert.True(result.Series.Count >= 100);
    }

    [Fact]
    public async Task SimulateSwingEndpoint_RejectsNonPositiveSystemBaseMva()
    {
        var payload = new SwingSimulationRequest(SystemBaseMva: -50.0);
        var response = await _client.PostAsJsonAsync("/api/v1/grid/simulate-swing", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Dispatch24hEndpoint_ReturnsProfitableDuckCurveSchedule()
    {
        var payload = new Dispatch24hRequest(SolarPeakMw: 320.0, BessPowerMw: 250.0, BessCapacityMwh: 600.0);
        var response = await _client.PostAsJsonAsync("/api/v1/grid/dispatch-24h", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<Dispatch24hResult>(_jsonOptions);
        Assert.NotNull(result);
        Assert.Equal(24, result.Schedule.Count);
        Assert.True(result.TotalDailyProfitUsd > 10000.0);
    }

    [Fact]
    public async Task N1ContingencyEndpoint_ReturnsLinesAndComparisonSummary()
    {
        var payload = new ContingencyRequest(TrippedLineId: "L1_TIELINE_NORTH", BessFcrEnabled: true);
        var response = await _client.PostAsJsonAsync("/api/v1/grid/n1-contingency", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<ContingencyAnalysisResult>(_jsonOptions);
        Assert.NotNull(result);
        Assert.Equal(6, result.Lines.Count);
        Assert.True(result.WithoutBess.UflsTriggered);
        Assert.False(result.WithBess.UflsTriggered);
    }

    [Fact]
    public async Task V2gBlackStartEndpoint_ReturnsNominal4StageRestorationAndEconomics()
    {
        var payload = new V2gBlackStartRequest(
            ConnectedEvCount: 25000,
            CommuterSocFloorPct: 62.0,
            GridFormingBessMw: 280.0,
            FullMicrogridLoadMw: 620.0
        );

        var response = await _client.PostAsJsonAsync("/api/v1/grid/v2g-blackstart", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<V2gBlackStartResult>(_jsonOptions);
        Assert.NotNull(result);
        Assert.Equal(BlackStartOverallStatus.RESTORED_NOMINAL, result.RestorationStatus);
        Assert.Equal(4, result.Stages.Count);
        Assert.Equal(37, result.Timeline.Count);
        Assert.True(result.V2gFleet.PostDispatchSocPct >= 62.0);
        Assert.False(result.V2gFleet.SocFloorViolated);
    }

    [Fact]
    public async Task V2gBlackStartEndpoint_RejectsCommuterSocFloorBelow60Percent()
    {
        var payload = new V2gBlackStartRequest(ConnectedEvCount: 15000, CommuterSocFloorPct: 45.0);
        var response = await _client.PostAsJsonAsync("/api/v1/grid/v2g-blackstart", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task V2gBlackStartEndpoint_RejectsEvCountOutside2000To50000Range()
    {
        var payload = new V2gBlackStartRequest(ConnectedEvCount: 500);
        var response = await _client.PostAsJsonAsync("/api/v1/grid/v2g-blackstart", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task V2gBlackStartEndpoint_FaultInjectedReturnsPartialIslandHold()
    {
        var payload = new V2gBlackStartRequest(ConnectedEvCount: 20000, BlackStartFaultInjected: true);
        var response = await _client.PostAsJsonAsync("/api/v1/grid/v2g-blackstart", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<V2gBlackStartResult>(_jsonOptions);
        Assert.NotNull(result);
        Assert.Equal(BlackStartOverallStatus.PARTIAL_ISLAND_HOLD, result.RestorationStatus);
        Assert.False(result.SyncCheckPassed);
    }

    [Fact]
    public async Task NodalLmpEndpoint_DefaultSitingDetectsNegativeSolarLmpAndCurtailment()
    {
        var payload = new NodalLmpRequest(
            SolarInjectionMw: 310.0,
            SolarFeederLimitMw: 190.0,
            BessSitingBus: BessSitingBus.BUS4_BESS_DEFAULT
        );
        var response = await _client.PostAsJsonAsync("/api/v1/grid/nodal-lmp", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<NodalLmpResult>(_jsonOptions);
        Assert.NotNull(result);
        Assert.Equal(5, result.Buses.Count);
        Assert.True(result.NegativePriceDetected);
        Assert.True(result.SolarBusLmpUsd <= GridConstants.NegativeLmpCurtailmentFloorUsd);
        Assert.Equal(120.0, result.TotalCurtailmentMw, 1);
    }

    [Fact]
    public async Task NodalLmpEndpoint_RelocatingBessToSolarBusEliminatesCurtailment()
    {
        var payload = new NodalLmpRequest(
            SolarInjectionMw: 310.0,
            SolarFeederLimitMw: 190.0,
            BessDispatchMw: 140.0,
            BessSitingBus: BessSitingBus.BUS2_SOLAR_CONGESTED
        );
        var response = await _client.PostAsJsonAsync("/api/v1/grid/nodal-lmp", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<NodalLmpResult>(_jsonOptions);
        Assert.NotNull(result);
        Assert.False(result.NegativePriceDetected);
        Assert.Equal(0.0, result.TotalCurtailmentMw);
        Assert.True(result.SolarBusLmpUsd > 70.0);
    }

    [Fact]
    public async Task NodalLmpEndpoint_RejectsNonPositiveFeederLimit()
    {
        var payload = new NodalLmpRequest(SolarFeederLimitMw: 0.0);
        var response = await _client.PostAsJsonAsync("/api/v1/grid/nodal-lmp", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task NodalLmpEndpoint_RejectsNegativeBessDispatch()
    {
        var payload = new NodalLmpRequest(BessDispatchMw: -25.0);
        var response = await _client.PostAsJsonAsync("/api/v1/grid/nodal-lmp", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task BessThermalEndpoint_EvaluatesNominalAndDeratingRegimes()
    {
        var payload = new BessThermalRequest(
            DispatchPowerMw: 240.0,
            BessCapacityMwh: 600.0,
            SocPct: 68.0,
            AmbientTempC: 26.0,
            ChillerCoolingKw: 12000.0,
            EventDurationSec: 120.0
        );
        var response = await _client.PostAsJsonAsync("/api/v1/grid/bess-thermal", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<BessThermalResult>(_jsonOptions);
        Assert.NotNull(result);
        Assert.Equal(0.4, result.CRate, 3);
        Assert.Equal(BessThermalStatus.NOMINAL, result.Status);
        Assert.Equal(1.0, result.DerateFactor, 3);
    }

    [Fact]
    public async Task MeritOrderEndpoint_ClearsMarginalPriceAndPositiveArbitragePnl()
    {
        var payload = new MeritOrderDispatchRequest(
            DemandMw: 800.0,
            SolarAvailMw: 240.0,
            WindAvailMw: 260.0,
            BessAvailMw: 250.0,
            TieLineAvailMw: 180.0,
            GasPeakerAvailMw: 300.0
        );
        var response = await _client.PostAsJsonAsync("/api/v1/grid/merit-order", payload, _jsonOptions);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<MeritOrderDispatchResult>(_jsonOptions);
        Assert.NotNull(result);
        Assert.Equal(5, result.Stack.Count);
        Assert.Equal(800.0, result.ServedDemandMw, 2);
        Assert.True(result.AnnualizedArbitragePnlUsd > 0.0);
    }
}
