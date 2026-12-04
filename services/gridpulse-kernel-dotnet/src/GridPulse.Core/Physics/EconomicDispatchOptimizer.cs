using GridPulse.Core.Models;

namespace GridPulse.Core.Physics;

public sealed class EconomicDispatchOptimizer
{
    // Normalized 24-hour utility profiles (00:00 .. 23:00)
    private static readonly double[] SolarProfile =
    [
        0.00, 0.00, 0.00, 0.00, 0.00, 0.03,
        0.16, 0.38, 0.62, 0.82, 0.94, 0.99,
        1.00, 0.96, 0.86, 0.68, 0.44, 0.18,
        0.04, 0.00, 0.00, 0.00, 0.00, 0.00
    ];

    private static readonly double[] WindProfile =
    [
        0.92, 0.95, 0.98, 0.94, 0.88, 0.82,
        0.74, 0.66, 0.60, 0.56, 0.54, 0.52,
        0.55, 0.58, 0.64, 0.72, 0.80, 0.86,
        0.90, 0.94, 0.96, 0.95, 0.93, 0.91
    ];

    private static readonly double[] LoadProfile =
    [
        0.58, 0.54, 0.52, 0.51, 0.53, 0.60,
        0.70, 0.78, 0.82, 0.80, 0.77, 0.76,
        0.75, 0.76, 0.79, 0.84, 0.91, 0.98,
        1.00, 0.97, 0.90, 0.81, 0.71, 0.63
    ];

