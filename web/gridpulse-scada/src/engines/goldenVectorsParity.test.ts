import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  analyzeN1Contingency,
  analyzeNodalLmp,
  buildDispatchCsv,
  buildIec61850SclXml,
  evaluateBessThermal,
  evaluateMeritOrderDispatch,
  optimizeDispatch24h,
  simulateSwing,
  simulateV2gAndBlackStart,
  type BessThermalRequest,
  type ContingencyRequest,
  type Dispatch24hRequest,
  type MeritOrderDispatchRequest,
  type NodalLmpRequest,
  type SwingSimulationRequest,
  type V2gBlackStartRequest,
} from './gridEngine';
import {
  WATER_LEVEL_Y,
  clampDeltaTime,
  dampValue,
  evaluateDiurnalAtmosphere,
  evaluateRayAabbSightline,
  sampleCoastalTerrainHeight,
} from '../graphics';

interface GoldenVectorsFile {
  schema: string;
  busHierarchy: Array<{
    lineId: string;
    voltageKv: number;
    capacityMw: number;
    fromBus: string;
    toBus: string;
  }>;
  swingCases: Array<{ id: string; request: SwingSimulationRequest; expected: Record<string, unknown> }>;
  contingencyCases: Array<{ id: string; request: ContingencyRequest; expected: Record<string, unknown> }>;
  dispatch24hCases: Array<{ id: string; request: Dispatch24hRequest; expected: Record<string, unknown> }>;
  bessThermalCases: Array<{ id: string; request: BessThermalRequest; expected: Record<string, unknown> }>;
  meritOrderCases: Array<{ id: string; request: MeritOrderDispatchRequest; expected: Record<string, unknown> }>;
  v2gBlackStartCases: Array<{ id: string; request: V2gBlackStartRequest; expected: Record<string, unknown> }>;
  nodalLmpCases: Array<{ id: string; request: NodalLmpRequest; expected: Record<string, unknown> }>;
}

const GOLDEN: GoldenVectorsFile = JSON.parse(
  readFileSync(resolve(process.cwd(), '../../tests/golden_vectors.json'), 'utf-8'),
);

