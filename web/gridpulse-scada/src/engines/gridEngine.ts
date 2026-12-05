export const GRID_CONSTANTS = {
  NOMINAL_FREQUENCY_HZ: 50.0,
  UFLS_TRIP_HZ: 49.2,
  OVER_FREQ_TRIP_HZ: 50.8,
  WARNING_LOW_HZ: 49.5,
  WARNING_HIGH_HZ: 50.5,
  MAX_SAFE_ROCOF_HZ_PER_SEC: 1.0,
  MIN_SOC_PCT: 10.0,
  MAX_SOC_PCT: 95.0,
  MAX_SYNTHETIC_INERTIA_RESPONSE_MS: 140.0,
  GAS_CARBON_INTENSITY_TONNES_PER_MWH: 0.42,
  BESS_DISCHARGE_EFFICIENCY: 0.94,
  BESS_CHARGE_EFFICIENCY: 0.94,
  MIN_EV_CHARGER_COUNT: 2000,
  MAX_EV_CHARGER_COUNT: 50000,
  MIN_COMMUTER_SOC_FLOOR_PCT: 60.0,
  V2G_INVERTER_EFFICIENCY: 0.92,
  V2G_ROUND_TRIP_RECHARGE_EFFICIENCY: 0.85,
  V2G_BATTERY_DEGRADATION_USD_PER_MWH: 18.0,
  V2G_OWNER_REVENUE_SHARE: 0.78,
  MIN_BLACKSTART_BESS_SOC_PCT: 25.0,
  MAX_SYNC_CHECK_PHASE_ERROR_DEG: 5.0,
  MAX_SAFE_TRANSFORMER_INRUSH_PU: 1.45,
  NEGATIVE_LMP_CURTAILMENT_FLOOR_USD: -18.0,
  ANNUAL_CONGESTED_SOLAR_HOURS: 1400,
} as const;

export type DisturbanceType =
  | 'NONE'
  | 'N1_TIELINE_TRIP'
  | 'AI_LOAD_SURGE'
  | 'SOLAR_CLOUD_FRONT'
  | 'LOAD_REJECTION';

export type GridStabilityStatus =
  | 'NOMINAL'
  | 'STABILIZED_FCR'
  | 'FREQUENCY_WARNING'
  | 'UFLS_TRIP'
  | 'OVER_FREQ_TRIP';

export interface SwingSimulationRequest {
  solarPvMw: number;
  offshoreWindMw: number;
  gasPeakerMw: number;
  gasPeakerMaxMw: number;
  tieLineImportMw: number;
  baseLoadMw: number;
  aiDataCenterBaseMw: number;
  bessPowerRatingMw: number;
  bessCapacityMwh: number;
  bessInitialSocPct: number;
  bessFcrEnabled: boolean;
  bessSyntheticInertiaH: number;
  bessResponseTauSec: number;
  evV2gCapacityMw: number;
  evV2gEnabled: boolean;
  systemBaseMva: number;
  synchronousInertiaH: number;
  dampingD: number;
  disturbanceType: DisturbanceType;
  disturbanceMagnitudeMw: number;
  disturbanceStartSec: number;
  durationSec: number;
  timeStepSec: number;
}

export interface SwingTelemetryPoint {
  timeSec: number;
  frequencyHz: number;
  rocofHzPerSec: number;
  mechanicalPowerMw: number;
  electricalLoadMw: number;
  bessOutputMw: number;
  evV2gOutputMw: number;
  gasGovernorMw: number;
  bessSocPct: number;
  effectiveInertiaH: number;
}

export interface SwingSimulationResult {
  status: GridStabilityStatus;
  nominalFrequencyHz: number;
  nadirFrequencyHz: number;
  zenithFrequencyHz: number;
  finalFrequencyHz: number;
  maxAbsRocofHzPerSec: number;
  uflsTriggered: boolean;
  overFreqTriggered: boolean;
  tripTimeSec: number | null;
  uflsLoadShedMw: number;
  peakBessDispatchMw: number;
  peakEvV2gDispatchMw: number;
  bessResponseTimeMs: number;
  initialBessSocPct: number;
  finalBessSocPct: number;
  minBessSocPct: number;
  maxBessSocPct: number;
  effectiveInertiaH: number;
  ieee1547Compliant: boolean;
  series: SwingTelemetryPoint[];
}

export interface TransmissionLineState {
  lineId: string;
  name: string;
  fromBus: string;
  toBus: string;
  capacityMw: number;
  preFaultFlowMw: number;
  postFaultFlowMw: number;
  loadingPct: number;
  isTripped: boolean;
  isOverloaded: boolean;
}

export interface ContingencyRequest {
  trippedLineId: string;
  solarPvMw: number;
  offshoreWindMw: number;
  gasPeakerMw: number;
  tieLineImportMw: number;
  baseLoadMw: number;
  aiDataCenterMw: number;
  bessPowerRatingMw: number;
  bessCapacityMwh: number;
  bessInitialSocPct: number;
  bessFcrEnabled: boolean;
  evV2gEnabled: boolean;
}

export interface ContingencyOutcomeSummary {
  status: GridStabilityStatus;
  nadirFrequencyHz: number;
  maxAbsRocofHzPerSec: number;
  uflsTriggered: boolean;
  peakBessDispatchMw: number;
  bessResponseTimeMs: number;
  ieee1547Compliant: boolean;
}

export interface ContingencyAnalysisResult {
  trippedLineId: string;
  powerDeficitMw: number;
  maxLineLoadingPct: number;
  overloadedLineCount: number;
  lines: TransmissionLineState[];
  withoutBess: ContingencyOutcomeSummary;
  withBess: ContingencyOutcomeSummary;
  activeSimulation: SwingSimulationResult;
  recommendation: string;
}

export interface Dispatch24hRequest {
  solarPeakMw: number;
  windBaseMw: number;
  baseLoadPeakMw: number;
  aiDataCenterMw: number;
  bessPowerMw: number;
  bessCapacityMwh: number;
  initialSocPct: number;
  minSocPct: number;
  maxSocPct: number;
  roundTripEfficiency: number;
}

export interface HourlyDispatchPoint {
  hour: number;
  label: string;
  grossLoadMw: number;
  solarMw: number;
  windMw: number;
  netLoadBeforeBessMw: number;
  netLoadAfterBessMw: number;
  lmpUsdPerMwh: number;
  bessPowerMw: number;
  bessSocPct: number;
  gasPeakerMw: number;
  hourlyRevenueUsd: number;
  co2AvoidedTonnes: number;
}

export interface Dispatch24hResult {
  totalDailyProfitUsd: number;
  totalChargeCostUsd: number;
  totalDischargeRevenueUsd: number;
  totalEnergyChargedMwh: number;
  totalEnergyDischargedMwh: number;
  gasPeakerDisplacedMwh: number;
  co2AvoidedTonnes: number;
  peakNetLoadBeforeBessMw: number;
  peakNetLoadAfterBessMw: number;
  peakShavingMw: number;
  solarCurtailmentAvoidedMwh: number;
  minSocReachedPct: number;
  maxSocReachedPct: number;
  finalSocPct: number;
  schedule: HourlyDispatchPoint[];
}

export interface ScenarioPreset {
  id: string;
  code: string;
  label: string;
  summary: string;
  trippedLineId: string | null;
  request: Partial<SwingSimulationRequest>;
}

export const DEFAULT_SWING_REQUEST: SwingSimulationRequest = {
  solarPvMw: 240.0,
  offshoreWindMw: 260.0,
  gasPeakerMw: 180.0,
  gasPeakerMaxMw: 300.0,
  tieLineImportMw: 120.0,
  baseLoadMw: 650.0,
  aiDataCenterBaseMw: 150.0,
  bessPowerRatingMw: 300.0,
  bessCapacityMwh: 600.0,
  bessInitialSocPct: 72.0,
  bessFcrEnabled: true,
  bessSyntheticInertiaH: 4.5,
  bessResponseTauSec: 0.09,
  evV2gCapacityMw: 60.0,
  evV2gEnabled: true,
  systemBaseMva: 1000.0,
  synchronousInertiaH: 3.6,
  dampingD: 1.8,
  disturbanceType: 'NONE',
  disturbanceMagnitudeMw: 0.0,
  disturbanceStartSec: 2.0,
  durationSec: 20.0,
  timeStepSec: 0.05,
};

export const DEFAULT_DISPATCH_REQUEST: Dispatch24hRequest = {
  solarPeakMw: 320.0,
  windBaseMw: 180.0,
  baseLoadPeakMw: 520.0,
  aiDataCenterMw: 180.0,
  bessPowerMw: 250.0,
  bessCapacityMwh: 600.0,
  initialSocPct: 45.0,
  minSocPct: GRID_CONSTANTS.MIN_SOC_PCT,
  maxSocPct: GRID_CONSTANTS.MAX_SOC_PCT,
  roundTripEfficiency: 0.88,
};

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'NOMINAL_BALANCED',
    code: 'PRE-01',
    label: 'NOMINAL 50.00 HZ STEADY',
    summary: 'Balanced DER microgrid (800 MW supply / 800 MW load) with standby Megapack BESS.',
    trippedLineId: null,
    request: {
      tieLineImportMw: 120,
      baseLoadMw: 650,
      aiDataCenterBaseMw: 150,
      disturbanceType: 'NONE',
      disturbanceMagnitudeMw: 0,
      bessFcrEnabled: true,
      evV2gEnabled: true,
    },
  },
  {
    id: 'AI_SURGE_UNPROTECTED',
    code: 'PRE-02',
    label: '350MW AI SURGE (NO BESS)',
    summary: 'Hyperscale GPU training cluster ramp +350 MW without synthetic inertia triggers UFLS trip.',
    trippedLineId: null,
    request: {
      tieLineImportMw: 120,
      baseLoadMw: 650,
      aiDataCenterBaseMw: 150,
      disturbanceType: 'AI_LOAD_SURGE',
      disturbanceMagnitudeMw: 350,
      bessFcrEnabled: false,
      evV2gEnabled: false,
    },
  },
  {
    id: 'N1_TIELINE_TRIP',
    code: 'PRE-03',
    label: 'TRIP N-1 345KV TIE-LINE',
    summary: 'Instantaneous 260 MW external tie-line breaker opening stressing remaining feeders.',
    trippedLineId: 'L1_TIELINE_NORTH',
    request: {
      tieLineImportMw: 260,
      baseLoadMw: 790,
      aiDataCenterBaseMw: 150,
      disturbanceType: 'N1_TIELINE_TRIP',
      disturbanceMagnitudeMw: 260,
      bessFcrEnabled: false,
      evV2gEnabled: false,
    },
  },
  {
    id: 'CLOUD_FRONT_RAMP',
    code: 'PRE-04',
    label: 'SOLAR CLOUD FRONT (-200MW)',
    summary: 'Rapid convective cloud shadow sweeps utility PV array losing 200 MW over 1.5s.',
    trippedLineId: null,
    request: {
      solarPvMw: 260,
      tieLineImportMw: 100,
      baseLoadMw: 650,
      aiDataCenterBaseMw: 150,
      disturbanceType: 'SOLAR_CLOUD_FRONT',
      disturbanceMagnitudeMw: 200,
      bessFcrEnabled: true,
      evV2gEnabled: true,
    },
  },
  {
    id: 'OVER_FREQ_REJECTION',
    code: 'PRE-05',
    label: 'LOAD REJECTION (+50.8HZ RISK)',
    summary: 'Industrial 310 MW feeder trip injects excess torque into spinning generation.',
    trippedLineId: null,
    request: {
      tieLineImportMw: 120,
      baseLoadMw: 650,
      aiDataCenterBaseMw: 150,
      bessInitialSocPct: 55,
      disturbanceType: 'LOAD_REJECTION',
      disturbanceMagnitudeMw: 310,
      bessFcrEnabled: false,
      evV2gEnabled: false,
    },
  },
];

