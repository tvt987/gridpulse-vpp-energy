import * as THREE from 'three';
import {
  DisposableRegistry,
  TERRAIN_EXTENT,
  WATER_LEVEL_Y,
  createArchitecturalConcretePbr,
  createAtmosphericSkyMaterial,
  createBessLouverPbr,
  createBrushedMetalPbr,
  createCoastalRidgeTerrainData,
  createCopperPcbPbr,
  createCurtainWallMullionPbr,
  createPlasmaSparkArcMaterial,
  createSectionCutawayMaterial,
  createSolarPvCellPbr,
  createTerrainSplatFogMaterial,
  createVolumetricFieldMaterial,
  createWaterFresnelMaterial,
  sampleCoastalTerrainHeight,
  type CalloutAnchor,
  type RenderTier,
} from '../graphics';

export type CameraMode = 'HERO' | 'DISPATCH' | 'SWITCHYARD' | 'BESS' | 'AI_CAMPUS' | 'TOP';
export type BusTargetId = 'L1_TIELINE' | 'BUS1_SUB' | 'BUS2_SOLAR' | 'BUS3_WIND' | 'BUS4_BESS' | 'BUS5_AI_CAMPUS';

export const CAMERA_PRESETS: Record<
  CameraMode,
  { readonly pos: readonly [number, number, number]; readonly target: readonly [number, number, number] }
> = {
  HERO: { pos: [14.8, 18.8, 32.4], target: [1.8, 1.8, -0.8] },
  DISPATCH: { pos: [13.8, 9.2, 23.6], target: [13.1, 7.6, 15.8] },
  SWITCHYARD: { pos: [7.8, 6.4, 5.4], target: [0.0, 2.3, -6.2] },
  BESS: { pos: [-16.2, 7.6, 16.2], target: [-11.0, 1.4, 10.6] },
  AI_CAMPUS: { pos: [14.2, 7.6, 17.8], target: [4.8, 1.8, 8.8] },
  TOP: { pos: [-1.0, 38.0, 4.5], target: [-1.0, 0.0, 1.5] },
};

export interface TransmissionVisual {
  readonly lineId: string;
  readonly ribbonMat: THREE.ShaderMaterial;
  readonly conductorMat: THREE.MeshStandardMaterial;
  readonly baseFlowSpeed: number;
}

export interface MicrogridSceneHandles {
  readonly root: THREE.Group;
  readonly skyMat: THREE.ShaderMaterial;
  readonly terrainMat: THREE.ShaderMaterial;
  readonly waterMat: THREE.ShaderMaterial;
  readonly arcMat: THREE.ShaderMaterial;
  readonly arcGroup: THREE.Group;
  readonly auroraDomeMat: THREE.ShaderMaterial;
  readonly auroraRingMat: THREE.ShaderMaterial;
  readonly cutawayShellMat: THREE.ShaderMaterial;
  readonly heroBessCutY: number;
  readonly heroBessLedBar: THREE.Mesh;
  readonly bessInteriorGroup: THREE.Group;
  readonly bessRackGlowMat: THREE.MeshStandardMaterial;
  readonly bessLedMat: THREE.MeshStandardMaterial;
  readonly bessLedBars: THREE.Mesh[];
  readonly solarPanelMat: THREE.MeshStandardMaterial;
  readonly cloudCanopyMesh: THREE.Mesh;
  readonly cloudCanopyMat: THREE.MeshBasicMaterial;
  readonly dcFacadeMat: THREE.MeshStandardMaterial;
  readonly dcRibbonMat: THREE.MeshStandardMaterial;
  readonly dcFanDiscs: THREE.Mesh[];
  readonly windRotors: THREE.Group[];
  readonly beaconMat: THREE.MeshStandardMaterial;
  readonly beaconMesh: THREE.Mesh;
  readonly transmissionVisuals: TransmissionVisual[];
  readonly pickables: THREE.Object3D[];
  readonly baseCallouts: CalloutAnchor[];
}

function makeHitProxy(
  targetId: BusTargetId,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  pickables: THREE.Object3D[],
  root: THREE.Group,
  registry: DisposableRegistry,
): void {
  const geo = registry.track(new THREE.BoxGeometry(w, h, d));
  const mat = registry.track(
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false, colorWrite: false }),
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.userData.busTarget = targetId;
  root.add(mesh);
  pickables.push(mesh);
}

/**
 * Builds the complete sculpted 5-Bus Regional VPP Microgrid Campus:
 * - 112x112 Coastal Ridge terrain (25,088 tris) w/ baked 512x512 DataTexture & aerial haze
 * - Analytic Gerstner WaterFresnelGLSL estuary along BUS3 Offshore Wind Park
 * - BUS1 345kV Switchyard + GIS Hall + Autotransformers + Lathe porcelain bushings + PlasmaSparkArcGLSL
 * - BUS2 Instanced Monocrystalline Solar PV Farm + Sweeping Cloud-Front shadow canopy
 * - BUS3 5 Sculpted Offshore Wind Turbines w/ monopile boat-landings & dynamic airfoil rotors
 * - BUS4 Megapack BESS Container Farm w/ SectionCutawayGLSL hero thermal rack & VolumetricFieldGLSL aurora
 * - BUS5 Hyperscale AI Data Center Campus w/ CurtainWallMullion PBR & surge light crown
 * - 6 Catenary 3-Phase Transmission Corridors w/ VolumetricFieldGLSL power-flow ribbons
 * - Multi-tier instanced coastal conifers (Rule 8)
 */
