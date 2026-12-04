import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type {
  DisturbanceType,
  SwingSimulationResult,
  TransmissionLineState,
} from '../engines/gridEngine';
import { TRANSLATIONS, type Locale } from '../i18n/translations';

export type CameraMode = 'ISO' | 'SUBSTATION' | 'BESS' | 'TOP';

interface MicrogridScene3DProps {
  simulation: SwingSimulationResult;
  lines: TransmissionLineState[];
  bessFcrEnabled: boolean;
  disturbanceType: DisturbanceType;
  solarPvMw: number;
  aiDataCenterMw: number;
  cameraMode: CameraMode;
  locale: Locale;
  onCameraModeChange: (mode: CameraMode) => void;
  paused?: boolean;
  cameraResetTick?: number;
  onTogglePause?: () => void;
}

function disposeMaterialAndTextures(mat: THREE.Material): void {
  for (const value of Object.values(mat)) {
    if (
      value &&
      typeof value === 'object' &&
      'isTexture' in value &&
      typeof (value as THREE.Texture).dispose === 'function'
    ) {
      (value as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}

interface LineVisual {
  lineId: string;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  particles: THREE.Mesh[];
  curve: THREE.QuadraticBezierCurve3;
  baseSpeed: number;
}

const CAMERA_PRESETS: Record<CameraMode, { pos: [number, number, number]; target: [number, number, number] }> = {
  ISO: { pos: [24, 17, 25], target: [0, 1.2, 0] },
  SUBSTATION: { pos: [8.5, 6.2, 11.5], target: [-1.5, 1.8, -1.0] },
  BESS: { pos: [-16.5, 8.8, 17.5], target: [-6.5, 1.5, 8.2] },
  TOP: { pos: [0.1, 32, 0.1], target: [0, 0, 0] },
};

export const MicrogridScene3D: React.FC<MicrogridScene3DProps> = ({
  simulation,
  lines,
  bessFcrEnabled,
  disturbanceType,
  solarPvMw,
  aiDataCenterMw,
  cameraMode,
  locale,
  onCameraModeChange,
  paused = false,
  cameraResetTick = 0,
  onTogglePause,
}) => {
  const t = TRANSLATIONS[locale];
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fpsTextRef = useRef<HTMLSpanElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const stateRef = useRef({
    simulation,
    lines,
    bessFcrEnabled,
    disturbanceType,
    solarPvMw,
    aiDataCenterMw,
    cameraMode,
    paused,
    cameraResetTick,
  });

  stateRef.current = {
    simulation,
    lines,
    bessFcrEnabled,
    disturbanceType,
    solarPvMw,
    aiDataCenterMw,
    cameraMode,
    paused,
    cameraResetTick,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x080d11, 1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x080d11, 0.014);

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      200
    );
    camera.position.set(...CAMERA_PRESETS.ISO.pos);
    camera.lookAt(...CAMERA_PRESETS.ISO.target);

    // Lighting calibrated to industrial SCADA graphite aesthetic
    const ambient = new THREE.AmbientLight(0x6c8ca8, 0.72);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xeef6ff, 1.25);
    dirLight.position.set(18, 28, 16);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    scene.add(dirLight);

    const cyanFill = new THREE.PointLight(0x06b6d4, 1.4, 32);
    cyanFill.position.set(-8, 6, 8);
    scene.add(cyanFill);

    const amberAccent = new THREE.PointLight(0xf59e0b, 1.1, 28);
    amberAccent.position.set(9, 6, 9);
    scene.add(amberAccent);

    // Ground Grid & Engineered Terrain
    const groundGeo = new THREE.PlaneGeometry(66, 66);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0c1319,
      roughness: 0.92,
      metalness: 0.15,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const gridHelper = new THREE.GridHelper(56, 28, 0x223648, 0x14212c);
    gridHelper.position.y = 0.02;
    scene.add(gridHelper);

    // Offshore water strip (East)
    const waterGeo = new THREE.PlaneGeometry(16, 44);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x082032,
      roughness: 0.35,
      metalness: 0.5,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(16, 0.04, -2);
    scene.add(water);

    const makePad = (x: number, z: number, w: number, d: number, borderColor: number) => {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.18, d),
        new THREE.MeshStandardMaterial({ color: 0x15202b, roughness: 0.85, metalness: 0.2 })
      );
      pad.position.set(x, 0.09, z);
      pad.receiveShadow = true;
      scene.add(pad);

      const edgeSrcGeo = new THREE.BoxGeometry(w + 0.06, 0.2, d + 0.06);
      const edgeGeo = new THREE.EdgesGeometry(edgeSrcGeo);
      edgeSrcGeo.dispose();
      const edges = new THREE.LineSegments(
        edgeGeo,
        new THREE.LineBasicMaterial({ color: borderColor, transparent: true, opacity: 0.65 })
      );
      edges.position.set(x, 0.1, z);
      scene.add(edges);
    };

    // 1. BUS1: HV Substation & Gas Peaker (Center-North: 0, -5)
    makePad(0, -5, 9, 7, 0xf59e0b);
    const subMat = new THREE.MeshStandardMaterial({ color: 0x263849, roughness: 0.55, metalness: 0.55 });
    const transformerGeo = new THREE.BoxGeometry(1.8, 1.6, 1.4);
    for (let i = -1; i <= 1; i++) {
      const tx = new THREE.Mesh(transformerGeo, subMat);
      tx.position.set(i * 2.5, 1.0, -5.2);
      tx.castShadow = true;
      scene.add(tx);

      // HV Ceramic Insulators
      for (let b = -0.5; b <= 0.5; b += 0.5) {
        const ins = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.14, 0.9, 8),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35 })
        );
        ins.position.set(i * 2.5 + b, 2.2, -5.2);
        scene.add(ins);
      }
    }

    // Gas Peaker Turbine Unit beside Substation
    const gasBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.8, 3.2, 14),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 })
    );
    gasBody.rotation.z = Math.PI / 2;
    gasBody.position.set(-2.2, 1.0, -7.2);
    scene.add(gasBody);
    const gasStack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 3.6, 12),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 })
    );
    gasStack.position.set(-3.4, 1.9, -7.2);
    scene.add(gasStack);

    // Fault Beacon on Substation Tie-Line Breaker
    const faultBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.0,
    });
    const faultBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 14), faultBeaconMat);
    faultBeacon.position.set(0, 4.4, -10.2);
    scene.add(faultBeacon);

    // 2. BUS2: Utility Solar PV Array Farm (West: -12, -2)
    makePad(-12, -2, 9.5, 11, 0xf59e0b);
    const solarPanelMat = new THREE.MeshStandardMaterial({
      color: 0x164e8c,
      emissive: 0x0c345e,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.7,
    });
    const rackPostMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.4 });
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const px = -15.2 + c * 3.1;
        const pz = -5.8 + r * 2.5;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.09, 1.4), solarPanelMat);
        panel.position.set(px, 0.95, pz);
        panel.rotation.x = 0.42;
        panel.castShadow = true;
        scene.add(panel);

        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6), rackPostMat);
        post.position.set(px, 0.45, pz);
        scene.add(post);
      }
    }

    // 3. BUS3: Offshore Wind Park (East: +14, -3)
    const windRotors: THREE.Group[] = [];
    const windCoords: [number, number][] = [
      [12.5, -8.5],
      [15.8, -5.0],
      [13.0, -1.2],
      [16.2, 2.5],
      [12.8, 6.2],
    ];
    const towerMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.35, metalness: 0.3 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.25 });

    for (const [wx, wz] of windCoords) {
      const monopile = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.55, 1.2, 10),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 })
      );
      monopile.position.set(wx, 0.6, wz);
      scene.add(monopile);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 7.6, 12), towerMat);
      mast.position.set(wx, 4.8, wz);
      mast.castShadow = true;
      scene.add(mast);

      const nacelle = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.6), towerMat);
      nacelle.position.set(wx - 0.15, 8.6, wz);
      scene.add(nacelle);

      const rotorGroup = new THREE.Group();
      rotorGroup.position.set(wx - 0.72, 8.6, wz);
      for (let b = 0; b < 3; b++) {
        const bladePivot = new THREE.Group();
        bladePivot.rotation.x = (b * Math.PI * 2) / 3;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.0, 0.26), bladeMat);
        blade.position.y = 1.5;
        bladePivot.add(blade);
        rotorGroup.add(bladePivot);
      }
      scene.add(rotorGroup);
      windRotors.push(rotorGroup);
    }

    // 4. BUS4: Megapack BESS & EV V2G Hub (South-West: -7.5, +8.5)
    makePad(-7.5, 8.5, 10.5, 7.2, 0x06b6d4);
    const bessBodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e2d3b,
      roughness: 0.4,
      metalness: 0.65,
    });
    const bessGlowMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });

    const bessLedStrips: THREE.Mesh[] = [];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const bx = -10.5 + col * 3.0;
        const bz = 6.9 + row * 3.2;
        const unit = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.85, 1.3), bessBodyMat);
        unit.position.set(bx, 1.05, bz);
        unit.castShadow = true;
        scene.add(unit);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 1.36), bessGlowMat);
        strip.position.set(bx, 1.65, bz);
        scene.add(strip);
        bessLedStrips.push(strip);
      }
    }

    // Synthetic Inertia Halo Ring around Megapack BESS bank
    const inertiaRingMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const inertiaRing = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.1, 48), inertiaRingMat);
    inertiaRing.rotation.x = -Math.PI / 2;
    inertiaRing.position.set(-7.5, 0.24, 8.5);
    scene.add(inertiaRing);

    // 5. BUS5: Hyperscale AI Data Center Campus (South-East: +6.0, +8.5)
    makePad(6.0, 8.5, 10.0, 7.6, 0x10b981);
    const dcBodyMat = new THREE.MeshStandardMaterial({ color: 0x1a2634, roughness: 0.45, metalness: 0.6 });
    const dcGlowMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.65,
    });

    for (let h = 0; h < 2; h++) {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.7, 5.8), dcBodyMat);
      hall.position.set(3.8 + h * 4.4, 1.5, 8.5);
      hall.castShadow = true;
      scene.add(hall);

      // Rack status light ribbons
      for (let lvl = 0; lvl < 3; lvl++) {
        const ribbon = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.14, 5.2), dcGlowMat);
        ribbon.position.set(3.8 + h * 4.4, 0.75 + lvl * 0.7, 8.5);
        scene.add(ribbon);
      }

      // Rooftop HVAC chillers
      for (let c = -1.6; c <= 1.6; c += 1.6) {
        const chiller = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.5, 1.0),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 })
        );
        chiller.position.set(3.8 + h * 4.4, 3.1, 8.5 + c);
        scene.add(chiller);
      }
    }

    // Transmission Lattice Towers helper
    const addTower = (x: number, z: number, height = 5.4) => {
      const group = new THREE.Group();
      const steel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.35 });
      const legOffsets = [
        [-0.45, -0.45],
        [0.45, -0.45],
        [-0.45, 0.45],
        [0.45, 0.45],
      ];
      for (const [ox, oz] of legOffsets) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, height, 6), steel);
        leg.position.set(ox * 0.55, height / 2, oz * 0.55);
        group.add(leg);
      }
      const armTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 0.16), steel);
      armTop.position.y = height - 0.5;
      group.add(armTop);
      const armMid = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.14), steel);
      armMid.position.y = height - 1.5;
      group.add(armMid);
      group.position.set(x, 0, z);
      scene.add(group);
    };

    addTower(0, -15.5, 6.2); // North Tie-Line Portal
    addTower(0, -8.8, 5.6); // Substation North Portal
    addTower(-7.5, -2.5, 5.2); // Solar Feeder Tower
    addTower(7.5, -3.5, 5.4); // Wind Subsea Landing Tower
    addTower(2.5, 2.0, 5.4); // Main AI Feeder Tower
    addTower(-1.0, 8.2, 4.8); // BESS-to-AI Direct Link Tower

    // 6 Catenary Transmission Lines matching engine IDs
    const lineEndpoints: { id: string; start: THREE.Vector3; end: THREE.Vector3; sag: number }[] = [
      { id: 'L1_TIELINE_NORTH', start: new THREE.Vector3(0, 5.6, -15.5), end: new THREE.Vector3(0, 5.0, -8.8), sag: 0.7 },
      { id: 'L2_SOLAR_FEEDER', start: new THREE.Vector3(-11.5, 3.2, -2.2), end: new THREE.Vector3(-2.5, 4.2, -5.0), sag: 0.8 },
      { id: 'L3_WIND_CABLE', start: new THREE.Vector3(12.2, 3.8, -3.5), end: new THREE.Vector3(2.8, 4.4, -5.0), sag: 0.9 },
      { id: 'L4_BESS_DIRECT', start: new THREE.Vector3(-4.2, 3.2, 8.5), end: new THREE.Vector3(2.4, 3.4, 8.5), sag: 0.55 },
      { id: 'L5_AI_MAIN', start: new THREE.Vector3(0.5, 4.4, -2.2), end: new THREE.Vector3(5.2, 3.6, 5.2), sag: 0.95 },
      { id: 'L6_SOLAR_BACKUP', start: new THREE.Vector3(-10.5, 3.0, 2.6), end: new THREE.Vector3(2.4, 3.2, 6.2), sag: 1.05 },
    ];

    const lineVisuals: LineVisual[] = [];
    const particleGeo = new THREE.SphereGeometry(0.22, 8, 8);

    for (const def of lineEndpoints) {
      const mid = def.start.clone().lerp(def.end, 0.5);
      mid.y -= def.sag;
      const curve = new THREE.QuadraticBezierCurve3(def.start, mid, def.end);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.085, 6, false);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.8,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(tubeGeo, mat);
      scene.add(mesh);

      const particles: THREE.Mesh[] = [];
      for (let p = 0; p < 5; p++) {
        const pMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
        const particle = new THREE.Mesh(particleGeo, pMat);
        scene.add(particle);
        particles.push(particle);
      }

      lineVisuals.push({
        lineId: def.id,
        mesh,
        material: mat,
        particles,
        curve,
        baseSpeed: 0.28 + (lineVisuals.length % 3) * 0.06,
      });
    }

    // Simple Pointer Orbit Controls (drag to rotate around Y, wheel to zoom)
    let isDragging = false;
    let lastX = 0;
    let orbitYawOffset = 0;
    let zoomFactor = 1.0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      orbitYawOffset += dx * 0.006;
    };
    const onPointerUp = () => {
      isDragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomFactor = Math.min(1.45, Math.max(0.65, zoomFactor + e.deltaY * 0.0008));
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    const targetCamPos = new THREE.Vector3(...CAMERA_PRESETS.ISO.pos);
    const targetLookAt = new THREE.Vector3(...CAMERA_PRESETS.ISO.target);
    const currentLookAt = new THREE.Vector3(...CAMERA_PRESETS.ISO.target);
    const scratchBasePos = new THREE.Vector3();

    let rafId = 0;
    let disposed = false;
    let isTabVisible = !document.hidden;
    let isInViewport = true;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastResetTick = stateRef.current.cameraResetTick;
    let fpsWindowStart = lastTime;
    let fpsFrameCount = 0;

    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = reducedMotionQuery?.matches ?? false;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    reducedMotionQuery?.addEventListener?.('change', onMotionChange);

    const animate = () => {
      if (disposed || !isTabVisible || !isInViewport) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);

      const now = performance.now();
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
      lastTime = now;

      const s = stateRef.current;
      if (s.cameraResetTick !== lastResetTick) {
        lastResetTick = s.cameraResetTick;
        orbitYawOffset = 0;
        zoomFactor = 1.0;
        elapsed = 0;
      }

      const simDt = s.paused || reducedMotion ? 0 : dt;
      elapsed += simDt;

      // Frame-rate independent smooth exponential camera transition + orbit offset
      const preset = CAMERA_PRESETS[s.cameraMode];
      scratchBasePos.set(...preset.pos);
      if (s.cameraMode !== 'TOP') {
        const radius = Math.hypot(scratchBasePos.x, scratchBasePos.z) * zoomFactor;
        const sway = isDragging || reducedMotion ? 0 : Math.sin(elapsed * 0.18) * 0.06;
        const baseAngle = Math.atan2(scratchBasePos.z, scratchBasePos.x) + orbitYawOffset + sway;
        targetCamPos.set(Math.cos(baseAngle) * radius, scratchBasePos.y * zoomFactor, Math.sin(baseAngle) * radius);
      } else {
        targetCamPos.set(preset.pos[0], preset.pos[1] * zoomFactor, preset.pos[2]);
      }
      targetLookAt.set(...preset.target);
      const camAlpha = 1 - Math.exp(-5.8 * dt);
      camera.position.lerp(targetCamPos, camAlpha);
      currentLookAt.lerp(targetLookAt, camAlpha);
      camera.lookAt(currentLookAt);

      // 1. Wind turbine RPM reacts directly to live frequency deviation
      const freqRatio = s.simulation.uflsTriggered
        ? 0.25
        : Math.max(0.3, (s.simulation.nadirFrequencyHz - 48.0) / 2.0);
      const spinSpeed = s.simulation.overFreqTriggered ? 3.9 : 2.15 * freqRatio;
      for (let i = 0; i < windRotors.length; i++) {
        windRotors[i].rotation.x += simDt * (spinSpeed + (i % 2) * 0.18);
      }

      // 2. Solar panels dim during cloud front
      const solarFactor = s.disturbanceType === 'SOLAR_CLOUD_FRONT' ? 0.25 : Math.min(1.0, s.solarPvMw / 260.0);
      solarPanelMat.emissiveIntensity = 0.12 + solarFactor * 0.55;

      // 3. BESS Megapack LED & Synthetic Inertia Halo Ring
      const peakBess = s.simulation.peakBessDispatchMw;
      const isFcrDischarging = s.bessFcrEnabled && peakBess > 15;
      const isFcrCharging = s.bessFcrEnabled && peakBess < -15;
      if (isFcrDischarging) {
        bessGlowMat.color.setHex(0x06b6d4);
        bessGlowMat.emissive.setHex(0x06b6d4);
        bessGlowMat.emissiveIntensity = 1.2 + (reducedMotion ? 0.2 : Math.sin(elapsed * 9.0) * 0.45);
        inertiaRingMat.color.setHex(0x06b6d4);
        inertiaRingMat.opacity = 0.45 + (reducedMotion ? 0.1 : Math.sin(elapsed * 7.0) * 0.25);
        const pulseScale = 1.0 + (reducedMotion ? 0 : Math.sin(elapsed * 5.0) * 0.08);
        inertiaRing.scale.set(pulseScale, pulseScale, 1);
      } else if (isFcrCharging) {
        bessGlowMat.color.setHex(0x10b981);
        bessGlowMat.emissive.setHex(0x10b981);
        bessGlowMat.emissiveIntensity = 1.1 + (reducedMotion ? 0.15 : Math.sin(elapsed * 7.0) * 0.35);
        inertiaRingMat.color.setHex(0x10b981);
        inertiaRingMat.opacity = 0.4;
      } else if (!s.bessFcrEnabled) {
        bessGlowMat.color.setHex(0x475569);
        bessGlowMat.emissive.setHex(0x1e293b);
        bessGlowMat.emissiveIntensity = 0.15;
        inertiaRingMat.opacity = 0.06;
      } else {
        bessGlowMat.color.setHex(0x06b6d4);
        bessGlowMat.emissive.setHex(0x06b6d4);
        bessGlowMat.emissiveIntensity = 0.55;
        inertiaRingMat.color.setHex(0x06b6d4);
        inertiaRingMat.opacity = 0.2;
        inertiaRing.scale.set(1, 1, 1);
      }

      // Scale BESS strip width by SoC %
      const socScale = Math.max(0.15, s.simulation.finalBessSocPct / 100.0);
      for (const strip of bessLedStrips) {
        strip.scale.x = socScale;
      }

      // 4. AI Data Center Campus glow (Amber/Crimson on Surge or Trip)
      if (s.simulation.uflsTriggered) {
        dcGlowMat.color.setHex(0xef4444);
        dcGlowMat.emissive.setHex(0xef4444);
        dcGlowMat.emissiveIntensity = 0.6 + (reducedMotion ? 0.5 : Math.abs(Math.sin(elapsed * 10.0)) * 1.1);
      } else if (s.disturbanceType === 'AI_LOAD_SURGE') {
        dcGlowMat.color.setHex(0xf59e0b);
        dcGlowMat.emissive.setHex(0xf59e0b);
        dcGlowMat.emissiveIntensity = 0.9 + (reducedMotion ? 0.15 : Math.sin(elapsed * 6.0) * 0.35);
      } else {
        dcGlowMat.color.setHex(0x10b981);
        dcGlowMat.emissive.setHex(0x10b981);
        dcGlowMat.emissiveIntensity = 0.45 + Math.min(0.4, s.aiDataCenterMw / 400.0);
      }

      // 5. Substation Fault Beacon
      const anyTripped = s.lines.some((l) => l.isTripped);
      faultBeaconMat.emissiveIntensity =
        anyTripped || s.simulation.uflsTriggered || s.simulation.overFreqTriggered
          ? 0.6 + (reducedMotion ? 0.7 : Math.abs(Math.sin(elapsed * 12.0)) * 1.4)
          : 0.0;
      faultBeacon.visible = anyTripped || s.simulation.uflsTriggered || s.simulation.overFreqTriggered;

      // 6. Transmission Lines & Animated Power-Flow Particles
      for (const lv of lineVisuals) {
        const lineData = s.lines.find((l) => l.lineId === lv.lineId);
        const isTripped = lineData?.isTripped ?? false;
        const isOverloaded = (lineData?.isOverloaded ?? false) || (s.simulation.uflsTriggered && lv.lineId === 'L5_AI_MAIN');
        const loadingPct = lineData?.loadingPct ?? 50;

        if (isTripped) {
          lv.material.color.setHex(0x334155);
          lv.material.emissive.setHex(0x7f1d1d);
          lv.material.emissiveIntensity = 0.25 + (reducedMotion ? 0.2 : Math.abs(Math.sin(elapsed * 8.0)) * 0.45);
          for (const p of lv.particles) p.visible = false;
        } else {
          let hex = 0x10b981;
          if (isOverloaded || s.simulation.uflsTriggered) hex = 0xef4444;
          else if (lv.lineId === 'L4_BESS_DIRECT' && s.bessFcrEnabled && Math.abs(peakBess) > 15) hex = 0x06b6d4;
          else if (loadingPct >= 82) hex = 0xf59e0b;

          lv.material.color.setHex(hex);
          lv.material.emissive.setHex(hex);
          lv.material.emissiveIntensity = isOverloaded ? 1.0 + (reducedMotion ? 0.2 : Math.sin(elapsed * 11.0) * 0.5) : 0.75;

          const speed = lv.baseSpeed * (0.55 + Math.min(2.0, loadingPct / 65.0));
          for (let idx = 0; idx < lv.particles.length; idx++) {
            const p = lv.particles[idx];
            p.visible = true;
            const u = (elapsed * speed + idx / lv.particles.length) % 1.0;
            const pt = lv.curve.getPointAt(u);
            p.position.copy(pt);
            const pMat = p.material as THREE.MeshBasicMaterial;
            pMat.color.setHex(isOverloaded ? 0xfca5a5 : hex === 0x06b6d4 ? 0xa5f3fc : 0xfef3c7);
          }
        }
      }

      renderer.render(scene, camera);

      // Throttled 500ms FPS / Frame-Time telemetry pill update (zero 60Hz React re-renders)
      fpsFrameCount += 1;
      const windowMs = now - fpsWindowStart;
      if (windowMs >= 500) {
        const fps = Math.round((fpsFrameCount * 1000) / windowMs);
        const frameMs = windowMs / Math.max(1, fpsFrameCount);
        if (fpsTextRef.current) {
          fpsTextRef.current.textContent = s.paused
            ? `PAUSED | ${frameMs.toFixed(1)} ms`
            : `${fps} FPS | ${frameMs.toFixed(1)} ms`;
        }
        fpsWindowStart = now;
        fpsFrameCount = 0;
      }
    };

    const syncLoopState = () => {
      const shouldRun = isTabVisible && isInViewport && !disposed;
      if (shouldRun && !rafId) {
        lastTime = performance.now();
        fpsWindowStart = lastTime;
        fpsFrameCount = 0;
        rafId = requestAnimationFrame(animate);
      } else if (!shouldRun && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      syncLoopState();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isInViewport = entry.isIntersecting;
          syncLoopState();
        },
        { threshold: 0.05 }
      );
      observer.observe(container);
    }

    syncLoopState();

    return () => {
      disposed = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      observer?.disconnect();
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      reducedMotionQuery?.removeEventListener?.('change', onMotionChange);
      scene.traverse((obj) => {
        const renderable = obj as THREE.Mesh | THREE.Line | THREE.Points;
        if (renderable.geometry && typeof renderable.geometry.dispose === 'function') {
          renderable.geometry.dispose();
        }
        const mat = renderable.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) {
          mat.forEach(disposeMaterialAndTextures);
        } else if (mat) {
          disposeMaterialAndTextures(mat);
        }
      });
      scene.clear();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <div className="panel-title">{t.sceneTitle}</div>
          <div className="panel-subtitle">{t.sceneSubtitle}</div>
        </div>
        <div className="camera-bar" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
          {(['ISO', 'SUBSTATION', 'BESS', 'TOP'] as CameraMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`cam-btn ${cameraMode === mode ? 'active' : ''}`}
              onClick={() => onCameraModeChange(mode)}
            >
              CAM:{mode}
            </button>
          ))}
          <button
            type="button"
            onClick={onTogglePause}
            data-testid="fps-telemetry-pill"
            title="Toggle 3D Stage (Space)"
            className={`cam-btn ${paused ? '' : 'active'}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              borderColor: paused ? 'var(--amber)' : 'var(--emerald)',
              color: paused ? 'var(--amber)' : 'var(--emerald)',
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: paused ? 'var(--amber)' : 'var(--emerald)',
                display: 'inline-block',
              }}
            />
            <span ref={fpsTextRef}>{paused ? 'PAUSED | 0.0 ms' : '60 FPS | 16.7 ms'}</span>
          </button>
        </div>
      </div>

      <div className="scene-wrapper">
        {webglFailed ? (
          <div style={{ padding: '24px', height: '100%', display: 'grid', placeItems: 'center' }}>
            <svg viewBox="0 0 640 340" style={{ width: '100%', maxHeight: '360px' }}>
              <rect x="0" y="0" width="640" height="340" fill="#080d11" stroke="#1f2e3d" />
              <text x="20" y="28" fill="#a6bacd" fontFamily="JetBrains Mono" fontSize="11">
                WEBGL FALLBACK // 5-BUS REGIONAL MICROGRID SCHEMATIC
              </text>
              <line x1="320" y1="50" x2="320" y2="120" stroke={lines[0]?.isTripped ? '#ef4444' : '#10b981'} strokeWidth="3" strokeDasharray={lines[0]?.isTripped ? '6 4' : undefined} />
              <line x1="120" y1="145" x2="290" y2="145" stroke="#f59e0b" strokeWidth="3" />
              <line x1="520" y1="145" x2="350" y2="145" stroke="#10b981" strokeWidth="3" />
              <line x1="320" y1="170" x2="460" y2="250" stroke={simulation.uflsTriggered ? '#ef4444' : '#f59e0b'} strokeWidth="3" />
              <line x1="180" y1="265" x2="430" y2="265" stroke={bessFcrEnabled ? '#06b6d4' : '#475569'} strokeWidth="3" />
              <rect x="260" y="120" width="120" height="50" fill="#151f29" stroke="#f59e0b" />
              <text x="274" y="150" fill="#e6eef5" fontFamily="JetBrains Mono" fontSize="11">HV SUBSTATION</text>
              <rect x="30" y="120" width="100" height="50" fill="#151f29" stroke="#f59e0b" />
              <text x="44" y="150" fill="#e6eef5" fontFamily="JetBrains Mono" fontSize="11">SOLAR PV</text>
              <rect x="510" y="120" width="110" height="50" fill="#151f29" stroke="#10b981" />
              <text x="522" y="150" fill="#e6eef5" fontFamily="JetBrains Mono" fontSize="11">OFFSHORE WIND</text>
              <rect x="80" y="240" width="130" height="50" fill="#151f29" stroke="#06b6d4" />
              <text x="92" y="270" fill="#67e8f9" fontFamily="JetBrains Mono" fontSize="11">MEGAPACK BESS</text>
              <rect x="430" y="240" width="160" height="50" fill="#151f29" stroke={simulation.uflsTriggered ? '#ef4444' : '#10b981'} />
              <text x="444" y="270" fill="#e6eef5" fontFamily="JetBrains Mono" fontSize="11">AI DATA CENTER</text>
            </svg>
          </div>
        ) : (
          <div ref={mountRef} className="scene-canvas" />
        )}

        <div className="scene-overlay-top">
          <div className="scene-hud-tag">
            {t.sceneFreqNadir}: <span className={simulation.uflsTriggered ? 'text-crimson' : 'text-emerald'}>{simulation.nadirFrequencyHz.toFixed(3)} HZ</span>
            {' | '}H_EFF: <span className="text-cyan">{simulation.effectiveInertiaH.toFixed(2)} S</span>
            {' | '}ROCOF: <span className={simulation.maxAbsRocofHzPerSec > 1 ? 'text-crimson' : 'text-amber'}>{simulation.maxAbsRocofHzPerSec.toFixed(3)} HZ/S</span>
          </div>
        </div>

        <div className="scene-legend">
          <div className="legend-strip">
            <span className="legend-item"><span className="swatch" style={{ background: '#f59e0b' }} />{t.legendSolarSub}</span>
            <span className="legend-item"><span className="swatch" style={{ background: '#06b6d4' }} />{t.legendBess}</span>
            <span className="legend-item"><span className="swatch" style={{ background: '#10b981' }} />{t.legendNominal}</span>
            <span className="legend-item"><span className="swatch" style={{ background: '#ef4444' }} />{t.legendOverload}</span>
          </div>
          <div className="scene-hud-tag">
            {t.sceneBessFcr}: <span className={bessFcrEnabled ? 'text-cyan' : 'text-crimson'}>{bessFcrEnabled ? t.sceneVsgActive : t.sceneBypassed}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
