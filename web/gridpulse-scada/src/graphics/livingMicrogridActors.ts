import * as THREE from 'three';
import { DisposableRegistry } from './proceduralPbrFoundry';
import { WATER_LEVEL_Y, sampleCoastalTerrainHeight } from './gridTextures';
import { dampValue, type RenderTier } from './studioStageRuntime';
import type { MicrogridChoreographySnapshot } from '../engines/microgridActivityDirector';

export interface LivingMicrogridActorsHandle {
  readonly root: THREE.Group;
  readonly balconyWorldPos: readonly [number, number, number];
  readonly v2gHubWorldPos: readonly [number, number, number];
}

interface EvActorRig {
  readonly group: THREE.Group;
  readonly wheels: THREE.Mesh[];
  readonly chargeGlowMat: THREE.MeshStandardMaterial;
  readonly bayX: number;
  readonly bayZ: number;
  readonly cruisePhaseOffset: number;
  readonly laneZ: number;
  readonly isDockable: boolean;
}

interface PacketTrack {
  readonly curve: THREE.QuadraticBezierCurve3;
  readonly phaseOffset: number;
  readonly speedScale: number;
}

interface LivingActorsInternal {
  readonly root: THREE.Group;
  // Dispatcher rig
  readonly dispatcherRoot: THREE.Group;
  readonly torsoGroup: THREE.Group;
  readonly headGroup: THREE.Group;
  readonly eyeGroups: THREE.Group[];
  readonly leftArmPivot: THREE.Group;
  readonly leftForearmPivot: THREE.Group;
  readonly rightArmPivot: THREE.Group;
  readonly rightForearmPivot: THREE.Group;
  readonly rightTabletMesh: THREE.Mesh;
  readonly badgeMat: THREE.MeshStandardMaterial;
  readonly consoleHaloMesh: THREE.Mesh;
  readonly consoleHaloMat: THREE.MeshBasicMaterial;
  readonly balconyStatusMat: THREE.MeshStandardMaterial;
  // V2G EV fleet & arcs
  readonly evFleet: EvActorRig[];
  readonly v2gCanopyLedMat: THREE.MeshStandardMaterial;
  readonly v2gBayGlowMats: THREE.MeshStandardMaterial[];
  readonly v2gArcMeshes: THREE.Mesh[];
  readonly v2gArcMat: THREE.MeshBasicMaterial;
  readonly v2gArcPackets: THREE.InstancedMesh;
  readonly v2gArcCurves: THREE.QuadraticBezierCurve3[];
  // Thermal inspection quad-drone
  readonly droneRoot: THREE.Group;
  readonly droneRotors: THREE.Group[];
  readonly droneLaserCone: THREE.Mesh;
  readonly droneLaserMat: THREE.MeshBasicMaterial;
  readonly droneScanRing: THREE.Mesh;
  readonly droneScanRingMat: THREE.MeshBasicMaterial;
  readonly droneStrobeMat: THREE.MeshStandardMaterial;
  // Substation 50.00 Hz Stabilization Ring
  readonly freqCrownGroup: THREE.Group;
  readonly freqOuterRing: THREE.Mesh;
  readonly freqInnerRing: THREE.Mesh;
  readonly freqOuterMat: THREE.MeshBasicMaterial;
  readonly freqInnerMat: THREE.MeshBasicMaterial;
  readonly freqBeacons: THREE.InstancedMesh;
  readonly freqBeaconMat: THREE.MeshBasicMaterial;
  // Bidirectional Power-Flow Pulse Packets (Solar Gold, V2G Emerald, Wind Cyan)
  readonly solarPacketsMesh: THREE.InstancedMesh;
  readonly solarPacketMat: THREE.MeshBasicMaterial;
  readonly solarTracks: PacketTrack[];
  readonly v2gFlowMesh: THREE.InstancedMesh;
  readonly v2gFlowMat: THREE.MeshBasicMaterial;
  readonly v2gFlowTracks: PacketTrack[];
  readonly windPacketsMesh: THREE.InstancedMesh;
  readonly windPacketMat: THREE.MeshBasicMaterial;
  readonly windTracks: PacketTrack[];
  // Pre-allocated animation state & scratch objects (ZERO per-frame allocations)
  v2gDockBlend: number;
  droneScanBlend: number;
  freqLockBlend: number;
  solarFlowBlend: number;
  readonly dummy: THREE.Object3D;
  readonly vecA: THREE.Vector3;
  readonly vecB: THREE.Vector3;
  readonly upVec: THREE.Vector3;
  readonly accentColor: THREE.Color;
}

const INTERNAL_MAP = new WeakMap<LivingMicrogridActorsHandle, LivingActorsInternal>();

function createScadaConsoleTexture(registry: DisposableRegistry): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  // Deep obsidian SCADA screen backdrop
  ctx.fillStyle = '#07131e';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle oscilloscope grid
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 24; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 42);
    ctx.lineTo(x, 228);
    ctx.stroke();
  }
  for (let y = 52; y < 236; y += 28) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(496, y);
    ctx.stroke();
  }

  // Top header strip
  ctx.fillStyle = '#0e2336';
  ctx.fillRect(0, 0, 512, 40);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 38, 512, 3);

  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = '#6ee7b7';
  ctx.fillText('50.00 HZ // VPP GRID SCADA', 18, 27);

  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('SYNC LOCK', 402, 26);

  // 50.00 Hz harmonic sine trace
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = 22; x <= 320; x += 4) {
    const t = (x - 22) / 298;
    const y = 118 + Math.sin(t * Math.PI * 5.0) * 34 * (0.85 + 0.15 * Math.cos(t * 4));
    if (x === 22) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Secondary golden solar reference curve
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 22; x <= 320; x += 6) {
    const t = (x - 22) / 298;
    const y = 175 - Math.sin(t * Math.PI) * 32;
    if (x === 22) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Right-side 5-Bus Load & V2G telemetry bars
  const bars: ReadonlyArray<{ readonly label: string; readonly pct: number; readonly color: string }> = [
    { label: 'PV', pct: 0.84, color: '#f59e0b' },
    { label: 'V2G', pct: 0.92, color: '#10b981' },
    { label: 'WND', pct: 0.78, color: '#22d3ee' },
    { label: 'BES', pct: 0.88, color: '#34d399' },
  ];
  ctx.font = 'bold 12px monospace';
  bars.forEach((bar, i) => {
    const bx = 348 + i * 38;
    ctx.fillStyle = '#132a3e';
    ctx.fillRect(bx, 64, 24, 134);
    const fillH = Math.round(134 * bar.pct);
    ctx.fillStyle = bar.color;
    ctx.fillRect(bx, 64 + (134 - fillH), 24, fillH);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(bar.label, bx, 218);
  });

  // Bottom status bar
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('FCR <140MS   ISO 15118 V2G   5-BUS OPF ACTIVE', 18, 244);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  registry.track(tex);
  return tex;
}

function buildEvVehicleMesh(
  registry: DisposableRegistry,
  bodyHex: number,
  accentHex: number,
  sharedGeos: {
    chassisGeo: THREE.BoxGeometry;
    cabinGeo: THREE.BoxGeometry;
    hoodGeo: THREE.BoxGeometry;
    wheelGeo: THREE.CylinderGeometry;
    hubGeo: THREE.CylinderGeometry;
    lightBarGeo: THREE.BoxGeometry;
    underGlowGeo: THREE.BoxGeometry;
  },
  sharedMats: {
    glassMat: THREE.MeshStandardMaterial;
    tireMat: THREE.MeshStandardMaterial;
    alloyMat: THREE.MeshStandardMaterial;
    headlightMat: THREE.MeshBasicMaterial;
    taillightMat: THREE.MeshBasicMaterial;
  },
): { group: THREE.Group; wheels: THREE.Mesh[]; chargeGlowMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();

  const paintMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: bodyHex,
      emissive: accentHex,
      emissiveIntensity: 0.12,
      roughness: 0.24,
      metalness: 0.42,
    }),
  );
  const chargeGlowMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x10b981,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    }),
  );

  // Sculpted lower body (oriented along +X forward)
  const chassis = new THREE.Mesh(sharedGeos.chassisGeo, paintMat);
  chassis.position.set(0, 0.34, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Sloped aero front nose
  const hood = new THREE.Mesh(sharedGeos.hoodGeo, paintMat);
  hood.position.set(0.66, 0.43, 0);
  hood.rotation.z = -0.22;
  group.add(hood);

  // Wraparound panoramic dark tinted greenhouse
  const cabin = new THREE.Mesh(sharedGeos.cabinGeo, sharedMats.glassMat);
  cabin.position.set(-0.08, 0.62, 0);
  cabin.castShadow = true;
  group.add(cabin);

  // Roofline pearl cap & glowing V2G charge status bar
  const roofStrip = new THREE.Mesh(sharedGeos.underGlowGeo, chargeGlowMat);
  roofStrip.position.set(-0.08, 0.81, 0);
  group.add(roofStrip);

  // Underbody V2G induction glow trim
  const underGlow = new THREE.Mesh(sharedGeos.underGlowGeo, chargeGlowMat);
  underGlow.scale.set(1.38, 0.85, 1.15);
  underGlow.position.set(0, 0.14, 0);
  group.add(underGlow);

  // Electric-cyan front DRL lightbar (+X) and crimson tailbar (-X)
  const frontBar = new THREE.Mesh(sharedGeos.lightBarGeo, sharedMats.headlightMat);
  frontBar.position.set(1.03, 0.36, 0);
  group.add(frontBar);

  const rearBar = new THREE.Mesh(sharedGeos.lightBarGeo, sharedMats.taillightMat);
  rearBar.position.set(-1.03, 0.38, 0);
  group.add(rearBar);

  // 4 rotating wheels with alloy hubs
  const wheels: THREE.Mesh[] = [];
  const wheelCoords: ReadonlyArray<readonly [number, number]> = [
    [0.64, 0.5],
    [0.64, -0.5],
    [-0.64, 0.5],
    [-0.64, -0.5],
  ];
  for (const [wx, wz] of wheelCoords) {
    const tire = new THREE.Mesh(sharedGeos.wheelGeo, sharedMats.tireMat);
    tire.rotation.x = Math.PI / 2;
    tire.position.set(wx, 0.21, wz);
    const hub = new THREE.Mesh(sharedGeos.hubGeo, sharedMats.alloyMat);
    tire.add(hub);
    group.add(tire);
    wheels.push(tire);
  }

  return { group, wheels, chargeGlowMat };
}

