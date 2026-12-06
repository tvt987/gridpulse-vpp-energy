export type MicrogridActivityPhaseId =
  | 'SOLAR_SURPLUS'
  | 'V2G_PEAK_SHAVE'
  | 'LINE_DRONE_SCAN'
  | 'FREQ_LOCK_50HZ';

export type DispatcherGestureId =
  | 'MONITOR_SOLAR'
  | 'SIGNAL_V2G'
  | 'TRACK_DRONE'
  | 'SIGNOFF_50HZ';

export interface MicrogridActivityPhaseSpec {
  readonly id: MicrogridActivityPhaseId;
  readonly index: number;
  readonly code: string;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly captionEn: string;
  readonly captionVi: string;
  readonly accentHex: string;
  readonly badgeClass: 'active-amber' | 'active-emerald' | 'active';
  readonly durationSec: number;
  readonly dispatcherGesture: DispatcherGestureId;
}

export const MICROGRID_ACTIVITY_PHASES: readonly MicrogridActivityPhaseSpec[] = [
  {
    id: 'SOLAR_SURPLUS',
    index: 0,
    code: '01',
    labelEn: 'Solar Surplus',
    labelVi: 'Dư Công Suất Nắng',
    captionEn: 'Golden rooftop PV surplus charging BESS banks while EV fleet cruises avenue',
    captionVi: 'Điện mặt trời dư nạp trực tiếp vào BESS khi đội xe EV di chuyển trên đại lộ',
    accentHex: '#f59e0b',
    badgeClass: 'active-amber',
    durationSec: 9.0,
    dispatcherGesture: 'MONITOR_SOLAR',
  },
  {
    id: 'V2G_PEAK_SHAVE',
    index: 1,
    code: '02',
    labelEn: 'V2G Peak Shave',
    labelVi: 'Xả Pin EV Cắt Đỉnh',
    captionEn: 'EV fleet docked at V2G fast bays firing emerald bidirectional arcs to substation',
    captionVi: 'Đội xe EV đấu nối trạm V2G phóng vòng cung năng lượng xanh cắt đỉnh trạm biến áp',
    accentHex: '#10b981',
    badgeClass: 'active-emerald',
    durationSec: 9.0,
    dispatcherGesture: 'SIGNAL_V2G',
  },
  {
    id: 'LINE_DRONE_SCAN',
    index: 2,
    code: '03',
    labelEn: 'Line Drone Scan',
    labelVi: 'Drone Quét Nhiệt Đường Dây',
    captionEn: 'Thermal inspection quad-drone sweeping cyan laser along HV pylons as wind ramps',
    captionVi: 'Drone quét nhiệt laser xanh lam dọc cột cao thế khi tua-bin gió tăng tốc',
    accentHex: '#06b6d4',
    badgeClass: 'active',
    durationSec: 9.0,
    dispatcherGesture: 'TRACK_DRONE',
  },
  {
    id: 'FREQ_LOCK_50HZ',
    index: 3,
    code: '04',
    labelEn: '50.00 Hz Lock',
    labelVi: 'Ổn Định Tần Số 50Hz',
    captionEn: 'Emerald harmonic ring crowns substation & SCADA console as dispatcher signs off',
    captionVi: 'Vòng khóa tần số 50.00 Hz rực sáng trên trạm biến áp và bàn điều độ SCADA',
    accentHex: '#34d399',
    badgeClass: 'active-emerald',
    durationSec: 9.0,
    dispatcherGesture: 'SIGNOFF_50HZ',
  },
] as const;

export interface MicrogridActivityState {
  readonly activePhaseId: MicrogridActivityPhaseId;
  readonly autoCycleEnabled: boolean;
  readonly phaseElapsedSec: number;
  readonly totalCycleCount: number;
}

export interface MicrogridChoreographySnapshot {
  readonly phaseId: MicrogridActivityPhaseId;
  readonly phaseIndex: number;
  readonly phaseProgress: number;
  readonly accentHex: string;
  readonly dispatcherGesture: DispatcherGestureId;
  readonly solarFlowIntensity: number;
  readonly solarPacketSpeed: number;
  readonly v2gDockTarget: number;
  readonly v2gArcIntensity: number;
  readonly droneScanTarget: number;
  readonly droneAltitudeMeters: number;
  readonly windTurbineBoost: number;
  readonly freqLockCrownIntensity: number;
  readonly consoleFreqHz: number;
  readonly captionEn: string;
  readonly captionVi: string;
}

export function getMicrogridPhaseSpec(
  phaseId: MicrogridActivityPhaseId,
): MicrogridActivityPhaseSpec {
  const found = MICROGRID_ACTIVITY_PHASES.find((p) => p.id === phaseId);
  return found ?? MICROGRID_ACTIVITY_PHASES[0];
}

export function getNextMicrogridPhaseId(
  phaseId: MicrogridActivityPhaseId,
): MicrogridActivityPhaseId {
  const current = getMicrogridPhaseSpec(phaseId);
  const nextIndex = (current.index + 1) % MICROGRID_ACTIVITY_PHASES.length;
  return MICROGRID_ACTIVITY_PHASES[nextIndex].id;
}

export function createInitialMicrogridActivityState(
  initialPhase: MicrogridActivityPhaseId = 'SOLAR_SURPLUS',
  autoCycleEnabled = true,
): MicrogridActivityState {
  return {
    activePhaseId: initialPhase,
    autoCycleEnabled,
    phaseElapsedSec: 0,
    totalCycleCount: 0,
  };
}