    public Dispatch24hResult Optimize(Dispatch24hRequest req)
    {
        double minSoc = Math.Clamp(req.MinSocPct, 5.0, 50.0);
        double maxSoc = Math.Clamp(req.MaxSocPct, Math.Max(minSoc + 10.0, 55.0), 99.0);
        double initSoc = Math.Clamp(req.InitialSocPct, minSoc, maxSoc);
        double capMwh = Math.Max(10.0, req.BessCapacityMwh);
        double maxPowerMw = Math.Max(0.0, req.BessPowerMw);
        double rte = Math.Clamp(req.RoundTripEfficiency, 0.65, 0.98);
        double eta = Math.Sqrt(rte);

        var solar = new double[24];
        var wind = new double[24];
        var grossLoad = new double[24];
        var netLoad = new double[24];
        var lmp = new double[24];

        for (int h = 0; h < 24; h++)
        {
            solar[h] = req.SolarPeakMw * SolarProfile[h];
            wind[h] = req.WindBaseMw * WindProfile[h];
            double aiFactor = (h >= 9 && h <= 22) ? 1.0 : 0.88;
            grossLoad[h] = req.BaseLoadPeakMw * LoadProfile[h] + req.AiDataCenterMw * aiFactor;
            netLoad[h] = grossLoad[h] - solar[h] - wind[h];

            // Merit-order Locational Marginal Price ($/MWh) reflecting Duck-Curve midday belly & evening ramp
            double loadRatio = netLoad[h] / Math.Max(100.0, req.BaseLoadPeakMw + req.AiDataCenterMw);
            double eveningScarcity = (h >= 17 && h <= 20) ? 58.0 : (h == 16 || h == 21 ? 24.0 : 0.0);
            double price = 22.0 + Math.Max(0.0, loadRatio) * 125.0 + Math.Pow(Math.Max(0.0, loadRatio - 0.50), 2.0) * 320.0 + eveningScarcity;
            if (netLoad[h] < 80.0)
            {
                price = Math.Max(8.0, 14.0 + (netLoad[h] / 80.0) * 10.0);
            }
            lmp[h] = Math.Round(price, 2, MidpointRounding.AwayFromZero);
        }

        // Exact Dynamic Programming (Bellman backward induction) over integer SoC grid [minSoc..maxSoc]
        // Enforces cyclic sustainability: terminal SoC(24) >= initSoc so profit is 100% closed-cycle arbitrage!
        int minState = (int)Math.Ceiling(minSoc);
        int maxState = (int)Math.Floor(maxSoc);
        int initState = (int)Math.Clamp(Math.Round(initSoc), minState, maxState);
        int stateCount = maxState - minState + 1;

        const double negInf = -1e15;
        var dp = new double[25, stateCount];
        var policyNextState = new int[24, stateCount];

        for (int h = 0; h <= 24; h++)
        {
            for (int s = 0; s < stateCount; s++)
            {
                dp[h, s] = negInf;
            }
        }

        // Terminal condition: require SoC(24) >= initState to prevent artificial battery liquidation
        for (int s = 0; s < stateCount; s++)
        {
            int socPct = minState + s;
            dp[24, s] = socPct >= initState ? 0.0 : negInf;
        }

        double maxNetLoadBefore = netLoad.Max();
        double feederSoftLimitMw = maxNetLoadBefore * 0.70;
        double maxDeltaSocPerHour = (maxPowerMw / capMwh) * 100.0;
        int maxStepStates = (int)Math.Floor(maxDeltaSocPerHour);

        for (int h = 23; h >= 0; h--)
        {
            double price = lmp[h];
            for (int s = 0; s < stateCount; s++)
            {
                int currentSoc = minState + s;
                double bestVal = negInf;
                int bestNext = s;

                int lowNext = Math.Max(0, s - maxStepStates);
                int highNext = Math.Min(stateCount - 1, s + maxStepStates);

                for (int ns = lowNext; ns <= highNext; ns++)
                {
                    if (dp[h + 1, ns] <= negInf / 2.0) continue;

                    int nextSoc = minState + ns;
                    double deltaSocPct = nextSoc - currentSoc;
                    double deltaStoredMwh = (deltaSocPct / 100.0) * capMwh;

                    double gridPowerMw;
                    double hourlyCashflow;
                    if (deltaStoredMwh > 0.0)
                    {
                        // Charging from grid (negative export power)
                        double gridImportMwh = deltaStoredMwh / eta;
                        if (gridImportMwh > maxPowerMw + 1e-6) continue;
                        gridPowerMw = -gridImportMwh;
                        hourlyCashflow = -gridImportMwh * price;
                    }
                    else if (deltaStoredMwh < 0.0)
                    {
                        // Discharging to grid (positive export power)
                        double gridExportMwh = (-deltaStoredMwh) * eta;
                        if (gridExportMwh > maxPowerMw + 1e-6) continue;
                        gridPowerMw = gridExportMwh;
                        hourlyCashflow = gridExportMwh * price;
                    }
                    else
                    {
                        gridPowerMw = 0.0;
                        hourlyCashflow = 0.0;
                    }

                    // Slight throughput degradation penalty ($1.50/MWh) + quadratic feeder congestion / rebound-peak guard
                    double cyclePenalty = Math.Abs(gridPowerMw) * 1.50;
                    double netAfterCandidate = netLoad[h] - gridPowerMw;
                    double excessOverFeeder = Math.Max(0.0, netAfterCandidate - feederSoftLimitMw);
                    double congestionPenalty = excessOverFeeder * excessOverFeeder * 0.85;
                    double candidate = hourlyCashflow - cyclePenalty - congestionPenalty + dp[h + 1, ns];
                    if (candidate > bestVal)
                    {
                        bestVal = candidate;
                        bestNext = ns;
                    }
                }

                dp[h, s] = bestVal;
                policyNextState[h, s] = bestNext;
            }
        }

        // Forward rollout of optimal schedule
        var schedule = new List<HourlyDispatchPoint>(24);
        int curIdx = initState - minState;

        double totalChargeCost = 0.0;
        double totalDischargeRev = 0.0;
        double totalChargedMwh = 0.0;
        double totalDischargedMwh = 0.0;
        double gasDisplacedMwh = 0.0;
        double co2AvoidedTotal = 0.0;
        double peakBefore = double.MinValue;
        double peakAfter = double.MinValue;
        double curtailmentAvoided = 0.0;
        double minSocReached = initState;
        double maxSocReached = initState;

        for (int h = 0; h < 24; h++)
        {
            int nextIdx = policyNextState[h, curIdx];
            int currentSoc = minState + curIdx;
            int nextSoc = minState + nextIdx;
            double deltaStoredMwh = ((nextSoc - currentSoc) / 100.0) * capMwh;

            double bessMw;
            double hourlyCash;
            if (deltaStoredMwh > 0.0)
            {
                double gridImport = deltaStoredMwh / eta;
                bessMw = -gridImport;
                hourlyCash = -gridImport * lmp[h];
                totalChargeCost += gridImport * lmp[h];
                totalChargedMwh += gridImport;
                if (netLoad[h] < 140.0)
                {
                    curtailmentAvoided += Math.Min(gridImport, Math.Max(0.0, 140.0 - netLoad[h]));
                }
            }
            else if (deltaStoredMwh < 0.0)
            {
                double gridExport = (-deltaStoredMwh) * eta;
                bessMw = gridExport;
                hourlyCash = gridExport * lmp[h];
                totalDischargeRev += hourlyCash;
                totalDischargedMwh += gridExport;
            }
            else
            {
                bessMw = 0.0;
                hourlyCash = 0.0;
            }

            double netAfter = netLoad[h] - bessMw;
            double gasPeakerMw = Math.Max(0.0, netAfter);
            double displaced = bessMw > 0.0 ? Math.Min(bessMw, Math.Max(0.0, netLoad[h])) : 0.0;
            double co2Hour = displaced * GridConstants.GasCarbonIntensityTonnesPerMwh;

            gasDisplacedMwh += displaced;
            co2AvoidedTotal += co2Hour;

            if (netLoad[h] > peakBefore) peakBefore = netLoad[h];
            if (netAfter > peakAfter) peakAfter = netAfter;
            if (nextSoc < minSocReached) minSocReached = nextSoc;
            if (nextSoc > maxSocReached) maxSocReached = nextSoc;

            schedule.Add(new HourlyDispatchPoint(
                Hour: h,
                Label: $"{h:D2}:00",
                GrossLoadMw: Math.Round(grossLoad[h], 1),
                SolarMw: Math.Round(solar[h], 1),
                WindMw: Math.Round(wind[h], 1),
                NetLoadBeforeBessMw: Math.Round(netLoad[h], 1),
                NetLoadAfterBessMw: Math.Round(netAfter, 1),
                LmpUsdPerMwh: lmp[h],
                BessPowerMw: Math.Round(bessMw, 1),
                BessSocPct: Math.Round((double)nextSoc, 1),
                GasPeakerMw: Math.Round(gasPeakerMw, 1),
                HourlyRevenueUsd: Math.Round(hourlyCash, 2),
                Co2AvoidedTonnes: Math.Round(co2Hour, 2)
            ));

            curIdx = nextIdx;
        }

        double dailyProfit = totalDischargeRev - totalChargeCost;

        return new Dispatch24hResult(
            TotalDailyProfitUsd: Math.Round(dailyProfit, 2),
            TotalChargeCostUsd: Math.Round(totalChargeCost, 2),
            TotalDischargeRevenueUsd: Math.Round(totalDischargeRev, 2),
            TotalEnergyChargedMwh: Math.Round(totalChargedMwh, 1),
            TotalEnergyDischargedMwh: Math.Round(totalDischargedMwh, 1),
            GasPeakerDisplacedMwh: Math.Round(gasDisplacedMwh, 1),
            Co2AvoidedTonnes: Math.Round(co2AvoidedTotal, 2),
            PeakNetLoadBeforeBessMw: Math.Round(peakBefore, 1),
            PeakNetLoadAfterBessMw: Math.Round(peakAfter, 1),
            PeakShavingMw: Math.Round(Math.Max(0.0, peakBefore - peakAfter), 1),
            SolarCurtailmentAvoidedMwh: Math.Round(curtailmentAvoided, 1),
            MinSocReachedPct: Math.Round(minSocReached, 1),
            MaxSocReachedPct: Math.Round(maxSocReached, 1),
            FinalSocPct: Math.Round((double)(minState + curIdx), 1),
            Schedule: schedule
        );
    }
}
