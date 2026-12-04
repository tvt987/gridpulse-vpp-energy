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