/**
 * Builds all Wave 18 Living World & Interactive Actors for the GridPulse 5-Bus VPP Microgrid:
 * 1. Elevated SCADA Operations Balcony + Sculpted 3D Grid Operations Dispatcher + Illuminated 50.00 Hz SCADA Console
 * 2. Smart-Grid Boulevard + 3-Bay Bidirectional V2G Fast-Charge Canopy + 4 Animated Pearl/Cyan EVs + Emerald V2G Arcs
 * 3. Patrolling Thermal Line-Inspection Quad-Drone w/ spinning rotors & downward cyan thermal scan cone
 * 4. Bidirectional Golden Solar / Emerald V2G / Cyan Wind Power-Flow Pulses & 50.00 Hz Stabilization Crown Ring
 *
 * Strictly ZERO PointLights, ZERO external network textures, 100% DisposableRegistry tracked.
 */
export function buildLivingMicrogridActors(
  registry: DisposableRegistry,
  tier: RenderTier,
): LivingMicrogridActorsHandle {
  const root = new THREE.Group();
  root.name = 'gridpulse-living-world-actors';

  // Shared materials (ZERO PointLights)
  const brushedSteelMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xc5d5e6,
      roughness: 0.32,
      metalness: 0.78,
    }),
  );
  const darkSlateMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2c3b,
      roughness: 0.45,
      metalness: 0.58,
    }),
  );
  const deckConcreteMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x314356,
      roughness: 0.72,
      metalness: 0.16,
    }),
  );
  const glassRailMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.24,
      roughness: 0.14,
      metalness: 0.25,
      depthWrite: false,
    }),
  );
  const balconyStatusMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.25,
      roughness: 0.22,
    }),
  );

  // =========================================================================
  // 1. ELEVATED SCADA CONTROL BALCONY + 3D GRID OPERATIONS DISPATCHER
  // Grounded on twin offshore coastal piers at foreground-right vantage
  // =========================================================================
  const balconyWorldPos: readonly [number, number, number] = [13.2, 6.2, 15.8];
  const balconyGroup = new THREE.Group();
  balconyGroup.position.set(balconyWorldPos[0], balconyWorldPos[1], balconyWorldPos[2]);
  balconyGroup.rotation.y = 0.08;
  root.add(balconyGroup);

  // Twin structural support pilings extending cleanly below waterline (-3.4m world Y)
  const pierHeight = balconyWorldPos[1] - (WATER_LEVEL_Y - 3.0);
  const pierGeo = registry.track(new THREE.CylinderGeometry(0.32, 0.44, pierHeight, 12));
  const collarGeo = registry.track(new THREE.CylinderGeometry(0.64, 0.72, 0.45, 14));
  for (const px of [-1.55, 1.55]) {
    const pier = new THREE.Mesh(pierGeo, darkSlateMat);
    pier.position.set(px, -pierHeight * 0.5 - 0.16, -0.15);
    pier.castShadow = true;
    balconyGroup.add(pier);

    const collar = new THREE.Mesh(collarGeo, brushedSteelMat);
    collar.position.set(px, WATER_LEVEL_Y - balconyWorldPos[1] + 0.16, -0.15);
    balconyGroup.add(collar);
  }

  // Diagonal architectural tie-brace strut back toward coastal promenade
  const braceGeo = registry.track(new THREE.BoxGeometry(0.28, 0.28, 4.4));
  const brace = new THREE.Mesh(braceGeo, brushedSteelMat);
  brace.position.set(-1.95, -1.65, -2.0);
  brace.rotation.set(0.62, 0.35, 0);
  balconyGroup.add(brace);

  // Cantilevered SCADA Observation Deck Slab + Glowing Perimeter Fascia
  const deckGeo = registry.track(new THREE.BoxGeometry(4.8, 0.32, 3.1));
  const deckMesh = new THREE.Mesh(deckGeo, deckConcreteMat);
  deckMesh.position.set(0, 0, 0);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  balconyGroup.add(deckMesh);

  const deckTrimGeo = registry.track(new THREE.BoxGeometry(4.92, 0.09, 3.22));
  const deckTrim = new THREE.Mesh(deckTrimGeo, balconyStatusMat);
  deckTrim.position.set(0, -0.11, 0);
  balconyGroup.add(deckTrim);

  // Low transparent safety glass balustrade (0.68m tall so dispatcher & console are 100% open!)
  const frontGlassGeo = registry.track(new THREE.BoxGeometry(4.56, 0.64, 0.05));
  const frontGlass = new THREE.Mesh(frontGlassGeo, glassRailMat);
  frontGlass.position.set(0, 0.48, 1.44);
  balconyGroup.add(frontGlass);

  const frontRailGeo = registry.track(new THREE.BoxGeometry(4.68, 0.055, 0.075));
  const frontRail = new THREE.Mesh(frontRailGeo, brushedSteelMat);
  frontRail.position.set(0, 0.82, 1.44);
  balconyGroup.add(frontRail);

  const sideGlassGeo = registry.track(new THREE.BoxGeometry(0.05, 0.64, 2.86));
  const sideRailGeo = registry.track(new THREE.BoxGeometry(0.075, 0.055, 2.96));
  for (const sx of [-2.32, 2.32]) {
    const sg = new THREE.Mesh(sideGlassGeo, glassRailMat);
    sg.position.set(sx, 0.48, 0);
    balconyGroup.add(sg);

    const sr = new THREE.Mesh(sideRailGeo, brushedSteelMat);
    sr.position.set(sx, 0.82, 0);
    balconyGroup.add(sr);
  }

  // Sleek open-sky architectural console telemetry pylon & illuminated phase beacon (left rear only, zero dark box frame)
  const mastPost = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.14, 2.85, 0.18)),
    brushedSteelMat,
  );
  mastPost.position.set(-2.15, 1.56, -1.32);
  balconyGroup.add(mastPost);

  const mastFin = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.65, 0.09, 0.16)),
    darkSlateMat,
  );
  mastFin.position.set(-1.38, 2.94, -1.28);
  balconyGroup.add(mastFin);

  const archGlow = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.58, 0.065, 0.09)),
    balconyStatusMat,
  );
  archGlow.position.set(-1.38, 2.88, -1.18);
  balconyGroup.add(archGlow);

  // Low transparent rear safety glass rail matching front & sides for a light, modern sky-deck silhouette
  const rearGlass = new THREE.Mesh(frontGlassGeo, glassRailMat);
  rearGlass.position.set(0, 0.48, -1.42);
  balconyGroup.add(rearGlass);

  const rearRail = new THREE.Mesh(frontRailGeo, brushedSteelMat);
  rearRail.position.set(0, 0.82, -1.42);
  balconyGroup.add(rearRail);

  // -------------------------------------------------------------------------
  // Illuminated 50.00 Hz Grid Frequency SCADA Console (left side of balcony)
  // -------------------------------------------------------------------------
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(-0.96, 0.16, 0.18);
  consoleGroup.rotation.y = 0.28;
  balconyGroup.add(consoleGroup);

  const consoleBaseGeo = registry.track(new THREE.BoxGeometry(1.78, 0.96, 0.74));
  const consoleBase = new THREE.Mesh(consoleBaseGeo, darkSlateMat);
  consoleBase.position.set(0, 0.48, 0);
  consoleBase.castShadow = true;
  consoleGroup.add(consoleBase);

  const consoleDeckGeo = registry.track(new THREE.BoxGeometry(1.94, 0.09, 0.88));
  const consoleDeck = new THREE.Mesh(consoleDeckGeo, brushedSteelMat);
  consoleDeck.position.set(0, 0.98, 0.04);
  consoleGroup.add(consoleDeck);

  // Illuminated keypad strip on console deck
  const keypadMat = registry.track(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  const keypadMesh = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.42, 0.03, 0.24)),
    keypadMat,
  );
  keypadMesh.position.set(0, 1.04, 0.22);
  consoleGroup.add(keypadMesh);

  // Panoramic Tilted 50.00 Hz SCADA Display Monitor
  const screenTex = createScadaConsoleTexture(registry);
  const bezelGeo = registry.track(new THREE.BoxGeometry(1.86, 0.96, 0.09));
  const bezelMesh = new THREE.Mesh(bezelGeo, darkSlateMat);
  bezelMesh.position.set(0, 1.56, -0.18);
  bezelMesh.rotation.x = -0.16;
  consoleGroup.add(bezelMesh);

  const screenMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: screenTex ?? undefined,
    }),
  );
  const screenGeo = registry.track(new THREE.PlaneGeometry(1.74, 0.84));
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, 1.56, -0.13);
  screenMesh.rotation.x = -0.16;
  consoleGroup.add(screenMesh);

  // Floating 50.00 Hz Sync Halo above SCADA Console
  const consoleHaloMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const consoleHaloGeo = registry.track(new THREE.RingGeometry(0.42, 0.54, 28));
  consoleHaloGeo.rotateX(-Math.PI / 2);
  const consoleHaloMesh = new THREE.Mesh(consoleHaloGeo, consoleHaloMat);
  consoleHaloMesh.position.set(0, 2.24, -0.1);
  consoleGroup.add(consoleHaloMesh);

  // -------------------------------------------------------------------------
  // 3D Sculpted Grid Operations Dispatcher (Hero Character, Expressive Open Face!)
  // -------------------------------------------------------------------------
  const dispatcherRoot = new THREE.Group();
  dispatcherRoot.position.set(0.84, 0.16, 0.28);
  dispatcherRoot.rotation.y = -0.14;
  // Hero diorama readability scale so eyes, smile, headset & jacket badge read crisply at HERO distance
  dispatcherRoot.scale.setScalar(1.48);
  balconyGroup.add(dispatcherRoot);

  // Character PBR materials (subtle warm emissive fill guarantees readability at 17:45 Dusk & 21:00 Night!)
  const skinMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xf4c7a4,
      emissive: 0x5c341f,
      emissiveIntensity: 0.24,
      roughness: 0.48,
      metalness: 0.02,
    }),
  );
  const hairMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x221a16,
      emissive: 0x120d0b,
      emissiveIntensity: 0.12,
      roughness: 0.68,
      metalness: 0.06,
    }),
  );
  const jacketMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x1d3b66,
      emissive: 0x0d213d,
      emissiveIntensity: 0.26,
      roughness: 0.44,
      metalness: 0.18,
    }),
  );
  const shirtCollarMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xe6f0fa,
      emissive: 0x64748b,
      emissiveIntensity: 0.18,
      roughness: 0.42,
      metalness: 0.04,
    }),
  );
  const trousersMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x152232,
      roughness: 0.62,
      metalness: 0.08,
    }),
  );
  const bootMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.48,
      metalness: 0.22,
    }),
  );
  const trimReflectiveMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.52,
    }),
  );
  const badgeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.55,
      roughness: 0.18,
    }),
  );
  const scleraMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.42,
      roughness: 0.15,
    }),
  );
  const irisMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x142030,
      roughness: 0.12,
      metalness: 0.15,
    }),
  );
  const catchlightMat = registry.track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const browMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x261c17,
      roughness: 0.72,
    }),
  );
  const smileMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xc25951,
      emissive: 0x702621,
      emissiveIntensity: 0.25,
      roughness: 0.38,
    }),
  );
  const cheekMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xe89c8a,
      emissive: 0x6b2f26,
      emissiveIntensity: 0.15,
      roughness: 0.6,
    }),
  );
  const headsetMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x293545,
      roughness: 0.34,
      metalness: 0.65,
    }),
  );
  const headsetLedMat = registry.track(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));

  // Boots & Articulated Legs
  const legGeo = registry.track(new THREE.CapsuleGeometry(0.072, 0.58, 6, 10));
  const bootGeo = registry.track(new THREE.BoxGeometry(0.14, 0.11, 0.22));
  for (const lx of [-0.11, 0.11]) {
    const leg = new THREE.Mesh(legGeo, trousersMat);
    leg.position.set(lx, 0.42, 0);
    leg.castShadow = true;
    dispatcherRoot.add(leg);

    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(lx, 0.055, 0.035);
    dispatcherRoot.add(boot);
  }

  // Pelvis / Utility Belt
  const pelvisGeo = registry.track(new THREE.CylinderGeometry(0.175, 0.168, 0.18, 12));
  const pelvis = new THREE.Mesh(pelvisGeo, trousersMat);
  pelvis.position.set(0, 0.78, 0);
  dispatcherRoot.add(pelvis);

  const beltGeo = registry.track(new THREE.CylinderGeometry(0.185, 0.185, 0.055, 14));
  const belt = new THREE.Mesh(beltGeo, bootMat);
  belt.position.set(0, 0.85, 0);
  dispatcherRoot.add(belt);

  const buckle = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.07, 0.055, 0.03)),
    brushedSteelMat,
  );
  buckle.position.set(0, 0.85, 0.18);
  dispatcherRoot.add(buckle);

  // Upper Torso Group (animates breathing & expressive posture)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.86, 0);
  dispatcherRoot.add(torsoGroup);

  // Tailored Navy Utility Operations Jacket
  const jacketGeo = registry.track(new THREE.CylinderGeometry(0.225, 0.178, 0.48, 14));
  jacketGeo.scale(1.06, 1.0, 0.72);
  const jacketMesh = new THREE.Mesh(jacketGeo, jacketMat);
  jacketMesh.position.set(0, 0.24, 0);
  jacketMesh.castShadow = true;
  torsoGroup.add(jacketMesh);

  // Structured shoulders yoke
  const yokeGeo = registry.track(new THREE.CapsuleGeometry(0.095, 0.34, 6, 10));
  yokeGeo.rotateZ(Math.PI / 2);
  const yokeMesh = new THREE.Mesh(yokeGeo, jacketMat);
  yokeMesh.position.set(0, 0.44, 0);
  torsoGroup.add(yokeMesh);

  // High-visibility silver-cyan shoulder chevrons & jacket piping
  const stripeGeo = registry.track(new THREE.BoxGeometry(0.13, 0.025, 0.13));
  for (const sx of [-0.185, 0.185]) {
    const stripe = new THREE.Mesh(stripeGeo, trimReflectiveMat);
    stripe.position.set(sx, 0.495, 0.02);
    torsoGroup.add(stripe);
  }
  const chestZipGeo = registry.track(new THREE.BoxGeometry(0.022, 0.34, 0.02));
  const chestZip = new THREE.Mesh(chestZipGeo, brushedSteelMat);
  chestZip.position.set(0, 0.21, 0.156);
  torsoGroup.add(chestZip);

  // Crisp light collar V-shirt insert
  const shirtCollarGeo = registry.track(new THREE.CylinderGeometry(0.088, 0.11, 0.11, 10));
  const collar = new THREE.Mesh(shirtCollarGeo, shirtCollarMat);
  collar.position.set(0, 0.47, 0.032);
  torsoGroup.add(collar);

  // Glowing Emerald Utility Operations Chest Badge (left chest)
  const badgeBezel = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.086, 0.068, 0.022)),
    brushedSteelMat,
  );
  badgeBezel.position.set(0.105, 0.34, 0.155);
  torsoGroup.add(badgeBezel);

  const badgeGlow = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.068, 0.05, 0.026)),
    badgeMat,
  );
  badgeGlow.position.set(0.105, 0.34, 0.158);
  torsoGroup.add(badgeGlow);

  // Neck
  const neckGeo = registry.track(new THREE.CylinderGeometry(0.058, 0.068, 0.12, 10));
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 0.54, 0);
  torsoGroup.add(neck);

  // -------------------------------------------------------------------------
  // Expressive Open 3D Human Head (Back-tilted hair NEVER covering +Z face!)
  // -------------------------------------------------------------------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.69, 0.01);
  torsoGroup.add(headGroup);

  const craniumGeo = registry.track(new THREE.SphereGeometry(0.165, 20, 16));
  craniumGeo.scale(0.95, 1.08, 0.96);
  const cranium = new THREE.Mesh(craniumGeo, skinMat);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Sculpted ears on ±X
  const earGeo = registry.track(new THREE.SphereGeometry(0.032, 10, 8));
  earGeo.scale(0.55, 1.15, 0.8);
  for (const ex of [-0.152, 0.152]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(ex, 0.0, -0.012);
    headGroup.add(ear);
  }

  // Strictly back-tilted hair dome (thetaLength = 0.45*PI, rotation.x = -0.62, z = -0.048)
  // Front hairline terminates high above forehead; +Z face is 100% open & bright!
  const hairCapGeo = registry.track(
    new THREE.SphereGeometry(0.176, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
  );
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  hairCap.rotation.x = -0.62;
  hairCap.position.set(0, 0.032, -0.048);
  headGroup.add(hairCap);

  // Rear nape hair volume strictly behind ears (z <= 0)
  const hairBackGeo = registry.track(new THREE.SphereGeometry(0.15, 14, 10));
  hairBackGeo.scale(0.96, 0.78, 0.62);
  const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
  hairBack.position.set(0, -0.015, -0.092);
  headGroup.add(hairBack);

  // Crisp 3D Eyes (White Sclera + Dark Iris + Bright White Catchlight) with blink pivots
  const scleraGeo = registry.track(new THREE.SphereGeometry(0.025, 12, 10));
  scleraGeo.scale(1.12, 0.88, 0.52);
  const irisGeo = registry.track(new THREE.SphereGeometry(0.0145, 10, 8));
  const catchGeo = registry.track(new THREE.SphereGeometry(0.0055, 8, 6));
  const browGeo = registry.track(new THREE.CapsuleGeometry(0.0065, 0.034, 4, 8));
  const eyeGroups: THREE.Group[] = [];

  for (const side of [-1, 1] as const) {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.055, 0.022, 0.142);

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    eyePivot.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, -0.001, 0.01);
    eyePivot.add(iris);

    const catchlight = new THREE.Mesh(catchGeo, catchlightMat);
    catchlight.position.set(0.0055, 0.0055, 0.019);
    eyePivot.add(catchlight);

    headGroup.add(eyePivot);
    eyeGroups.push(eyePivot);

    // Arched expressive eyebrow cleanly above eye
    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(side * 0.056, 0.062, 0.146);
    brow.rotation.z = Math.PI / 2 - side * 0.14;
    headGroup.add(brow);

    // Warm subtle cheek contour
    const cheek = new THREE.Mesh(
      registry.track(new THREE.SphereGeometry(0.022, 8, 6)),
      cheekMat,
    );
    cheek.scale.set(1.2, 0.7, 0.35);
    cheek.position.set(side * 0.082, -0.024, 0.132);
    headGroup.add(cheek);
  }

  // Sculpted Nose
  const noseGeo = registry.track(new THREE.ConeGeometry(0.016, 0.036, 8));
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.rotation.x = Math.PI * 0.38;
  nose.position.set(0, -0.006, 0.16);
  headGroup.add(nose);

  // Happy Upward Smiling Mouth Arc (centered at 270 deg so corners curve UP!)
  const smileArc = Math.PI * 0.76;
  const smileGeo = registry.track(new THREE.TorusGeometry(0.034, 0.007, 8, 14, smileArc));
  const smileMesh = new THREE.Mesh(smileGeo, smileMat);
  smileMesh.position.set(0, -0.028, 0.145);
  smileMesh.rotation.z = Math.PI + (Math.PI - smileArc) * 0.5;
  headGroup.add(smileMesh);

  // Dispatcher Comms Headset (arched over hair crown, cushioned left earcup, boom mic beside cheek)
  const headbandGeo = registry.track(new THREE.TorusGeometry(0.184, 0.011, 8, 18, Math.PI * 1.06));
  const headband = new THREE.Mesh(headbandGeo, headsetMat);
  headband.position.set(0, 0.022, -0.01);
  headband.rotation.z = -0.03 * Math.PI;
  headGroup.add(headband);

  const earCupGeo = registry.track(new THREE.CylinderGeometry(0.044, 0.044, 0.034, 12));
  earCupGeo.rotateZ(Math.PI / 2);
  const leftCup = new THREE.Mesh(earCupGeo, headsetMat);
  leftCup.position.set(-0.176, 0.004, -0.008);
  headGroup.add(leftCup);

  const cupLed = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.032, 0.005, 6, 14)),
    headsetLedMat,
  );
  cupLed.rotation.y = Math.PI / 2;
  cupLed.position.set(-0.195, 0.004, -0.008);
  headGroup.add(cupLed);

  const boomCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.172, -0.012, 0.01),
    new THREE.Vector3(-0.155, -0.056, 0.115),
    new THREE.Vector3(-0.072, -0.054, 0.146),
  );
  const boomGeo = registry.track(new THREE.TubeGeometry(boomCurve, 10, 0.0055, 6, false));
  const boomMesh = new THREE.Mesh(boomGeo, headsetMat);
  headGroup.add(boomMesh);

  const micTip = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.011, 8, 6)),
    headsetLedMat,
  );
  micTip.position.set(-0.07, -0.054, 0.148);
  headGroup.add(micTip);

  // Articulated Left & Right Arms (jacket sleeves + cuffs + warm-skin hands)
  const upperArmGeo = registry.track(new THREE.CapsuleGeometry(0.056, 0.22, 6, 10));
  const forearmGeo = registry.track(new THREE.CapsuleGeometry(0.048, 0.21, 6, 10));
  const cuffGeo = registry.track(new THREE.CylinderGeometry(0.052, 0.052, 0.032, 10));
  const handGeo = registry.track(new THREE.SphereGeometry(0.048, 10, 8));
  handGeo.scale(0.85, 1.15, 0.65);

  const buildArm = (
    side: -1 | 1,
  ): { shoulder: THREE.Group; forearm: THREE.Group; hand: THREE.Mesh } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.255, 0.43, 0.01);

    const upper = new THREE.Mesh(upperArmGeo, jacketMat);
    upper.position.set(0, -0.14, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.28, 0);
    shoulder.add(forearm);

    const lower = new THREE.Mesh(forearmGeo, jacketMat);
    lower.position.set(0, -0.13, 0);
    forearm.add(lower);

    const cuff = new THREE.Mesh(cuffGeo, trimReflectiveMat);
    cuff.position.set(0, -0.23, 0);
    forearm.add(cuff);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.29, 0.01);
    forearm.add(hand);

    torsoGroup.add(shoulder);
    return { shoulder, forearm, hand };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Optional glowing cyan field tablet held by right hand during Line Drone Scan
  const rightTabletMesh = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.19, 0.13, 0.018)),
    registry.track(
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.35,
        roughness: 0.2,
      }),
    ),
  );
  rightTabletMesh.position.set(-0.04, -0.32, 0.06);
  rightTabletMesh.rotation.x = -0.5;
  rightTabletMesh.visible = false;
  rightArm.forearm.add(rightTabletMesh);

  // =========================================================================
  // 2. SMART-GRID BOULEVARD, 3-BAY BIDIRECTIONAL V2G HUB & EV FLEET
  // Unobstructed prime sightline between BUS2 Solar, BUS1 Substation, BUS4 BESS & BUS5 AI
  // =========================================================================
  const roadBaseY = sampleCoastalTerrainHeight(-3.4, 2.95);
  const v2gHubWorldPos: readonly [number, number, number] = [-4.1, roadBaseY + 1.4, 0.85];

  const roadMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x182330,
      roughness: 0.86,
      metalness: 0.08,
    }),
  );
  const roadSlab = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(10.6, 0.12, 2.25)),
    roadMat,
  );
  roadSlab.position.set(-3.4, roadBaseY + 0.04, 2.95);
  roadSlab.receiveShadow = true;
  root.add(roadSlab);

  // Smart-Grid Glowing Induction Lane Dashes (InstancedMesh)
  const laneDashGeo = registry.track(new THREE.BoxGeometry(0.75, 0.025, 0.1));
  const laneDashMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.78,
    }),
  );
  const laneDashes = new THREE.InstancedMesh(laneDashGeo, laneDashMat, 8);
  const initDummy = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    initDummy.position.set(-7.95 + i * 1.3, roadBaseY + 0.11, 2.95);
    initDummy.rotation.set(0, 0, 0);
    initDummy.scale.set(1, 1, 1);
    initDummy.updateMatrix();
    laneDashes.setMatrixAt(i, initDummy.matrix);
  }
  laneDashes.instanceMatrix.needsUpdate = true;
  root.add(laneDashes);

  // 3-Bay Bidirectional V2G Fast-Charge Canopy cleanly west of BUS5 sightline
  const v2gBayXs: readonly number[] = [-6.5, -4.1, -1.7];
  const v2gCanopyLedMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.95,
      roughness: 0.22,
    }),
  );

  // Apron pad under V2G charging bays
  const v2gApron = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(7.8, 0.14, 2.15)),
    deckConcreteMat,
  );
  v2gApron.position.set(-4.1, roadBaseY + 0.05, 0.85);
  v2gApron.receiveShadow = true;
  root.add(v2gApron);

  // Sleek cantilevered rear-only V2G Canopy roof (positioned back over pedestals so parked EVs are 100% visible from above!)
  const canopyRoof = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(7.6, 0.16, 1.15)),
    darkSlateMat,
  );
  canopyRoof.position.set(-4.1, roadBaseY + 2.18, 0.28);
  canopyRoof.castShadow = true;
  root.add(canopyRoof);

  const canopyFascia = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(7.72, 0.13, 0.14)),
    v2gCanopyLedMat,
  );
  canopyFascia.position.set(-4.1, roadBaseY + 2.18, 0.88);
  root.add(canopyFascia);

  // 4 brushed steel columns supporting canopy
  const colGeo = registry.track(new THREE.BoxGeometry(0.18, 2.1, 0.18));
  for (const cx of [-7.7, -5.3, -2.9, -0.5]) {
    const col = new THREE.Mesh(colGeo, brushedSteelMat);
    col.position.set(cx, roadBaseY + 1.1, 0.05);
    col.castShadow = true;
    root.add(col);
  }

  // 3 V2G Bidirectional Charger Pedestals + Glowing Bay Pads
  const pedestalGeo = registry.track(new THREE.BoxGeometry(0.46, 1.38, 0.32));
  const bayPadGeo = registry.track(new THREE.BoxGeometry(1.75, 0.035, 1.95));
  const v2gBayGlowMats: THREE.MeshStandardMaterial[] = [];

  for (const bx of v2gBayXs) {
    const ped = new THREE.Mesh(pedestalGeo, darkSlateMat);
    ped.position.set(bx, roadBaseY + 0.78, 0.02);
    root.add(ped);

    const bayGlowMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x10b981,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      }),
    );
    v2gBayGlowMats.push(bayGlowMat);

    const pedScreen = new THREE.Mesh(
      registry.track(new THREE.BoxGeometry(0.32, 0.48, 0.04)),
      bayGlowMat,
    );
    pedScreen.position.set(bx, roadBaseY + 1.02, 0.2);
    root.add(pedScreen);

    const bayPad = new THREE.Mesh(bayPadGeo, bayGlowMat);
    bayPad.position.set(bx, roadBaseY + 0.13, 1.15);
    root.add(bayPad);
  }

  // 4 Sculpted Pearl / Cyan Electric Vehicles (3 Dockable V2G EVs + 1 Continuous Boulevard Shuttle)
  const evSharedGeos = {
    chassisGeo: registry.track(new THREE.BoxGeometry(2.04, 0.34, 0.96)),
    cabinGeo: registry.track(new THREE.BoxGeometry(1.16, 0.32, 0.84)),
    hoodGeo: registry.track(new THREE.BoxGeometry(0.68, 0.14, 0.9)),
    wheelGeo: registry.track(new THREE.CylinderGeometry(0.21, 0.21, 0.14, 12)),
    hubGeo: registry.track(new THREE.CylinderGeometry(0.11, 0.11, 0.155, 8)),
    lightBarGeo: registry.track(new THREE.BoxGeometry(0.04, 0.07, 0.78)),
    underGlowGeo: registry.track(new THREE.BoxGeometry(0.92, 0.04, 0.56)),
  };
  const evSharedMats = {
    glassMat: registry.track(
      new THREE.MeshStandardMaterial({
        color: 0x0f1d2e,
        emissive: 0x082f49,
        emissiveIntensity: 0.28,
        roughness: 0.12,
        metalness: 0.75,
      }),
    ),
    tireMat: registry.track(
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.06 }),
    ),
    alloyMat: registry.track(
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.22, metalness: 0.85 }),
    ),
    headlightMat: registry.track(new THREE.MeshBasicMaterial({ color: 0x67e8f9 })),
    taillightMat: registry.track(new THREE.MeshBasicMaterial({ color: 0xf87171 })),
  };

  const evConfigs: ReadonlyArray<{
    readonly bodyHex: number;
    readonly accentHex: number;
    readonly bayX: number;
    readonly cruiseOffset: number;
    readonly laneZ: number;
    readonly dockable: boolean;
  }> = [
    { bodyHex: 0xf0f9ff, accentHex: 0x22d3ee, bayX: v2gBayXs[0], cruiseOffset: 0.12, laneZ: 2.42, dockable: true },
    { bodyHex: 0xcffafe, accentHex: 0x10b981, bayX: v2gBayXs[1], cruiseOffset: 0.48, laneZ: 3.42, dockable: true },
    { bodyHex: 0xe0f2fe, accentHex: 0x38bdf8, bayX: v2gBayXs[2], cruiseOffset: 0.78, laneZ: 2.42, dockable: true },
    { bodyHex: 0xdcfce7, accentHex: 0x34d399, bayX: -3.4, cruiseOffset: 0.22, laneZ: 3.48, dockable: false },
  ];

  const evFleet: EvActorRig[] = [];
  for (const cfg of evConfigs) {
    const built = buildEvVehicleMesh(registry, cfg.bodyHex, cfg.accentHex, evSharedGeos, evSharedMats);
    built.group.scale.setScalar(1.14);
    built.group.position.set(cfg.bayX, roadBaseY + 0.11, cfg.laneZ);
    root.add(built.group);
    evFleet.push({
      group: built.group,
      wheels: built.wheels,
      chargeGlowMat: built.chargeGlowMat,
      bayX: cfg.bayX,
      bayZ: 1.38,
      cruisePhaseOffset: cfg.cruiseOffset,
      laneZ: cfg.laneZ,
      isDockable: cfg.dockable,
    });
  }

  // Bidirectional Emerald V2G-to-Substation Energy Arcs (3 parabolic glowing tubes + 18 energy packets)
  const subY = sampleCoastalTerrainHeight(0, -5.5);
  const v2gArcMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const v2gArcCurves: THREE.QuadraticBezierCurve3[] = [];
  const v2gArcMeshes: THREE.Mesh[] = [];
  const transformerTargets: ReadonlyArray<number> = [-2.95, 0.0, 2.95];

  for (let i = 0; i < 3; i++) {
    const start = new THREE.Vector3(v2gBayXs[i], roadBaseY + 2.28, 0.35);
    const end = new THREE.Vector3(transformerTargets[i], subY + 2.75, -5.2);
    const ctrl = start.clone().lerp(end, 0.5);
    ctrl.y += 2.65;
    const curve = new THREE.QuadraticBezierCurve3(start, ctrl, end);
    v2gArcCurves.push(curve);

    const arcMesh = new THREE.Mesh(
      registry.track(new THREE.TubeGeometry(curve, 24, 0.12, 8, false)),
      v2gArcMat,
    );
    root.add(arcMesh);
    v2gArcMeshes.push(arcMesh);
  }

  const v2gArcPacketGeo = registry.track(new THREE.SphereGeometry(0.19, 10, 8));
  v2gArcPacketGeo.scale(1.0, 1.0, 2.1);
  const v2gArcPacketMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const v2gArcPackets = new THREE.InstancedMesh(v2gArcPacketGeo, v2gArcPacketMat, 18);
  root.add(v2gArcPackets);

  // =========================================================================
  // 3. THERMAL LINE-INSPECTION QUAD-DRONE (Patrolling Overhead + Cyan Laser Scan)
  // =========================================================================
  const droneRoot = new THREE.Group();
  droneRoot.position.set(0, 7.6, -2.0);
  root.add(droneRoot);

  const droneBodyMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.34,
      metalness: 0.68,
    }),
  );
  const droneAmberMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.35,
    }),
  );
  const droneStrobeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  const rotorDiscMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  // Central avionics body + amber utility crown + FLIR thermal gimbal
  const fuselage = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.76, 0.26, 0.96)),
    droneBodyMat,
  );
  droneRoot.add(fuselage);

  const amberCrown = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.62, 0.1, 0.72)),
    droneAmberMat,
  );
  amberCrown.position.set(0, 0.16, 0);
  droneRoot.add(amberCrown);

  const droneStrobe = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.09, 10, 8)),
    droneStrobeMat,
  );
  droneStrobe.position.set(0, 0.24, 0.22);
  droneRoot.add(droneStrobe);

  const flirGimbal = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.18, 12, 10)),
    droneBodyMat,
  );
  flirGimbal.position.set(0, -0.22, 0.24);
  droneRoot.add(flirGimbal);

  const flirLens = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 10)),
    droneStrobeMat,
  );
  flirLens.rotation.x = Math.PI / 2;
  flirLens.position.set(0, -0.22, 0.39);
  droneRoot.add(flirLens);

  // 4 angled carbon arms + brushless pods + fast-spinning rotor discs
  const armGeo = registry.track(new THREE.BoxGeometry(0.08, 0.07, 1.25));
  const podGeo = registry.track(new THREE.CylinderGeometry(0.09, 0.1, 0.18, 10));
  const bladeGeo = registry.track(new THREE.BoxGeometry(0.86, 0.02, 0.075));
  const discGeo = registry.track(new THREE.RingGeometry(0.12, 0.46, 18));
  discGeo.rotateX(-Math.PI / 2);

  const droneRotors: THREE.Group[] = [];
  const armAngles: ReadonlyArray<number> = [
    Math.PI * 0.25,
    Math.PI * 0.75,
    Math.PI * 1.25,
    Math.PI * 1.75,
  ];
  for (const ang of armAngles) {
    const cx = Math.cos(ang);
    const sz = Math.sin(ang);
    const arm = new THREE.Mesh(armGeo, droneBodyMat);
    arm.position.set(cx * 0.56, 0.03, sz * 0.56);
    arm.rotation.y = -ang + Math.PI / 2;
    droneRoot.add(arm);

    const pod = new THREE.Mesh(podGeo, brushedSteelMat);
    pod.position.set(cx * 1.02, 0.06, sz * 1.02);
    droneRoot.add(pod);

    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(cx * 1.02, 0.17, sz * 1.02);
    const b1 = new THREE.Mesh(bladeGeo, brushedSteelMat);
    const b2 = new THREE.Mesh(bladeGeo, brushedSteelMat);
    b2.rotation.y = Math.PI / 2;
    const disc = new THREE.Mesh(discGeo, rotorDiscMat);
    rotorGroup.add(b1, b2, disc);
    droneRoot.add(rotorGroup);
    droneRotors.push(rotorGroup);
  }

  // Downward volumetric Cyan Thermal Laser Scan Cone
  const droneLaserMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const laserConeGeo = registry.track(new THREE.ConeGeometry(1.75, 4.4, 20, 1, true));
  laserConeGeo.translate(0, -2.2, 0);
  const droneLaserCone = new THREE.Mesh(laserConeGeo, droneLaserMat);
  droneLaserCone.position.set(0, -0.25, 0.18);
  droneRoot.add(droneLaserCone);

  // Tracking Thermal Scan Ground/Pylon Ring
  const droneScanRingMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const scanRingGeo = registry.track(new THREE.RingGeometry(1.25, 1.62, 28));
  scanRingGeo.rotateX(-Math.PI / 2);
  const droneScanRing = new THREE.Mesh(scanRingGeo, droneScanRingMat);
  droneScanRing.position.set(0, 3.2, -2.0);
  root.add(droneScanRing);

  // =========================================================================
  // 4. SUBSTATION 50.00 HZ FREQUENCY-STABILIZATION RING & POWER-FLOW PULSES
  // =========================================================================
  const freqCrownGroup = new THREE.Group();
  freqCrownGroup.position.set(0.0, subY + 4.95, -5.5);
  root.add(freqCrownGroup);

  const ringSegs = tier === 'high-gpu' ? 48 : 32;
  const freqOuterMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const freqInnerMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const freqOuterGeo = registry.track(new THREE.RingGeometry(4.78, 5.18, ringSegs));
  freqOuterGeo.rotateX(-Math.PI / 2);
  const freqOuterRing = new THREE.Mesh(freqOuterGeo, freqOuterMat);
  freqCrownGroup.add(freqOuterRing);

  const freqInnerGeo = registry.track(new THREE.RingGeometry(4.1, 4.35, ringSegs));
  freqInnerGeo.rotateX(-Math.PI / 2);
  const freqInnerRing = new THREE.Mesh(freqInnerGeo, freqInnerMat);
  freqCrownGroup.add(freqInnerRing);

  // 12 orbital harmonic lock tick beacons around the substation stabilization crown
  const freqBeaconGeo = registry.track(new THREE.BoxGeometry(0.42, 0.14, 0.16));
  const freqBeaconMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const freqBeacons = new THREE.InstancedMesh(freqBeaconGeo, freqBeaconMat, 12);
  freqCrownGroup.add(freqBeacons);

  // Bidirectional Golden Solar, Emerald V2G, and Cyan Wind Power-Flow Pulse Packets
  const packetGeo = registry.track(new THREE.SphereGeometry(0.18, 10, 8));
  packetGeo.scale(1.0, 1.0, 2.35);

  const solarPacketMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const v2gFlowMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const windPacketMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // Golden Solar -> BESS & Substation curves
  const solarCurveA = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-13.5, 2.0, -2.5),
    new THREE.Vector3(-12.2, 4.1, 3.6),
    new THREE.Vector3(-8.2, 2.5, 9.2),
  );
  const solarCurveB = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-12.2, 3.6, -2.8),
    new THREE.Vector3(-7.5, 3.1, -4.0),
    new THREE.Vector3(-2.8, 4.4, -5.2),
  );
  const solarTracks: PacketTrack[] = [];
  for (let i = 0; i < 14; i++) {
    solarTracks.push({
      curve: i < 8 ? solarCurveA : solarCurveB,
      phaseOffset: (i % 8) / 8,
      speedScale: 0.34 + (i % 3) * 0.04,
    });
  }
  const solarPacketsMesh = new THREE.InstancedMesh(packetGeo, solarPacketMat, solarTracks.length);
  root.add(solarPacketsMesh);

  // Emerald V2G/BESS -> Substation -> AI Campus curves
  const v2gCurveA = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-4.4, 3.4, 9.0),
    new THREE.Vector3(-1.3, 2.9, 8.9),
    new THREE.Vector3(1.8, 3.6, 8.8),
  );
  const v2gCurveB = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(2.6, 4.4, -3.2),
    new THREE.Vector3(4.0, 3.3, 1.1),
    new THREE.Vector3(5.4, 3.9, 5.4),
  );
  const v2gFlowTracks: PacketTrack[] = [];
  for (let i = 0; i < 14; i++) {
    v2gFlowTracks.push({
      curve: i < 7 ? v2gCurveA : v2gCurveB,
      phaseOffset: (i % 7) / 7,
      speedScale: 0.36 + (i % 3) * 0.04,
    });
  }
  const v2gFlowMesh = new THREE.InstancedMesh(packetGeo, v2gFlowMat, v2gFlowTracks.length);
  root.add(v2gFlowMesh);

  // Cyan Offshore Wind -> Substation -> North Tie-Line curves
  const windCurveA = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(14.2, 4.8, -3.5),
    new THREE.Vector3(8.7, 3.8, -4.3),
    new THREE.Vector3(3.2, 4.6, -5.2),
  );
  const windCurveB = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.0, 5.4, -9.8),
    new THREE.Vector3(0.0, 5.1, -13.0),
    new THREE.Vector3(0.0, 6.2, -16.2),
  );
  const windTracks: PacketTrack[] = [];
  for (let i = 0; i < 14; i++) {
    windTracks.push({
      curve: i < 8 ? windCurveA : windCurveB,
      phaseOffset: (i % 8) / 8,
      speedScale: 0.38 + (i % 3) * 0.05,
    });
  }
  const windPacketsMesh = new THREE.InstancedMesh(packetGeo, windPacketMat, windTracks.length);
  root.add(windPacketsMesh);

  const handle: LivingMicrogridActorsHandle = {
    root,
    balconyWorldPos,
    v2gHubWorldPos,
  };

  INTERNAL_MAP.set(handle, {
    root,
    dispatcherRoot,
    torsoGroup,
    headGroup,
    eyeGroups,
    leftArmPivot: leftArm.shoulder,
    leftForearmPivot: leftArm.forearm,
    rightArmPivot: rightArm.shoulder,
    rightForearmPivot: rightArm.forearm,
    rightTabletMesh,
    badgeMat,
    consoleHaloMesh,
    consoleHaloMat,
    balconyStatusMat,
    evFleet,
    v2gCanopyLedMat,
    v2gBayGlowMats,
    v2gArcMeshes,
    v2gArcMat,
    v2gArcPackets,
    v2gArcCurves,
    droneRoot,
    droneRotors,
    droneLaserCone,
    droneLaserMat,
    droneScanRing,
    droneScanRingMat,
    droneStrobeMat,
    freqCrownGroup,
    freqOuterRing,
    freqInnerRing,
    freqOuterMat,
    freqInnerMat,
    freqBeacons,
    freqBeaconMat,
    solarPacketsMesh,
    solarPacketMat,
    solarTracks,
    v2gFlowMesh,
    v2gFlowMat,
    v2gFlowTracks,
    windPacketsMesh,
    windPacketMat,
    windTracks,
    v2gDockBlend: 0,
    droneScanBlend: 0,
    freqLockBlend: 0.25,
    solarFlowBlend: 1,
    dummy: new THREE.Object3D(),
    vecA: new THREE.Vector3(),
    vecB: new THREE.Vector3(),
    upVec: new THREE.Vector3(0, 1, 0),
    accentColor: new THREE.Color('#10b981'),
  });

  return handle;
}