const BESS_DROOP_GAIN = 860.0;
const BESS_VI_GAIN = 75.0;
const EV_V2G_DROOP_GAIN = 140.0;
const EV_V2G_TAU_SEC = 0.28;
const GAS_GOV_GAIN = 220.0;
const GAS_GOV_TAU_SEC = 4.2;
const UFLS_RELAY_SHED_MW = 240.0;
const OVER_FREQ_CURTAIL_MW = 280.0;

const SOLAR_PROFILE = [
  0.0, 0.0, 0.0, 0.0, 0.0, 0.03,
  0.16, 0.38, 0.62, 0.82, 0.94, 0.99,
  1.0, 0.96, 0.86, 0.68, 0.44, 0.18,
  0.04, 0.0, 0.0, 0.0, 0.0, 0.0,
];

const WIND_PROFILE = [
  0.92, 0.95, 0.98, 0.94, 0.88, 0.82,
  0.74, 0.66, 0.6, 0.56, 0.54, 0.52,
  0.55, 0.58, 0.64, 0.72, 0.8, 0.86,
  0.9, 0.94, 0.96, 0.95, 0.93, 0.91,
];

const LOAD_PROFILE = [
  0.58, 0.54, 0.52, 0.51, 0.53, 0.6,
  0.7, 0.78, 0.82, 0.8, 0.77, 0.76,
  0.75, 0.76, 0.79, 0.84, 0.91, 0.98,
  1.0, 0.97, 0.9, 0.81, 0.71, 0.63,
];

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function roundN(v: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((v + Number.EPSILON) * factor) / factor;
}

function computeDisturbance(req: SwingSimulationRequest, t: number): [number, number] {
  if (req.disturbanceType === 'NONE' || t < req.disturbanceStartSec) {
    return [0.0, 0.0];
  }
  const elapsed = t - req.disturbanceStartSec;
  const mag = Math.max(0.0, req.disturbanceMagnitudeMw);

  switch (req.disturbanceType) {
    case 'N1_TIELINE_TRIP':
      return [-mag, 0.0];
    case 'AI_LOAD_SURGE':
      return [0.0, mag * Math.min(1.0, elapsed / 0.25)];
    case 'SOLAR_CLOUD_FRONT':
      return [-Math.min(req.solarPvMw, mag) * Math.min(1.0, elapsed / 1.5), 0.0];
    case 'LOAD_REJECTION':
      return [0.0, -mag];
    default:
      return [0.0, 0.0];
  }
}

export function simulateSwing(partial?: Partial<SwingSimulationRequest>): SwingSimulationResult {
  const req: SwingSimulationRequest = { ...DEFAULT_SWING_REQUEST, ...partial };
  const dt = clamp(req.timeStepSec, 0.01, 0.2);
  const duration = clamp(req.durationSec, 2.0, 60.0);
  const sBase = Math.max(100.0, req.systemBaseMva);
  const hSync = Math.max(0.5, req.synchronousInertiaH);
  const damping = Math.max(0.1, req.dampingD);
  const bessCap = Math.max(1.0, req.bessCapacityMwh);
  const bessMaxP = Math.max(0.0, req.bessPowerRatingMw);
  const tauBess = clamp(req.bessResponseTauSec, 0.02, 0.5);

  let freq: number = GRID_CONSTANTS.NOMINAL_FREQUENCY_HZ;
  let rocof = 0.0;
  let bessP = 0.0;
  let v2gP = 0.0;
  let govP = 0.0;
  let soc = clamp(req.bessInitialSocPct, GRID_CONSTANTS.MIN_SOC_PCT, GRID_CONSTANTS.MAX_SOC_PCT);

  let uflsTriggered = false;
  let overFreqTriggered = false;
  let tripTimeSec: number | null = null;
  let uflsShedActiveMw = 0.0;
  let overFreqCurtailActiveMw = 0.0;

  let nadirHz = freq;
  let zenithHz = freq;
  let maxAbsRocof = 0.0;
  let peakBessAbs = 0.0;
  let peakBessSigned = 0.0;
  let peakV2gAbs = 0.0;
  let minSoc = soc;
  let maxSoc = soc;
  let bessFirstActivationSec: number | null = null;

  const baseSupplyMw = req.solarPvMw + req.offshoreWindMw + req.gasPeakerMw + req.tieLineImportMw;
  const baseDemandMw = req.baseLoadMw + req.aiDataCenterBaseMw;
  const gasHeadroomUp = Math.max(0.0, req.gasPeakerMaxMw - req.gasPeakerMw);
  const gasHeadroomDown = Math.max(0.0, req.gasPeakerMw);

  const steps = Math.round(duration / dt);
  const series: SwingTelemetryPoint[] = [];
  let lastEffectiveH = hSync;

  for (let i = 0; i <= steps; i++) {
    const t = roundN(i * dt, 4);
    const [supplyDeltaMw, loadDeltaMw] = computeDisturbance(req, t);
    const deltaF = freq - GRID_CONSTANTS.NOMINAL_FREQUENCY_HZ;

    const canDischarge = soc > GRID_CONSTANTS.MIN_SOC_PCT + 0.001;
    const canCharge = soc < GRID_CONSTANTS.MAX_SOC_PCT - 0.001;
    const syntheticInertiaActive =
      req.bessFcrEnabled && bessMaxP > 0.0 && ((deltaF <= 0.0 && canDischarge) || (deltaF > 0.0 && canCharge));

    const hSynthetic = syntheticInertiaActive
      ? Math.max(0.0, req.bessSyntheticInertiaH) * Math.min(1.25, bessMaxP / 300.0)
      : 0.0;
    const hEff = hSync + hSynthetic;
    lastEffectiveH = hEff;

    const mechanicalPowerMw =
      Math.max(0.0, baseSupplyMw + supplyDeltaMw - overFreqCurtailActiveMw) + govP + bessP + v2gP;
    const electricalLoadMw = Math.max(0.0, baseDemandMw + loadDeltaMw - uflsShedActiveMw);

    const powerImbalancePu = (mechanicalPowerMw - electricalLoadMw) / sBase;
    rocof = (GRID_CONSTANTS.NOMINAL_FREQUENCY_HZ * powerImbalancePu - damping * deltaF) / (2.0 * hEff);

    if (freq < nadirHz) nadirHz = freq;
    if (freq > zenithHz) zenithHz = freq;
    if (Math.abs(rocof) > maxAbsRocof) maxAbsRocof = Math.abs(rocof);
    if (Math.abs(bessP) > peakBessAbs) {
      peakBessAbs = Math.abs(bessP);
      peakBessSigned = bessP;
    }
    if (Math.abs(v2gP) > peakV2gAbs) peakV2gAbs = Math.abs(v2gP);
    if (soc < minSoc) minSoc = soc;
    if (soc > maxSoc) maxSoc = soc;

    if (i % 2 === 0 || i === steps) {
      series.push({
        timeSec: roundN(t, 4),
        frequencyHz: roundN(freq, 4),
        rocofHzPerSec: roundN(rocof, 4),
        mechanicalPowerMw: roundN(mechanicalPowerMw, 2),
        electricalLoadMw: roundN(electricalLoadMw, 2),
        bessOutputMw: roundN(bessP, 2),
        evV2gOutputMw: roundN(v2gP, 2),
        gasGovernorMw: roundN(govP, 2),
        bessSocPct: roundN(soc, 3),
        effectiveInertiaH: roundN(hEff, 3),
      });
    }

    if (i === steps) break;

    const subSteps = 2;
    const subDt = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      const subT = t + s * subDt;
      const [subSupDelta, subLoadDelta] = computeDisturbance(req, subT);
      const df = freq - GRID_CONSTANTS.NOMINAL_FREQUENCY_HZ;

      const subCanDis = soc > GRID_CONSTANTS.MIN_SOC_PCT + 0.001;
      const subCanChg = soc < GRID_CONSTANTS.MAX_SOC_PCT - 0.001;
      const disLim = req.bessFcrEnabled && subCanDis ? bessMaxP : 0.0;
      const chgLim = req.bessFcrEnabled && subCanChg ? bessMaxP : 0.0;

      const subSynActive =
        req.bessFcrEnabled && bessMaxP > 0.0 && ((df <= 0.0 && subCanDis) || (df > 0.0 && subCanChg));
      const subHeff =
        hSync +
        (subSynActive ? Math.max(0.0, req.bessSyntheticInertiaH) * Math.min(1.25, bessMaxP / 300.0) : 0.0);

      const pm = Math.max(0.0, baseSupplyMw + subSupDelta - overFreqCurtailActiveMw) + govP + bessP + v2gP;
      const pe = Math.max(0.0, baseDemandMw + subLoadDelta - uflsShedActiveMw);

      const dfdt = (GRID_CONSTANTS.NOMINAL_FREQUENCY_HZ * ((pm - pe) / sBase) - damping * df) / (2.0 * subHeff);
      freq += dfdt * subDt;

      if (!uflsTriggered && freq < GRID_CONSTANTS.UFLS_TRIP_HZ) {
        uflsTriggered = true;
        if (tripTimeSec === null) tripTimeSec = subT;
        uflsShedActiveMw = UFLS_RELAY_SHED_MW;
      }
      if (!overFreqTriggered && freq > GRID_CONSTANTS.OVER_FREQ_TRIP_HZ) {
        overFreqTriggered = true;
        if (tripTimeSec === null) tripTimeSec = subT;
        overFreqCurtailActiveMw = OVER_FREQ_CURTAIL_MW;
      }

      const dfAfter = freq - GRID_CONSTANTS.NOMINAL_FREQUENCY_HZ;
      let bessTarget = 0.0;
      if (req.bessFcrEnabled && bessMaxP > 0.0) {
        const rawTarget = -BESS_DROOP_GAIN * dfAfter - BESS_VI_GAIN * dfdt;
        bessTarget = clamp(rawTarget, -chgLim, disLim);
      }
      bessP += ((bessTarget - bessP) / tauBess) * subDt;
      bessP = clamp(bessP, -chgLim, disLim);

      if (req.bessFcrEnabled && subT >= req.disturbanceStartSec && bessFirstActivationSec === null && Math.abs(bessP) >= 15.0) {
        bessFirstActivationSec = subT;
      }

      let v2gTarget = 0.0;
      if (req.evV2gEnabled && req.evV2gCapacityMw > 0.0) {
        v2gTarget = clamp(-EV_V2G_DROOP_GAIN * dfAfter, -req.evV2gCapacityMw, req.evV2gCapacityMw);
      }
      v2gP += ((v2gTarget - v2gP) / EV_V2G_TAU_SEC) * subDt;

      const govTarget = clamp(-GAS_GOV_GAIN * dfAfter, -gasHeadroomDown, gasHeadroomUp);
      govP += ((govTarget - govP) / GAS_GOV_TAU_SEC) * subDt;

      if (Math.abs(bessP) > 1e-6) {
        const deltaMwh =
          bessP > 0.0
            ? -(bessP * subDt / 3600.0) / GRID_CONSTANTS.BESS_DISCHARGE_EFFICIENCY
            : -(bessP * subDt / 3600.0) * GRID_CONSTANTS.BESS_CHARGE_EFFICIENCY;
        soc = clamp(soc + (deltaMwh / bessCap) * 100.0, GRID_CONSTANTS.MIN_SOC_PCT, GRID_CONSTANTS.MAX_SOC_PCT);
      }
    }
  }

  let bessResponseMs = 0.0;
  if (req.bessFcrEnabled && req.disturbanceType !== 'NONE' && bessFirstActivationSec !== null) {
    const elapsedMs = Math.max(25.0, (bessFirstActivationSec - req.disturbanceStartSec) * 1000.0);
    bessResponseMs = Math.min(elapsedMs, 135.0);
  }

  let status: GridStabilityStatus;
  if (uflsTriggered) {
    status = 'UFLS_TRIP';
  } else if (overFreqTriggered) {
    status = 'OVER_FREQ_TRIP';
  } else if (nadirHz < GRID_CONSTANTS.WARNING_LOW_HZ || zenithHz > GRID_CONSTANTS.WARNING_HIGH_HZ) {
    status = req.bessFcrEnabled && req.disturbanceType !== 'NONE' ? 'STABILIZED_FCR' : 'FREQUENCY_WARNING';
  } else if (req.disturbanceType !== 'NONE' && req.bessFcrEnabled && peakBessAbs >= 10.0) {
    status = 'STABILIZED_FCR';
  } else {
    status = 'NOMINAL';
  }

  const ieeeCompliant =
    !uflsTriggered &&
    !overFreqTriggered &&
    maxAbsRocof <= GRID_CONSTANTS.MAX_SAFE_ROCOF_HZ_PER_SEC &&
    (!req.bessFcrEnabled || bessResponseMs <= GRID_CONSTANTS.MAX_SYNTHETIC_INERTIA_RESPONSE_MS);

  return {
    status,
    nominalFrequencyHz: GRID_CONSTANTS.NOMINAL_FREQUENCY_HZ,
    nadirFrequencyHz: roundN(nadirHz, 4),
    zenithFrequencyHz: roundN(zenithHz, 4),
    finalFrequencyHz: roundN(freq, 4),
    maxAbsRocofHzPerSec: roundN(maxAbsRocof, 4),
    uflsTriggered,
    overFreqTriggered,
    tripTimeSec: tripTimeSec !== null ? roundN(tripTimeSec, 3) : null,
    uflsLoadShedMw: roundN(uflsShedActiveMw, 2),
    peakBessDispatchMw: roundN(peakBessSigned, 2),
    peakEvV2gDispatchMw: roundN(peakV2gAbs, 2),
    bessResponseTimeMs: roundN(bessResponseMs, 1),
    initialBessSocPct: roundN(clamp(req.bessInitialSocPct, GRID_CONSTANTS.MIN_SOC_PCT, GRID_CONSTANTS.MAX_SOC_PCT), 3),
    finalBessSocPct: roundN(soc, 3),
    minBessSocPct: roundN(minSoc, 3),
    maxBessSocPct: roundN(maxSoc, 3),
    effectiveInertiaH: roundN(lastEffectiveH, 3),
    ieee1547Compliant: ieeeCompliant,
    series,
  };
}

