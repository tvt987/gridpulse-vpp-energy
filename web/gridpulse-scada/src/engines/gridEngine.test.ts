import { describe, expect, it } from 'vitest';
import {
  GRID_CONSTANTS,
  SCENARIO_PRESETS,
  analyzeN1Contingency,
  buildIec61850Snapshot,
  buildOpenAdr3Payload,
  optimizeDispatch24h,
  simulateSwing,
} from './gridEngine';

describe('GridPulse Swing-Equation Physics Engine (TS Twin)', () => {
  it('holds 50.00 Hz nominal frequency with zero disturbance', () => {
    const res = simulateSwing({ disturbanceType: 'NONE', disturbanceMagnitudeMw: 0 });
    expect(res.status).toBe('NOMINAL');
    expect(res.nadirFrequencyHz).toBeCloseTo(50.0, 3);
    expect(res.zenithFrequencyHz).toBeCloseTo(50.0, 3);
    expect(res.maxAbsRocofHzPerSec).toBeLessThan(0.001);
    expect(res.uflsTriggered).toBe(false);
    expect(res.ieee1547Compliant).toBe(true);
  });

  it('triggers UFLS trip (< 49.20 Hz) on 350 MW AI data center surge without BESS FCR', () => {
    const res = simulateSwing({
      bessFcrEnabled: false,
      evV2gEnabled: false,
      disturbanceType: 'AI_LOAD_SURGE',
      disturbanceMagnitudeMw: 350,
    });
    expect(res.uflsTriggered).toBe(true);
    expect(res.status).toBe('UFLS_TRIP');
    expect(res.nadirFrequencyHz).toBeLessThan(GRID_CONSTANTS.UFLS_TRIP_HZ);
    expect(res.tripTimeSec).not.toBeNull();
    expect(res.uflsLoadShedMw).toBeGreaterThan(0);
    expect(res.ieee1547Compliant).toBe(false);
  });

  it('stabilizes 350 MW AI surge via BESS synthetic inertia (< 140 ms response)', () => {
    const res = simulateSwing({
      bessFcrEnabled: true,
      evV2gEnabled: true,
      bessPowerRatingMw: 300,
      bessInitialSocPct: 72,
      disturbanceType: 'AI_LOAD_SURGE',
      disturbanceMagnitudeMw: 350,
    });
    expect(res.uflsTriggered).toBe(false);
    expect(res.nadirFrequencyHz).toBeGreaterThan(GRID_CONSTANTS.UFLS_TRIP_HZ);
    expect(res.status).toBe('STABILIZED_FCR');
    expect(res.peakBessDispatchMw).toBeGreaterThan(180);
    expect(res.bessResponseTimeMs).toBeGreaterThan(0);
    expect(res.bessResponseTimeMs).toBeLessThan(GRID_CONSTANTS.MAX_SYNTHETIC_INERTIA_RESPONSE_MS);
  });

  it('prevents blackout on N-1 tie-line trip when BESS FCR is engaged', () => {
    const base = {
      tieLineImportMw: 260,
      baseLoadMw: 790,
      aiDataCenterBaseMw: 150,
      disturbanceType: 'N1_TIELINE_TRIP' as const,
      disturbanceMagnitudeMw: 260,
    };
    const withoutBess = simulateSwing({ ...base, bessFcrEnabled: false, evV2gEnabled: false });
    const withBess = simulateSwing({ ...base, bessFcrEnabled: true, evV2gEnabled: true });

    expect(withoutBess.uflsTriggered).toBe(true);
    expect(withBess.uflsTriggered).toBe(false);
    expect(withBess.nadirFrequencyHz).toBeGreaterThan(withoutBess.nadirFrequencyHz + 0.35);
    expect(withBess.maxAbsRocofHzPerSec).toBeLessThan(withoutBess.maxAbsRocofHzPerSec);
  });

  it('triggers over-frequency protection (> 50.80 Hz) on 320 MW load rejection without BESS', () => {
    const res = simulateSwing({
      bessFcrEnabled: false,
      evV2gEnabled: false,
      disturbanceType: 'LOAD_REJECTION',
      disturbanceMagnitudeMw: 320,
    });
    expect(res.overFreqTriggered).toBe(true);
    expect(res.status).toBe('OVER_FREQ_TRIP');
    expect(res.zenithFrequencyHz).toBeGreaterThan(GRID_CONSTANTS.OVER_FREQ_TRIP_HZ);
  });

  it('absorbs excess generation via BESS charging during load rejection', () => {
    const res = simulateSwing({
      bessFcrEnabled: true,
      evV2gEnabled: true,
      bessInitialSocPct: 50,
      disturbanceType: 'LOAD_REJECTION',
      disturbanceMagnitudeMw: 300,
    });
    expect(res.overFreqTriggered).toBe(false);
    expect(res.zenithFrequencyHz).toBeLessThan(GRID_CONSTANTS.OVER_FREQ_TRIP_HZ);
    expect(res.peakBessDispatchMw).toBeLessThan(-100);
    expect(res.finalBessSocPct).toBeGreaterThan(res.initialBessSocPct);
  });

  it('strictly enforces BESS lower SoC bound [10%, 95%] during extreme discharge', () => {
    const res = simulateSwing({
      bessFcrEnabled: true,
      bessCapacityMwh: 5,
      bessPowerRatingMw: 300,
      bessInitialSocPct: 10.2,
      disturbanceType: 'AI_LOAD_SURGE',
      disturbanceMagnitudeMw: 300,
      durationSec: 30,
    });
    expect(res.minBessSocPct).toBeGreaterThanOrEqual(GRID_CONSTANTS.MIN_SOC_PCT);
    expect(res.finalBessSocPct).toBeGreaterThanOrEqual(GRID_CONSTANTS.MIN_SOC_PCT);
    for (const pt of res.series) {
      expect(pt.bessSocPct).toBeGreaterThanOrEqual(GRID_CONSTANTS.MIN_SOC_PCT);
      expect(pt.bessSocPct).toBeLessThanOrEqual(GRID_CONSTANTS.MAX_SOC_PCT);
    }
  });

  it('strictly enforces BESS upper SoC bound [10%, 95%] during extreme charging', () => {
    const res = simulateSwing({
      bessFcrEnabled: true,
      bessCapacityMwh: 5,
      bessPowerRatingMw: 300,
      bessInitialSocPct: 94.8,
      disturbanceType: 'LOAD_REJECTION',
      disturbanceMagnitudeMw: 280,
      durationSec: 30,
    });
    expect(res.maxBessSocPct).toBeLessThanOrEqual(GRID_CONSTANTS.MAX_SOC_PCT);
    expect(res.finalBessSocPct).toBeLessThanOrEqual(GRID_CONSTANTS.MAX_SOC_PCT);
  });

  it('prevents discharge when BESS starts depleted at 10% SoC', () => {
    const res = simulateSwing({
      bessFcrEnabled: true,
      bessInitialSocPct: 10.0,
      evV2gEnabled: false,
      disturbanceType: 'AI_LOAD_SURGE',
      disturbanceMagnitudeMw: 320,
    });
    expect(res.peakBessDispatchMw).toBeLessThanOrEqual(0.01);
    expect(res.uflsTriggered).toBe(true);
  });

  it('yields lower RoCoF for gradual solar cloud front than instantaneous line trip', () => {
    const cloud = simulateSwing({ disturbanceType: 'SOLAR_CLOUD_FRONT', disturbanceMagnitudeMw: 200 });
    const trip = simulateSwing({ disturbanceType: 'N1_TIELINE_TRIP', disturbanceMagnitudeMw: 200 });
    expect(cloud.maxAbsRocofHzPerSec).toBeLessThan(trip.maxAbsRocofHzPerSec);
    expect(cloud.uflsTriggered).toBe(false);
  });

  it('reduces peak RoCoF monotonically when synthetic inertia H increases', () => {
    const lowH = simulateSwing({ bessSyntheticInertiaH: 1.5, disturbanceType: 'N1_TIELINE_TRIP', disturbanceMagnitudeMw: 220 });
    const highH = simulateSwing({ bessSyntheticInertiaH: 6.0, disturbanceType: 'N1_TIELINE_TRIP', disturbanceMagnitudeMw: 220 });
    expect(highH.maxAbsRocofHzPerSec).toBeLessThan(lowH.maxAbsRocofHzPerSec);
    expect(highH.effectiveInertiaH).toBeGreaterThan(lowH.effectiveInertiaH);
  });

  it('is 100% deterministic across repeated calls', () => {
    const a = simulateSwing({ disturbanceType: 'AI_LOAD_SURGE', disturbanceMagnitudeMw: 350 });
    const b = simulateSwing({ disturbanceType: 'AI_LOAD_SURGE', disturbanceMagnitudeMw: 350 });
    expect(a.nadirFrequencyHz).toBe(b.nadirFrequencyHz);
    expect(a.maxAbsRocofHzPerSec).toBe(b.maxAbsRocofHzPerSec);
    expect(a.series.length).toBe(b.series.length);
  });
});