describe('Shared tests/golden_vectors.json Cross-Language Parity (TS <-> .NET 10)', () => {
  it('verifies schema header and 6 source-verified corridors', () => {
    expect(GOLDEN.schema).toBe('GRIDPULSE-VPP-GOLDEN-VECTORS-V1');
    expect(GOLDEN.busHierarchy).toHaveLength(6);
    const n1 = analyzeN1Contingency();
    for (const h of GOLDEN.busHierarchy) {
      const line = n1.lines.find((l) => l.lineId === h.lineId);
      expect(line).toBeDefined();
      expect(line?.capacityMw).toBe(h.capacityMw);
      expect(line?.fromBus).toBe(h.fromBus);
      expect(line?.toBus).toBe(h.toBus);
    }
  });

  it.each(GOLDEN.swingCases.map((c) => [c.id, c] as const))(
    'swing golden vector [%s] matches exact deterministic outputs',
    (_id, vec) => {
      const actual = simulateSwing(vec.request);
      expect(actual.status).toBe(vec.expected.status);
      expect(actual.nadirFrequencyHz).toBeCloseTo(Number(vec.expected.nadirFrequencyHz), 3);
      expect(actual.zenithFrequencyHz).toBeCloseTo(Number(vec.expected.zenithFrequencyHz), 3);
      expect(actual.finalFrequencyHz).toBeCloseTo(Number(vec.expected.finalFrequencyHz), 3);
      expect(actual.maxAbsRocofHzPerSec).toBeCloseTo(Number(vec.expected.maxAbsRocofHzPerSec), 3);
      expect(actual.uflsTriggered).toBe(vec.expected.uflsTriggered);
      expect(actual.overFreqTriggered).toBe(vec.expected.overFreqTriggered);
      expect(actual.peakBessDispatchMw).toBeCloseTo(Number(vec.expected.peakBessDispatchMw), 1);
      expect(actual.bessResponseTimeMs).toBeCloseTo(Number(vec.expected.bessResponseTimeMs), 1);
      expect(actual.finalBessSocPct).toBeCloseTo(Number(vec.expected.finalBessSocPct), 2);
      expect(actual.effectiveInertiaH).toBeCloseTo(Number(vec.expected.effectiveInertiaH), 2);
      expect(actual.ieee1547Compliant).toBe(vec.expected.ieee1547Compliant);
    },
  );

  it.each(GOLDEN.contingencyCases.map((c) => [c.id, c] as const))(
    'N-1 contingency golden vector [%s] matches exact outputs',
    (_id, vec) => {
      const actual = analyzeN1Contingency(vec.request);
      expect(actual.trippedLineId).toBe(vec.expected.trippedLineId);
      expect(actual.powerDeficitMw).toBeCloseTo(Number(vec.expected.powerDeficitMw), 1);
      expect(actual.maxLineLoadingPct).toBeCloseTo(Number(vec.expected.maxLineLoadingPct), 1);
      expect(actual.overloadedLineCount).toBe(vec.expected.overloadedLineCount);
      expect(actual.withoutBess.nadirFrequencyHz).toBeCloseTo(Number(vec.expected.withoutBessNadirHz), 3);
      expect(actual.withBess.nadirFrequencyHz).toBeCloseTo(Number(vec.expected.withBessNadirHz), 3);
      expect(actual.withoutBess.uflsTriggered).toBe(vec.expected.withoutBessUfls);
      expect(actual.withBess.uflsTriggered).toBe(vec.expected.withBessUfls);
    },
  );

  it.each(GOLDEN.dispatch24hCases.map((c) => [c.id, c] as const))(
    '24h Bellman DP arbitrage golden vector [%s] matches exact outputs',
    (_id, vec) => {
      const actual = optimizeDispatch24h(vec.request);
      expect(actual.totalDailyProfitUsd).toBeCloseTo(Number(vec.expected.totalDailyProfitUsd), 1);
      expect(actual.totalChargeCostUsd).toBeCloseTo(Number(vec.expected.totalChargeCostUsd), 1);
      expect(actual.totalDischargeRevenueUsd).toBeCloseTo(Number(vec.expected.totalDischargeRevenueUsd), 1);
      expect(actual.peakNetLoadBeforeBessMw).toBeCloseTo(Number(vec.expected.peakNetLoadBeforeBessMw), 1);
      expect(actual.peakNetLoadAfterBessMw).toBeCloseTo(Number(vec.expected.peakNetLoadAfterBessMw), 1);
      expect(actual.peakShavingMw).toBeCloseTo(Number(vec.expected.peakShavingMw), 1);
      expect(actual.co2AvoidedTonnes).toBeCloseTo(Number(vec.expected.co2AvoidedTonnes), 1);
      expect(actual.finalSocPct).toBeCloseTo(Number(vec.expected.finalSocPct), 1);
    },
  );

  it.each(GOLDEN.bessThermalCases.map((c) => [c.id, c] as const))(
    'BESS C-rate thermal golden vector [%s] matches exact outputs',
    (_id, vec) => {
      const actual = evaluateBessThermal(vec.request);
      expect(actual.socPct).toBeCloseTo(Number(vec.expected.socPct), 2);
      expect(actual.cRate).toBeCloseTo(Number(vec.expected.cRate), 3);
      expect(actual.powerLossMw).toBeCloseTo(Number(vec.expected.powerLossMw), 3);
      expect(actual.heatGenerationKw).toBeCloseTo(Number(vec.expected.heatGenerationKw), 1);
      expect(actual.effectiveCoolingKw).toBeCloseTo(Number(vec.expected.effectiveCoolingKw), 1);
      expect(actual.peakCellTempC).toBeCloseTo(Number(vec.expected.peakCellTempC), 2);
      expect(actual.coolantDeltaTC).toBeCloseTo(Number(vec.expected.coolantDeltaTC), 2);
      expect(actual.derateFactor).toBeCloseTo(Number(vec.expected.derateFactor), 3);
      expect(actual.arrheniusWearMultiplier).toBeCloseTo(Number(vec.expected.arrheniusWearMultiplier), 3);
      expect(actual.status).toBe(vec.expected.status);
    },
  );

  it.each(GOLDEN.meritOrderCases.map((c) => [c.id, c] as const))(
    'merit-order LCOE & arbitrage PnL golden vector [%s] matches exact outputs',
    (_id, vec) => {
      const actual = evaluateMeritOrderDispatch(vec.request);
      expect(actual.servedDemandMw).toBeCloseTo(Number(vec.expected.servedDemandMw), 1);
      expect(actual.unservedDemandMw).toBeCloseTo(Number(vec.expected.unservedDemandMw), 1);
      expect(actual.clearingPriceUsdPerMwh).toBeCloseTo(Number(vec.expected.clearingPriceUsdPerMwh), 2);
      expect(actual.blendedLcoeUsdPerMwh).toBeCloseTo(Number(vec.expected.blendedLcoeUsdPerMwh), 2);
      expect(actual.renewableSharePct).toBeCloseTo(Number(vec.expected.renewableSharePct), 1);
      expect(actual.totalHourlyCostUsd).toBeCloseTo(Number(vec.expected.totalHourlyCostUsd), 2);
      expect(actual.hourlyCarbonTonnes).toBeCloseTo(Number(vec.expected.hourlyCarbonTonnes), 2);
      expect(actual.annualizedArbitragePnlUsd).toBeCloseTo(Number(vec.expected.annualizedArbitragePnlUsd), 2);
      expect(actual.simplePaybackYears).toBeCloseTo(Number(vec.expected.simplePaybackYears), 2);
    },
  );

  it.each(GOLDEN.v2gBlackStartCases.map((c) => [c.id, c] as const))(
    'GFM Black-Start & EV V2G golden vector [%s] matches exact outputs',
    (_id, vec) => {
      const actual = simulateV2gAndBlackStart(vec.request);
      expect(actual.restorationStatus).toBe(vec.expected.restorationStatus);
      expect(actual.totalRestorationTimeSec).toBeCloseTo(Number(vec.expected.totalRestorationTimeSec), 1);
      expect(actual.restoredLoadPct).toBeCloseTo(Number(vec.expected.restoredLoadPct), 1);
      expect(actual.peakTransformerInrushPu).toBeCloseTo(Number(vec.expected.peakTransformerInrushPu), 3);
      expect(actual.maxSyncPhaseErrorDeg).toBeCloseTo(Number(vec.expected.maxSyncPhaseErrorDeg), 2);
      expect(actual.syncCheckPassed).toBe(vec.expected.syncCheckPassed);
      expect(actual.ieee1547BlackStartCompliant).toBe(vec.expected.ieee1547BlackStartCompliant);
      expect(actual.v2gFleet.dispatchableV2gPowerMw).toBeCloseTo(Number(vec.expected.dispatchableV2gPowerMw), 1);
      expect(actual.v2gFleet.postDispatchSocPct).toBeCloseTo(Number(vec.expected.postDispatchSocPct), 2);
      expect(actual.v2gFleet.ownerMonthlyPayoutUsd).toBeCloseTo(Number(vec.expected.ownerMonthlyPayoutUsd), 2);
    },
  );

  it.each(GOLDEN.nodalLmpCases.map((c) => [c.id, c] as const))(
    '5-Bus Nodal LMP golden vector [%s] matches exact outputs',
    (_id, vec) => {
      const actual = analyzeNodalLmp(vec.request);
      expect(actual.systemEnergyPriceUsd).toBeCloseTo(Number(vec.expected.systemEnergyPriceUsd), 2);
      expect(actual.solarBusLmpUsd).toBeCloseTo(Number(vec.expected.solarBusLmpUsd), 2);
      expect(actual.aiCampusLmpUsd).toBeCloseTo(Number(vec.expected.aiCampusLmpUsd), 2);
      expect(actual.maxNodalSpreadUsd).toBeCloseTo(Number(vec.expected.maxNodalSpreadUsd), 2);
      expect(actual.totalCurtailmentMw).toBeCloseTo(Number(vec.expected.totalCurtailmentMw), 1);
      expect(actual.curtailmentRecoveredMw).toBeCloseTo(Number(vec.expected.curtailmentRecoveredMw), 1);
      expect(actual.negativePriceDetected).toBe(vec.expected.negativePriceDetected);
      expect(actual.bindingConstraintCount).toBe(vec.expected.bindingConstraintCount);
      expect(actual.hourlyCongestionRentUsd).toBeCloseTo(Number(vec.expected.hourlyCongestionRentUsd), 2);
      expect(actual.annualizedCurtailmentSavingsUsd).toBeCloseTo(
        Number(vec.expected.annualizedCurtailmentSavingsUsd),
        2,
      );
    },
  );
});