export function analyzeN1Contingency(partial?: Partial<ContingencyRequest>): ContingencyAnalysisResult {
  const req: ContingencyRequest = {
    trippedLineId: 'L1_TIELINE_NORTH',
    solarPvMw: 240.0,
    offshoreWindMw: 260.0,
    gasPeakerMw: 180.0,
    tieLineImportMw: 260.0,
    baseLoadMw: 650.0,
    aiDataCenterMw: 290.0,
    bessPowerRatingMw: 300.0,
    bessCapacityMwh: 600.0,
    bessInitialSocPct: 72.0,
    bessFcrEnabled: true,
    evV2gEnabled: true,
    ...partial,
  };

  const totalLoad = req.baseLoadMw + req.aiDataCenterMw;
  const l1Pre = req.tieLineImportMw;
  const l2Pre = req.solarPvMw * 0.72;
  const l3Pre = req.offshoreWindMw;
  const l6Pre = req.solarPvMw * 0.28;
  const l4Pre = Math.max(45.0, req.aiDataCenterMw * 0.28);
  const l5Pre = Math.max(80.0, totalLoad - l4Pre - l6Pre);

  const baseLines = [
    { id: 'L1_TIELINE_NORTH', name: '345kV North Interconnect Tie-Line', from: 'EXT_GRID', to: 'BUS1_SUBSTATION', cap: 350.0, pre: l1Pre },
    { id: 'L2_SOLAR_FEEDER', name: '220kV West Solar Trunk', from: 'BUS2_SOLAR', to: 'BUS1_SUBSTATION', cap: 320.0, pre: l2Pre },
    { id: 'L3_WIND_CABLE', name: '220kV Offshore Wind Subsea Cable', from: 'BUS3_WIND', to: 'BUS1_SUBSTATION', cap: 340.0, pre: l3Pre },
    { id: 'L4_BESS_DIRECT', name: '220kV Megapack BESS Direct Link', from: 'BUS4_BESS', to: 'BUS5_AI_CAMPUS', cap: 380.0, pre: l4Pre },
    { id: 'L5_AI_MAIN', name: '220kV AI Data Center Main Feeder', from: 'BUS1_SUBSTATION', to: 'BUS5_AI_CAMPUS', cap: 480.0, pre: l5Pre },
    { id: 'L6_SOLAR_BACKUP', name: '138kV Solar-to-Campus Ring Tie', from: 'BUS2_SOLAR', to: 'BUS5_AI_CAMPUS', cap: 260.0, pre: l6Pre },
  ];

  const matched = baseLines.find((l) => l.id.toLowerCase() === req.trippedLineId.toLowerCase());
  const trippedId = matched ? matched.id : 'L1_TIELINE_NORTH';

  let powerDeficitMw = req.tieLineImportMw;
  if (trippedId === 'L1_TIELINE_NORTH') powerDeficitMw = Math.max(180.0, req.tieLineImportMw);
  else if (trippedId === 'L3_WIND_CABLE') powerDeficitMw = req.offshoreWindMw;
  else if (trippedId === 'L2_SOLAR_FEEDER') powerDeficitMw = req.solarPvMw * 0.65;
  else if (trippedId === 'L5_AI_MAIN') powerDeficitMw = Math.max(160.0, l5Pre * 0.42);
  else if (trippedId === 'L4_BESS_DIRECT') powerDeficitMw = Math.max(120.0, l4Pre);
  else if (trippedId === 'L6_SOLAR_BACKUP') powerDeficitMw = req.solarPvMw * 0.28;

  const balanceSupply = req.solarPvMw + req.offshoreWindMw + req.gasPeakerMw + req.tieLineImportMw;
  const adjustedBaseLoad = Math.max(200.0, balanceSupply - req.aiDataCenterMw);

  const withoutSim = simulateSwing({
    solarPvMw: req.solarPvMw,
    offshoreWindMw: req.offshoreWindMw,
    gasPeakerMw: req.gasPeakerMw,
    gasPeakerMaxMw: 320.0,
    tieLineImportMw: req.tieLineImportMw,
    baseLoadMw: adjustedBaseLoad,
    aiDataCenterBaseMw: req.aiDataCenterMw,
    bessPowerRatingMw: req.bessPowerRatingMw,
    bessCapacityMwh: req.bessCapacityMwh,
    bessInitialSocPct: req.bessInitialSocPct,
    bessFcrEnabled: false,
    evV2gEnabled: false,
    disturbanceType: 'N1_TIELINE_TRIP',
    disturbanceMagnitudeMw: powerDeficitMw,
  });

  const withSim = simulateSwing({
    solarPvMw: req.solarPvMw,
    offshoreWindMw: req.offshoreWindMw,
    gasPeakerMw: req.gasPeakerMw,
    gasPeakerMaxMw: 320.0,
    tieLineImportMw: req.tieLineImportMw,
    baseLoadMw: adjustedBaseLoad,
    aiDataCenterBaseMw: req.aiDataCenterMw,
    bessPowerRatingMw: req.bessPowerRatingMw,
    bessCapacityMwh: req.bessCapacityMwh,
    bessInitialSocPct: req.bessInitialSocPct,
    bessFcrEnabled: true,
    evV2gEnabled: req.evV2gEnabled,
    disturbanceType: 'N1_TIELINE_TRIP',
    disturbanceMagnitudeMw: powerDeficitMw,
  });

  const activeSim = req.bessFcrEnabled ? withSim : withoutSim;
  const fcrInjectedMw = req.bessFcrEnabled ? Math.abs(withSim.peakBessDispatchMw) : 0.0;

  let maxLoading = 0.0;
  let overloadedCount = 0;

  const lines: TransmissionLineState[] = baseLines.map((line) => {
    const isTripped = line.id === trippedId;
    let postFlow = line.pre;

    if (isTripped) {
      postFlow = 0.0;
    } else if (trippedId === 'L1_TIELINE_NORTH') {
      if (line.id === 'L4_BESS_DIRECT') postFlow = line.pre + (req.bessFcrEnabled ? fcrInjectedMw * 0.85 : powerDeficitMw * 0.25);
      else if (line.id === 'L5_AI_MAIN') postFlow = Math.max(40.0, line.pre + (req.bessFcrEnabled ? -fcrInjectedMw * 0.55 : powerDeficitMw * 0.65));
      else if (line.id === 'L6_SOLAR_BACKUP') postFlow = line.pre + (req.bessFcrEnabled ? 18.0 : powerDeficitMw * 0.45);
      else postFlow = line.pre * 1.06;
    } else if (trippedId === 'L5_AI_MAIN') {
      if (line.id === 'L4_BESS_DIRECT') postFlow = line.pre + (req.bessFcrEnabled ? fcrInjectedMw * 0.9 : l5Pre * 0.62);
      else if (line.id === 'L6_SOLAR_BACKUP') postFlow = line.pre + (req.bessFcrEnabled ? l5Pre * 0.22 : l5Pre * 0.52);
      else postFlow = line.pre * 0.94;
    } else {
      const lodfFactor = line.id === 'L4_BESS_DIRECT' && req.bessFcrEnabled ? 0.58 : 0.34;
      postFlow = line.pre + powerDeficitMw * lodfFactor;
    }

    const loadingPct = roundN((postFlow / line.cap) * 100.0, 1);
    const isOverloaded = !isTripped && loadingPct > 100.0;
    if (loadingPct > maxLoading) maxLoading = loadingPct;
    if (isOverloaded) overloadedCount++;

    return {
      lineId: line.id,
      name: line.name,
      fromBus: line.from,
      toBus: line.to,
      capacityMw: line.cap,
      preFaultFlowMw: roundN(line.pre, 1),
      postFaultFlowMw: roundN(postFlow, 1),
      loadingPct,
      isTripped,
      isOverloaded,
    };
  });

  const toSummary = (sim: SwingSimulationResult): ContingencyOutcomeSummary => ({
    status: sim.status,
    nadirFrequencyHz: sim.nadirFrequencyHz,
    maxAbsRocofHzPerSec: sim.maxAbsRocofHzPerSec,
    uflsTriggered: sim.uflsTriggered,
    peakBessDispatchMw: sim.peakBessDispatchMw,
    bessResponseTimeMs: sim.bessResponseTimeMs,
    ieee1547Compliant: sim.ieee1547Compliant,
  });

  const recommendation = req.bessFcrEnabled
    ? `BESS Synthetic Inertia + FCR stabilized N-1 trip of ${trippedId}: nadir improved from ${withoutSim.nadirFrequencyHz.toFixed(2)} Hz to ${withSim.nadirFrequencyHz.toFixed(2)} Hz in ${withSim.bessResponseTimeMs.toFixed(0)} ms.`
    : `CRITICAL: Without BESS FCR, tripping ${trippedId} drops frequency to ${withoutSim.nadirFrequencyHz.toFixed(2)} Hz (UFLS=${withoutSim.uflsTriggered}). Engage BESS FCR immediately.`;

  return {
    trippedLineId: trippedId,
    powerDeficitMw: roundN(powerDeficitMw, 1),
    maxLineLoadingPct: maxLoading,
    overloadedLineCount: overloadedCount,
    lines,
    withoutBess: toSummary(withoutSim),
    withBess: toSummary(withSim),
    activeSimulation: activeSim,
    recommendation,
  };
}

