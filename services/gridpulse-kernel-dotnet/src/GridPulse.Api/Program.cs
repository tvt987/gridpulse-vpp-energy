using System.Text.Json.Serialization;
using GridPulse.Core.Models;
using GridPulse.Core.Physics;

var builder = WebApplication.CreateBuilder(args);

builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

builder.Services.AddOpenApi();
builder.Services.AddSingleton<SwingEquationEngine>();
builder.Services.AddSingleton<ContingencyAnalyzer>();
builder.Services.AddSingleton<EconomicDispatchOptimizer>();
builder.Services.AddSingleton<V2gBlackStartEngine>();
builder.Services.AddSingleton<NodalLmpEngine>();
builder.Services.AddSingleton<BessThermalModel>();
builder.Services.AddSingleton<MeritOrderDispatchEngine>();

var app = builder.Build();

app.UseCors();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapGet("/health", () => Results.Ok(new
{
    status = "healthy",
    version = "3.0.0",
    service = "gridpulse-kernel-dotnet",
    nominalFrequencyHz = GridConstants.NominalFrequencyHz,
    standards = new[] { "IEEE 1547-2018", "IEC 61850", "OpenADR 3.0", "ISO 15118-20", "DC-OPF Nodal LMP" },
    timestampUtc = DateTimeOffset.UtcNow
}))
.WithName("GetHealth");

app.MapPost("/api/v1/grid/simulate-swing", (SwingSimulationRequest? request, SwingEquationEngine engine) =>
{
    var req = request ?? new SwingSimulationRequest();
    if (req.SystemBaseMva <= 0 || req.BessCapacityMwh <= 0 || req.DurationSec <= 0)
    {
        return Results.BadRequest(new { error = "SystemBaseMva, BessCapacityMwh, and DurationSec must be positive." });
    }

    var result = engine.Simulate(req);
    return Results.Ok(result);
})
.WithName("SimulateSwing");

app.MapPost("/api/v1/grid/dispatch-24h", (Dispatch24hRequest? request, EconomicDispatchOptimizer optimizer) =>
{
    var req = request ?? new Dispatch24hRequest();
    if (req.BessCapacityMwh <= 0 || req.BessPowerMw < 0)
    {
        return Results.BadRequest(new { error = "BessCapacityMwh must be positive and BessPowerMw non-negative." });
    }

    var result = optimizer.Optimize(req);
    return Results.Ok(result);
})
.WithName("OptimizeDispatch24h");

app.MapPost("/api/v1/grid/n1-contingency", (ContingencyRequest? request, ContingencyAnalyzer analyzer) =>
{
    var req = request ?? new ContingencyRequest();
    if (req.BessCapacityMwh <= 0)
    {
        return Results.BadRequest(new { error = "BessCapacityMwh must be positive." });
    }

    var result = analyzer.Analyze(req);
    return Results.Ok(result);
})
.WithName("AnalyzeN1Contingency");

app.MapPost("/api/v1/grid/v2g-blackstart", (V2gBlackStartRequest? request, V2gBlackStartEngine engine) =>
{
    var req = request ?? new V2gBlackStartRequest();
    if (req.ConnectedEvCount < GridConstants.MinEvChargerCount || req.ConnectedEvCount > GridConstants.MaxEvChargerCount)
    {
        return Results.BadRequest(new
        {
            error = $"ConnectedEvCount must be between {GridConstants.MinEvChargerCount} and {GridConstants.MaxEvChargerCount}."
        });
    }

    if (req.CommuterSocFloorPct < GridConstants.MinCommuterSocFloorPct || req.CommuterSocFloorPct > 90.0)
    {
        return Results.BadRequest(new
        {
            error = $"CommuterSocFloorPct must be within [{GridConstants.MinCommuterSocFloorPct}%, 90%] to protect commuter departure mobility."
        });
    }

    if (req.ChargerPowerKw <= 0 || req.DispatchDurationHours <= 0 || req.GridFormingBessMw <= 0 || req.CriticalLoadMw <= 0)
    {
        return Results.BadRequest(new
        {
            error = "ChargerPowerKw, DispatchDurationHours, GridFormingBessMw, and CriticalLoadMw must be strictly positive."
        });
    }

    var result = engine.Simulate(req);
    return Results.Ok(result);
})
.WithName("SimulateV2gBlackStart");

app.MapPost("/api/v1/grid/nodal-lmp", (NodalLmpRequest? request, NodalLmpEngine engine) =>
{
    var req = request ?? new NodalLmpRequest();
    if (req.SolarFeederLimitMw <= 0 || req.AiFeederLimitMw <= 0 || req.GasPeakerMarginalCostUsd <= 0)
    {
        return Results.BadRequest(new
        {
            error = "SolarFeederLimitMw, AiFeederLimitMw, and GasPeakerMarginalCostUsd must be strictly positive."
        });
    }

    if (req.SolarInjectionMw < 0 || req.OffshoreWindMw < 0 || req.BessDispatchMw < 0)
    {
        return Results.BadRequest(new
        {
            error = "SolarInjectionMw, OffshoreWindMw, and BessDispatchMw cannot be negative."
        });
    }

    var result = engine.Analyze(req);
    return Results.Ok(result);
})
.WithName("AnalyzeNodalLmp");

app.MapPost("/api/v1/grid/bess-thermal", (BessThermalRequest? request, BessThermalModel model) =>
{
    var req = request ?? new BessThermalRequest();
    if (req.BessCapacityMwh <= 0)
    {
        return Results.BadRequest(new { error = "BessCapacityMwh must be strictly positive." });
    }
    return Results.Ok(model.Evaluate(req));
})
.WithName("EvaluateBessThermal");

app.MapPost("/api/v1/grid/merit-order", (MeritOrderDispatchRequest? request, MeritOrderDispatchEngine engine) =>
{
    var req = request ?? new MeritOrderDispatchRequest();
    if (req.DemandMw < 0)
    {
        return Results.BadRequest(new { error = "DemandMw cannot be negative." });
    }
    return Results.Ok(engine.Evaluate(req));
})
.WithName("EvaluateMeritOrderDispatch");

app.Run();

public partial class Program;
