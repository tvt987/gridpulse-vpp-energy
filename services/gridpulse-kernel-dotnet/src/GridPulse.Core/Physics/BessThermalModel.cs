using GridPulse.Core.Models;

namespace GridPulse.Core.Physics;

/// <summary>
/// Deterministic Megapack BESS SoC / C-Rate Liquid-Cooled Thermal &amp; Arrhenius Degradation Model.
/// Exact mathematical parity with TypeScript twin in web/gridpulse-scada/src/engines/gridEngine.ts.
/// </summary>
public sealed class BessThermalModel
{
    private const double ThermalResistanceScaleCPerKwMwh = 0.14;
    private const double ThermalTimeConstantSec = 240.0;
    private const double DerateStartTempC = 42.0;
    private const double TripTempC = 52.0;

    public BessThermalResult Evaluate(BessThermalRequest? request = null)
    {
        var req = request ?? new BessThermalRequest();
        double soc = Math.Clamp(req.SocPct, GridConstants.MinSocPct, GridConstants.MaxSocPct);
        double capMwh = Math.Max(1.0, req.BessCapacityMwh);
        double absPowerMw = Math.Abs(req.DispatchPowerMw);
        double cRate = absPowerMw / capMwh;

        double eta = req.DispatchPowerMw >= 0.0
            ? GridConstants.BessDischargeEfficiency
            : GridConstants.BessChargeEfficiency;

        double powerLossMw = req.DispatchPowerMw >= 0.0
            ? absPowerMw * (1.0 / eta - 1.0)
            : absPowerMw * (1.0 - eta);

        double heatGenKw = powerLossMw * 1000.0 * (1.0 + 0.42 * cRate);
        double chillerCapKw = Math.Max(0.0, req.ChillerCoolingKw);
        double effectiveCoolingKw = Math.Min(heatGenKw * 0.82, chillerCapKw);
        double netHeatKw = Math.Max(0.0, heatGenKw - effectiveCoolingKw);

        double durationSec = Math.Clamp(req.EventDurationSec, 5.0, 3600.0);
        double thermalResCPerKw = ThermalResistanceScaleCPerKwMwh / capMwh;
        double steadyRiseC = netHeatKw * thermalResCPerKw + cRate * 4.8;
        double transientFactor = 1.0 - Math.Exp(-durationSec / ThermalTimeConstantSec);
        double peakCellTempC = req.AmbientTempC + steadyRiseC * (0.35 + 0.65 * transientFactor);
        double coolantDeltaTC = Math.Clamp((effectiveCoolingKw + netHeatKw * 0.35) / Math.Max(120.0, capMwh * 2.2), 0.0, 18.0);

        double derateFactor;
        BessThermalStatus status;
        if (peakCellTempC <= DerateStartTempC)
        {
            derateFactor = 1.0;
            status = BessThermalStatus.NOMINAL;
        }
        else if (peakCellTempC < TripTempC)
        {
            derateFactor = Math.Clamp(1.0 - (peakCellTempC - DerateStartTempC) * 0.06, 0.4, 1.0);
            status = BessThermalStatus.DERATING;
        }
        else
        {
            derateFactor = 0.0;
            status = BessThermalStatus.THERMAL_TRIP;
        }

        double arrheniusWear = Math.Exp(0.032 * Math.Max(0.0, peakCellTempC - 25.0));

        return new BessThermalResult(
            SocPct: Round2(soc),
            CRate: Round3(cRate),
            PowerLossMw: Round3(powerLossMw),
            HeatGenerationKw: Round1(heatGenKw),
            EffectiveCoolingKw: Round1(effectiveCoolingKw),
            PeakCellTempC: Round2(peakCellTempC),
            CoolantDeltaTC: Round2(coolantDeltaTC),
            DerateFactor: Round3(derateFactor),
            ArrheniusWearMultiplier: Round3(arrheniusWear),
            Status: status
        );
    }

    private static double Round1(double v) => Math.Round(v, 1, MidpointRounding.AwayFromZero);
    private static double Round2(double v) => Math.Round(v, 2, MidpointRounding.AwayFromZero);
    private static double Round3(double v) => Math.Round(v, 3, MidpointRounding.AwayFromZero);
}