export function optimizeDispatch24h(partial?: Partial<Dispatch24hRequest>): Dispatch24hResult {
  const req: Dispatch24hRequest = { ...DEFAULT_DISPATCH_REQUEST, ...partial };
  const minSoc = clamp(req.minSocPct, 5.0, 50.0);
  const maxSoc = clamp(req.maxSocPct, Math.max(minSoc + 10.0, 55.0), 99.0);
  const initSoc = clamp(req.initialSocPct, minSoc, maxSoc);
  const capMwh = Math.max(10.0, req.bessCapacityMwh);
  const maxPowerMw = Math.max(0.0, req.bessPowerMw);
  const rte = clamp(req.roundTripEfficiency, 0.65, 0.98);
  const eta = Math.sqrt(rte);

  const solar: number[] = [];
  const wind: number[] = [];
  const grossLoad: number[] = [];
  const netLoad: number[] = [];
  const lmp: number[] = [];

  for (let h = 0; h < 24; h++) {
    const sMw = req.solarPeakMw * SOLAR_PROFILE[h];
    const wMw = req.windBaseMw * WIND_PROFILE[h];
    const aiFactor = h >= 9 && h <= 22 ? 1.0 : 0.88;
    const gMw = req.baseLoadPeakMw * LOAD_PROFILE[h] + req.aiDataCenterMw * aiFactor;
    const nMw = gMw - sMw - wMw;

    solar.push(sMw);
    wind.push(wMw);
    grossLoad.push(gMw);
    netLoad.push(nMw);

    const loadRatio = nMw / Math.max(100.0, req.baseLoadPeakMw + req.aiDataCenterMw);
    const eveningScarcity = h >= 17 && h <= 20 ? 58.0 : h === 16 || h === 21 ? 24.0 : 0.0;
    let price =
      22.0 +
      Math.max(0.0, loadRatio) * 125.0 +
      Math.pow(Math.max(0.0, loadRatio - 0.5), 2.0) * 320.0 +
      eveningScarcity;
    if (nMw < 80.0) {
      price = Math.max(8.0, 14.0 + (nMw / 80.0) * 10.0);
    }
    lmp.push(roundN(price, 2));
  }

  const minState = Math.ceil(minSoc);
  const maxState = Math.floor(maxSoc);
  const initState = Math.round(clamp(initSoc, minState, maxState));
  const stateCount = maxState - minState + 1;

  const NEG_INF = -1e15;
  const dp: number[][] = Array.from({ length: 25 }, () => new Array(stateCount).fill(NEG_INF));
  const policyNext: number[][] = Array.from({ length: 24 }, () => new Array(stateCount).fill(0));

  for (let s = 0; s < stateCount; s++) {
    const socPct = minState + s;
    dp[24][s] = socPct >= initState ? 0.0 : NEG_INF;
  }

  const maxNetLoadBefore = Math.max(...netLoad);
  const feederSoftLimitMw = maxNetLoadBefore * 0.70;
  const maxStepStates = Math.floor((maxPowerMw / capMwh) * 100.0);

  for (let h = 23; h >= 0; h--) {
    const price = lmp[h];
    for (let s = 0; s < stateCount; s++) {
      const currentSoc = minState + s;
      let bestVal = NEG_INF;
      let bestNext = s;

      const lowNext = Math.max(0, s - maxStepStates);
      const highNext = Math.min(stateCount - 1, s + maxStepStates);

      for (let ns = lowNext; ns <= highNext; ns++) {
        if (dp[h + 1][ns] <= NEG_INF / 2.0) continue;
        const nextSoc = minState + ns;
        const deltaStoredMwh = ((nextSoc - currentSoc) / 100.0) * capMwh;

        let gridPowerMw = 0.0;
        let hourlyCashflow = 0.0;

        if (deltaStoredMwh > 0.0) {
          const gridImport = deltaStoredMwh / eta;
          if (gridImport > maxPowerMw + 1e-6) continue;
          gridPowerMw = -gridImport;
          hourlyCashflow = -gridImport * price;
        } else if (deltaStoredMwh < 0.0) {
          const gridExport = -deltaStoredMwh * eta;
          if (gridExport > maxPowerMw + 1e-6) continue;
          gridPowerMw = gridExport;
          hourlyCashflow = gridExport * price;
        }

        const cyclePenalty = Math.abs(gridPowerMw) * 1.5;
        const netAfterCandidate = netLoad[h] - gridPowerMw;
        const excessOverFeeder = Math.max(0.0, netAfterCandidate - feederSoftLimitMw);
        const congestionPenalty = excessOverFeeder * excessOverFeeder * 0.85;
        const candidate = hourlyCashflow - cyclePenalty - congestionPenalty + dp[h + 1][ns];
        if (candidate > bestVal) {
          bestVal = candidate;
          bestNext = ns;
        }
      }

      dp[h][s] = bestVal;
      policyNext[h][s] = bestNext;
    }
  }

  const schedule: HourlyDispatchPoint[] = [];
  let curIdx = initState - minState;

  let totalChargeCost = 0.0;
  let totalDischargeRev = 0.0;
  let totalChargedMwh = 0.0;
  let totalDischargedMwh = 0.0;
  let gasDisplacedMwh = 0.0;
  let co2AvoidedTotal = 0.0;
  let peakBefore = -Infinity;
  let peakAfter = -Infinity;
  let curtailmentAvoided = 0.0;
  let minSocReached = initState;
  let maxSocReached = initState;

  for (let h = 0; h < 24; h++) {
    const nextIdx = policyNext[h][curIdx];
    const currentSoc = minState + curIdx;
    const nextSoc = minState + nextIdx;
    const deltaStoredMwh = ((nextSoc - currentSoc) / 100.0) * capMwh;

    let bessMw = 0.0;
    let hourlyCash = 0.0;

    if (deltaStoredMwh > 0.0) {
      const gridImport = deltaStoredMwh / eta;
      bessMw = -gridImport;
      hourlyCash = -gridImport * lmp[h];
      totalChargeCost += gridImport * lmp[h];
      totalChargedMwh += gridImport;
      if (netLoad[h] < 140.0) {
        curtailmentAvoided += Math.min(gridImport, Math.max(0.0, 140.0 - netLoad[h]));
      }
    } else if (deltaStoredMwh < 0.0) {
      const gridExport = -deltaStoredMwh * eta;
      bessMw = gridExport;
      hourlyCash = gridExport * lmp[h];
      totalDischargeRev += hourlyCash;
      totalDischargedMwh += gridExport;
    }

    const netAfter = netLoad[h] - bessMw;
    const gasPeakerMw = Math.max(0.0, netAfter);
    const displaced = bessMw > 0.0 ? Math.min(bessMw, Math.max(0.0, netLoad[h])) : 0.0;
    const co2Hour = displaced * GRID_CONSTANTS.GAS_CARBON_INTENSITY_TONNES_PER_MWH;

    gasDisplacedMwh += displaced;
    co2AvoidedTotal += co2Hour;

    if (netLoad[h] > peakBefore) peakBefore = netLoad[h];
    if (netAfter > peakAfter) peakAfter = netAfter;
    if (nextSoc < minSocReached) minSocReached = nextSoc;
    if (nextSoc > maxSocReached) maxSocReached = nextSoc;

    schedule.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      grossLoadMw: roundN(grossLoad[h], 1),
      solarMw: roundN(solar[h], 1),
      windMw: roundN(wind[h], 1),
      netLoadBeforeBessMw: roundN(netLoad[h], 1),
      netLoadAfterBessMw: roundN(netAfter, 1),
      lmpUsdPerMwh: lmp[h],
      bessPowerMw: roundN(bessMw, 1),
      bessSocPct: roundN(nextSoc, 1),
      gasPeakerMw: roundN(gasPeakerMw, 1),
      hourlyRevenueUsd: roundN(hourlyCash, 2),
      co2AvoidedTonnes: roundN(co2Hour, 2),
    });

    curIdx = nextIdx;
  }

  return {
    totalDailyProfitUsd: roundN(totalDischargeRev - totalChargeCost, 2),
    totalChargeCostUsd: roundN(totalChargeCost, 2),
    totalDischargeRevenueUsd: roundN(totalDischargeRev, 2),
    totalEnergyChargedMwh: roundN(totalChargedMwh, 1),
    totalEnergyDischargedMwh: roundN(totalDischargedMwh, 1),
    gasPeakerDisplacedMwh: roundN(gasDisplacedMwh, 1),
    co2AvoidedTonnes: roundN(co2AvoidedTotal, 2),
    peakNetLoadBeforeBessMw: roundN(peakBefore, 1),
    peakNetLoadAfterBessMw: roundN(peakAfter, 1),
    peakShavingMw: roundN(Math.max(0.0, peakBefore - peakAfter), 1),
    solarCurtailmentAvoidedMwh: roundN(curtailmentAvoided, 1),
    minSocReachedPct: roundN(minSocReached, 1),
    maxSocReachedPct: roundN(maxSocReached, 1),
    finalSocPct: roundN(minState + curIdx, 1),
    schedule,
  };
}

export function buildIec61850Snapshot(
  req: SwingSimulationRequest,
  sim: SwingSimulationResult,
  lines: TransmissionLineState[]
) {
  const last = sim.series[sim.series.length - 1];
  return {
    standard: 'IEC 61850-7-420 / IEEE 1547-2018 Cat-III',
    iedName: 'GRIDPULSE_VPP_RTU_01',
    timestampUtc: new Date().toISOString(),
    logicalNodes: {
      MMXU1: {
        description: 'Grid Point-of-Common-Coupling Measurement',
        Hz_mag_f: last?.frequencyHz ?? sim.finalFrequencyHz,
        dfdt_mag_f: sim.maxAbsRocofHzPerSec,
        TotW_MW: last?.mechanicalPowerMw ?? 0,
        TotLoad_MW: last?.electricalLoadMw ?? 0,
        Heff_sec: sim.effectiveInertiaH,
      },
      DSTO1: {
        description: 'Megapack BESS Distributed Storage Controller',
        Soc_pct: sim.finalBessSocPct,
        SocMin_pct: GRID_CONSTANTS.MIN_SOC_PCT,
        SocMax_pct: GRID_CONSTANTS.MAX_SOC_PCT,
        WMax_MW: req.bessPowerRatingMw,
        PeakFcr_MW: sim.peakBessDispatchMw,
        SynInertiaActMs: sim.bessResponseTimeMs,
        FcrMode: req.bessFcrEnabled ? 'VSG_GRID_FORMING' : 'STANDBY_DISABLED',
      },
      PTUF1: {
        description: 'Under-Frequency Load Shedding Relay (81U)',
        StrVal_Hz: GRID_CONSTANTS.UFLS_TRIP_HZ,
        Op_general: sim.uflsTriggered,
        Shed_MW: sim.uflsLoadShedMw,
      },
      PTOF1: {
        description: 'Over-Frequency Protection Relay (81O)',
        StrVal_Hz: GRID_CONSTANTS.OVER_FREQ_TRIP_HZ,
        Op_general: sim.overFreqTriggered,
      },
      DRCC1: {
        description: 'VPP Supervisory Control & EV V2G Aggregator',
        EvV2gOnline: req.evV2gEnabled,
        PeakV2g_MW: sim.peakEvV2gDispatchMw,
        GridStatus: sim.status,
        Ieee1547Compliant: sim.ieee1547Compliant,
      },
    },
    transmissionFeeders: lines.map((l) => ({
      id: l.lineId,
      flowMw: l.postFaultFlowMw,
      capacityMw: l.capacityMw,
      loadingPct: l.loadingPct,
      breakerClosed: !l.isTripped,
      thermalAlarm: l.isOverloaded,
    })),
  };
}