describe('N-1 Contingency Analyzer & 24h Duck-Curve Arbitrage Optimizer', () => {
  it('computes 6 transmission lines and flags tripped line at 0 MW flow', () => {
    const res = analyzeN1Contingency({ trippedLineId: 'L1_TIELINE_NORTH', bessFcrEnabled: true });
    expect(res.lines).toHaveLength(6);
    const l1 = res.lines.find((l) => l.lineId === 'L1_TIELINE_NORTH');
    expect(l1?.isTripped).toBe(true);
    expect(l1?.postFaultFlowMw).toBe(0);
    expect(res.withoutBess.uflsTriggered).toBe(true);
    expect(res.withBess.uflsTriggered).toBe(false);
  });

  it('detects thermal overload (>100%) on backup lines when main AI feeder trips without BESS', () => {
    const res = analyzeN1Contingency({
      trippedLineId: 'L5_AI_MAIN',
      baseLoadMw: 680,
      aiDataCenterMw: 320,
      bessFcrEnabled: false,
    });
    expect(res.overloadedLineCount).toBeGreaterThanOrEqual(1);
    expect(res.maxLineLoadingPct).toBeGreaterThan(100);
    expect(res.recommendation).toContain('CRITICAL');
  });

  it('produces 24 hourly dispatch steps keeping SoC strictly inside [10%, 95%]', () => {
    const res = optimizeDispatch24h();
    expect(res.schedule).toHaveLength(24);
    expect(res.minSocReachedPct).toBeGreaterThanOrEqual(GRID_CONSTANTS.MIN_SOC_PCT);
    expect(res.maxSocReachedPct).toBeLessThanOrEqual(GRID_CONSTANTS.MAX_SOC_PCT);
    for (const h of res.schedule) {
      expect(h.bessSocPct).toBeGreaterThanOrEqual(GRID_CONSTANTS.MIN_SOC_PCT);
      expect(h.bessSocPct).toBeLessThanOrEqual(GRID_CONSTANTS.MAX_SOC_PCT);
    }
  });

  it('enforces cyclic SoC sustainability and earns strong daily arbitrage profit', () => {
    const res = optimizeDispatch24h({ initialSocPct: 45, solarPeakMw: 340, bessPowerMw: 250, bessCapacityMwh: 600 });
    expect(res.finalSocPct).toBeGreaterThanOrEqual(45);
    expect(res.totalDailyProfitUsd).toBeGreaterThan(15000);
    expect(res.totalDischargeRevenueUsd).toBeGreaterThan(res.totalChargeCostUsd);
  });

  it('charges during midday solar belly and discharges during evening peak neck', () => {
    const res = optimizeDispatch24h({ solarPeakMw: 360 });
    const middayCharge = res.schedule
      .filter((h) => h.hour >= 10 && h.hour <= 14 && h.bessPowerMw < 0)
      .reduce((acc, h) => acc + -h.bessPowerMw, 0);
    const eveningDischarge = res.schedule
      .filter((h) => h.hour >= 17 && h.hour <= 21 && h.bessPowerMw > 0)
      .reduce((acc, h) => acc + h.bessPowerMw, 0);

    expect(middayCharge).toBeGreaterThan(100);
    expect(eveningDischarge).toBeGreaterThan(100);
  });

  it('shaves evening peak net load and avoids >40 tonnes CO2 daily', () => {
    const res = optimizeDispatch24h();
    expect(res.peakShavingMw).toBeGreaterThan(50);
    expect(res.peakNetLoadAfterBessMw).toBeLessThan(res.peakNetLoadBeforeBessMw);
    expect(res.co2AvoidedTonnes).toBeGreaterThan(40);
  });

  it('outputs zero dispatch when BESS inverter power rating is 0 MW', () => {
    const res = optimizeDispatch24h({ bessPowerMw: 0 });
    expect(res.totalDailyProfitUsd).toBe(0);
    expect(res.totalEnergyChargedMwh).toBe(0);
    expect(res.totalEnergyDischargedMwh).toBe(0);
  });

  it('generates valid IEC 61850 snapshot and OpenADR 3.0 event payload for all presets', () => {
    expect(SCENARIO_PRESETS.length).toBeGreaterThanOrEqual(5);
    const sim = simulateSwing({ disturbanceType: 'AI_LOAD_SURGE', disturbanceMagnitudeMw: 350, bessFcrEnabled: true });
    const n1 = analyzeN1Contingency({ bessFcrEnabled: true });
    const dispatch = optimizeDispatch24h();

    const iec = buildIec61850Snapshot(
      { ...SCENARIO_PRESETS[0].request, bessPowerRatingMw: 300, bessFcrEnabled: true, evV2gEnabled: true } as any,
      sim,
      n1.lines
    );
    expect(iec.logicalNodes.PTUF1.StrVal_Hz).toBe(49.2);
    expect(iec.logicalNodes.PTOF1.StrVal_Hz).toBe(50.8);
    expect(iec.transmissionFeeders).toHaveLength(6);

    const adr = buildOpenAdr3Payload(
      { disturbanceType: 'AI_LOAD_SURGE' } as any,
      sim,
      dispatch
    );
    expect(adr.schemaVersion).toBe('OpenADR-3.0.1');
    expect(adr.intervals).toHaveLength(24);
  });
});
