import { describe, expect, it } from 'vitest';
import {
  DEFAULT_V2G_BLACKSTART_REQUEST,
  GRID_CONSTANTS,
  SCENARIO_PRESETS,
  V2G_BLACKSTART_PRESETS,
  analyzeN1Contingency,
  buildIec61850Snapshot,
  buildIso15118BlackStartPayload,
  buildOpenAdr3Payload,
  optimizeDispatch24h,
  simulateSwing,
  simulateV2gAndBlackStart,
} from './gridEngine';
import { TRANSLATIONS } from '../i18n/translations';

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

describe('ISO 15118-20 EV V2G Aggregator & 4-Stage Grid-Forming Black-Start (v2.0)', () => {
  it('completes 4-stage Grid-Forming Black-Start nominally in 180s with 18,000 EVs', () => {
    const res = simulateV2gAndBlackStart(DEFAULT_V2G_BLACKSTART_REQUEST);
    expect(res.restorationStatus).toBe('RESTORED_NOMINAL');
    expect(res.totalRestorationTimeSec).toBe(180);
    expect(res.restoredLoadPct).toBe(100);
    expect(res.syncCheckPassed).toBe(true);
    expect(res.ieee1547BlackStartCompliant).toBe(true);
    expect(res.stages).toHaveLength(4);
    expect(res.stages.every((s) => s.status === 'PASSED')).toBe(true);
    expect(res.v2gFleet.dispatchableV2gPowerMw).toBeGreaterThan(45);
    expect(res.v2gFleet.postDispatchSocPct).toBeGreaterThanOrEqual(60);
    expect(res.v2gFleet.socFloorViolated).toBe(false);
  });

  it('strictly enforces commuter departure SoC floor >= 60% even if requested lower', () => {
    const res = simulateV2gAndBlackStart({
      connectedEvCount: 25000,
      fleetInitialSocPct: 82,
      commuterSocFloorPct: 30,
      dispatchDurationHours: 6,
    });
    expect(res.v2gFleet.enforcedSocFloorPct).toBe(GRID_CONSTANTS.MIN_COMMUTER_SOC_FLOOR_PCT);
    expect(res.v2gFleet.postDispatchSocPct).toBeGreaterThanOrEqual(60);
    expect(res.v2gFleet.socFloorViolated).toBe(false);
  });

  it('dispatches 0 MW when EV fleet arrives at or below commuter SoC floor', () => {
    const res = simulateV2gAndBlackStart({
      connectedEvCount: 20000,
      fleetInitialSocPct: 54,
      commuterSocFloorPct: 60,
    });
    expect(res.v2gFleet.dispatchableV2gPowerMw).toBe(0);
    expect(res.v2gFleet.dispatchedEnergyMwh).toBe(0);
    expect(res.v2gFleet.ownerDailyPayoutUsd).toBe(0);
    expect(res.v2gFleet.socFloorGuardActive).toBe(true);
    expect(res.v2gFleet.socFloorViolated).toBe(false);
  });

  it('scales dispatchable power and daily fleet revenue monotonically from 2,000 to 50,000 EVs', () => {
    const s2k = simulateV2gAndBlackStart({ connectedEvCount: 2000 });
    const s20k = simulateV2gAndBlackStart({ connectedEvCount: 20000 });
    const s50k = simulateV2gAndBlackStart({ connectedEvCount: 50000 });

    expect(s2k.v2gFleet.connectedEvCount).toBe(2000);
    expect(s50k.v2gFleet.connectedEvCount).toBe(50000);
    expect(s2k.v2gFleet.dispatchableV2gPowerMw).toBeLessThan(s20k.v2gFleet.dispatchableV2gPowerMw);
    expect(s20k.v2gFleet.dispatchableV2gPowerMw).toBeLessThan(s50k.v2gFleet.dispatchableV2gPowerMw);
    expect(s50k.v2gFleet.totalFleetDailyRevenueUsd).toBeGreaterThan(s2k.v2gFleet.totalFleetDailyRevenueUsd * 20);
  });

  it('computes peak-shaving revenue per EV owner (78% share) and avoids CO2', () => {
    const res = simulateV2gAndBlackStart({
      connectedEvCount: 24000,
      peakTariffUsdPerMwh: 260,
      offPeakChargeUsdPerMwh: 45,
    });
    expect(res.v2gFleet.ownerDailyPayoutUsd).toBeGreaterThan(1.0);
    expect(res.v2gFleet.ownerMonthlyPayoutUsd).toBeGreaterThan(22.0);
    expect(res.v2gFleet.aggregatorDailyMarginUsd).toBeGreaterThan(0);
    expect(res.v2gFleet.co2AvoidedTonnes).toBeGreaterThan(50);
  });

  it('never generates negative owner payouts when tariff spread is compressed', () => {
    const res = simulateV2gAndBlackStart({
      peakTariffUsdPerMwh: 55,
      offPeakChargeUsdPerMwh: 50,
    });
    expect(res.v2gFleet.netArbitrageSpreadUsdPerMwh).toBe(0);
    expect(res.v2gFleet.ownerDailyPayoutUsd).toBe(0);
    expect(res.v2gFleet.totalFleetDailyRevenueUsd).toBe(0);
  });

  it('aborts Stage-2 soft-start energization when GFM BESS SoC is below 25%', () => {
    const res = simulateV2gAndBlackStart({ gridFormingBessSocPct: 18 });
    expect(res.restorationStatus).toBe('BLACKSTART_ABORTED');
    expect(res.stages[1].status).toBe('ABORTED');
    expect(res.stages[2].status).toBe('ABORTED');
    expect(res.stages[3].status).toBe('ABORTED');
    expect(res.restoredLoadPct).toBe(0);
    expect(res.ieee1547BlackStartCompliant).toBe(false);
  });

  it('aborts Stage-2 energization when GFM BESS lacks 10% critical-load inrush headroom', () => {
    const res = simulateV2gAndBlackStart({ gridFormingBessMw: 150, criticalLoadMw: 160, gridFormingBessSocPct: 80 });
    expect(res.restorationStatus).toBe('BLACKSTART_ABORTED');
    expect(res.stages[1].status).toBe('ABORTED');
  });

  it('blocks Stage-3 25-SYNC relay on injected phase fault and holds critical island safely', () => {
    const res = simulateV2gAndBlackStart({ blackStartFaultInjected: true });
    expect(res.restorationStatus).toBe('PARTIAL_ISLAND_HOLD');
    expect(res.stages[1].status).toBe('PASSED');
    expect(res.stages[2].status).toBe('DEGRADED');
    expect(res.stages[3].status).toBe('ABORTED');
    expect(res.syncCheckPassed).toBe(false);
    expect(res.maxSyncPhaseErrorDeg).toBeGreaterThan(GRID_CONSTANTS.MAX_SYNC_CHECK_PHASE_ERROR_DEG);
    expect(res.peakTransformerInrushPu).toBeGreaterThan(GRID_CONSTANTS.MAX_SAFE_TRANSFORMER_INRUSH_PU);
  });

  it('upgrades partial island hold to nominal 100% restoration when EV V2G fleet expands', () => {
    const small = simulateV2gAndBlackStart({
      connectedEvCount: 2000,
      gridFormingBessMw: 240,
      criticalLoadMw: 160,
      fullMicrogridLoadMw: 620,
    });
    const large = simulateV2gAndBlackStart({
      connectedEvCount: 45000,
      gridFormingBessMw: 240,
      criticalLoadMw: 160,
      fullMicrogridLoadMw: 620,
    });
    expect(small.restorationStatus).toBe('PARTIAL_ISLAND_HOLD');
    expect(large.restorationStatus).toBe('RESTORED_NOMINAL');
    expect(large.restoredLoadPct).toBe(100);
  });

  it('builds deterministic 37-point timeline and valid IEEE 1547 / ISO 15118-20 export JSON', () => {
    expect(V2G_BLACKSTART_PRESETS.length).toBeGreaterThanOrEqual(4);
    const res = simulateV2gAndBlackStart(DEFAULT_V2G_BLACKSTART_REQUEST);
    expect(res.timeline).toHaveLength(37);
    expect(res.timeline[0].timeSec).toBe(0);
    expect(res.timeline[36].timeSec).toBe(180);

    const payload = buildIso15118BlackStartPayload(DEFAULT_V2G_BLACKSTART_REQUEST, res);
    expect(payload.schema).toBe('IEEE-1547-2018-ISO-15118-20-BLACKSTART-V2');
    expect(payload.iso15118V2gAggregator.socFloorViolated).toBe(false);
    expect(payload.gridFormingBlackStart.stages).toHaveLength(4);
    expect(payload.gridFormingBlackStart.timelineSummary.sampleCount).toBe(37);
  });

  it('provides complete bilingual EN/VI SCADA translation key parity', () => {
    const enKeys = Object.keys(TRANSLATIONS.EN).sort();
    const viKeys = Object.keys(TRANSLATIONS.VI).sort();
    expect(viKeys).toEqual(enKeys);
    for (const k of enKeys) {
      expect(TRANSLATIONS.EN[k as keyof typeof TRANSLATIONS.EN].trim().length).toBeGreaterThan(0);
      expect(TRANSLATIONS.VI[k as keyof typeof TRANSLATIONS.VI].trim().length).toBeGreaterThan(0);
    }
  });
});