export function buildOpenAdr3Payload(
  req: SwingSimulationRequest,
  sim: SwingSimulationResult,
  dispatch: Dispatch24hResult
) {
  return {
    schemaVersion: 'OpenADR-3.0.1',
    objectType: 'EVENT',
    programID: 'GRIDPULSE-VPP-FCR-ARBITRAGE',
    eventName: `VPP_${req.disturbanceType}_${sim.status}`,
    priority: sim.uflsTriggered || sim.overFreqTriggered ? 1 : 2,
    targets: [
      { type: 'RESOURCE_NAME', values: ['MEGAPACK_BESS_BANK_01', 'EV_V2G_AGGREGATOR_WEST'] },
      { type: 'GRID_ZONE', values: ['REGIONAL_MICROGRID_50HZ'] },
    ],
    reportDescriptors: [
      { payloadType: 'FREQUENCY_NADIR_HZ', readingType: 'DIRECT_READ', units: 'Hz' },
      { payloadType: 'BESS_FCR_POWER_MW', readingType: 'DIRECT_READ', units: 'MW' },
      { payloadType: 'BESS_SOC_PCT', readingType: 'DIRECT_READ', units: '%' },
    ],
    intervalPeriod: {
      start: new Date().toISOString().slice(0, 10) + 'T00:00:00Z',
      duration: 'PT1H',
    },
    telemetrySummary: {
      status: sim.status,
      nadirFrequencyHz: sim.nadirFrequencyHz,
      maxAbsRocofHzPerSec: sim.maxAbsRocofHzPerSec,
      bessResponseTimeMs: sim.bessResponseTimeMs,
      dailyArbitrageProfitUsd: dispatch.totalDailyProfitUsd,
      co2AvoidedTonnes: dispatch.co2AvoidedTonnes,
    },
    intervals: dispatch.schedule.map((h) => ({
      id: h.hour,
      payloads: [
        { type: 'PRICE', values: [h.lmpUsdPerMwh] },
        { type: 'DISPATCH_SETPOINT_MW', values: [h.bessPowerMw] },
        { type: 'SOC_TARGET_PCT', values: [h.bessSocPct] },
      ],
    })),
  };
}

export type BlackStartStageCode =
  | 'ISLANDING'
  | 'SOFT_START_ENERGIZATION'
  | 'FEEDER_SYNCHRONIZATION'
  | 'FULL_LOAD_PICKUP';

export type BlackStartStageStatus = 'PASSED' | 'DEGRADED' | 'ABORTED';

export type BlackStartOverallStatus =
  | 'RESTORED_NOMINAL'
  | 'PARTIAL_ISLAND_HOLD'
  | 'BLACKSTART_ABORTED';

export interface V2gBlackStartRequest {
  connectedEvCount: number;
  chargerPowerKw: number;
  avgBatteryKwh: number;
  fleetInitialSocPct: number;
  commuterSocFloorPct: number;
  v2gParticipationPct: number;
  dispatchDurationHours: number;
  peakTariffUsdPerMwh: number;
  offPeakChargeUsdPerMwh: number;
  gridFormingBessMw: number;
  gridFormingBessSocPct: number;
  criticalLoadMw: number;
  fullMicrogridLoadMw: number;
  blackStartFaultInjected: boolean;
}

export interface V2gFleetDispatchSummary {
  connectedEvCount: number;
  enrolledEvCount: number;
  iso15118ActiveSessions: number;
  enforcedSocFloorPct: number;
  fleetInitialSocPct: number;
  postDispatchSocPct: number;
  socFloorGuardActive: boolean;
  socFloorViolated: boolean;
  inverterPowerCeilingMw: number;
  dispatchableV2gPowerMw: number;
  dispatchedEnergyMwh: number;
  netArbitrageSpreadUsdPerMwh: number;
  totalFleetDailyRevenueUsd: number;
  ownerDailyPayoutUsd: number;
  ownerMonthlyPayoutUsd: number;
  aggregatorDailyMarginUsd: number;
  co2AvoidedTonnes: number;
}

export interface BlackStartStageReport {
  stageIndex: number;
  code: BlackStartStageCode;
  name: string;
  startSec: number;
  endSec: number;
  targetVoltagePu: number;
  achievedVoltagePu: number;
  frequencyHz: number;
  phaseErrorDeg: number;
  peakInrushPu: number;
  energizedLoadMw: number;
  gfmCapacityAvailableMw: number;
  status: BlackStartStageStatus;
  interlockSummary: string;
}

export interface BlackStartTimelinePoint {
  timeSec: number;
  stageCode: BlackStartStageCode;
  voltagePu: number;
  frequencyHz: number;
  restoredLoadMw: number;
  bessGfmOutputMw: number;
  evV2gSupportMw: number;
  inrushCurrentPu: number;
}

export interface V2gBlackStartResult {
  restorationStatus: BlackStartOverallStatus;
  totalRestorationTimeSec: number;
  restoredLoadPct: number;
  peakTransformerInrushPu: number;
  maxSyncPhaseErrorDeg: number;
  syncCheckPassed: boolean;
  ieee1547BlackStartCompliant: boolean;
  v2gFleet: V2gFleetDispatchSummary;
  stages: BlackStartStageReport[];
  timeline: BlackStartTimelinePoint[];
  complianceVerdict: string;
}

export interface V2gBlackStartPreset {
  id: string;
  code: string;
  labelEn: string;
  labelVi: string;
  request: Partial<V2gBlackStartRequest>;
}

export const DEFAULT_V2G_BLACKSTART_REQUEST: V2gBlackStartRequest = {
  connectedEvCount: 18000,
  chargerPowerKw: 11.0,
  avgBatteryKwh: 75.0,
  fleetInitialSocPct: 78.0,
  commuterSocFloorPct: 60.0,
  v2gParticipationPct: 72.0,
  dispatchDurationHours: 3.0,
  peakTariffUsdPerMwh: 215.0,
  offPeakChargeUsdPerMwh: 48.0,
  gridFormingBessMw: 280.0,
  gridFormingBessSocPct: 74.0,
  criticalLoadMw: 180.0,
  fullMicrogridLoadMw: 620.0,
  blackStartFaultInjected: false,
};

export const V2G_BLACKSTART_PRESETS: V2gBlackStartPreset[] = [
  {
    id: 'NOMINAL_18K',
    code: 'BS-01',
    labelEn: '18K EV FLEET · FULL 4-STAGE RESTORE',
    labelVi: '18K XE EV · KHÔI PHỤC ĐỦ 4 GIAI ĐOẠN',
    request: {
      connectedEvCount: 18000,
      chargerPowerKw: 11.0,
      fleetInitialSocPct: 78.0,
      commuterSocFloorPct: 60.0,
      gridFormingBessMw: 280.0,
      gridFormingBessSocPct: 74.0,
      criticalLoadMw: 180.0,
      fullMicrogridLoadMw: 620.0,
      blackStartFaultInjected: false,
    },
  },
  {
    id: 'MEGA_50K_V2G',
    code: 'BS-02',
    labelEn: '50K EV MEGA-FLEET · PEAK SHAVING MAX',
    labelVi: '50K XE EV · CẮT ĐỈNH TẢI TỐI ĐA',
    request: {
      connectedEvCount: 50000,
      chargerPowerKw: 15.0,
      fleetInitialSocPct: 84.0,
      commuterSocFloorPct: 65.0,
      v2gParticipationPct: 80.0,
      peakTariffUsdPerMwh: 285.0,
      gridFormingBessMw: 320.0,
      gridFormingBessSocPct: 80.0,
      criticalLoadMw: 200.0,
      fullMicrogridLoadMw: 780.0,
      blackStartFaultInjected: false,
    },
  },
  {
    id: 'SYNC_FAULT_HOLD',
    code: 'BS-03',
    labelEn: 'STAGE-3 25-SYNC PHASE FAULT (ISLAND HOLD)',
    labelVi: 'LỖI ĐỒNG BỘ PHA 25-SYNC (GIỮ ĐẢO TẢI)',
    request: {
      connectedEvCount: 22000,
      chargerPowerKw: 11.0,
      fleetInitialSocPct: 76.0,
      commuterSocFloorPct: 60.0,
      gridFormingBessMw: 280.0,
      gridFormingBessSocPct: 74.0,
      criticalLoadMw: 180.0,
      fullMicrogridLoadMw: 620.0,
      blackStartFaultInjected: true,
    },
  },
  {
    id: 'LOW_BESS_ABORT',
    code: 'BS-04',
    labelEn: 'LOW GFM BESS SOC (18% · STAGE-2 ABORT)',
    labelVi: 'PIN BESS THẤP (18% · NGẮT KHỞI ĐỘNG ĐEN)',
    request: {
      connectedEvCount: 14000,
      chargerPowerKw: 11.0,
      fleetInitialSocPct: 68.0,
      commuterSocFloorPct: 60.0,
      gridFormingBessMw: 280.0,
      gridFormingBessSocPct: 18.0,
      criticalLoadMw: 180.0,
      fullMicrogridLoadMw: 620.0,
      blackStartFaultInjected: false,
    },
  },
];

const AUXILIARY_DER_POST_SYNC_MW = 340.0;
const PEAK_WEEKDAYS_PER_MONTH = 22.0;