export function buildMicrogridCampus(
  registry: DisposableRegistry,
  tier: RenderTier,
): MicrogridSceneHandles {
  const root = new THREE.Group();
  root.name = 'gridpulse-5bus-campus';
  const pickables: THREE.Object3D[] = [];
  const texSize = tier === 'high-gpu' ? 512 : 256;

  // -------------------------------------------------------------------------
  // 1. Procedural PBR Stacks (>= 22 unique textures, normalScale <= 0.28 per Rule 2)
  // -------------------------------------------------------------------------
  const concretePbr = createArchitecturalConcretePbr({
    size: texSize,
    seed: 211,
    repeatX: 2.2,
    repeatY: 2.2,
    normalStrength: 0.62,
    registry,
  });
  const titaniumPbr = createBrushedMetalPbr({
    size: texSize,
    seed: 317,
    preset: 'brushed-titanium',
    normalStrength: 0.52,
    registry,
  });
  const obsidianPbr = createBrushedMetalPbr({
    size: texSize,
    seed: 353,
    preset: 'anodized-obsidian',
    normalStrength: 0.54,
    registry,
  });
  const curtainWallPbr = createCurtainWallMullionPbr({
    size: texSize,
    seed: 419,
    cols: 6,
    rows: 4,
    includeEmissive: true,
    normalStrength: 0.6,
    registry,
  });
  const solarPbr = createSolarPvCellPbr(registry, 256);
  const bessPbr = createBessLouverPbr(registry, 256);
  const pcbRackPbr = createCopperPcbPbr({
    size: 256,
    seed: 811,
    solderMask: 'emerald',
    normalStrength: 0.58,
    registry,
  });
  const terrainMaps = createCoastalRidgeTerrainData(registry, 512);

  // Shared Standard Materials (zero clearcoat MeshPhysicalMaterial per Section 0.2)
  const concreteMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: concretePbr.map,
      normalMap: concretePbr.normalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughnessMap: concretePbr.roughnessMap,
      roughness: 0.86,
      metalness: 0.08,
      color: new THREE.Color('#95a3b2'),
    }),
  );

  const galvanizedSteelMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: titaniumPbr.map,
      normalMap: titaniumPbr.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: titaniumPbr.roughnessMap,
      metalnessMap: titaniumPbr.metalnessMap,
      roughness: 0.34,
      metalness: 0.78,
      color: new THREE.Color('#bccde0'),
    }),
  );

  const darkSteelMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: obsidianPbr.map,
      normalMap: obsidianPbr.normalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughnessMap: obsidianPbr.roughnessMap,
      metalnessMap: obsidianPbr.metalnessMap,
      roughness: 0.42,
      metalness: 0.68,
      color: new THREE.Color('#6b8098'),
    }),
  );

  const porcelainMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e2ebf5'),
      emissive: new THREE.Color('#1f2f44'),
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.14,
    }),
  );

  const safetyYellowMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#eab026'),
      roughness: 0.38,
      metalness: 0.32,
    }),
  );

  const copperBusbarMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f08c46'),
      emissive: new THREE.Color('#b45309'),
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.9,
    }),
  );

  const coolantPipeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#22d3ee'),
      emissive: new THREE.Color('#06b6d4'),
      emissiveIntensity: 0.82,
      roughness: 0.22,
      metalness: 0.65,
    }),
  );

  const turbineWhiteMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: titaniumPbr.map,
      roughnessMap: titaniumPbr.roughnessMap,
      roughness: 0.32,
      metalness: 0.24,
      color: new THREE.Color('#e2ebf4'),
    }),
  );

  // -------------------------------------------------------------------------
  // 2. Atmospheric Sky Dome + 112x112 Coastal Ridge Terrain + Analytic Water
  // -------------------------------------------------------------------------
  const skyGeo = registry.track(new THREE.SphereGeometry(126, 28, 18));
  const skyMat = registry.track(createAtmosphericSkyMaterial(0.58));
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  root.add(skyDome);

  // 112x112 terrain on high-gpu (25,088 tris), 64x64 on balanced-swiftshader (8,192 tris, identical 512px normal map)
  const terrainSegs = tier === 'high-gpu' ? 112 : 64;
  const terrainGeo = registry.track(
    new THREE.PlaneGeometry(TERRAIN_EXTENT, TERRAIN_EXTENT, terrainSegs, terrainSegs),
  );
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.getAttribute('position');
  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i);
    const wz = posAttr.getZ(i);
    posAttr.setY(i, sampleCoastalTerrainHeight(wx, wz));
  }
  posAttr.needsUpdate = true;
  terrainGeo.computeVertexNormals();

  const terrainMat = registry.track(
    createTerrainSplatFogMaterial(terrainMaps.splatMap, terrainMaps.normalMap),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // Eastern Coastal Estuary Water (Analytic Gerstner WaterFresnelGLSL)
  const waterSegs = tier === 'high-gpu' ? 24 : 12;
  const waterGeo = registry.track(new THREE.PlaneGeometry(82, TERRAIN_EXTENT, waterSegs, waterSegs));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = registry.track(
    createWaterFresnelMaterial({
      waveScale: 0.24,
      waveSpeed: 0.82,
      shorelineZ: -999.0,
      shorelineWidth: 0.0,
      reflectors: [
        { x: 13.6, z: -10.4, width: 1.0, heightWeight: 0.42, colorHex: '#6c88a8' },
        { x: 17.6, z: -6.2, width: 1.0, heightWeight: 0.42, colorHex: '#6c88a8' },
        { x: 14.2, z: -1.8, width: 1.0, heightWeight: 0.42, colorHex: '#6c88a8' },
        { x: 18.2, z: 2.0, width: 1.0, heightWeight: 0.42, colorHex: '#6c88a8' },
        { x: 4.8, z: 8.8, width: 3.2, heightWeight: 0.48, colorHex: '#10b981' },
      ],
    }),
  );
  waterMat.uniforms.uSpecularGlitter.value = 0.48;
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(48.0, WATER_LEVEL_Y, 0.0);
  root.add(waterMesh);

  // Helper to build beveled grounded civil concrete pad with recessed glowing perimeter curb
  const addCivilPad = (
    x: number,
    z: number,
    w: number,
    d: number,
    baseY: number,
    trimHex: number,
  ): void => {
    const padGeo = registry.track(new THREE.BoxGeometry(w, 0.42, d));
    const pad = new THREE.Mesh(padGeo, concreteMat);
    pad.position.set(x, baseY + 0.11, z);
    pad.receiveShadow = true;
    pad.castShadow = true;
    root.add(pad);

    // Recessed wider glowing perimeter safety curb sitting BELOW the concrete deck top
    const trimGeo = registry.track(new THREE.BoxGeometry(w + 0.34, 0.12, d + 0.34));
    const trimMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: trimHex,
        emissive: trimHex,
        emissiveIntensity: 0.72,
        roughness: 0.32,
        metalness: 0.45,
      }),
    );
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(x, baseY + 0.16, z);
    root.add(trim);
  };

  const dummy = new THREE.Object3D();

  // -------------------------------------------------------------------------
  // 3. BUS1_SUBSTATION (Center-North: 345 kV Switchyard, GIS Hall & Gas Peaker)
  // -------------------------------------------------------------------------
  const subY = sampleCoastalTerrainHeight(0, -5.5);
  addCivilPad(0.0, -5.5, 11.4, 8.6, subY, 0xf59e0b);

  // Sculpted ribbed porcelain HV insulator via LatheGeometry (instanced across 3 autotransformers!)
  const insPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const rib = 0.085 + (i % 2 === 0 ? 0.065 : 0.015) * (1 - t * 0.25);
    insPts.push(new THREE.Vector2(rib, t * 1.15));
  }
  const bushingGeo = registry.track(new THREE.LatheGeometry(insPts, 10));
  const txTankGeo = registry.track(new THREE.BoxGeometry(2.0, 1.85, 1.55));
  const txRadGeo = registry.track(new THREE.BoxGeometry(0.18, 1.35, 1.3));
  const txDrumGeo = registry.track(new THREE.CylinderGeometry(0.28, 0.28, 1.5, 10));

  const txTanks = new THREE.InstancedMesh(txTankGeo, darkSteelMat, 3);
  const txRads = new THREE.InstancedMesh(txRadGeo, galvanizedSteelMat, 6);
  const txDrums = new THREE.InstancedMesh(txDrumGeo, galvanizedSteelMat, 3);
  const txBushings = new THREE.InstancedMesh(bushingGeo, porcelainMat, 9);
  txTanks.castShadow = true;
  txTanks.receiveShadow = true;

  let tIdx = 0;
  let rIdx = 0;
  let bIdx = 0;
  for (let i = -1; i <= 1; i++) {
    const txX = i * 2.95;
    const txZ = -5.2;
    dummy.position.set(txX, subY + 1.24, txZ);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    txTanks.setMatrixAt(tIdx, dummy.matrix);

    for (const side of [-1.1, 1.1]) {
      dummy.position.set(txX + side, subY + 1.18, txZ);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      txRads.setMatrixAt(rIdx++, dummy.matrix);
    }

    dummy.position.set(txX, subY + 2.46, txZ - 0.25);
    dummy.rotation.set(0, 0, Math.PI / 2);
    dummy.updateMatrix();
    txDrums.setMatrixAt(tIdx, dummy.matrix);

    for (let b = -0.58; b <= 0.58; b += 0.58) {
      dummy.position.set(txX + b, subY + 2.12, txZ + 0.2);
      dummy.rotation.set(0.14, 0, 0);
      dummy.updateMatrix();
      txBushings.setMatrixAt(bIdx++, dummy.matrix);
    }
    tIdx++;
  }
  txTanks.instanceMatrix.needsUpdate = true;
  txRads.instanceMatrix.needsUpdate = true;
  txDrums.instanceMatrix.needsUpdate = true;
  txBushings.instanceMatrix.needsUpdate = true;
  root.add(txTanks, txRads, txDrums, txBushings);

  // GIS (Gas-Insulated Switchgear) Hall + Instanced Cylindrical SF6 Bus Ducts
  const gisHallGeo = registry.track(new THREE.BoxGeometry(4.2, 2.35, 2.4));
  const gisHall = new THREE.Mesh(gisHallGeo, galvanizedSteelMat);
  gisHall.position.set(2.9, subY + 1.48, -8.0);
  gisHall.castShadow = true;
  gisHall.receiveShadow = true;
  root.add(gisHall);

  const gisDuctGeo = registry.track(new THREE.CylinderGeometry(0.19, 0.19, 5.4, 10));
  const gisDucts = new THREE.InstancedMesh(gisDuctGeo, galvanizedSteelMat, 3);
  for (let p = 0; p < 3; p++) {
    dummy.position.set(0.0, subY + 3.08 + p * 0.42, -7.2);
    dummy.rotation.set(0, 0, Math.PI / 2);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    gisDucts.setMatrixAt(p, dummy.matrix);
  }
  gisDucts.instanceMatrix.needsUpdate = true;
  root.add(gisDucts);

  // OCGT Gas Peaker Turbine Unit + Exhaust Stack (West flank of BUS1)
  const gasTurbineGeo = registry.track(new THREE.CylinderGeometry(0.78, 0.84, 3.3, 14));
  const gasTurbine = new THREE.Mesh(gasTurbineGeo, darkSteelMat);
  gasTurbine.rotation.z = Math.PI / 2;
  gasTurbine.position.set(-2.6, subY + 1.15, -8.1);
  gasTurbine.castShadow = true;
  root.add(gasTurbine);

  const gasStackGeo = registry.track(new THREE.CylinderGeometry(0.42, 0.56, 4.4, 12));
  const gasStack = new THREE.Mesh(gasStackGeo, galvanizedSteelMat);
  gasStack.position.set(-4.35, subY + 2.42, -8.1);
  gasStack.castShadow = true;
  root.add(gasStack);

  // 345 kV North Disconnect Breaker Jaws + PlasmaSparkArcGLSL Electrical Arc (visible on fault only!)
  const arcGroup = new THREE.Group();
  arcGroup.position.set(0.0, subY + 5.25, -10.8);
  const arcGeo = registry.track(new THREE.PlaneGeometry(3.4, 1.35, 28, 4));
  const arcMat = registry.track(
    createPlasmaSparkArcMaterial({
      intensity: 0.35,
      arcPhase: 1.2,
      coreColorHex: '#f0f9ff',
      coronaColorHex: '#38bdf8',
    }),
  );
  const arcRibbonA = new THREE.Mesh(arcGeo, arcMat);
  const arcRibbonB = new THREE.Mesh(arcGeo, arcMat);
  arcRibbonB.rotation.x = Math.PI / 2;
  arcGroup.add(arcRibbonA, arcRibbonB);
  arcGroup.visible = false;
  root.add(arcGroup);

  // Grounded steel strobe-beacon assembly bolted directly onto the North Dead-End Portal crossarm
  const deadEndY = sampleCoastalTerrainHeight(0.0, -9.8);
  const beaconMast = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.06, 0.08, 0.72, 8)),
    galvanizedSteelMat,
  );
  beaconMast.position.set(0.0, deadEndY + 5.78, -9.8);
  root.add(beaconMast);

  const beaconMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.2,
      roughness: 0.25,
    }),
  );
  const beaconMesh = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.18, 0.18, 0.3, 12)),
    beaconMat,
  );
  beaconMesh.position.set(0.0, deadEndY + 6.24, -9.8);
  beaconMesh.visible = false;
  root.add(beaconMesh);

  // Lattice Transmission Towers (packed into InstancedMesh for ultra-low draw calls!)
  const towerPositions: ReadonlyArray<readonly [number, number, number]> = [
    [0.0, -16.2, 6.8], // L1 North Tie-Line Portal
    [0.0, -9.8, 6.0], // Substation North Dead-End
    [-7.6, -3.2, 5.4], // L2 Solar Feeder Tower
    [7.8, -3.8, 5.6], // L3 Wind Subsea Transition Tower
    [2.4, 2.2, 5.5], // L5 AI Main Feeder Tower
    [-1.8, 8.8, 4.8], // L4 BESS Direct Link Tower
  ];

  const legGeo = registry.track(new THREE.CylinderGeometry(0.06, 0.11, 1.0, 6));
  const armGeo = registry.track(new THREE.BoxGeometry(2.6, 0.15, 0.18));
  const towerLegs = new THREE.InstancedMesh(legGeo, galvanizedSteelMat, towerPositions.length * 4);
  const towerArms = new THREE.InstancedMesh(armGeo, galvanizedSteelMat, towerPositions.length * 2);
  towerLegs.castShadow = true;

  let legIdx = 0;
  let armIdx = 0;
  for (const [tx, tz, th] of towerPositions) {
    const ty = sampleCoastalTerrainHeight(tx, tz);
    const offsets: ReadonlyArray<readonly [number, number]> = [
      [-0.45, -0.45],
      [0.45, -0.45],
      [-0.45, 0.45],
      [0.45, 0.45],
    ];
    for (const [ox, oz] of offsets) {
      dummy.position.set(tx + ox * 0.65, ty + th * 0.5, tz + oz * 0.65);
      dummy.rotation.set(oz * 0.08, 0, -ox * 0.08);
      dummy.scale.set(1, th, 1);
      dummy.updateMatrix();
      towerLegs.setMatrixAt(legIdx++, dummy.matrix);
    }
    dummy.position.set(tx, ty + th - 0.55, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1.0, 1, 1);
    dummy.updateMatrix();
    towerArms.setMatrixAt(armIdx++, dummy.matrix);

    dummy.position.set(tx, ty + th - 1.65, tz);
    dummy.scale.set(0.76, 1, 1);
    dummy.updateMatrix();
    towerArms.setMatrixAt(armIdx++, dummy.matrix);
  }
  towerLegs.instanceMatrix.needsUpdate = true;
  towerArms.instanceMatrix.needsUpdate = true;
  root.add(towerLegs, towerArms);

  // -------------------------------------------------------------------------
  // 4. BUS2_SOLAR (West Terrace: Instanced Monocrystalline Solar PV Arrays)
  // -------------------------------------------------------------------------
  const solarY = sampleCoastalTerrainHeight(-13.5, -2.5);
  addCivilPad(-13.5, -2.5, 11.4, 12.2, solarY, 0xf59e0b);

  const solarPanelMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: solarPbr.map,
      normalMap: solarPbr.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: solarPbr.roughnessMap,
      metalnessMap: solarPbr.metalnessMap,
      roughness: 0.22,
      metalness: 0.65,
      emissive: new THREE.Color('#0c2b4d'),
      emissiveIntensity: 0.32,
    }),
  );

  const panelRows = 5;
  const panelCols = 4;
  const panelCount = panelRows * panelCols;
  const pvGeo = registry.track(new THREE.BoxGeometry(2.35, 0.08, 1.65));
  const postGeo = registry.track(new THREE.CylinderGeometry(0.07, 0.09, 0.92, 6));
  const pvInstanced = new THREE.InstancedMesh(pvGeo, solarPanelMat, panelCount);
  const postInstanced = new THREE.InstancedMesh(postGeo, galvanizedSteelMat, panelCount);
  pvInstanced.castShadow = true;
  pvInstanced.receiveShadow = true;

  let pIdx = 0;
  for (let r = 0; r < panelRows; r++) {
    for (let c = 0; c < panelCols; c++) {
      const px = -17.5 + c * 2.65;
      const pz = -7.1 + r * 2.3;
      dummy.position.set(px, solarY + 1.05, pz);
      dummy.rotation.set(0.36, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pvInstanced.setMatrixAt(pIdx, dummy.matrix);

      dummy.position.set(px, solarY + 0.54, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      postInstanced.setMatrixAt(pIdx, dummy.matrix);
      pIdx++;
    }
  }
  pvInstanced.instanceMatrix.needsUpdate = true;
  postInstanced.instanceMatrix.needsUpdate = true;
  root.add(pvInstanced, postInstanced);

  // Sweeping translucent Cloud-Front Canopy hovering over BUS2_SOLAR during cloud ramp
  const cloudCanopyMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const cloudCanopyGeo = registry.track(new THREE.SphereGeometry(6.8, 16, 10));
  cloudCanopyGeo.scale(1.45, 0.22, 1.15);
  const cloudCanopyMesh = new THREE.Mesh(cloudCanopyGeo, cloudCanopyMat);
  cloudCanopyMesh.position.set(-14.0, 9.2, -2.5);
  cloudCanopyMesh.visible = false;
  root.add(cloudCanopyMesh);

  // -------------------------------------------------------------------------
  // 5. BUS3_WIND (East Coastal Estuary: 5 Sculpted Offshore Wind Turbines)
  // Static foundations/masts/nacelles packed into InstancedMesh (-16 draw calls)
  // -------------------------------------------------------------------------
  const windRotors: THREE.Group[] = [];
  const windCoords: ReadonlyArray<readonly [number, number]> = [
    [13.6, -10.4],
    [17.6, -6.2],
    [14.2, -1.8],
    [18.2, 2.0],
    [15.4, 5.6],
  ];

  const monoGeo = registry.track(new THREE.CylinderGeometry(0.46, 0.56, 2.2, 12));
  const collarGeo = registry.track(new THREE.TorusGeometry(0.62, 0.06, 6, 14));
  const mastGeo = registry.track(new THREE.CylinderGeometry(0.18, 0.42, 8.8, 14));
  const nacelleGeo = registry.track(new THREE.BoxGeometry(1.55, 0.68, 0.72));
  const hubGeo = registry.track(new THREE.ConeGeometry(0.32, 0.85, 10));
  const bladeGeo = registry.track(new THREE.CylinderGeometry(0.03, 0.16, 3.85, 8));
  bladeGeo.scale(0.32, 1.0, 1.0);

  const windMonos = new THREE.InstancedMesh(monoGeo, safetyYellowMat, windCoords.length);
  const windCollars = new THREE.InstancedMesh(collarGeo, darkSteelMat, windCoords.length);
  const windMasts = new THREE.InstancedMesh(mastGeo, turbineWhiteMat, windCoords.length);
  const windNacelles = new THREE.InstancedMesh(nacelleGeo, turbineWhiteMat, windCoords.length);
  windMonos.castShadow = true;
  windMasts.castShadow = true;
  windNacelles.castShadow = true;

  // Waterline bathymetric AO contact shadows + concentric foam rings around offshore monopiles
  const ringSegs = tier === 'high-gpu' ? 22 : 16;
  const waterAoGeo = registry.track(new THREE.RingGeometry(0.48, 1.18, ringSegs));
  waterAoGeo.rotateX(-Math.PI / 2);
  const waterAoMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x061524,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    }),
  );
  const foamInnerGeo = registry.track(new THREE.RingGeometry(0.54, 0.9, ringSegs));
  foamInnerGeo.rotateX(-Math.PI / 2);
  const foamOuterGeo = registry.track(new THREE.RingGeometry(1.06, 1.36, ringSegs));
  foamOuterGeo.rotateX(-Math.PI / 2);
  const foamInnerMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  const foamOuterMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  const windWaterAo = new THREE.InstancedMesh(waterAoGeo, waterAoMat, windCoords.length);
  const windFoamInner = new THREE.InstancedMesh(foamInnerGeo, foamInnerMat, windCoords.length);
  const windFoamOuter = new THREE.InstancedMesh(foamOuterGeo, foamOuterMat, windCoords.length);

  for (let wIdx = 0; wIdx < windCoords.length; wIdx++) {
    const [wx, wz] = windCoords[wIdx];
    dummy.position.set(wx, WATER_LEVEL_Y + 0.024, wz);
    dummy.rotation.set(0, wIdx * 0.7, 0);
    dummy.scale.set(1.04, 1, 0.96);
    dummy.updateMatrix();
    windWaterAo.setMatrixAt(wIdx, dummy.matrix);

    dummy.position.set(wx, WATER_LEVEL_Y + 0.042, wz);
    dummy.rotation.set(0, wIdx * 1.3, 0);
    dummy.scale.set(1.0 + (wIdx % 2) * 0.08, 1, 0.94 + ((wIdx + 1) % 2) * 0.08);
    dummy.updateMatrix();
    windFoamInner.setMatrixAt(wIdx, dummy.matrix);

    dummy.position.set(wx, WATER_LEVEL_Y + 0.036, wz);
    dummy.rotation.set(0, wIdx * 0.9 + 0.4, 0);
    dummy.scale.set(1.08, 1, 0.96);
    dummy.updateMatrix();
    windFoamOuter.setMatrixAt(wIdx, dummy.matrix);

    dummy.position.set(wx, WATER_LEVEL_Y + 0.85, wz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    windMonos.setMatrixAt(wIdx, dummy.matrix);

    dummy.position.set(wx, WATER_LEVEL_Y + 1.55, wz);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.updateMatrix();
    windCollars.setMatrixAt(wIdx, dummy.matrix);

    dummy.position.set(wx, WATER_LEVEL_Y + 6.2, wz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    windMasts.setMatrixAt(wIdx, dummy.matrix);

    dummy.position.set(wx - 0.12, WATER_LEVEL_Y + 10.65, wz);
    dummy.updateMatrix();
    windNacelles.setMatrixAt(wIdx, dummy.matrix);

    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(wx - 0.92, WATER_LEVEL_Y + 10.65, wz);

    const hub = new THREE.Mesh(hubGeo, turbineWhiteMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = -0.35;
    rotorGroup.add(hub);

    for (let b = 0; b < 3; b++) {
      const pivot = new THREE.Group();
      pivot.rotation.x = (b * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(bladeGeo, turbineWhiteMat);
      blade.position.y = 1.95;
      pivot.add(blade);
      rotorGroup.add(pivot);
    }
    root.add(rotorGroup);
    windRotors.push(rotorGroup);
  }
  windWaterAo.instanceMatrix.needsUpdate = true;
  windFoamInner.instanceMatrix.needsUpdate = true;
  windFoamOuter.instanceMatrix.needsUpdate = true;
  windMonos.instanceMatrix.needsUpdate = true;
  windCollars.instanceMatrix.needsUpdate = true;
  windMasts.instanceMatrix.needsUpdate = true;
  windNacelles.instanceMatrix.needsUpdate = true;
  root.add(windWaterAo, windFoamInner, windFoamOuter, windMonos, windCollars, windMasts, windNacelles);

  // -------------------------------------------------------------------------
  // 6. BUS4_BESS (South-West: Megapack BESS Farm + Hero Cutaway Thermal Rack)
  // -------------------------------------------------------------------------
  const bessY = sampleCoastalTerrainHeight(-8.2, 9.2);
  const heroBessCutY = bessY + 1.12;
  addCivilPad(-8.2, 9.2, 11.8, 8.6, bessY, 0x06b6d4);

  const bessEnclosureMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: bessPbr.map,
      normalMap: bessPbr.normalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughnessMap: bessPbr.roughnessMap,
      metalnessMap: bessPbr.metalnessMap,
      roughness: 0.34,
      metalness: 0.64,
      color: new THREE.Color('#9ab0c4'),
    }),
  );

  const bessLedMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    }),
  );

  // Hero Cutaway Container #1 Shell using SectionCutawayGLSL (solid architectural poche + amber rim!)
  const cutawayShellMat = registry.track(
    createSectionCutawayMaterial({
      baseColorHex: '#50657a',
      pocheColorHex: '#1b2633',
      rimColorHex: '#fbbf24',
      rimWidth: 0.2,
      cutHeight: bessY + 3.6,
      cutEnabled: false,
    }),
  );

  const bessRackGlowMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: pcbRackPbr.map,
      normalMap: pcbRackPbr.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: pcbRackPbr.roughnessMap,
      metalnessMap: pcbRackPbr.metalnessMap,
      emissiveMap: pcbRackPbr.emissiveMap,
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.05,
      roughness: 0.28,
      metalness: 0.58,
    }),
  );

  const bessBoxGeo = registry.track(new THREE.BoxGeometry(2.85, 2.05, 1.55));
  const bessRoofCoolerGeo = registry.track(new THREE.BoxGeometry(2.3, 0.28, 1.15));
  const ledBarGeo = registry.track(new THREE.BoxGeometry(2.55, 0.18, 0.08));
  const bessLedBars: THREE.Mesh[] = [];
  let heroBessLedBar!: THREE.Mesh;
  const bessInteriorGroup = new THREE.Group();

  const standardBessBoxes = new THREE.InstancedMesh(bessBoxGeo, bessEnclosureMat, 5);
  const standardBessCoolers = new THREE.InstancedMesh(bessRoofCoolerGeo, darkSteelMat, 5);
  standardBessBoxes.castShadow = true;
  standardBessBoxes.receiveShadow = true;

  let stdIdx = 0;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const bx = -11.55 + col * 3.35;
      const bz = 7.4 + row * 3.6;
      const isHeroCutaway = row === 1 && col === 0; // Front-left hero unit for BESS Cutaway camera!

      if (isHeroCutaway) {
        const heroShellGeo = registry.track(new THREE.BoxGeometry(3.25, 2.25, 1.9));
        const heroShell = new THREE.Mesh(heroShellGeo, cutawayShellMat);
        heroShell.position.set(bx, bessY + 1.42, bz);
        heroShell.castShadow = true;
        heroShell.receiveShadow = true;
        root.add(heroShell);

        // Detailed recessed interior LFP battery cell modules, glycol manifold & copper DC busbars!
        bessInteriorGroup.position.set(bx, bessY + 0.36, bz);
        const rackCellGeo = registry.track(new THREE.BoxGeometry(0.42, 0.36, 1.38));
        const rackCells = new THREE.InstancedMesh(rackCellGeo, bessRackGlowMat, 18);
        let cIdx = 0;
        for (let tierY = 0; tierY < 3; tierY++) {
          for (let bayX = 0; bayX < 6; bayX++) {
            dummy.position.set(-1.18 + bayX * 0.47, 0.36 + tierY * 0.46, 0.0);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            rackCells.setMatrixAt(cIdx++, dummy.matrix);
          }
        }
        rackCells.instanceMatrix.needsUpdate = true;
        bessInteriorGroup.add(rackCells);

        const busbarGeo = registry.track(new THREE.BoxGeometry(2.85, 0.1, 0.16));
        const busPos = new THREE.Mesh(busbarGeo, copperBusbarMat);
        busPos.position.set(0, 1.72, 0.52);
        const busNeg = new THREE.Mesh(busbarGeo, copperBusbarMat);
        busNeg.position.set(0, 1.72, -0.52);
        bessInteriorGroup.add(busPos, busNeg);

        const pipeGeo = registry.track(new THREE.CylinderGeometry(0.08, 0.08, 2.85, 10));
        const pipe = new THREE.Mesh(pipeGeo, coolantPipeMat);
        pipe.rotation.z = Math.PI / 2;
        pipe.position.set(0, 1.82, 0.0);
        bessInteriorGroup.add(pipe);

        root.add(bessInteriorGroup);
      } else {
        dummy.position.set(bx, bessY + 1.32, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        standardBessBoxes.setMatrixAt(stdIdx, dummy.matrix);

        dummy.position.set(bx, bessY + 2.46, bz);
        dummy.updateMatrix();
        standardBessCoolers.setMatrixAt(stdIdx, dummy.matrix);
        stdIdx++;
      }

      const led = new THREE.Mesh(ledBarGeo, bessLedMat);
      led.position.set(bx, bessY + 2.02, bz + (isHeroCutaway ? 0.98 : 0.8));
      root.add(led);
      bessLedBars.push(led);
      if (isHeroCutaway) {
        heroBessLedBar = led;
      }
    }
  }
  standardBessBoxes.instanceMatrix.needsUpdate = true;
  standardBessCoolers.instanceMatrix.needsUpdate = true;
  root.add(standardBessBoxes, standardBessCoolers);

  // VolumetricFieldGLSL Frequency-Droop Synthetic Inertia Aurora Canopy & Ground Ring (framed neatly inside pad!)
  const auroraDomeGeo = registry.track(
    new THREE.SphereGeometry(5.05, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
  );
  const auroraDomeMat = registry.track(
    createVolumetricFieldMaterial({
      mode: 'fresnel-barrier',
      primaryColorHex: '#06b6d4',
      accentColorHex: '#0d9488',
      opacity: 0.24,
      additive: true,
    }),
  );
  const auroraDome = new THREE.Mesh(auroraDomeGeo, auroraDomeMat);
  auroraDome.position.set(-8.2, bessY + 0.3, 9.2);
  auroraDome.scale.set(1.06, 0.56, 0.88);
  root.add(auroraDome);

  const auroraRingGeo = registry.track(new THREE.RingGeometry(4.65, 5.18, 42));
  auroraRingGeo.rotateX(-Math.PI / 2);
  const auroraRingMat = registry.track(
    createVolumetricFieldMaterial({
      mode: 'fresnel-barrier',
      primaryColorHex: '#06b6d4',
      accentColorHex: '#10b981',
      opacity: 0.38,
      additive: true,
    }),
  );
  const auroraRing = new THREE.Mesh(auroraRingGeo, auroraRingMat);
  auroraRing.position.set(-8.2, bessY + 0.34, 9.2);
  auroraRing.scale.set(1.06, 1.0, 0.88);
  root.add(auroraRing);

  // -------------------------------------------------------------------------
  // 7. BUS5_AI_CAMPUS (South-East: Hyperscale AI Data Center Campus)
  // -------------------------------------------------------------------------
  const aiY = sampleCoastalTerrainHeight(4.8, 8.8);
  addCivilPad(4.8, 8.8, 11.4, 9.2, aiY, 0x10b981);

  const dcFacadeMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: curtainWallPbr.map,
      normalMap: curtainWallPbr.normalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughnessMap: curtainWallPbr.roughnessMap,
      metalnessMap: curtainWallPbr.metalnessMap,
      emissiveMap: curtainWallPbr.emissiveMap,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.62,
      roughness: 0.28,
      metalness: 0.52,
    }),
  );

  const dcRibbonMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    }),
  );

  const hallGeo = registry.track(new THREE.BoxGeometry(4.2, 3.15, 6.8));
  const parapetGeo = registry.track(new THREE.BoxGeometry(4.36, 0.26, 6.96));
  const chillerGeo = registry.track(new THREE.BoxGeometry(1.15, 0.62, 1.15));
  const fanDiscGeo = registry.track(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 10));
  const dcFanDiscs: THREE.Mesh[] = [];

  for (let h = 0; h < 2; h++) {
    const hx = 2.45 + h * 4.7;
    const hall = new THREE.Mesh(hallGeo, dcFacadeMat);
    hall.position.set(hx, aiY + 1.84, 8.8);
    hall.castShadow = true;
    hall.receiveShadow = true;
    root.add(hall);

    const parapet = new THREE.Mesh(parapetGeo, darkSteelMat);
    parapet.position.set(hx, aiY + 3.5, 8.8);
    root.add(parapet);

    // Architectural perimeter status crown & vertical spine
    const crownRibbon = new THREE.Mesh(
      registry.track(new THREE.BoxGeometry(4.42, 0.16, 7.02)),
      dcRibbonMat,
    );
    crownRibbon.position.set(hx, aiY + 3.24, 8.8);
    root.add(crownRibbon);

    // Rooftop liquid-to-air adiabatic chiller units with spinning fans
    for (let c = -2.0; c <= 2.0; c += 2.0) {
      const chiller = new THREE.Mesh(chillerGeo, galvanizedSteelMat);
      chiller.position.set(hx, aiY + 3.92, 8.8 + c);
      root.add(chiller);

      const fan = new THREE.Mesh(fanDiscGeo, darkSteelMat);
      fan.position.set(hx, aiY + 4.26, 8.8 + c);
      root.add(fan);
      dcFanDiscs.push(fan);
    }
  }

  // -------------------------------------------------------------------------
  // 8. Six Catenary 3-Phase Transmission Corridors + VolumetricFieldGLSL Ribbons
  // -------------------------------------------------------------------------
  const lineSpecs: ReadonlyArray<{
    readonly id: string;
    readonly start: readonly [number, number, number];
    readonly end: readonly [number, number, number];
    readonly sag: number;
    readonly width: number;
  }> = [
    { id: 'L1_TIELINE_NORTH', start: [0.0, 6.2, -16.2], end: [0.0, 5.4, -9.8], sag: 0.72, width: 0.24 },
    { id: 'L2_SOLAR_FEEDER', start: [-12.2, 3.6, -2.8], end: [-2.8, 4.4, -5.2], sag: 0.85, width: 0.19 },
    { id: 'L3_WIND_CABLE', start: [14.2, 4.8, -3.5], end: [3.2, 4.6, -5.2], sag: 0.92, width: 0.19 },
    { id: 'L4_BESS_DIRECT', start: [-4.4, 3.4, 9.0], end: [1.8, 3.6, 8.8], sag: 0.55, width: 0.21 },
    { id: 'L5_AI_MAIN', start: [2.6, 4.4, -3.2], end: [5.4, 3.9, 5.4], sag: 0.85, width: 0.19 },
    { id: 'L6_SOLAR_BACKUP', start: [-10.8, 3.2, 2.5], end: [1.9, 3.3, 6.5], sag: 1.05, width: 0.16 },
  ];

  const transmissionVisuals: TransmissionVisual[] = [];
  for (let i = 0; i < lineSpecs.length; i++) {
    const spec = lineSpecs[i];
    const p0 = new THREE.Vector3(...spec.start);
    const p1 = new THREE.Vector3(...spec.end);
    const mid = p0.clone().lerp(p1, 0.5);
    mid.y -= spec.sag;
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);

    // Physical HV Aluminum-Steel Conductor
    const conductorGeo = registry.track(new THREE.TubeGeometry(curve, 22, 0.055, 6, false));
    const conductorMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0x10b981,
        emissiveIntensity: 0.4,
        roughness: 0.32,
        metalness: 0.82,
      }),
    );
    const conductorMesh = new THREE.Mesh(conductorGeo, conductorMat);
    root.add(conductorMesh);

    // VolumetricFieldGLSL 3-Phase AC Power-Flow Ribbon (replaces red pearl dots on strings!)
    const ribbonGeo = registry.track(new THREE.TubeGeometry(curve, 28, spec.width, 8, false));
    const ribbonMat = registry.track(
      createVolumetricFieldMaterial({
        mode: 'streamline-ribbon',
        primaryColorHex: '#10b981',
        accentColorHex: '#a7f3d0',
        opacity: 0.88,
        additive: true,
      }),
    );
    const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    root.add(ribbonMesh);

    transmissionVisuals.push({
      lineId: spec.id,
      ribbonMat,
      conductorMat,
      baseFlowSpeed: 1.15 + (i % 3) * 0.22,
    });
  }

  // -------------------------------------------------------------------------
  // 9. Multi-Tier Instanced Distant Coastal Conifers (Field-Hardening Rule 8)
  // Smooth organic rounded foliage clusters (detail=1), ZERO 2D flat triangles!
  // -------------------------------------------------------------------------
  const treeCoords: Array<readonly [number, number, number]> = [];
  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * Math.PI * 1.45 + 1.95; // West/North/South ridges away from East ocean
    const rad = 24.5 + ((i * 73) % 19);
    const tx = Math.cos(ang) * rad - 3.0;
    const tz = Math.sin(ang) * rad;
    if (tx > 6.5) continue;
    const ty = sampleCoastalTerrainHeight(tx, tz);
    if (ty < 0.25) continue;
    treeCoords.push([tx, ty, tz]);
  }

  const trunkGeo = registry.track(new THREE.CylinderGeometry(0.1, 0.2, 1.35, 6));
  const trunkMat = registry.track(
    new THREE.MeshStandardMaterial({ color: 0x46392e, roughness: 0.94, metalness: 0.02 }),
  );
  // Rule 8: Jittered 4-tier sculpted organic hillside conifer boughs w/ subtle per-tier tonal variation
  const crownGeo = registry.track(
    new THREE.CylinderGeometry(0.16, 0.96, 1.15, tier === 'high-gpu' ? 9 : 7, tier === 'high-gpu' ? 2 : 1),
  );
  const cPos = crownGeo.getAttribute('position');
  for (let v = 0; v < cPos.count; v++) {
    const vx = cPos.getX(v);
    const vy = cPos.getY(v);
    const vz = cPos.getZ(v);
    const r = Math.hypot(vx, vz);
    if (r > 0.18) {
      const a = Math.atan2(vz, vx);
      const scallop = 0.88 + 0.18 * Math.sin(a * 5.0 + vy * 3.1) + 0.08 * Math.cos(a * 3.0);
      cPos.setX(v, vx * scallop);
      cPos.setZ(v, vz * scallop);
      if (vy < -0.25) cPos.setY(v, vy - 0.1 * Math.abs(Math.sin(a * 4.5)));
    }
  }
  cPos.needsUpdate = true;
  crownGeo.computeVertexNormals();
  const crownMat = registry.track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.02 }),
  );

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length * 4);
  const tierPalette = [
    new THREE.Color('#213b31'),
    new THREE.Color('#2b4c3e'),
    new THREE.Color('#355c4a'),
    new THREE.Color('#416b55'),
  ];
  const treeTone = new THREE.Color();
  let cCrownIdx = 0;
  for (let i = 0; i < treeCoords.length; i++) {
    const [tx, ty, tz] = treeCoords[i];
    const scale = 0.78 + ((i * 37) % 11) * 0.062;
    const tiltX = (((i * 29) % 7) - 3) * 0.018;
    const tiltZ = (((i * 43) % 7) - 3) * 0.018;
    dummy.position.set(tx, ty + 0.52 * scale, tz);
    dummy.rotation.set(tiltX, i * 1.1, tiltZ);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    // 4 asymmetrically jittered draped conifer bough tiers (broad dark skirt -> sunlit crown spire)
    const ang = i * 1.618;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const tiers: ReadonlyArray<readonly [number, number, number, number, number]> = [
      [0.08 * ca, 1.28, 0.08 * sa, 1.32, 0.92],
      [-0.1 * sa, 1.96, 0.1 * ca, 1.06, 0.88],
      [0.09 * ca, 2.58, -0.09 * sa, 0.8, 0.84],
      [-0.04 * sa, 3.16, 0.04 * ca, 0.5, 0.86],
    ];
    const shadeJitter = 0.9 + ((i * 19) % 5) * 0.05;
    for (let t = 0; t < tiers.length; t++) {
      const [ox, oy, oz, rxz, ry] = tiers[t];
      dummy.position.set(tx + ox * scale, ty + oy * scale, tz + oz * scale);
      dummy.rotation.set(tiltX + (t % 2 === 0 ? 0.05 : -0.04), ang + t * 0.95, tiltZ + (t % 2 === 0 ? -0.04 : 0.05));
      dummy.scale.set(scale * rxz, scale * ry, scale * rxz * (0.9 + ((i + t) % 3) * 0.07));
      dummy.updateMatrix();
      crowns.setMatrixAt(cCrownIdx, dummy.matrix);
      treeTone.copy(tierPalette[t]).multiplyScalar(shadeJitter);
      crowns.setColorAt(cCrownIdx, treeTone);
      cCrownIdx++;
    }
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  root.add(trunks, crowns);

  // -------------------------------------------------------------------------
  // 10. Direct 3D Click-to-Mutate Hit Proxies & Callout Anchor Coordinates
  // -------------------------------------------------------------------------
  makeHitProxy('L1_TIELINE', 4.6, 6.2, 8.6, 0.0, subY + 3.4, -12.6, pickables, root, registry);
  makeHitProxy('BUS1_SUB', 11.0, 4.4, 8.2, 0.0, subY + 2.2, -5.5, pickables, root, registry);
  makeHitProxy('BUS2_SOLAR', 11.4, 3.0, 12.2, -13.5, solarY + 1.4, -2.5, pickables, root, registry);
  makeHitProxy('BUS3_WIND', 11.5, 11.5, 21.0, 17.2, 5.2, 0.8, pickables, root, registry);
  makeHitProxy('BUS4_BESS', 11.8, 3.8, 8.6, -8.2, bessY + 1.8, 9.2, pickables, root, registry);
  makeHitProxy('BUS5_AI_CAMPUS', 11.4, 4.8, 9.2, 4.8, aiY + 2.2, 8.8, pickables, root, registry);

  const baseCallouts: CalloutAnchor[] = [
    {
      id: 'L1_TIELINE',
      worldPos: [0.0, subY + 6.4, -12.2],
      title: '345kV North Tie-Line (L1)',
      subtitle: 'Click to trip N-1 breaker',
      badge: '345 kV',
      widthPx: 204,
      heightPx: 50,
    },
    {
      id: 'BUS1_SUB',
      worldPos: [0.0, subY + 4.0, -5.2],
      title: 'BUS1 // HV Switchyard & GIS',
      subtitle: '50.000 Hz · Slack Bus',
      badge: 'BUS1',
      widthPx: 204,
      heightPx: 50,
    },
    {
      id: 'BUS2_SOLAR',
      worldPos: [-13.5, solarY + 2.6, -2.5],
      title: 'BUS2 // Utility Solar PV',
      subtitle: 'Click to sweep cloud front',
      badge: '220 kV',
      widthPx: 196,
      heightPx: 50,
    },
    {
      id: 'BUS3_WIND',
      worldPos: [15.6, 8.2, 1.0],
      title: 'BUS3 // Offshore Wind Park',
      subtitle: 'Click for GFM Black-Start',
      badge: '220 kV',
      widthPx: 196,
      heightPx: 50,
    },
    {
      id: 'BUS4_BESS',
      worldPos: [-8.2, bessY + 3.4, 9.2],
      title: 'BUS4 // Megapack BESS Yard',
      subtitle: 'Click to engage <140ms FCR',
      badge: 'GFM VSG',
      widthPx: 210,
      heightPx: 50,
    },
    {
      id: 'BUS5_AI_CAMPUS',
      worldPos: [4.8, aiY + 4.8, 8.8],
      title: 'BUS5 // AI Data Center',
      subtitle: 'Click to inject +350MW surge',
      badge: 'LOAD',
      widthPx: 204,
      heightPx: 50,
    },
  ];

  return {
    root,
    skyMat,
    terrainMat,
    waterMat,
    arcMat,
    arcGroup,
    auroraDomeMat,
    auroraRingMat,
    cutawayShellMat,
    heroBessCutY,
    heroBessLedBar,
    bessInteriorGroup,
    bessRackGlowMat,
    bessLedMat,
    bessLedBars,
    solarPanelMat,
    cloudCanopyMesh,
    cloudCanopyMat,
    dcFacadeMat,
    dcRibbonMat,
    dcFanDiscs,
    windRotors,
    beaconMat,
    beaconMesh,
    transmissionVisuals,
    pickables,
    baseCallouts,
  };
}