function updatePacketStream(
  mesh: THREE.InstancedMesh,
  tracks: PacketTrack[],
  elapsedSec: number,
  speedMult: number,
  scaleMult: number,
  dummy: THREE.Object3D,
  vecA: THREE.Vector3,
  vecB: THREE.Vector3,
): void {
  for (let i = 0; i < tracks.length; i++) {
    const tr = tracks[i];
    const u = (elapsedSec * tr.speedScale * speedMult + tr.phaseOffset) % 1.0;
    const uNext = Math.min(0.999, u + 0.02);
    tr.curve.getPoint(u, vecA);
    tr.curve.getPoint(uNext, vecB);
    dummy.position.copy(vecA);
    dummy.lookAt(vecB);
    const pulse = (0.78 + 0.28 * Math.sin(u * Math.PI)) * scaleMult;
    dummy.scale.set(pulse, pulse, pulse * 1.15);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

/**
 * Animates all Living World actors smoothly with clamped dt and ZERO per-frame allocations.
 */
export function updateLivingMicrogridActors(
  handle: LivingMicrogridActorsHandle,
  choreography: MicrogridChoreographySnapshot,
  dtSec: number,
  elapsedSec: number,
  tier: RenderTier,
): void {
  const st = INTERNAL_MAP.get(handle);
  if (!st) return;

  const blendSpeed = tier === 'balanced-swiftshader' ? 16.0 : 5.5;
  st.v2gDockBlend = dampValue(st.v2gDockBlend, choreography.v2gDockTarget, blendSpeed, dtSec);
  st.droneScanBlend = dampValue(st.droneScanBlend, choreography.droneScanTarget, blendSpeed, dtSec);
  st.freqLockBlend = dampValue(st.freqLockBlend, choreography.freqLockCrownIntensity, blendSpeed, dtSec);
  st.solarFlowBlend = dampValue(st.solarFlowBlend, choreography.solarFlowIntensity, blendSpeed, dtSec);

  // Sync balcony status LED bar hue smoothly to active phase accent
  st.accentColor.set(choreography.accentHex);
  st.balconyStatusMat.color.lerp(st.accentColor, Math.min(1, dtSec * 8 + 0.15));
  st.balconyStatusMat.emissive.copy(st.balconyStatusMat.color);
  st.balconyStatusMat.emissiveIntensity = 1.05 + 0.3 * Math.sin(elapsedSec * 4.0);

  // =========================================================================
  // 1. 3D Grid Operations Dispatcher Natural Breathing, Blinking & Gestures
  // =========================================================================
  const breath = Math.sin(elapsedSec * 2.2);
  st.torsoGroup.position.y = 0.86 + breath * 0.012;
  st.torsoGroup.rotation.z = Math.sin(elapsedSec * 1.05) * 0.025;
  st.badgeMat.emissiveIntensity = 1.25 + 0.45 * Math.sin(elapsedSec * 3.8);

  // Periodic natural eye blink every ~3.9 seconds
  const blinkCycle = elapsedSec % 3.9;
  const blinkScaleY =
    blinkCycle > 3.74 ? Math.max(0.12, Math.abs(Math.cos((blinkCycle - 3.74) * 19.6))) : 1.0;
  for (let i = 0; i < st.eyeGroups.length; i++) {
    st.eyeGroups[i].scale.y = blinkScaleY;
  }

  // Phase-driven expressive head gaze & dual-arm choreography
  // (Left arm: negative Z reaches outward toward console; Right arm: positive Z lifts outward & upward!)
  let targetHeadYaw = 0.06 * Math.sin(elapsedSec * 0.9);
  let targetHeadPitch = -0.04;
  let leftShX = -0.56;
  let leftShZ = -0.34;
  let leftElX = -0.62;
  let rightShX = -0.22;
  let rightShZ = 0.24;
  let rightElX = -0.38;
  let showTablet = false;

  if (choreography.dispatcherGesture === 'MONITOR_SOLAR') {
    targetHeadYaw = -0.16 + Math.sin(elapsedSec * 1.1) * 0.14;
    targetHeadPitch = -0.05;
    leftShX = -0.72 + Math.sin(elapsedSec * 2.4) * 0.08;
    leftShZ = -0.42;
    leftElX = -0.68;
    rightShX = -0.34 + Math.sin(elapsedSec * 1.5) * 0.12;
    rightShZ = 0.42 + Math.sin(elapsedSec * 1.5) * 0.08;
    rightElX = -0.58;
  } else if (choreography.dispatcherGesture === 'SIGNAL_V2G') {
    targetHeadYaw = -0.08 + Math.sin(elapsedSec * 1.6) * 0.12;
    targetHeadPitch = -0.04;
    leftShX = -0.78 + Math.sin(elapsedSec * 3.2) * 0.1;
    leftShZ = -0.48;
    leftElX = -0.64;
    // Bold, unmistakably readable outward-and-upward V2G Peak Shave dispatch signal!
    rightShX = -0.35;
    rightShZ = 1.62 + Math.sin(elapsedSec * 4.2) * 0.18;
    rightElX = -0.45;
  } else if (choreography.dispatcherGesture === 'TRACK_DRONE') {
    targetHeadYaw = -0.22 + Math.sin(elapsedSec * 1.3) * 0.28;
    targetHeadPitch = -0.22 + Math.sin(elapsedSec * 1.8) * 0.06;
    leftShX = -0.64;
    leftShZ = -0.36;
    leftElX = -0.68;
    // Holds glowing cyan field telemetry tablet cleanly to the right while tracking quad-drone
    rightShX = -0.72;
    rightShZ = 0.56;
    rightElX = -0.92;
    showTablet = true;
  } else {
    // SIGNOFF_50HZ: radiant overhead 50.00 Hz stability sign-off wave!
    targetHeadYaw = 0.08 + Math.sin(elapsedSec * 1.1) * 0.08;
    targetHeadPitch = -0.02 + Math.sin(elapsedSec * 2.4) * 0.05;
    leftShX = -0.62;
    leftShZ = -0.38;
    leftElX = -0.66;
    rightShX = -0.24;
    rightShZ = 2.08 + Math.sin(elapsedSec * 4.8) * 0.2;
    rightElX = -0.32;
  }

  st.headGroup.rotation.y = dampValue(st.headGroup.rotation.y, targetHeadYaw, 7.5, dtSec);
  st.headGroup.rotation.x = dampValue(st.headGroup.rotation.x, targetHeadPitch, 7.5, dtSec);
  st.leftArmPivot.rotation.x = dampValue(st.leftArmPivot.rotation.x, leftShX, 12.0, dtSec);
  st.leftArmPivot.rotation.z = dampValue(st.leftArmPivot.rotation.z, leftShZ, 12.0, dtSec);
  st.leftForearmPivot.rotation.x = dampValue(st.leftForearmPivot.rotation.x, leftElX, 12.0, dtSec);
  st.rightArmPivot.rotation.x = dampValue(st.rightArmPivot.rotation.x, rightShX, 12.0, dtSec);
  st.rightArmPivot.rotation.z = dampValue(st.rightArmPivot.rotation.z, rightShZ, 12.0, dtSec);
  st.rightForearmPivot.rotation.x = dampValue(st.rightForearmPivot.rotation.x, rightElX, 12.0, dtSec);
  st.rightTabletMesh.visible = showTablet;

  // SCADA Console 50.00 Hz Floating Halo
  st.consoleHaloMesh.rotation.z = elapsedSec * (0.8 + st.freqLockBlend * 1.4);
  st.consoleHaloMesh.position.y = 2.24 + Math.sin(elapsedSec * 2.8) * 0.04;
  st.consoleHaloMat.opacity = 0.18 + st.freqLockBlend * 0.78;
  const haloScale = 0.85 + st.freqLockBlend * 0.35;
  st.consoleHaloMesh.scale.set(haloScale, haloScale, 1);

  // =========================================================================
  // 2. Animated V2G Electric Vehicle Fleet & Bidirectional Emerald Energy Arcs
  // =========================================================================
  const roadBaseY = sampleCoastalTerrainHeight(-3.4, 2.95);
  const dockT = st.v2gDockBlend;

  for (let i = 0; i < st.evFleet.length; i++) {
    const ev = st.evFleet[i];
    // Continuous smooth cruise along Smart-Grid Boulevard (-7.6 .. +0.9)
    const dir = ev.laneZ < 2.95 ? -1 : 1;
    const rawPhase = (elapsedSec * 0.095 + ev.cruisePhaseOffset) % 1.0;
    const cruiseX = dir > 0 ? -7.6 + rawPhase * 8.5 : 0.9 - rawPhase * 8.5;
    const cruiseYaw = dir > 0 ? 0 : Math.PI;

    if (ev.isDockable) {
      // Smoothly interpolate between boulevard cruise and head-in V2G Fast-Charge Bay docking
      const x = cruiseX + (ev.bayX - cruiseX) * dockT;
      const z = ev.laneZ + (ev.bayZ - ev.laneZ) * dockT;
      // Head-in facing north (-Z) corresponds to yaw = +PI/2 (since EV +X is nose)
      const targetYaw = Math.PI * 0.5;
      let deltaYaw = targetYaw - cruiseYaw;
      if (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      if (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      const yaw = cruiseYaw + deltaYaw * dockT;

      ev.group.position.set(x, roadBaseY + 0.11, z);
      ev.group.rotation.y = yaw;

      // Spin wheels while moving, pause cleanly once docked
      const wheelSpin = (1 - dockT * 0.96) * dtSec * 7.5;
      for (let w = 0; w < ev.wheels.length; w++) {
        ev.wheels[w].rotation.y += wheelSpin;
      }

      // Brighten EV roof & underbody emerald glow during V2G discharge
      ev.chargeGlowMat.emissive.setHex(dockT > 0.45 ? 0x10b981 : 0x22d3ee);
      ev.chargeGlowMat.emissiveIntensity =
        0.38 + dockT * (1.15 + 0.35 * Math.sin(elapsedSec * 6.5 + i));
    } else {
      ev.group.position.set(cruiseX, roadBaseY + 0.1, ev.laneZ);
      ev.group.rotation.y = cruiseYaw;
      for (let w = 0; w < ev.wheels.length; w++) {
        ev.wheels[w].rotation.y += dtSec * 7.5;
      }
      ev.chargeGlowMat.emissiveIntensity = 0.52 + 0.18 * Math.sin(elapsedSec * 4.0);
    }
  }

  // V2G Canopy & Bay Status Lighting
  const v2gPower = Math.max(dockT, choreography.v2gArcIntensity * dockT);
  st.v2gCanopyLedMat.emissive.setHex(v2gPower > 0.35 ? 0x10b981 : 0x06b6d4);
  st.v2gCanopyLedMat.emissiveIntensity =
    0.65 + v2gPower * (0.95 + 0.25 * Math.sin(elapsedSec * 6.0));
  for (let i = 0; i < st.v2gBayGlowMats.length; i++) {
    st.v2gBayGlowMats[i].emissive.setHex(v2gPower > 0.35 ? 0x10b981 : 0x06b6d4);
    st.v2gBayGlowMats[i].emissiveIntensity =
      0.38 + v2gPower * (1.05 + 0.3 * Math.sin(elapsedSec * 5.2 + i));
  }

  // Bidirectional Emerald V2G-to-Substation Arcs & Racing Energy Packets
  const arcActive = v2gPower > 0.18;
  st.v2gArcMat.opacity = arcActive
    ? Math.min(0.88, v2gPower * 0.78 + 0.12 * Math.sin(elapsedSec * 8.0))
    : 0.0;
  for (let i = 0; i < st.v2gArcMeshes.length; i++) {
    st.v2gArcMeshes[i].visible = arcActive;
  }
  st.v2gArcPackets.visible = arcActive;
  if (arcActive) {
    let pIdx = 0;
    for (let c = 0; c < st.v2gArcCurves.length; c++) {
      const curve = st.v2gArcCurves[c];
      for (let k = 0; k < 6; k++) {
        const u = (elapsedSec * 0.78 + k / 6 + c * 0.13) % 1.0;
        const uNext = Math.min(0.999, u + 0.03);
        curve.getPoint(u, st.vecA);
        curve.getPoint(uNext, st.vecB);
        st.dummy.position.copy(st.vecA);
        st.dummy.lookAt(st.vecB);
        const s = (0.72 + 0.48 * v2gPower) * (0.75 + 0.35 * Math.sin(u * Math.PI));
        st.dummy.scale.set(s, s, s * 1.35);
        st.dummy.updateMatrix();
        st.v2gArcPackets.setMatrixAt(pIdx++, st.dummy.matrix);
      }
    }
    st.v2gArcPackets.instanceMatrix.needsUpdate = true;
  }

  // =========================================================================
  // 3. Thermal Line-Inspection Quad-Drone Patrol & Cyan Laser Sweep
  // =========================================================================
  const scanT = st.droneScanBlend;
  const patrolAngle = elapsedSec * (0.44 + scanT * 0.24);
  // Patrol orbit covers Substation + Wind/Solar corridors; Scan orbit tightens directly over HV pylons!
  const patrolX = Math.cos(patrolAngle) * 10.4;
  const patrolZ = -3.8 + Math.sin(patrolAngle * 2.0) * 4.8;
  const scanX = Math.sin(patrolAngle * 1.1) * 7.8;
  const scanZ = -5.4 + Math.cos(patrolAngle * 1.1) * 5.2;

  const droneX = patrolX + (scanX - patrolX) * scanT;
  const droneZ = patrolZ + (scanZ - patrolZ) * scanT;
  const targetAlt = choreography.droneAltitudeMeters + Math.sin(elapsedSec * 2.6) * 0.26;
  const prevX = st.droneRoot.position.x;
  const prevZ = st.droneRoot.position.z;

  st.droneRoot.position.x = dampValue(st.droneRoot.position.x, droneX, 6.5, dtSec);
  st.droneRoot.position.y = dampValue(st.droneRoot.position.y, targetAlt, 5.5, dtSec);
  st.droneRoot.position.z = dampValue(st.droneRoot.position.z, droneZ, 6.5, dtSec);

  const velX = st.droneRoot.position.x - prevX;
  const velZ = st.droneRoot.position.z - prevZ;
  if (Math.hypot(velX, velZ) > 0.0005) {
    const heading = Math.atan2(velX, velZ);
    st.droneRoot.rotation.y = heading;
  }
  st.droneRoot.rotation.x = 0.09 + scanT * 0.05;
  st.droneRoot.rotation.z = Math.sin(patrolAngle) * 0.14;

  // Spin all 4 quad-drone rotors fast
  for (let i = 0; i < st.droneRotors.length; i++) {
    st.droneRotors[i].rotation.y += dtSec * (i % 2 === 0 ? 26.0 : -26.0);
  }
  st.droneStrobeMat.emissiveIntensity = 0.9 + Math.abs(Math.sin(elapsedSec * 9.0)) * 1.35;

  // Cyan Thermal Laser Scan Cone & Pylon/Ground Scan Ring
  const laserOpacity = 0.08 + scanT * (0.34 + 0.1 * Math.sin(elapsedSec * 9.5));
  st.droneLaserMat.opacity = laserOpacity;
  const coneScale = 0.62 + scanT * 0.65;
  st.droneLaserCone.scale.set(coneScale, 0.72 + scanT * 0.52, coneScale);
  st.droneLaserCone.rotation.z = Math.sin(elapsedSec * 4.2) * 0.16 * scanT;

  st.droneScanRing.visible = scanT > 0.12;
  st.droneScanRing.position.set(
    st.droneRoot.position.x,
    Math.max(1.2, st.droneRoot.position.y - 3.9),
    st.droneRoot.position.z,
  );
  st.droneScanRingMat.opacity = scanT * (0.68 + 0.22 * Math.sin(elapsedSec * 7.5));
  const ringPulse = 0.85 + 0.28 * Math.sin(elapsedSec * 5.2);
  st.droneScanRing.scale.set(ringPulse, ringPulse, 1);

  // =========================================================================
  // 4. 50.00 Hz Substation Frequency-Stabilization Ring & Power-Flow Packets
  // =========================================================================
  const lock = st.freqLockBlend;
  st.freqOuterRing.rotation.z = elapsedSec * (0.28 + lock * 0.42);
  st.freqInnerRing.rotation.z = -elapsedSec * (0.45 + lock * 0.55);
  st.freqOuterMat.opacity = 0.14 + lock * 0.74;
  st.freqInnerMat.opacity = 0.12 + lock * 0.78;
  st.freqBeaconMat.opacity = 0.22 + lock * 0.74;

  const crownScale = 0.92 + lock * 0.12 + Math.sin(elapsedSec * 3.0) * 0.025 * lock;
  st.freqCrownGroup.scale.set(crownScale, 1, crownScale);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + elapsedSec * (0.35 + lock * 0.35);
    const r = 4.98;
    st.dummy.position.set(Math.cos(a) * r, 0.06, Math.sin(a) * r);
    st.dummy.rotation.set(0, -a, 0);
    const bs = 0.65 + lock * 0.65;
    st.dummy.scale.set(bs, bs, bs);
    st.dummy.updateMatrix();
    st.freqBeacons.setMatrixAt(i, st.dummy.matrix);
  }
  st.freqBeacons.instanceMatrix.needsUpdate = true;

  // Golden Solar -> BESS/Substation Packets
  st.solarPacketMat.opacity = 0.32 + st.solarFlowBlend * 0.66;
  updatePacketStream(
    st.solarPacketsMesh,
    st.solarTracks,
    elapsedSec,
    choreography.solarPacketSpeed,
    0.72 + st.solarFlowBlend * 0.56,
    st.dummy,
    st.vecA,
    st.vecB,
  );

  // Emerald V2G/BESS -> Substation -> AI Packets
  const emIntensity = Math.max(v2gPower, lock * 0.75);
  st.v2gFlowMat.opacity = 0.28 + emIntensity * 0.68;
  updatePacketStream(
    st.v2gFlowMesh,
    st.v2gFlowTracks,
    elapsedSec,
    0.85 + emIntensity * 0.95,
    0.72 + emIntensity * 0.52,
    st.dummy,
    st.vecA,
    st.vecB,
  );

  // Cyan Offshore Wind -> Substation Packets
  const windBoostNorm = Math.min(1.0, (choreography.windTurbineBoost - 1.0) / 0.95);
  st.windPacketMat.opacity = 0.34 + windBoostNorm * 0.62;
  updatePacketStream(
    st.windPacketsMesh,
    st.windTracks,
    elapsedSec,
    0.85 + windBoostNorm * 1.1,
    0.72 + windBoostNorm * 0.52,
    st.dummy,
    st.vecA,
    st.vecB,
  );
}