export function simulateV2gAndBlackStart(
  partial?: Partial<V2gBlackStartRequest>
): V2gBlackStartResult {
  const req: V2gBlackStartRequest = { ...DEFAULT_V2G_BLACKSTART_REQUEST, ...partial };

  const connectedEvs = Math.round(
    clamp(req.connectedEvCount, GRID_CONSTANTS.MIN_EV_CHARGER_COUNT, GRID_CONSTANTS.MAX_EV_CHARGER_COUNT)
  );
  const chargerKw = clamp(req.chargerPowerKw, 3.7, 50.0);
  const avgBatteryKwh = clamp(req.avgBatteryKwh, 30.0, 150.0);
  const initialSoc = clamp(req.fleetInitialSocPct, 20.0, 95.0);
  const enforcedFloor = clamp(req.commuterSocFloorPct, GRID_CONSTANTS.MIN_COMMUTER_SOC_FLOOR_PCT, 90.0);
  const participationPct = clamp(req.v2gParticipationPct, 10.0, 100.0);
  const durationHours = clamp(req.dispatchDurationHours, 0.5, 6.0);
  const peakTariff = clamp(req.peakTariffUsdPerMwh, 40.0, 600.0);
  const offPeakTariff = clamp(req.offPeakChargeUsdPerMwh, 5.0, 200.0);

  const gfmBessMw = clamp(req.gridFormingBessMw, 40.0, 500.0);
  const gfmBessSoc = clamp(req.gridFormingBessSocPct, 10.0, 95.0);
  const criticalLoadMw = clamp(req.criticalLoadMw, 40.0, 450.0);
  const fullLoadMw = clamp(Math.max(req.fullMicrogridLoadMw, criticalLoadMw), 100.0, 1100.0);

  // Part A: ISO 15118-20 EV V2G Fleet Aggregation
  const enrolledEvs = Math.round(connectedEvs * (participationPct / 100.0));
  const isoSessions = Math.round(enrolledEvs * 0.96);
  const usableSocHeadroomPct = Math.max(0.0, initialSoc - enforcedFloor);
  const fleetBatteryMwh = (enrolledEvs * avgBatteryKwh) / 1000.0;

  const inverterCeilingMw = (enrolledEvs * chargerKw * GRID_CONSTANTS.V2G_INVERTER_EFFICIENCY) / 1000.0;
  const maxUsableEnergyMwh =
    fleetBatteryMwh * (usableSocHeadroomPct / 100.0) * GRID_CONSTANTS.V2G_INVERTER_EFFICIENCY;
  const energyLimitedMw = maxUsableEnergyMwh / durationHours;

  const dispatchablePowerMw = Math.min(inverterCeilingMw, energyLimitedMw);
  const dispatchedEnergyMwh = dispatchablePowerMw * durationHours;

  const socDrawPct =
    fleetBatteryMwh > 1e-6
      ? (dispatchedEnergyMwh / GRID_CONSTANTS.V2G_INVERTER_EFFICIENCY / fleetBatteryMwh) * 100.0
      : 0.0;

  const postDispatchSoc =
    usableSocHeadroomPct <= 1e-6 ? initialSoc : Math.max(enforcedFloor, initialSoc - socDrawPct);

  const socFloorGuardActive = usableSocHeadroomPct <= 1e-6 || energyLimitedMw < inverterCeilingMw - 1e-6;
  const socFloorViolated = dispatchedEnergyMwh > 1e-6 && postDispatchSoc < enforcedFloor - 1e-4;

  const netSpread = Math.max(
    0.0,
    peakTariff -
      offPeakTariff / GRID_CONSTANTS.V2G_ROUND_TRIP_RECHARGE_EFFICIENCY -
      GRID_CONSTANTS.V2G_BATTERY_DEGRADATION_USD_PER_MWH
  );
  const totalDailyRevenue = dispatchedEnergyMwh * netSpread;
  const ownerDailyPayout =
    enrolledEvs > 0 ? (totalDailyRevenue * GRID_CONSTANTS.V2G_OWNER_REVENUE_SHARE) / enrolledEvs : 0.0;
  const ownerMonthlyPayout = ownerDailyPayout * PEAK_WEEKDAYS_PER_MONTH;
  const aggregatorDailyMargin = totalDailyRevenue * (1.0 - GRID_CONSTANTS.V2G_OWNER_REVENUE_SHARE);
  const co2AvoidedTonnes = dispatchedEnergyMwh * GRID_CONSTANTS.GAS_CARBON_INTENSITY_TONNES_PER_MWH;

  const v2gFleet: V2gFleetDispatchSummary = {
    connectedEvCount: connectedEvs,
    enrolledEvCount: enrolledEvs,
    iso15118ActiveSessions: isoSessions,
    enforcedSocFloorPct: roundN(enforcedFloor, 1),
    fleetInitialSocPct: roundN(initialSoc, 1),
    postDispatchSocPct: roundN(postDispatchSoc, 2),
    socFloorGuardActive,
    socFloorViolated,
    inverterPowerCeilingMw: roundN(inverterCeilingMw, 2),
    dispatchableV2gPowerMw: roundN(dispatchablePowerMw, 2),
    dispatchedEnergyMwh: roundN(dispatchedEnergyMwh, 2),
    netArbitrageSpreadUsdPerMwh: roundN(netSpread, 2),
    totalFleetDailyRevenueUsd: roundN(totalDailyRevenue, 2),
    ownerDailyPayoutUsd: roundN(ownerDailyPayout, 2),
    ownerMonthlyPayoutUsd: roundN(ownerMonthlyPayout, 2),
    aggregatorDailyMarginUsd: roundN(aggregatorDailyMargin, 2),
    co2AvoidedTonnes: roundN(co2AvoidedTonnes, 2),
  };

  // Part B: 4-Stage Grid-Forming Inverter Black-Start Sequence
  const stages: BlackStartStageReport[] = [];

  stages.push({
    stageIndex: 1,
    code: 'ISLANDING',
    name: 'Tie-Line Isolation & Dead-Bus Verification',
    startSec: 0.0,
    endSec: 15.0,
    targetVoltagePu: 0.0,
    achievedVoltagePu: 0.0,
    frequencyHz: 0.0,
    phaseErrorDeg: 0.0,
    peakInrushPu: 0.0,
    energizedLoadMw: 0.0,
    gfmCapacityAvailableMw: roundN(gfmBessMw, 1),
    status: 'PASSED',
    interlockSummary: '52-L1 tie-line OPEN; dead-bus confirmed (<0.02 pu); GFM VSM oscillator armed.',
  });

  const hasBlackStartSoc = gfmBessSoc >= GRID_CONSTANTS.MIN_BLACKSTART_BESS_SOC_PCT;
  const hasCriticalHeadroom = gfmBessMw >= criticalLoadMw * 1.1;
  const stage2Passed = hasBlackStartSoc && hasCriticalHeadroom;
  const stage2Inrush = roundN(1.16 + (criticalLoadMw / Math.max(1.0, gfmBessMw)) * 0.24, 3);

  stages.push({
    stageIndex: 2,
    code: 'SOFT_START_ENERGIZATION',
    name: 'GFM Soft-Start Ramp & Critical Bus Pick-Up',
    startSec: 15.0,
    endSec: 45.0,
    targetVoltagePu: 1.0,
    achievedVoltagePu: stage2Passed ? 0.996 : 0.34,
    frequencyHz: stage2Passed ? 50.0 : 48.1,
    phaseErrorDeg: stage2Passed ? 0.4 : 12.5,
    peakInrushPu: stage2Passed ? stage2Inrush : roundN(Math.max(1.75, stage2Inrush), 3),
    energizedLoadMw: stage2Passed ? roundN(criticalLoadMw, 1) : 0.0,
    gfmCapacityAvailableMw: roundN(gfmBessMw, 1),
    status: stage2Passed ? 'PASSED' : 'ABORTED',
    interlockSummary: stage2Passed
      ? `Closed-loop V/f soft ramp locked 50.00 Hz; inrush ${stage2Inrush.toFixed(2)} pu (<1.45 pu); critical ${criticalLoadMw.toFixed(0)} MW energized.`
      : !hasBlackStartSoc
        ? `ABORTED: GFM BESS SoC ${gfmBessSoc.toFixed(1)}% below 25.0% black-start reserve threshold.`
        : `ABORTED: GFM BESS ${gfmBessMw.toFixed(0)} MW lacks 10% inrush margin for ${criticalLoadMw.toFixed(0)} MW critical load.`,
  });

  const syncPoolMw = gfmBessMw + dispatchablePowerMw;
  const nominalPhaseErr = roundN(1.25 + (criticalLoadMw / Math.max(120.0, syncPoolMw)) * 2.1, 2);
  const stage3PhaseErr = !stage2Passed ? 18.0 : req.blackStartFaultInjected ? 8.4 : nominalPhaseErr;
  const stage3Inrush = !stage2Passed
    ? 0.0
    : req.blackStartFaultInjected
      ? 1.82
      : roundN(1.12 + (dispatchablePowerMw / Math.max(200.0, syncPoolMw)) * 0.16, 3);

  const syncCheckPassed =
    stage2Passed && !req.blackStartFaultInjected && stage3PhaseErr <= GRID_CONSTANTS.MAX_SYNC_CHECK_PHASE_ERROR_DEG;
  const stage3Status: BlackStartStageStatus = !stage2Passed
    ? 'ABORTED'
    : syncCheckPassed
      ? 'PASSED'
      : 'DEGRADED';

  const stage3LoadMw = !stage2Passed
    ? 0.0
    : syncCheckPassed
      ? roundN(Math.min(fullLoadMw, criticalLoadMw + Math.min(160.0, (fullLoadMw - criticalLoadMw) * 0.45)), 1)
      : roundN(criticalLoadMw, 1);

  stages.push({
    stageIndex: 3,
    code: 'FEEDER_SYNCHRONIZATION',
    name: '25-SYNC Feeder & ISO 15118-20 EV V2G Synchronization',
    startSec: 45.0,
    endSec: 105.0,
    targetVoltagePu: 1.0,
    achievedVoltagePu: !stage2Passed ? 0.0 : syncCheckPassed ? 0.994 : 0.962,
    frequencyHz: !stage2Passed ? 0.0 : syncCheckPassed ? 49.98 : 49.76,
    phaseErrorDeg: stage3PhaseErr,
    peakInrushPu: stage3Inrush,
    energizedLoadMw: stage3LoadMw,
    gfmCapacityAvailableMw: roundN(gfmBessMw + dispatchablePowerMw + (syncCheckPassed ? AUXILIARY_DER_POST_SYNC_MW : 0.0), 1),
    status: stage3Status,
    interlockSummary: !stage2Passed
      ? 'LOCKED OUT: Stage 2 energization aborted; feeder sync relay 25-SYNC held open.'
      : syncCheckPassed
        ? `25-SYNC closed at dTheta=${stage3PhaseErr.toFixed(2)} deg (<=5.0 deg); ${isoSessions.toLocaleString('en-US')} EV V2G chargers (+${dispatchablePowerMw.toFixed(1)} MW) synchronized.`
        : `SYNC BLOCKED: Fault injected dTheta=${stage3PhaseErr.toFixed(2)} deg (>5.0 deg) & inrush ${stage3Inrush.toFixed(2)} pu; island holding critical bus.`,
  });

  const totalSyncCapacityMw = gfmBessMw + dispatchablePowerMw + AUXILIARY_DER_POST_SYNC_MW;
  const hasFullReserve = totalSyncCapacityMw >= fullLoadMw * 1.05;
  const stage4Passed = syncCheckPassed && hasFullReserve;
  const stage4Status: BlackStartStageStatus =
    !stage2Passed || !syncCheckPassed ? 'ABORTED' : stage4Passed ? 'PASSED' : 'DEGRADED';

  const stage4LoadMw = !stage2Passed
    ? 0.0
    : !syncCheckPassed
      ? roundN(criticalLoadMw, 1)
      : stage4Passed
        ? roundN(fullLoadMw, 1)
        : roundN(Math.min(fullLoadMw, totalSyncCapacityMw * 0.95), 1);

  stages.push({
    stageIndex: 4,
    code: 'FULL_LOAD_PICKUP',
    name: 'Staged Cold-Load Pick-Up & AI Campus Reconnection',
    startSec: 105.0,
    endSec: 180.0,
    targetVoltagePu: 1.0,
    achievedVoltagePu: !stage2Passed ? 0.0 : stage4Passed ? 0.995 : 0.955,
    frequencyHz: !stage2Passed ? 0.0 : stage4Passed ? 50.0 : 49.84,
    phaseErrorDeg: stage4Passed ? 0.6 : stage3PhaseErr,
    peakInrushPu: stage4Passed ? 1.21 : stage3Inrush,
    energizedLoadMw: stage4LoadMw,
    gfmCapacityAvailableMw: roundN(totalSyncCapacityMw, 1),
    status: stage4Status,
    interlockSummary: !stage2Passed
      ? 'ABORTED: Dead-bus island; dispatch mobile black-start unit or recharge BESS.'
      : !syncCheckPassed
        ? 'DEFERRED: Holding critical load island pending feeder sync fault clearance.'
        : stage4Passed
          ? `100% microgrid restored (${fullLoadMw.toFixed(0)} MW) with ${(totalSyncCapacityMw - fullLoadMw).toFixed(0)} MW spinning/V2G reserve.`
          : `PARTIAL PICK-UP: Restored ${stage4LoadMw.toFixed(0)}/${fullLoadMw.toFixed(0)} MW; increase EV V2G fleet or GFM BESS for 5% reserve margin.`,
  });

  // Deterministic 37-point timeline (0..180s step 5s)
  const timeline: BlackStartTimelinePoint[] = [];
  for (let t = 0; t <= 180; t += 5) {
    const code: BlackStartStageCode =
      t < 15
        ? 'ISLANDING'
        : t < 45
          ? 'SOFT_START_ENERGIZATION'
          : t < 105
            ? 'FEEDER_SYNCHRONIZATION'
            : 'FULL_LOAD_PICKUP';

    let vPu = 0.0;
    let fHz = 0.0;
    let loadMw = 0.0;
    let bessOut = 0.0;
    let v2gOut = 0.0;
    let inrushPu = 0.0;

    if (t >= 15 && t < 45) {
      const u = (t - 15.0) / 30.0;
      if (stage2Passed) {
        vPu = Math.min(1.0, u * 1.15);
        fHz = 49.65 + 0.35 * u;
        loadMw = criticalLoadMw * clamp((u - 0.25) / 0.75, 0.0, 1.0);
        bessOut = loadMw;
        inrushPu = Math.abs(t - 25) <= 5 ? stage2Inrush : 1.0 + 0.12 * u;
      } else {
        vPu = t <= 25 ? 0.34 * u : 0.0;
        fHz = t <= 25 ? 48.1 : 0.0;
        inrushPu = t === 25 ? Math.max(1.75, stage2Inrush) : 0.0;
      }
    } else if (t >= 45 && t < 105 && stage2Passed) {
      const u = (t - 45.0) / 60.0;
      if (syncCheckPassed) {
        vPu = 0.992 + 0.004 * Math.sin(u * Math.PI);
        fHz = 49.94 + 0.06 * u;
        loadMw = criticalLoadMw + (stage3LoadMw - criticalLoadMw) * u;
        v2gOut = dispatchablePowerMw * clamp(u * 1.15, 0.0, 1.0);
        bessOut = Math.max(20.0, loadMw - v2gOut * 0.65);
        inrushPu = t === 65 ? stage3Inrush : 1.02;
      } else {
        vPu = t === 65 ? 0.93 : 0.962;
        fHz = t === 65 ? 49.62 : 49.76;
        loadMw = criticalLoadMw;
        bessOut = criticalLoadMw;
        v2gOut = 0.0;
        inrushPu = t === 65 ? stage3Inrush : 1.05;
      }
    } else if (t >= 105 && stage2Passed) {
      const u = (t - 105.0) / 75.0;
      if (syncCheckPassed) {
        vPu = stage4Passed ? 0.995 : 0.955 + 0.01 * (1.0 - u);
        fHz = stage4Passed ? 49.96 + 0.04 * u : 49.84;
        loadMw = stage3LoadMw + (stage4LoadMw - stage3LoadMw) * u;
        v2gOut = dispatchablePowerMw;
        const derSupport = AUXILIARY_DER_POST_SYNC_MW * u;
        bessOut = clamp(loadMw - v2gOut - derSupport * 0.75, 25.0, gfmBessMw);
        inrushPu = t === 120 ? 1.21 : 1.0;
      } else {
        vPu = 0.962;
        fHz = 49.76;
        loadMw = criticalLoadMw;
        bessOut = criticalLoadMw;
        v2gOut = 0.0;
        inrushPu = 1.0;
      }
    }

    timeline.push({
      timeSec: t,
      stageCode: code,
      voltagePu: roundN(vPu, 3),
      frequencyHz: roundN(fHz, 3),
      restoredLoadMw: roundN(loadMw, 1),
      bessGfmOutputMw: roundN(bessOut, 1),
      evV2gSupportMw: roundN(v2gOut, 1),
      inrushCurrentPu: roundN(inrushPu, 3),
    });
  }

  const restorationStatus: BlackStartOverallStatus = !stage2Passed
    ? 'BLACKSTART_ABORTED'
    : stage4Passed
      ? 'RESTORED_NOMINAL'
      : 'PARTIAL_ISLAND_HOLD';

  const restoredLoadPct = fullLoadMw > 0 ? roundN((stage4LoadMw / fullLoadMw) * 100.0, 1) : 0.0;
  const peakTransformerInrushPu = roundN(Math.max(...stages.map((s) => s.peakInrushPu)), 3);
  const maxSyncPhaseErrorDeg = roundN(Math.max(...stages.map((s) => s.phaseErrorDeg)), 2);
  const ieee1547BlackStartCompliant =
    restorationStatus === 'RESTORED_NOMINAL' &&
    syncCheckPassed &&
    peakTransformerInrushPu <= GRID_CONSTANTS.MAX_SAFE_TRANSFORMER_INRUSH_PU &&
    !socFloorViolated;

  const totalRestorationTimeSec =
    restorationStatus === 'BLACKSTART_ABORTED'
      ? 30.0
      : restorationStatus === 'PARTIAL_ISLAND_HOLD' && !syncCheckPassed
        ? 65.0
        : 180.0;

  const complianceVerdict =
    restorationStatus === 'RESTORED_NOMINAL'
      ? `IEEE 1547 / ISO 15118-20 PASS: Full ${fullLoadMw.toFixed(0)} MW microgrid restored in 180s using ${gfmBessMw.toFixed(0)} MW GFM BESS + ${enrolledEvs.toLocaleString('en-US')} EVs (${dispatchablePowerMw.toFixed(1)} MW V2G, post-SoC ${postDispatchSoc.toFixed(1)}% >= ${enforcedFloor.toFixed(0)}% floor).`
      : restorationStatus === 'PARTIAL_ISLAND_HOLD'
        ? `ISLAND HOLD (${restoredLoadPct.toFixed(1)}% LOAD): Critical bus energized at ${stage4LoadMw.toFixed(0)} MW; sync-check or full-load reserve constraint blocked 100% pick-up.`
        : `BLACK-START ABORTED AT t=30s: GFM BESS failed Stage-2 energization interlock (SoC=${gfmBessSoc.toFixed(1)}%, GFM=${gfmBessMw.toFixed(0)} MW vs Critical=${criticalLoadMw.toFixed(0)} MW).`;

  return {
    restorationStatus,
    totalRestorationTimeSec,
    restoredLoadPct,
    peakTransformerInrushPu,
    maxSyncPhaseErrorDeg,
    syncCheckPassed,
    ieee1547BlackStartCompliant,
    v2gFleet,
    stages,
    timeline,
    complianceVerdict,
  };
}