describe('BESS C-Rate Thermal Envelope & Merit-Order Economic Invariants', () => {
  it.each([
    [60, 600, 0.1],
    [150, 600, 0.25],
    [300, 600, 0.5],
    [450, 450, 1.0],
    [600, 300, 2.0],
  ])('computes exact C-rate (%s MW / %s MWh = %s C)', (mw, mwh, expectedC) => {
    const r = evaluateBessThermal({ dispatchPowerMw: mw, bessCapacityMwh: mwh });
    expect(r.cRate).toBeCloseTo(expectedC, 3);
  });

  it('clamps BESS thermal SoC strictly inside [10%, 95%]', () => {
    expect(evaluateBessThermal({ socPct: 2 }).socPct).toBe(10);
    expect(evaluateBessThermal({ socPct: 99.5 }).socPct).toBe(95);
  });

  it('increases peak cell temperature and Arrhenius wear with higher ambient temp', () => {
    const cool = evaluateBessThermal({ ambientTempC: 18, dispatchPowerMw: 300 });
    const hot = evaluateBessThermal({ ambientTempC: 39, dispatchPowerMw: 300 });
    expect(hot.peakCellTempC).toBeGreaterThan(cool.peakCellTempC + 18);
    expect(hot.arrheniusWearMultiplier).toBeGreaterThan(cool.arrheniusWearMultiplier * 1.5);
  });

  it('derates smoothly between 42C and 52C and trips to 0.0 above 52C', () => {
    const nominal = evaluateBessThermal({ dispatchPowerMw: 180, ambientTempC: 24 });
    const derate = evaluateBessThermal({
      dispatchPowerMw: 450,
      bessCapacityMwh: 300,
      ambientTempC: 34,
      chillerCoolingKw: 26000,
      eventDurationSec: 600,
    });
    const trip = evaluateBessThermal({
      dispatchPowerMw: 520,
      bessCapacityMwh: 200,
      ambientTempC: 38,
      chillerCoolingKw: 10000,
      eventDurationSec: 900,
    });
    expect(nominal.status).toBe('NOMINAL');
    expect(nominal.derateFactor).toBe(1);
    expect(derate.status).toBe('DERATING');
    expect(derate.derateFactor).toBeGreaterThan(0);
    expect(derate.derateFactor).toBeLessThan(1);
    expect(trip.status).toBe('THERMAL_TRIP');
    expect(trip.derateFactor).toBe(0);
  });

  it('models asymmetric charge vs discharge inverter losses accurately', () => {
    const dis = evaluateBessThermal({ dispatchPowerMw: 200 });
    const chg = evaluateBessThermal({ dispatchPowerMw: -200 });
    expect(dis.powerLossMw).toBeGreaterThan(chg.powerLossMw);
  });

  it('sorts merit-order stack strictly by ascending marginal cost', () => {
    const res = evaluateMeritOrderDispatch({ gasMarginalCostUsd: 135, bessLcosUsd: 58 });
    for (let i = 1; i < res.stack.length; i++) {
      expect(res.stack[i].marginalCostUsdPerMwh).toBeGreaterThanOrEqual(
        res.stack[i - 1].marginalCostUsdPerMwh,
      );
    }
  });

  it('achieves 100% renewable share and zero hourly carbon when solar+wind cover demand', () => {
    const res = evaluateMeritOrderDispatch({ demandMw: 380, solarAvailMw: 240, windAvailMw: 260 });
    expect(res.renewableSharePct).toBe(100);
    expect(res.hourlyCarbonTonnes).toBe(0);
    expect(res.clearingPriceUsdPerMwh).toBe(38);
  });

  it('reports unserved demand when demand exceeds total fleet capacity', () => {
    const res = evaluateMeritOrderDispatch({
      demandMw: 1500,
      solarAvailMw: 200,
      windAvailMw: 200,
      bessAvailMw: 200,
      tieLineAvailMw: 200,
      gasPeakerAvailMw: 200,
    });
    expect(res.servedDemandMw).toBe(1000);
    expect(res.unservedDemandMw).toBe(500);
  });

  it('computes shorter payback years as daily BESS arbitrage profit rises', () => {
    const low = evaluateMeritOrderDispatch({ dailyArbitrageProfitUsd: 18000, bessCapexMillionUsd: 180 });
    const high = evaluateMeritOrderDispatch({ dailyArbitrageProfitUsd: 42000, bessCapexMillionUsd: 180 });
    expect(high.annualizedArbitragePnlUsd).toBeGreaterThan(low.annualizedArbitragePnlUsd * 2);
    expect(high.simplePaybackYears).toBeLessThan(low.simplePaybackYears * 0.5);
  });

  it('generates valid IEC 61850 SCL XML and 24-row Dispatch CSV', () => {
    const sim = simulateSwing({ disturbanceType: 'N1_TIELINE_TRIP', disturbanceMagnitudeMw: 260, bessFcrEnabled: true });
    const n1 = analyzeN1Contingency({ trippedLineId: 'L1_TIELINE_NORTH', bessFcrEnabled: true });
    const xml = buildIec61850SclXml({ bessFcrEnabled: true } as SwingSimulationRequest, sim, n1.lines);
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<SCL xmlns="http://www.iec.ch/61850/2003/SCL"');
    expect(xml).toContain('CBR_L1_TIELINE_NORTH');
    expect(xml).toContain('OPEN_TRIPPED');

    const disp = optimizeDispatch24h();
    const csv = buildDispatchCsv(disp);
    const lines = csv.trim().split('\n');
    expect(lines).toHaveLength(25);
    expect(lines[0]).toContain('LMP_USD_MWh');
  });
});