export function selectMicrogridActivityPhase(
  state: MicrogridActivityState,
  phaseId: MicrogridActivityPhaseId,
): MicrogridActivityState {
  return {
    ...state,
    activePhaseId: phaseId,
    autoCycleEnabled: false,
    phaseElapsedSec: 0,
  };
}

export function toggleMicrogridAutoCycle(
  state: MicrogridActivityState,
): MicrogridActivityState {
  return {
    ...state,
    autoCycleEnabled: !state.autoCycleEnabled,
  };
}

export function stepMicrogridActivityState(
  state: MicrogridActivityState,
  rawDtSec: number,
  maxStepSec = 0.05,
): MicrogridActivityState {
  if (!Number.isFinite(rawDtSec) || rawDtSec <= 0) {
    return state;
  }
  const dt = Math.min(maxStepSec, rawDtSec);
  const spec = getMicrogridPhaseSpec(state.activePhaseId);
  const nextElapsed = state.phaseElapsedSec + dt;

  if (!state.autoCycleEnabled) {
    return {
      ...state,
      phaseElapsedSec: nextElapsed,
    };
  }

  if (nextElapsed < spec.durationSec) {
    return {
      ...state,
      phaseElapsedSec: nextElapsed,
    };
  }

  const nextPhaseId = getNextMicrogridPhaseId(state.activePhaseId);
  const wrappedCycle = nextPhaseId === MICROGRID_ACTIVITY_PHASES[0].id ? 1 : 0;
  return {
    ...state,
    activePhaseId: nextPhaseId,
    phaseElapsedSec: Math.max(0, nextElapsed - spec.durationSec),
    totalCycleCount: state.totalCycleCount + wrappedCycle,
  };
}

export function evaluateMicrogridChoreography(
  state: MicrogridActivityState,
): MicrogridChoreographySnapshot {
  const spec = getMicrogridPhaseSpec(state.activePhaseId);
  const phaseProgress = Math.min(1, Math.max(0, (state.phaseElapsedSec % spec.durationSec) / spec.durationSec));
  const pulse = 0.5 + 0.5 * Math.sin(state.phaseElapsedSec * 3.2);

  switch (state.activePhaseId) {
    case 'SOLAR_SURPLUS':
      return {
        phaseId: spec.id,
        phaseIndex: spec.index,
        phaseProgress,
        accentHex: spec.accentHex,
        dispatcherGesture: spec.dispatcherGesture,
        solarFlowIntensity: 1.0,
        solarPacketSpeed: 1.45,
        v2gDockTarget: 0.0,
        v2gArcIntensity: 0.08,
        droneScanTarget: 0.15,
        droneAltitudeMeters: 7.8,
        windTurbineBoost: 1.05,
        freqLockCrownIntensity: 0.24,
        consoleFreqHz: 50.03 + Math.sin(state.phaseElapsedSec * 1.4) * 0.015,
        captionEn: spec.captionEn,
        captionVi: spec.captionVi,
      };
    case 'V2G_PEAK_SHAVE':
      return {
        phaseId: spec.id,
        phaseIndex: spec.index,
        phaseProgress,
        accentHex: spec.accentHex,
        dispatcherGesture: spec.dispatcherGesture,
        solarFlowIntensity: 0.35,
        solarPacketSpeed: 0.65,
        v2gDockTarget: 1.0,
        v2gArcIntensity: 0.92 + pulse * 0.08,
        droneScanTarget: 0.22,
        droneAltitudeMeters: 7.4,
        windTurbineBoost: 1.15,
        freqLockCrownIntensity: 0.52 + pulse * 0.14,
        consoleFreqHz: 49.98 + Math.sin(state.phaseElapsedSec * 2.1) * 0.012,
        captionEn: spec.captionEn,
        captionVi: spec.captionVi,
      };
    case 'LINE_DRONE_SCAN':
      return {
        phaseId: spec.id,
        phaseIndex: spec.index,
        phaseProgress,
        accentHex: spec.accentHex,
        dispatcherGesture: spec.dispatcherGesture,
        solarFlowIntensity: 0.48,
        solarPacketSpeed: 0.85,
        v2gDockTarget: 0.0,
        v2gArcIntensity: 0.12,
        droneScanTarget: 1.0,
        droneAltitudeMeters: 5.9,
        windTurbineBoost: 1.92,
        freqLockCrownIntensity: 0.34,
        consoleFreqHz: 50.01 + Math.sin(state.phaseElapsedSec * 1.9) * 0.01,
        captionEn: spec.captionEn,
        captionVi: spec.captionVi,
      };
    case 'FREQ_LOCK_50HZ':
      return {
        phaseId: spec.id,
        phaseIndex: spec.index,
        phaseProgress,
        accentHex: spec.accentHex,
        dispatcherGesture: spec.dispatcherGesture,
        solarFlowIntensity: 0.72,
        solarPacketSpeed: 1.05,
        v2gDockTarget: 0.0,
        v2gArcIntensity: 0.28,
        droneScanTarget: 0.28,
        droneAltitudeMeters: 7.6,
        windTurbineBoost: 1.25,
        freqLockCrownIntensity: 0.94 + pulse * 0.06,
        consoleFreqHz: 50.0,
        captionEn: spec.captionEn,
        captionVi: spec.captionVi,
      };
  }
}