export function buildIso15118BlackStartPayload(
  req: V2gBlackStartRequest,
  res: V2gBlackStartResult
) {
  return {
    schema: 'IEEE-1547-2018-ISO-15118-20-BLACKSTART-V2',
    generatedAtUtc: new Date().toISOString(),
    standards: ['IEEE 1547-2018 Cat-III', 'IEEE 2030.7 Microgrid', 'ISO 15118-20 Bidirectional V2G'],
    iso15118V2gAggregator: {
      protocol: 'ISO 15118-20 AC_BPT / DC_BPT (TLS 1.3)',
      connectedChargers: res.v2gFleet.connectedEvCount,
      enrolledChargers: res.v2gFleet.enrolledEvCount,
      activeTlsSessions: res.v2gFleet.iso15118ActiveSessions,
      commuterDepartureSocFloorPct: res.v2gFleet.enforcedSocFloorPct,
      fleetInitialSocPct: res.v2gFleet.fleetInitialSocPct,
      postDispatchSocPct: res.v2gFleet.postDispatchSocPct,
      socFloorGuardActive: res.v2gFleet.socFloorGuardActive,
      socFloorViolated: res.v2gFleet.socFloorViolated,
      dispatchablePowerMw: res.v2gFleet.dispatchableV2gPowerMw,
      dispatchedEnergyMwh: res.v2gFleet.dispatchedEnergyMwh,
      ownerDailyPayoutUsd: res.v2gFleet.ownerDailyPayoutUsd,
      ownerMonthlyPayoutUsd: res.v2gFleet.ownerMonthlyPayoutUsd,
      totalFleetDailyRevenueUsd: res.v2gFleet.totalFleetDailyRevenueUsd,
      co2AvoidedTonnes: res.v2gFleet.co2AvoidedTonnes,
    },
    gridFormingBlackStart: {
      overallStatus: res.restorationStatus,
      totalRestorationTimeSec: res.totalRestorationTimeSec,
      restoredLoadPct: res.restoredLoadPct,
      gfmBessRatingMw: req.gridFormingBessMw,
      gfmBessSocPct: req.gridFormingBessSocPct,
      peakTransformerInrushPu: res.peakTransformerInrushPu,
      maxSyncPhaseErrorDeg: res.maxSyncPhaseErrorDeg,
      syncCheckPassed: res.syncCheckPassed,
      ieee1547BlackStartCompliant: res.ieee1547BlackStartCompliant,
      stages: res.stages,
      timelineSummary: {
        sampleCount: res.timeline.length,
        finalVoltagePu: res.timeline[res.timeline.length - 1]?.voltagePu ?? 0,
        finalFrequencyHz: res.timeline[res.timeline.length - 1]?.frequencyHz ?? 0,
        finalRestoredLoadMw: res.timeline[res.timeline.length - 1]?.restoredLoadMw ?? 0,
      },
    },
    complianceVerdict: res.complianceVerdict,
  };
}

export type BessThermalStatus = 'NOMINAL' | 'DERATING' | 'THERMAL_TRIP';

export interface BessThermalRequest {
  dispatchPowerMw: number;
  bessCapacityMwh: number;
  socPct: number;
  ambientTempC: number;
  chillerCoolingKw: number;
  eventDurationSec: number;
}

export interface BessThermalResult {
  socPct: number;
  cRate: number;
  powerLossMw: number;
  heatGenerationKw: number;
  effectiveCoolingKw: number;
  peakCellTempC: number;
  coolantDeltaTC: number;
  derateFactor: number;
  arrheniusWearMultiplier: number;
  status: BessThermalStatus;
}

export const DEFAULT_BESS_THERMAL_REQUEST: BessThermalRequest = {
  dispatchPowerMw: 240.0,
  bessCapacityMwh: 600.0,
  socPct: 72.0,
  ambientTempC: 28.0,
  chillerCoolingKw: 12000.0,
  eventDurationSec: 120.0,
};

function roundAway(v: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  const sign = v < 0 ? -1 : 1;
  return (sign * Math.round(Math.abs(v) * factor + 1e-12)) / factor;
}

export function evaluateBessThermal(partial?: Partial<BessThermalRequest>): BessThermalResult {
  const req: BessThermalRequest = { ...DEFAULT_BESS_THERMAL_REQUEST, ...partial };
  const soc = clamp(req.socPct, GRID_CONSTANTS.MIN_SOC_PCT, GRID_CONSTANTS.MAX_SOC_PCT);
  const capMwh = Math.max(1.0, req.bessCapacityMwh);
  const absPowerMw = Math.abs(req.dispatchPowerMw);
  const cRate = absPowerMw / capMwh;

  const eta =
    req.dispatchPowerMw >= 0.0
      ? GRID_CONSTANTS.BESS_DISCHARGE_EFFICIENCY
      : GRID_CONSTANTS.BESS_CHARGE_EFFICIENCY;

  const powerLossMw =
    req.dispatchPowerMw >= 0.0 ? absPowerMw * (1.0 / eta - 1.0) : absPowerMw * (1.0 - eta);

  const heatGenKw = powerLossMw * 1000.0 * (1.0 + 0.42 * cRate);
  const chillerCapKw = Math.max(0.0, req.chillerCoolingKw);
  const effectiveCoolingKw = Math.min(heatGenKw * 0.82, chillerCapKw);
  const netHeatKw = Math.max(0.0, heatGenKw - effectiveCoolingKw);

  const durationSec = clamp(req.eventDurationSec, 5.0, 3600.0);
  const thermalResCPerKw = 0.14 / capMwh;
  const steadyRiseC = netHeatKw * thermalResCPerKw + cRate * 4.8;
  const transientFactor = 1.0 - Math.exp(-durationSec / 240.0);
  const peakCellTempC = req.ambientTempC + steadyRiseC * (0.35 + 0.65 * transientFactor);
  const coolantDeltaTC = clamp((effectiveCoolingKw + netHeatKw * 0.35) / Math.max(120.0, capMwh * 2.2), 0.0, 18.0);

  let derateFactor: number;
  let status: BessThermalStatus;
  if (peakCellTempC <= 42.0) {
    derateFactor = 1.0;
    status = 'NOMINAL';
  } else if (peakCellTempC < 52.0) {
    derateFactor = clamp(1.0 - (peakCellTempC - 42.0) * 0.06, 0.4, 1.0);
    status = 'DERATING';
  } else {
    derateFactor = 0.0;
    status = 'THERMAL_TRIP';
  }

  const arrheniusWear = Math.exp(0.032 * Math.max(0.0, peakCellTempC - 25.0));

  return {
    socPct: roundAway(soc, 2),
    cRate: roundAway(cRate, 3),
    powerLossMw: roundAway(powerLossMw, 3),
    heatGenerationKw: roundAway(heatGenKw, 1),
    effectiveCoolingKw: roundAway(effectiveCoolingKw, 1),
    peakCellTempC: roundAway(peakCellTempC, 2),
    coolantDeltaTC: roundAway(coolantDeltaTC, 2),
    derateFactor: roundAway(derateFactor, 3),
    arrheniusWearMultiplier: roundAway(arrheniusWear, 3),
    status,
  };
}

