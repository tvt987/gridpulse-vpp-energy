import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  HoverCalloutManager,
  SectionPlaneController,
  SkyDiurnalPMREM,
  StudioStageRuntime,
  buildLivingMicrogridActors,
  dampValue,
  dampVector3,
  updateLivingMicrogridActors,
  updatePlasmaSparkArcUniforms,
  updateSkyUniforms,
  updateTerrainSplatFogUniforms,
  updateVolumetricFieldUniforms,
  updateWaterUniforms,
  type CalloutAnchor,
  type DiurnalAtmosphereState,
} from '../graphics';
import {
  CAMERA_PRESETS,
  buildMicrogridCampus,
  type BusTargetId,
  type CameraMode,
  type MicrogridSceneHandles,
} from '../scene/buildMicrogridCampus';
import {
  MICROGRID_ACTIVITY_PHASES,
  createInitialMicrogridActivityState,
  evaluateMicrogridChoreography,
  getMicrogridPhaseSpec,
  selectMicrogridActivityPhase,
  stepMicrogridActivityState,
  toggleMicrogridAutoCycle,
  type MicrogridActivityPhaseId,
  type MicrogridActivityState,
} from '../engines/microgridActivityDirector';
import type {
  BessThermalResult,
  DisturbanceType,
  SwingSimulationResult,
  TransmissionLineState,
} from '../engines/gridEngine';
import { TRANSLATIONS, type Locale } from '../i18n/translations';

export type { BusTargetId, CameraMode };

export interface MicrogridScene3DProps {
  simulation: SwingSimulationResult;
  lines: TransmissionLineState[];
  bessThermal: BessThermalResult;
  bessFcrEnabled: boolean;
  disturbanceType: DisturbanceType;
  solarPvMw: number;
  aiDataCenterMw: number;
  cameraMode: CameraMode;
  diurnalHour: number;
  bessCutaway: boolean;
  islandBlackStartActive: boolean;
  locale: Locale;
  onCameraModeChange: (mode: CameraMode) => void;
  onBusClick: (targetId: BusTargetId) => void;
  onToggleCutaway: () => void;
  paused?: boolean;
  cameraResetTick?: number;
  onTogglePause?: () => void;
}