describe('Wave 11 Coastal Terrain, Diurnal Atmosphere & Graphics Math Verification', () => {
  it.each([
    [6.25, 'dawn'],
    [12.5, 'noon'],
    [17.75, 'golden'],
    [21.0, 'night'],
  ] as const)('evaluates diurnal atmosphere keyframe at %sh -> %s', (hr, expectedKey) => {
    const st = evaluateDiurnalAtmosphere(hr);
    expect(st.activeKeyframe).toBe(expectedKey);
    expect(st.exposure).toBeGreaterThan(0.8);
    expect(st.envIntensity).toBeGreaterThan(0.6);
  });

  it('grades all 4 onshore civil pads cleanly and drops offshore wind zone below water level', () => {
    const subY = sampleCoastalTerrainHeight(0, -5.5);
    const solarY = sampleCoastalTerrainHeight(-13.5, -2.5);
    const bessY = sampleCoastalTerrainHeight(-8.2, 9.2);
    const aiY = sampleCoastalTerrainHeight(4.8, 8.8);
    const windEstuaryY = sampleCoastalTerrainHeight(17.5, 0.0);

    expect(Math.abs(subY)).toBeLessThan(0.15);
    expect(Math.abs(solarY - 0.35)).toBeLessThan(0.15);
    expect(Math.abs(bessY)).toBeLessThan(0.15);
    expect(Math.abs(aiY)).toBeLessThan(0.15);
    expect(windEstuaryY).toBeLessThan(WATER_LEVEL_Y);
  });

  it('clamps delta time strictly to [0, 0.05] and damps smoothly toward target', () => {
    expect(clampDeltaTime(-0.5)).toBe(0);
    expect(clampDeltaTime(NaN)).toBe(0);
    expect(clampDeltaTime(0.016)).toBeCloseTo(0.016, 4);
    expect(clampDeltaTime(0.85)).toBe(0.05);

    const v1 = dampValue(0, 10, 6.0, 0.016);
    expect(v1).toBeGreaterThan(0.5);
    expect(v1).toBeLessThan(10);
  });

  it('evaluates slab-method ray-vs-AABB sightline clearance accurately', () => {
    const obs = [{ id: 't1', name: 'Tower', min: [4, 0, -2] as const, max: [6, 10, 2] as const }];
    const blocked = evaluateRayAabbSightline([0, 3, 0], [10, 3, 0], obs);
    const clear = evaluateRayAabbSightline([0, 14, 0], [10, 14, 0], obs);
    expect(blocked.status).toBe('OBSTRUCTED');
    expect(blocked.blockingObstacleId).toBe('t1');
    expect(clear.status).toBe('CLEAR');
    expect(clear.clearanceRatio).toBe(1);
  });
});