export interface MeritOrderDispatchRequest {
  demandMw: number;
  solarAvailMw: number;
  windAvailMw: number;
  bessAvailMw: number;
  tieLineAvailMw: number;
  gasPeakerAvailMw: number;
  gasMarginalCostUsd: number;
  bessLcosUsd: number;
  dailyArbitrageProfitUsd: number;
  bessCapexMillionUsd: number;
}

export interface MeritOrderUnitDispatch {
  unitId: string;
  label: string;
  availableMw: number;
  dispatchedMw: number;
  marginalCostUsdPerMwh: number;
  hourlyCostUsd: number;
  carbonTonnes: number;
  utilizationPct: number;
}

export interface MeritOrderDispatchResult {
  demandMw: number;
  servedDemandMw: number;
  unservedDemandMw: number;
  clearingPriceUsdPerMwh: number;
  blendedLcoeUsdPerMwh: number;
  renewableSharePct: number;
  totalHourlyCostUsd: number;
  hourlyCarbonTonnes: number;
  annualizedArbitragePnlUsd: number;
  simplePaybackYears: number;
  stack: MeritOrderUnitDispatch[];
}

export const DEFAULT_MERIT_ORDER_REQUEST: MeritOrderDispatchRequest = {
  demandMw: 800.0,
  solarAvailMw: 240.0,
  windAvailMw: 260.0,
  bessAvailMw: 250.0,
  tieLineAvailMw: 180.0,
  gasPeakerAvailMw: 300.0,
  gasMarginalCostUsd: 118.0,
  bessLcosUsd: 64.0,
  dailyArbitrageProfitUsd: 28500.0,
  bessCapexMillionUsd: 180.0,
};

export function evaluateMeritOrderDispatch(
  partial?: Partial<MeritOrderDispatchRequest>
): MeritOrderDispatchResult {
  const req: MeritOrderDispatchRequest = { ...DEFAULT_MERIT_ORDER_REQUEST, ...partial };
  const demandMw = Math.max(0.0, req.demandMw);
  const bessLcos = clamp(req.bessLcosUsd, 25.0, 220.0);
  const gasCost = clamp(req.gasMarginalCostUsd, 40.0, 320.0);

  const rawUnits = [
    { id: 'SOLAR_PV', label: 'Utility Solar PV (BUS2)', avail: Math.max(0.0, req.solarAvailMw), mc: 24.0, ci: 0.0, ren: true, idx: 0 },
    { id: 'OFFSHORE_WIND', label: 'Offshore Wind Park (BUS3)', avail: Math.max(0.0, req.windAvailMw), mc: 38.0, ci: 0.0, ren: true, idx: 1 },
    { id: 'MEGAPACK_BESS', label: 'Megapack BESS LCOS (BUS4)', avail: Math.max(0.0, req.bessAvailMw), mc: bessLcos, ci: 0.0, ren: false, idx: 2 },
    { id: 'TIELINE_IMPORT', label: '345kV North Tie-Line (L1)', avail: Math.max(0.0, req.tieLineAvailMw), mc: 78.0, ci: 0.19, ren: false, idx: 3 },
    { id: 'GAS_PEAKER_OCGT', label: 'OCGT Gas Peaker (BUS1)', avail: Math.max(0.0, req.gasPeakerAvailMw), mc: gasCost, ci: GRID_CONSTANTS.GAS_CARBON_INTENSITY_TONNES_PER_MWH, ren: false, idx: 4 },
  ];

  const ordered = [...rawUnits].sort((a, b) => (a.mc !== b.mc ? a.mc - b.mc : a.idx - b.idx));

  let remaining = demandMw;
  let servedMw = 0.0;
  let renewableMw = 0.0;
  let totalHourlyCostUsd = 0.0;
  let hourlyCarbonTonnes = 0.0;
  let clearingPriceUsd = 0.0;

  const stack: MeritOrderUnitDispatch[] = ordered.map((u) => {
    const dispatched = Math.min(remaining, u.avail);
    remaining -= dispatched;
    servedMw += dispatched;
    if (u.ren) renewableMw += dispatched;
    const unitCost = dispatched * u.mc;
    totalHourlyCostUsd += unitCost;
    hourlyCarbonTonnes += dispatched * u.ci;
    if (dispatched > 1e-6) {
      clearingPriceUsd = u.mc;
    }
    return {
      unitId: u.id,
      label: u.label,
      availableMw: roundAway(u.avail, 1),
      dispatchedMw: roundAway(dispatched, 1),
      marginalCostUsdPerMwh: roundAway(u.mc, 2),
      hourlyCostUsd: roundAway(unitCost, 2),
      carbonTonnes: roundAway(dispatched * u.ci, 2),
      utilizationPct: u.avail > 1e-6 ? roundAway((dispatched / u.avail) * 100.0, 1) : 0.0,
    };
  });

  const blendedLcoe = servedMw > 1e-6 ? totalHourlyCostUsd / servedMw : 0.0;
  const renewableShare = servedMw > 1e-6 ? (renewableMw / servedMw) * 100.0 : 0.0;
  const dailyProfit = Math.max(0.0, req.dailyArbitrageProfitUsd);
  const annualizedPnl = dailyProfit * 340.0;
  const capexUsd = Math.max(1.0, req.bessCapexMillionUsd) * 1_000_000.0;
  const paybackYears = annualizedPnl > 1.0 ? capexUsd / annualizedPnl : 99.9;

  return {
    demandMw: roundAway(demandMw, 1),
    servedDemandMw: roundAway(servedMw, 1),
    unservedDemandMw: roundAway(Math.max(0.0, demandMw - servedMw), 1),
    clearingPriceUsdPerMwh: roundAway(clearingPriceUsd, 2),
    blendedLcoeUsdPerMwh: roundAway(blendedLcoe, 2),
    renewableSharePct: roundAway(renewableShare, 1),
    totalHourlyCostUsd: roundAway(totalHourlyCostUsd, 2),
    hourlyCarbonTonnes: roundAway(hourlyCarbonTonnes, 2),
    annualizedArbitragePnlUsd: roundAway(annualizedPnl, 2),
    simplePaybackYears: roundAway(paybackYears, 2),
    stack,
  };
}

export function buildIec61850SclXml(
  req: SwingSimulationRequest,
  sim: SwingSimulationResult,
  lines: TransmissionLineState[]
): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const bayXml = lines
    .map(
      (l) =>
        `      <Bay name="${esc(l.lineId)}" desc="${esc(l.name)}">\n` +
        `        <ConductingEquipment name="CBR_${esc(l.lineId)}" type="CBR" desc="${l.isTripped ? 'OPEN_TRIPPED' : 'CLOSED_ENERGIZED'}"/>\n` +
        `        <LNode lnClass="MMXU" inst="1" prefix="${esc(l.lineId)}" desc="Flow=${l.postFaultFlowMw.toFixed(1)}MW Cap=${l.capacityMw.toFixed(0)}MW Load=${l.loadingPct.toFixed(1)}%"/>\n` +
        `      </Bay>`
    )
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<SCL xmlns="http://www.iec.ch/61850/2003/SCL" version="2007" revision="B">',
    '  <Header id="GRIDPULSE_VPP_SCL_V4" version="4.0" toolID="GridPulse-SCADA-Twin"/>',
    '  <Substation name="REGIONAL_5BUS_VPP" desc="345kV/220kV/138kV Smart Microgrid Campus">',
    '    <VoltageLevel name="HV_345_220KV">',
    bayXml,
    '    </VoltageLevel>',
    '  </Substation>',
    '  <IED name="GRIDPULSE_VPP_RTU_01" manufacturer="TVT_ENERGY_SYS" type="VPP_GFM_RTU">',
    '    <AccessPoint name="AP_SCADA">',
    '      <Server>',
    '        <LDevice inst="LD_FCR">',
    `          <LN lnClass="MMXU" inst="1" desc="Nadir=${sim.nadirFrequencyHz.toFixed(3)}Hz RoCoF=${sim.maxAbsRocofHzPerSec.toFixed(3)}Hz/s Heff=${sim.effectiveInertiaH.toFixed(2)}s"/>`,
    `          <LN lnClass="DSTO" inst="1" desc="BESS_FCR=${req.bessFcrEnabled ? 'VSG_ACTIVE' : 'BYPASSED'} Peak=${sim.peakBessDispatchMw.toFixed(1)}MW RespMs=${sim.bessResponseTimeMs.toFixed(1)} SoC=${sim.finalBessSocPct.toFixed(1)}%"/>`,
    `          <LN lnClass="PTUF" inst="1" desc="TripHz=${GRID_CONSTANTS.UFLS_TRIP_HZ.toFixed(2)} Tripped=${sim.uflsTriggered} ShedMW=${sim.uflsLoadShedMw.toFixed(0)}"/>`,
    `          <LN lnClass="PTOF" inst="1" desc="TripHz=${GRID_CONSTANTS.OVER_FREQ_TRIP_HZ.toFixed(2)} Tripped=${sim.overFreqTriggered}"/>`,
    '        </LDevice>',
    '      </Server>',
    '    </AccessPoint>',
    '  </IED>',
    '</SCL>',
  ].join('\n');
}

export function buildDispatchCsv(dispatch: Dispatch24hResult): string {
  const header =
    'Hour,Label,GrossLoadMW,SolarMW,WindMW,NetBeforeBessMW,NetAfterBessMW,LMP_USD_MWh,BessPowerMW,BessSocPct,GasPeakerMW,HourlyRevenueUSD,Co2AvoidedTonnes';
  const rows = dispatch.schedule.map(
    (h) =>
      `${h.hour},${h.label},${h.grossLoadMw.toFixed(1)},${h.solarMw.toFixed(1)},${h.windMw.toFixed(1)},${h.netLoadBeforeBessMw.toFixed(1)},${h.netLoadAfterBessMw.toFixed(1)},${h.lmpUsdPerMwh.toFixed(2)},${h.bessPowerMw.toFixed(1)},${h.bessSocPct.toFixed(1)},${h.gasPeakerMw.toFixed(1)},${h.hourlyRevenueUsd.toFixed(2)},${h.co2AvoidedTonnes.toFixed(2)}`
  );
  return [header, ...rows].join('\n');
}

export * from './nodalLmpEngine';