function formatHourLabel(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.round((normalized - h) * 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const MicrogridScene3D: React.FC<MicrogridScene3DProps> = ({
  simulation,
  lines,
  bessThermal,
  bessFcrEnabled,
  disturbanceType,
  solarPvMw,
  aiDataCenterMw,
  cameraMode,
  diurnalHour,
  bessCutaway,
  islandBlackStartActive,
  locale,
  onCameraModeChange,
  onBusClick,
  onToggleCutaway,
  paused = false,
  cameraResetTick = 0,
  onTogglePause,
}) => {
  const t = TRANSLATIONS[locale];
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fpsTextRef = useRef<HTMLSpanElement | null>(null);
  const calloutBoxRef = useRef<HTMLDivElement | null>(null);
  const calloutTitleRef = useRef<HTMLDivElement | null>(null);
  const calloutSubRef = useRef<HTMLDivElement | null>(null);
  const calloutBadgeRef = useRef<HTMLSpanElement | null>(null);
  const calloutStemRef = useRef<SVGLineElement | null>(null);
  const calloutDotRef = useRef<SVGCircleElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [activityUi, setActivityUi] = useState<{
    readonly phaseId: MicrogridActivityPhaseId;
    readonly autoCycle: boolean;
  }>({
    phaseId: 'SOLAR_SURPLUS',
    autoCycle: true,
  });

  const runtimeRef = useRef<StudioStageRuntime | null>(null);
  const syncStateFnRef = useRef<(() => void) | null>(null);
  const zoomAdjustRef = useRef<((delta: number) => void) | null>(null);
  const activityStateRef = useRef<MicrogridActivityState>(
    createInitialMicrogridActivityState('SOLAR_SURPLUS', true),
  );

  const handleSelectActivityPhase = (phaseId: MicrogridActivityPhaseId) => {
    const next = selectMicrogridActivityPhase(activityStateRef.current, phaseId);
    activityStateRef.current = next;
    setActivityUi({ phaseId: next.activePhaseId, autoCycle: next.autoCycleEnabled });
    runtimeRef.current?.requestImmediateFrame();
  };

  const handleToggleAutoCycle = () => {
    const next = toggleMicrogridAutoCycle(activityStateRef.current);
    activityStateRef.current = next;
    setActivityUi({ phaseId: next.activePhaseId, autoCycle: next.autoCycleEnabled });
    runtimeRef.current?.requestImmediateFrame();
  };

  const stateRef = useRef({
    simulation,
    lines,
    bessThermal,
    bessFcrEnabled,
    disturbanceType,
    solarPvMw,
    aiDataCenterMw,
    cameraMode,
    diurnalHour,
    bessCutaway,
    islandBlackStartActive,
    paused,
    cameraResetTick,
    onBusClick,
  });

  stateRef.current = {
    simulation,
    lines,
    bessThermal,
    bessFcrEnabled,
    disturbanceType,
    solarPvMw,
    aiDataCenterMw,
    cameraMode,
    diurnalHour,
    bessCutaway,
    islandBlackStartActive,
    paused,
    cameraResetTick,
    onBusClick,
  };

  useEffect(() => {
    syncStateFnRef.current?.();
    runtimeRef.current?.requestImmediateFrame();
  }, [
    simulation,
    lines,
    bessThermal,
    bessFcrEnabled,
    disturbanceType,
    solarPvMw,
    aiDataCenterMw,
    cameraMode,
    diurnalHour,
    bessCutaway,
    islandBlackStartActive,
    paused,
    cameraResetTick,
  ]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.2,
      260,
    );
    camera.position.set(...CAMERA_PRESETS.HERO.pos);
    camera.lookAt(...CAMERA_PRESETS.HERO.target);

    let runtime: StudioStageRuntime;
    try {
      runtime = new StudioStageRuntime({
        container,
        scene,
        camera,
        hasRaycast: true,
        enablePostBloomOnHighGpu: false,
        swiftshaderMinFrameIntervalMs: 130,
        swiftshaderMaxDpr: 1.0,
        antialias: true,
        alpha: false,
        onFrameMetrics: (hud) => {
          if (fpsTextRef.current) {
            fpsTextRef.current.textContent = stateRef.current.paused
              ? `PAUSED · ${hud.cpuFrameMs.toFixed(1)}ms | ${hud.tierBadge}`
              : `${hud.fpsClamped} FPS · ${hud.cpuFrameMs.toFixed(1)}ms | ${hud.tierBadge}`;
          }
        },
      });
    } catch {
      setWebglFailed(true);
      return;
    }
    runtimeRef.current = runtime;

    // Rule 10 lighting rig: SkyDiurnalPMREM IBL + shadow DirectionalLight + counter DirectionalLight + HemisphereLight
    const pmrem = new SkyDiurnalPMREM(runtime.renderer, 'vernal');
    runtime.registry.track(pmrem);

    const sunLight = new THREE.DirectionalLight(0xffc37a, 2.8);
    sunLight.castShadow = true;
    const shadowSz = runtime.tierProfile.shadowMapSize;
    sunLight.shadow.mapSize.set(shadowSz, shadowSz);
    sunLight.shadow.camera.near = 6;
    sunLight.shadow.camera.far = 140;
    sunLight.shadow.camera.left = -28;
    sunLight.shadow.camera.right = 28;
    sunLight.shadow.camera.top = 26;
    sunLight.shadow.camera.bottom = -26;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.03;
    scene.add(sunLight);

    const moonLight = new THREE.DirectionalLight(0x8bb6f2, 0.45);
    moonLight.castShadow = false;
    scene.add(moonLight);

    const hemiLight = new THREE.HemisphereLight(0x7a94c2, 0x2a3140, 0.92);
    scene.add(hemiLight);

    const fog = new THREE.FogExp2(0x4c5875, 0.00052);
    scene.fog = fog;

    const handles: MicrogridSceneHandles = buildMicrogridCampus(runtime.registry, runtime.renderTier);
    scene.add(handles.root);

    const livingActors = buildLivingMicrogridActors(runtime.registry, runtime.renderTier);
    scene.add(livingActors.root);

    const sectionController = new SectionPlaneController(24.0);
    sectionController.registerCutawayMaterial(handles.cutawayShellMat);
    const calloutManager = new HoverCalloutManager();

    let dynamicCallouts: CalloutAnchor[] = [...handles.baseCallouts];
    let lastAtmosphere: DiurnalAtmosphereState = pmrem.applyToScene(
      scene,
      runtime.renderer,
      stateRef.current.diurnalHour,
      'vernal',
      { sunLight, moonLight, hemiLight, fog, sunDistance: 64 },
    );
    let lastSyncedHour = stateRef.current.diurnalHour;
    let lastSyncedCutaway = stateRef.current.bessCutaway;

    const colPrimary = new THREE.Color();
    const colAccent = new THREE.Color();

    const syncStateToScene = (): void => {
      const s = stateRef.current;

      // Dirty-checked SkyDiurnalPMREM & shadow cache invalidation (Rule 10)
      if (Math.abs(s.diurnalHour - lastSyncedHour) > 1e-3) {
        lastSyncedHour = s.diurnalHour;
        lastAtmosphere = pmrem.applyToScene(scene, runtime.renderer, s.diurnalHour, 'vernal', {
          sunLight,
          moonLight,
          hemiLight,
          fog,
          sunDistance: 64,
        });
        runtime.invalidateShadows();
      }

      if (s.bessCutaway !== lastSyncedCutaway) {
        lastSyncedCutaway = s.bessCutaway;
        runtime.invalidateShadows();
      }
      sectionController.setCutaway(s.bessCutaway ? handles.heroBessCutY : null);
      if (runtime.renderTier === 'balanced-swiftshader') {
        sectionController.update(1.0, 48.0);
      }
      handles.heroBessLedBar.visible = !s.bessCutaway;

      // Thermal rack glow driven directly by live BESS C-rate & peak cell temperature
      const tempC = s.bessThermal.peakCellTempC;
      if (tempC >= 46.0) {
        handles.bessRackGlowMat.color.setHex(0xef4444);
        handles.bessRackGlowMat.emissive.setHex(0xef4444);
        handles.bessRackGlowMat.emissiveIntensity = 1.35;
      } else if (tempC >= 35.0) {
        handles.bessRackGlowMat.color.setHex(0xf59e0b);
        handles.bessRackGlowMat.emissive.setHex(0xf59e0b);
        handles.bessRackGlowMat.emissiveIntensity = 1.05;
      } else {
        handles.bessRackGlowMat.color.setHex(0x10b981);
        handles.bessRackGlowMat.emissive.setHex(0x06b6d4);
        handles.bessRackGlowMat.emissiveIntensity = 0.85;
      }

      // Dynamic 3D callout subtitles refreshed on every state mutation (Rule 7)
      const l1 = s.lines.find((l) => l.lineId === 'L1_TIELINE_NORTH');
      const l5 = s.lines.find((l) => l.lineId === 'L5_AI_MAIN');
      dynamicCallouts = handles.baseCallouts.map((anchor) => {
        if (anchor.id === 'L1_TIELINE') {
          return {
            ...anchor,
            subtitle: l1?.isTripped
              ? 'TRIPPED N-1 · Arc Fault Active · Click to reclose'
              : `${l1 ? l1.postFaultFlowMw.toFixed(0) : 120} / 350 MW (${l1 ? l1.loadingPct.toFixed(0) : 34}%) · Click to trip`,
            badge: l1?.isTripped ? 'TRIPPED' : '345 kV',
          };
        }
        if (anchor.id === 'BUS1_SUB') {
          return {
            ...anchor,
            subtitle: `${s.simulation.nadirFrequencyHz.toFixed(3)} Hz · |RoCoF| ${s.simulation.maxAbsRocofHzPerSec.toFixed(2)} Hz/s`,
            badge: s.simulation.status,
          };
        }
        if (anchor.id === 'BUS2_SOLAR') {
          return {
            ...anchor,
            subtitle:
              s.disturbanceType === 'SOLAR_CLOUD_FRONT'
                ? 'CLOUD FRONT (-200 MW) · Click to clear'
                : `${s.solarPvMw.toFixed(0)} MW PV Output · Click for Cloud Front`,
            badge: s.disturbanceType === 'SOLAR_CLOUD_FRONT' ? 'SHADED' : '220 kV',
          };
        }
        if (anchor.id === 'BUS3_WIND') {
          return {
            ...anchor,
            subtitle: s.islandBlackStartActive
              ? 'GFM Black-Start 25-SYNC Mode · Click to exit'
              : 'Offshore Wind 260 MW · Click for Black-Start',
            badge: s.islandBlackStartActive ? 'ISLAND' : '220 kV',
          };
        }
        if (anchor.id === 'BUS4_BESS') {
          return {
            ...anchor,
            subtitle: `${s.bessFcrEnabled ? 'VSG <140ms ON' : 'FCR OFF'} · ${s.simulation.finalBessSocPct.toFixed(1)}% SoC · ${s.bessThermal.peakCellTempC.toFixed(1)} C`,
            badge: s.bessCutaway ? 'CUTAWAY' : s.bessFcrEnabled ? 'FCR ON' : 'STANDBY',
          };
        }
        if (anchor.id === 'BUS5_AI_CAMPUS') {
          return {
            ...anchor,
            subtitle: `${s.aiDataCenterMw.toFixed(0)} MW GPU Load · L5 ${l5 ? l5.loadingPct.toFixed(0) : 65}% · Click +350MW`,
            badge: s.simulation.uflsTriggered ? 'UFLS' : '220 kV',
          };
        }
        return anchor;
      });
    };
    syncStateFnRef.current = syncStateToScene;
    syncStateToScene();

    let isDragging = false;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let orbitYawOffset = 0;
    let orbitPitchOffset = 0;
    let zoomFactor = 1.0;
    let hoveredId: BusTargetId | null = null;
    let selectedId: BusTargetId | null = null;

    const pickAtClient = (clientX: number, clientY: number): BusTargetId | null => {
      const rect = runtime.renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      runtime.scratch.vec2A.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      runtime.scratch.raycaster.setFromCamera(runtime.scratch.vec2A, camera);
      const hits = runtime.scratch.raycaster.intersectObjects(handles.pickables, false);
      if (hits.length > 0) {
        const tid = hits[0].object.userData?.busTarget as BusTargetId | undefined;
        return tid ?? null;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      downX = e.clientX;
      downY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        orbitYawOffset += dx * 0.0055;
        orbitPitchOffset = Math.min(0.45, Math.max(-0.32, orbitPitchOffset + dy * 0.0035));
        runtime.requestImmediateFrame();
        return;
      }
      const nextHover = pickAtClient(e.clientX, e.clientY);
      if (nextHover !== hoveredId) {
        hoveredId = nextHover;
        runtime.renderer.domElement.style.cursor = nextHover ? 'pointer' : 'grab';
        runtime.requestImmediateFrame();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved < 6) {
        const picked = pickAtClient(e.clientX, e.clientY);
        if (picked) {
          selectedId = picked;
          stateRef.current.onBusClick(picked);
          runtime.requestImmediateFrame();
        }
      }
    };

    const onPointerLeave = () => {
      hoveredId = null;
      runtime.renderer.domElement.style.cursor = 'grab';
    };

    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey || e.altKey)) {
        return;
      }
      e.preventDefault();
      zoomFactor = Math.min(1.42, Math.max(0.62, zoomFactor + e.deltaY * 0.00075));
      runtime.requestImmediateFrame();
    };

    zoomAdjustRef.current = (delta: number) => {
      zoomFactor = Math.min(1.42, Math.max(0.62, zoomFactor + delta));
      runtime.requestImmediateFrame();
    };

    const domEl = runtime.renderer.domElement;
    domEl.style.cursor = 'grab';
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });

    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = reducedMotionQuery?.matches ?? false;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    reducedMotionQuery?.addEventListener?.('change', onMotionChange);

    const targetCamPos = new THREE.Vector3(...CAMERA_PRESETS.HERO.pos);
    const targetLookAt = new THREE.Vector3(...CAMERA_PRESETS.HERO.target);
    const currentLookAt = new THREE.Vector3(...CAMERA_PRESETS.HERO.target);
    let lastResetTick = stateRef.current.cameraResetTick;
    let lastCameraMode = stateRef.current.cameraMode;
    let simElapsed = 0;

    const snapCamera = (mode: CameraMode) => {
      const preset = CAMERA_PRESETS[mode];
      camera.position.set(preset.pos[0], preset.pos[1], preset.pos[2]);
      currentLookAt.set(preset.target[0], preset.target[1], preset.target[2]);
      camera.lookAt(currentLookAt);
    };
    snapCamera(stateRef.current.cameraMode);

    runtime.start((dt, _elapsedSec, scratch) => {
      const s = stateRef.current;

      if (s.cameraResetTick !== lastResetTick) {
        lastResetTick = s.cameraResetTick;
        orbitYawOffset = 0;
        orbitPitchOffset = 0;
        zoomFactor = 1.0;
      }

      if (s.cameraMode !== lastCameraMode) {
        lastCameraMode = s.cameraMode;
        orbitYawOffset = 0;
        orbitPitchOffset = 0;
        zoomFactor = 1.0;
        if (runtime.renderTier === 'balanced-swiftshader') {
          snapCamera(s.cameraMode);
        }
      }

      const animDt = s.paused || reducedMotion ? 0 : dt;
      simElapsed += animDt;

      const preset = CAMERA_PRESETS[s.cameraMode];
      scratch.vec3A.set(preset.pos[0], preset.pos[1], preset.pos[2]);
      targetLookAt.set(preset.target[0], preset.target[1], preset.target[2]);

      if (s.cameraMode !== 'TOP') {
        const dx = scratch.vec3A.x - targetLookAt.x;
        const dz = scratch.vec3A.z - targetLookAt.z;
        const radius = Math.hypot(dx, dz) * zoomFactor;
        const sway = isDragging || reducedMotion ? 0 : Math.sin(simElapsed * 0.16) * 0.035;
        const angle = Math.atan2(dz, dx) + orbitYawOffset + sway;
        const elev = Math.max(2.6, (scratch.vec3A.y - targetLookAt.y) * zoomFactor * (1.0 + orbitPitchOffset));
        targetCamPos.set(
          targetLookAt.x + Math.cos(angle) * radius,
          targetLookAt.y + elev,
          targetLookAt.z + Math.sin(angle) * radius,
        );
      } else {
        targetCamPos.set(preset.pos[0], preset.pos[1] * zoomFactor, preset.pos[2]);
      }

      const camSpeed = runtime.renderTier === 'balanced-swiftshader' ? 18.0 : 6.4;
      dampVector3(camera.position, targetCamPos, camSpeed, dt);
      dampVector3(currentLookAt, targetLookAt, camSpeed, dt);
      camera.lookAt(currentLookAt);

      sectionController.update(dt, runtime.renderTier === 'balanced-swiftshader' ? 24.0 : 9.5);

      updateSkyUniforms(handles.skyMat, lastAtmosphere, simElapsed);
      updateWaterUniforms(handles.waterMat, lastAtmosphere, simElapsed);

      const isCloudFront = s.disturbanceType === 'SOLAR_CLOUD_FRONT';
      const cloudX = -14.0 + Math.sin(simElapsed * 0.45) * 4.2;
      const cloudZ = -2.5 + Math.cos(simElapsed * 0.32) * 3.0;
      updateTerrainSplatFogUniforms(handles.terrainMat, lastAtmosphere, {
        x: cloudX,
        z: cloudZ,
        radius: 14.5,
        strength: isCloudFront ? 0.92 : 0.0,
      });
      handles.cloudCanopyMesh.visible = isCloudFront;
      if (isCloudFront) {
        handles.cloudCanopyMesh.position.set(cloudX, 8.8, cloudZ);
        handles.cloudCanopyMat.opacity = 0.44;
      }

      const prevAct = activityStateRef.current;
      const nextAct = stepMicrogridActivityState(prevAct, animDt);
      activityStateRef.current = nextAct;
      if (nextAct.activePhaseId !== prevAct.activePhaseId) {
        const syncedPhase = nextAct.activePhaseId;
        const syncedAuto = nextAct.autoCycleEnabled;
        queueMicrotask(() => {
          setActivityUi({ phaseId: syncedPhase, autoCycle: syncedAuto });
        });
      }
      const choreography = evaluateMicrogridChoreography(nextAct);
      updateLivingMicrogridActors(
        livingActors,
        choreography,
        s.paused ? 0 : dt,
        simElapsed,
        runtime.renderTier,
      );

      const freqRatio = s.islandBlackStartActive
        ? 0.62
        : s.simulation.uflsTriggered
          ? 0.28
          : Math.max(0.35, (s.simulation.nadirFrequencyHz - 48.0) / 2.0);
      const rotorSpeed = (s.simulation.overFreqTriggered ? 3.8 : 2.1 * freqRatio) * choreography.windTurbineBoost;
      for (let i = 0; i < handles.windRotors.length; i++) {
        handles.windRotors[i].rotation.x += animDt * (rotorSpeed + (i % 2) * 0.16);
      }
      for (let i = 0; i < handles.dcFanDiscs.length; i++) {
        handles.dcFanDiscs[i].rotation.y += animDt * (s.disturbanceType === 'AI_LOAD_SURGE' ? 8.5 : 3.4);
      }

      const solarDim = isCloudFront ? 0.18 : Math.min(1.0, s.solarPvMw / 260.0);
      handles.solarPanelMat.emissiveIntensity = 0.08 + solarDim * 0.36;

      const l1Tripped = s.lines.some((l) => l.lineId === 'L1_TIELINE_NORTH' && l.isTripped);
      const anyFault = l1Tripped || s.simulation.uflsTriggered || s.simulation.overFreqTriggered;
      const showArc = l1Tripped || s.simulation.uflsTriggered;
      handles.arcGroup.visible = showArc;
      if (showArc) {
        const arcIntensity = l1Tripped ? 1.55 : 1.15;
        const arcHex = l1Tripped ? '#f97316' : '#ef4444';
        updatePlasmaSparkArcUniforms(handles.arcMat, simElapsed, arcIntensity, arcHex);
        handles.arcGroup.scale.setScalar(l1Tripped ? 1.38 : 1.05);
      }

      handles.beaconMesh.visible = anyFault || s.islandBlackStartActive;
      handles.beaconMat.color.setHex(s.islandBlackStartActive && !anyFault ? 0xa78bfa : 0xef4444);
      handles.beaconMat.emissive.setHex(s.islandBlackStartActive && !anyFault ? 0xa78bfa : 0xef4444);
      handles.beaconMat.emissiveIntensity = 0.7 + (reducedMotion ? 0.6 : Math.abs(Math.sin(simElapsed * 10.0)) * 1.4);

      const peakBess = s.simulation.peakBessDispatchMw;
      const isFcrActive = s.bessFcrEnabled && Math.abs(peakBess) > 15;
      const socScale = Math.max(0.14, s.simulation.finalBessSocPct / 100.0);
      for (const bar of handles.bessLedBars) {
        bar.scale.x = dampValue(bar.scale.x, socScale, 8.0, dt);
      }

      const nightDamp = 1.0 - lastAtmosphere.nightFactor * 0.35;
      if (s.islandBlackStartActive) {
        handles.bessLedMat.color.setHex(0xa78bfa);
        handles.bessLedMat.emissive.setHex(0xa78bfa);
        handles.bessLedMat.emissiveIntensity = 1.2;
        colPrimary.set('#7c3aed');
        colAccent.set('#d97706');
        handles.auroraDomeMat.uniforms.uOpacity.value = (s.bessCutaway ? 0.06 : 0.24) * nightDamp;
        handles.auroraRingMat.uniforms.uOpacity.value = 0.48 * nightDamp;
      } else if (s.simulation.uflsTriggered) {
        handles.bessLedMat.color.setHex(0xef4444);
        handles.bessLedMat.emissive.setHex(0xef4444);
        handles.bessLedMat.emissiveIntensity = 1.15;
        colPrimary.set('#dc2626');
        colAccent.set('#ea580c');
        handles.auroraDomeMat.uniforms.uOpacity.value = (s.bessCutaway ? 0.06 : 0.24) * nightDamp;
        handles.auroraRingMat.uniforms.uOpacity.value = 0.48 * nightDamp;
      } else if (isFcrActive) {
        handles.bessLedMat.color.setHex(peakBess > 0 ? 0x06b6d4 : 0x10b981);
        handles.bessLedMat.emissive.setHex(peakBess > 0 ? 0x06b6d4 : 0x10b981);
        handles.bessLedMat.emissiveIntensity = 1.2 + (reducedMotion ? 0.15 : Math.sin(simElapsed * 7.0) * 0.28);
        colPrimary.set(peakBess > 0 ? '#0891b2' : '#059669');
        colAccent.set('#22d3ee');
        handles.auroraDomeMat.uniforms.uOpacity.value = (s.bessCutaway ? 0.06 : 0.22) * nightDamp;
        handles.auroraRingMat.uniforms.uOpacity.value = (s.bessCutaway ? 0.24 : 0.42) * nightDamp;
      } else if (!s.bessFcrEnabled) {
        handles.bessLedMat.color.setHex(0x475569);
        handles.bessLedMat.emissive.setHex(0x1e293b);
        handles.bessLedMat.emissiveIntensity = 0.2;
        colPrimary.set('#334155');
        colAccent.set('#475569');
        handles.auroraDomeMat.uniforms.uOpacity.value = 0.05;
        handles.auroraRingMat.uniforms.uOpacity.value = 0.14;
      } else {
        handles.bessLedMat.color.setHex(0x06b6d4);
        handles.bessLedMat.emissive.setHex(0x06b6d4);
        handles.bessLedMat.emissiveIntensity = 0.72;
        colPrimary.set('#0891b2');
        colAccent.set('#059669');
        handles.auroraDomeMat.uniforms.uOpacity.value = (s.bessCutaway ? 0.06 : 0.18) * nightDamp;
        handles.auroraRingMat.uniforms.uOpacity.value = (s.bessCutaway ? 0.22 : 0.34) * nightDamp;
      }

      (handles.auroraDomeMat.uniforms.uPrimaryColor.value as THREE.Color).copy(colPrimary);
      (handles.auroraDomeMat.uniforms.uAccentColor.value as THREE.Color).copy(colAccent);
      (handles.auroraRingMat.uniforms.uPrimaryColor.value as THREE.Color).copy(colPrimary);
      (handles.auroraRingMat.uniforms.uAccentColor.value as THREE.Color).copy(colAccent);

      const pulseR = (simElapsed * 2.8) % 6.5;
      updateVolumetricFieldUniforms(handles.auroraDomeMat, simElapsed, {
        pulseOrigin: [-8.2, 0.5, 9.2],
        pulseRadius: pulseR,
      });
      updateVolumetricFieldUniforms(handles.auroraRingMat, simElapsed, {
        pulseOrigin: [-8.2, 0.4, 9.2],
        pulseRadius: pulseR,
      });

      if (s.simulation.uflsTriggered) {
        handles.dcRibbonMat.color.setHex(0xef4444);
        handles.dcRibbonMat.emissive.setHex(0xef4444);
        handles.dcRibbonMat.emissiveIntensity = 1.45;
        handles.dcFacadeMat.emissive.setHex(0xef4444);
        handles.dcFacadeMat.emissiveIntensity = 0.72;
      } else if (s.disturbanceType === 'AI_LOAD_SURGE') {
        handles.dcRibbonMat.color.setHex(0xf59e0b);
        handles.dcRibbonMat.emissive.setHex(0xf59e0b);
        handles.dcRibbonMat.emissiveIntensity = 1.3;
        handles.dcFacadeMat.emissive.setHex(0xf59e0b);
        handles.dcFacadeMat.emissiveIntensity = 0.65;
      } else {
        handles.dcRibbonMat.color.setHex(0x10b981);
        handles.dcRibbonMat.emissive.setHex(0x10b981);
        handles.dcRibbonMat.emissiveIntensity = 0.85;
        handles.dcFacadeMat.emissive.setHex(0x38bdf8);
        handles.dcFacadeMat.emissiveIntensity = 0.48 + lastAtmosphere.interiorWarmthFactor * 0.38;
      }

      for (const tv of handles.transmissionVisuals) {
        const lineData = s.lines.find((l) => l.lineId === tv.lineId);
        const isTripped = lineData?.isTripped ?? false;
        const isOverloaded =
          (lineData?.isOverloaded ?? false) || (s.simulation.uflsTriggered && tv.lineId === 'L5_AI_MAIN');
        const loadingPct = lineData?.loadingPct ?? 48;

        if (isTripped) {
          tv.conductorMat.emissive.setHex(0x7f1d1d);
          tv.conductorMat.emissiveIntensity = 0.35;
          (tv.ribbonMat.uniforms.uPrimaryColor.value as THREE.Color).set('#ef4444');
          (tv.ribbonMat.uniforms.uAccentColor.value as THREE.Color).set('#fca5a5');
          tv.ribbonMat.uniforms.uOpacity.value = 0.16;
          updateVolumetricFieldUniforms(tv.ribbonMat, simElapsed * 0.2);
        } else {
          let prim = '#10b981';
          let acc = '#a7f3d0';
          let condHex = 0x10b981;
          if (isOverloaded || s.simulation.uflsTriggered) {
            prim = '#ef4444';
            acc = '#fecaca';
            condHex = 0xef4444;
          } else if (tv.lineId === 'L4_BESS_DIRECT' && isFcrActive) {
            prim = '#06b6d4';
            acc = '#a5f3fc';
            condHex = 0x06b6d4;
          } else if (loadingPct >= 80) {
            prim = '#f59e0b';
            acc = '#fde68a';
            condHex = 0xf59e0b;
          }
          tv.conductorMat.emissive.setHex(condHex);
          tv.conductorMat.emissiveIntensity = isOverloaded ? 1.15 : 0.52;
          (tv.ribbonMat.uniforms.uPrimaryColor.value as THREE.Color).set(prim);
          (tv.ribbonMat.uniforms.uAccentColor.value as THREE.Color).set(acc);
          tv.ribbonMat.uniforms.uOpacity.value = isOverloaded ? 0.96 : 0.82;
          const speed = tv.baseFlowSpeed * (0.65 + Math.min(1.85, loadingPct / 65.0));
          updateVolumetricFieldUniforms(tv.ribbonMat, simElapsed * speed);
        }
      }

      // Project Active Hover/Selected 3D Callout via direct DOM refs (Rule 9: ZERO setState in rAF)
      const activeId = hoveredId ?? selectedId;
      const box = calloutBoxRef.current;
      const stem = calloutStemRef.current;
      const dot = calloutDotRef.current;
      if (box && stem && dot) {
        if (!activeId) {
          box.style.display = 'none';
          stem.style.display = 'none';
          dot.style.display = 'none';
        } else {
          const w = container.clientWidth || 960;
          const h = container.clientHeight || 600;
          const pins = calloutManager.projectVisiblePins(
            dynamicCallouts,
            { hoveredId, selectedId, maxCompared: 0 },
            camera,
            w,
            h,
            14,
          );
          const pin = pins[0];
          if (!pin) {
            box.style.display = 'none';
            stem.style.display = 'none';
            dot.style.display = 'none';
          } else {
            box.style.display = 'block';
            box.style.transform = `translate3d(${Math.round(pin.cardX)}px, ${Math.round(pin.cardY)}px, 0)`;
            if (calloutTitleRef.current) calloutTitleRef.current.textContent = pin.title;
            if (calloutSubRef.current) calloutSubRef.current.textContent = pin.subtitle ?? '';
            if (calloutBadgeRef.current) calloutBadgeRef.current.textContent = pin.badge ?? '';
            stem.style.display = 'block';
            stem.setAttribute('x1', pin.anchorX.toFixed(1));
            stem.setAttribute('y1', pin.anchorY.toFixed(1));
            stem.setAttribute('x2', (pin.cardX + 12).toFixed(1));
            stem.setAttribute('y2', (pin.cardY + pin.heightPx).toFixed(1));
            dot.style.display = 'block';
            dot.setAttribute('cx', pin.anchorX.toFixed(1));
            dot.setAttribute('cy', pin.anchorY.toFixed(1));
          }
        }
      }
    });

    runtime.renderSingleFrame(0.016);

    return () => {
      syncStateFnRef.current = null;
      zoomAdjustRef.current = null;
      runtimeRef.current = null;
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      reducedMotionQuery?.removeEventListener?.('change', onMotionChange);
      runtime.dispose();
    };
  }, []);

  const camButtons: ReadonlyArray<{ readonly id: CameraMode; readonly label: string }> = [
    { id: 'HERO', label: locale === 'VI' ? 'Toàn Cảnh' : 'Campus' },
    { id: 'DISPATCH', label: locale === 'VI' ? 'Điều Độ' : 'Dispatch' },
    { id: 'SWITCHYARD', label: '345kV' },
    { id: 'BESS', label: 'BESS' },
    { id: 'AI_CAMPUS', label: 'AI DC' },
    { id: 'TOP', label: locale === 'VI' ? 'Trên Cao' : 'Top' },
  ];

  const activePhaseSpec = getMicrogridPhaseSpec(activityUi.phaseId);

  const skyPeriodLabel =
    diurnalHour < 8.5
      ? locale === 'VI'
        ? 'BÌNH MINH'
        : 'DAWN'
      : diurnalHour < 15.25
        ? locale === 'VI'
          ? 'TRƯA'
          : 'NOON'
        : diurnalHour < 18.75
          ? locale === 'VI'
            ? 'HOÀNG HÔN'
            : 'DUSK'
          : locale === 'VI'
            ? 'ĐÊM'
            : 'NIGHT';

  return (
    <div className="hero-stage-card">
      <div className="hero-stage-viewport">
        {webglFailed ? (
          <div className="webgl-fallback-box">
            <div className="text-amber mono">WEBGL2 HARDWARE CONTEXT UNAVAILABLE</div>
            <div className="mono" style={{ color: '#a6bacd', fontSize: 11 }}>
              SCADA physics engines remain active below the stage.
            </div>
          </div>
        ) : (
          <div ref={mountRef} className="scene-canvas" />
        )}

        {/* Top HUD Strip (Zero per Rule 11) */}
        <div className="stage-hud-top">
          <div className="stage-status-pill" data-testid="stage-status-pill">
            <span className="text-amber">
              {skyPeriodLabel} {formatHourLabel(diurnalHour)}
            </span>
            <span className="hud-sep">/</span>
            <span className={simulation.uflsTriggered ? 'text-crimson' : 'text-emerald'}>
              {simulation.nadirFrequencyHz.toFixed(3)} HZ
            </span>
            <span className="hud-sep">/</span>
            <span className="text-cyan">
              {bessCutaway
                ? 'BESS CUTAWAY'
                : islandBlackStartActive
                  ? 'GFM BLACK-START'
                  : `CAM:${cameraMode}`}
            </span>
          </div>

          <div className="stage-cam-bar">
            {camButtons.map((cb) => (
              <button
                key={cb.id}
                type="button"
                className={`stage-pill-btn ${cameraMode === cb.id ? 'active' : ''}`}
                onClick={() => onCameraModeChange(cb.id)}
              >
                {cb.label}
              </button>
            ))}
            <button
              type="button"
              className={`stage-pill-btn ${bessCutaway ? 'active-amber' : ''}`}
              onClick={onToggleCutaway}
              data-testid="bess-cutaway-btn"
            >
              {locale === 'VI' ? 'Cắt BESS' : 'BESS Cutaway'}
            </button>
            <button
              type="button"
              className="stage-pill-btn"
              onClick={() => zoomAdjustRef.current?.(-0.14)}
              aria-label="Zoom in 3D stage"
              title="Zoom In (Ctrl + Scroll)"
            >
              +
            </button>
            <button
              type="button"
              className="stage-pill-btn"
              onClick={() => zoomAdjustRef.current?.(0.14)}
              aria-label="Zoom out 3D stage"
              title="Zoom Out (Ctrl + Scroll)"
            >
              -
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              data-testid="fps-telemetry-pill"
              title="Toggle 3D Stage (Space)"
              className={`stage-pill-btn ${paused ? 'active-amber' : 'active-emerald'}`}
            >
              <span className={`live-dot ${paused ? 'paused' : ''}`} />
              <span ref={fpsTextRef}>60 FPS · 1.8ms | GPU</span>
            </button>
          </div>
        </div>

        {/* Dynamic Hover-Only 3D Callout Overlay (Zero Label Soup, Direct DOM Refs) */}
        <svg className="callout-svg-layer" aria-hidden="true">
          <line ref={calloutStemRef} className="callout-stem" style={{ display: 'none' }} />
          <circle ref={calloutDotRef} r="4" className="callout-dot" style={{ display: 'none' }} />
        </svg>
        <div ref={calloutBoxRef} className="callout-card" style={{ display: 'none' }}>
          <div className="callout-card-top">
            <div ref={calloutTitleRef} className="callout-title" />
            <span ref={calloutBadgeRef} className="callout-badge" />
          </div>
          <div ref={calloutSubRef} className="callout-sub" />
        </div>

        {/* Bottom Compact VPP Grid Living Dispatch Bar + Slim Legend Strip (Zero blur per Rule 11) */}
        <div className="stage-hud-bottom">
          <div
            className="living-dispatch-bar"
            role="region"
            aria-label={t.livingDispatchTitle}
            data-testid="vpp-living-dispatch-bar"
          >
            <div className="living-dispatch-head">
              <span className="living-dispatch-label">
                <svg
                  className="living-dispatch-icon"
                  viewBox="0 0 16 16"
                  width="12"
                  height="12"
                  aria-hidden="true"
                >
                  <polyline
                    points="1,9 4,9 6,3 9,13 11,7 15,7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {t.livingDispatchTitle}
              </span>
              <span className="living-dispatch-caption">
                {locale === 'VI' ? activePhaseSpec.captionVi : activePhaseSpec.captionEn}
              </span>
            </div>
            <div className="living-dispatch-controls">
              {MICROGRID_ACTIVITY_PHASES.map((phase) => {
                const isSelected = activityUi.phaseId === phase.id;
                return (
                  <button
                    key={phase.id}
                    type="button"
                    aria-pressed={isSelected}
                    data-testid={`living-phase-${phase.id}`}
                    className={`stage-pill-btn living-phase-btn ${isSelected ? phase.badgeClass : ''}`}
                    onClick={() => handleSelectActivityPhase(phase.id)}
                  >
                    <span
                      className="living-phase-dot"
                      style={{ background: phase.accentHex }}
                    />
                    <span>{locale === 'VI' ? phase.labelVi : phase.labelEn}</span>
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={activityUi.autoCycle}
                data-testid="living-auto-cycle-btn"
                className={`stage-pill-btn living-auto-btn ${activityUi.autoCycle ? 'active-emerald' : ''}`}
                onClick={handleToggleAutoCycle}
              >
                <span className={`live-dot ${activityUi.autoCycle ? '' : 'paused'}`} />
                <span>{activityUi.autoCycle ? t.livingAutoOn : t.livingAutoOff}</span>
              </button>
            </div>
          </div>

          <div className="stage-hud-bottom-meta">
            <div className="legend-strip">
              <span className="legend-item">
                <span className="swatch" style={{ background: '#f59e0b' }} />
                {t.legendSolarSub}
              </span>
              <span className="legend-item">
                <span className="swatch" style={{ background: '#06b6d4' }} />
                {t.legendBess}
              </span>
              <span className="legend-item">
                <span className="swatch" style={{ background: '#10b981' }} />
                {t.legendNominal}
              </span>
              <span className="legend-item">
                <span className="swatch" style={{ background: '#ef4444' }} />
                {t.legendOverload}
              </span>
            </div>
            <div className="stage-hint-pill">
              {locale === 'VI'
                ? 'Click 3D: L1 / BESS / PV / AI · Ctrl+Cuon: Zoom'
                : 'Click 3D: L1 / BESS / PV / AI · Ctrl+Scroll: Zoom'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
