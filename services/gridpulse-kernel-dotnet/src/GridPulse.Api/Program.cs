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

var app = builder.Build();

app.UseCors();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapGet("/health", () => Results.Ok(new
{
    status = "healthy",
    service = "gridpulse-kernel-dotnet",
    nominalFrequencyHz = GridConstants.NominalFrequencyHz,
    standards = new[] { "IEEE 1547-2018", "IEC 61850", "OpenADR 3.0" },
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

app.Run();

public partial class Program;
