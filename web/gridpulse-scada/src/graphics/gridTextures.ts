import * as THREE from 'three';
import { DisposableRegistry, type PbrTextureStack } from './proceduralPbrFoundry';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  const n = Math.round(clamp01(v) * 255);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-5, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hash2D(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2D(x0, y0, seed);
  const b = hash2D(x0 + 1, y0, seed);
  const c = hash2D(x0, y0 + 1, seed);
  const d = hash2D(x0 + 1, y0 + 1, seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

function fbm2D(x: number, y: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = x;
  let fy = y;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(fx, fy, seed + i * 71);
    norm += amp;
    fx *= 2.03;
    fy *= 2.03;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

function createRgba(size: number): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new ArrayBuffer(size * size * 4));
}

function buildSobelNormal(height: Float32Array, size: number, strength: number): Uint8Array<ArrayBuffer> {
  const out = createRgba(size);
  const sample = (x: number, y: number): number => {
    const cx = x < 0 ? 0 : x >= size ? size - 1 : x;
    const cy = y < 0 ? 0 : y >= size ? size - 1 : y;
    return height[cy * size + cx];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      out[idx] = clampByte(nx * inv * 0.5 + 0.5);
      out[idx + 1] = clampByte(ny * inv * 0.5 + 0.5);
      out[idx + 2] = clampByte(nz * inv * 0.5 + 0.5);
      out[idx + 3] = 255;
    }
  }
  return out;
}

function makeTex(
  data: Uint8Array<ArrayBuffer>,
  size: number,
  colorSpace: THREE.ColorSpace,
  repeatX = 1,
  repeatY = 1,
  clampEdge = false,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = colorSpace;
  tex.wrapS = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Monocrystalline Silicon Photovoltaic Wafer PBR Stack (4 unique textures).
 * Deep sapphire-cobalt silicon cells + silver micro-busbars + anodized frame bevel.
 * Normal strength capped <= 0.62 per Field-Hardening Rule 2.
 */
export function createSolarPvCellPbr(registry?: DisposableRegistry, size = 256): PbrTextureStack {
  const albedo = createRgba(size);
  const rough = createRgba(size);
  const metal = createRgba(size);
  const height = new Float32Array(size * size);

  const cols = 6;
  const rows = 4;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const isOuterFrameV = v < 0.032 || v > 0.968;
    const lv = (v * rows) % 1;
    const isCellGapV = lv < 0.035 || lv > 0.965;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const isOuterFrameU = u < 0.025 || u > 0.975;
      const lu = (u * cols) % 1;
      const isCellGapU = lu < 0.035 || lu > 0.965;
      const isBusbar = Math.abs(lu - 0.33) < 0.015 || Math.abs(lu - 0.67) < 0.015;
      const isMicroFinger = ((v * rows * 10) % 1) < 0.06;

      const idx = (y * size + x) * 4;
      if (isOuterFrameU || isOuterFrameV) {
        // Anodized extruded aluminum frame
        albedo[idx] = clampByte(0.58);
        albedo[idx + 1] = clampByte(0.62);
        albedo[idx + 2] = clampByte(0.68);
        rough[idx] = rough[idx + 1] = rough[idx + 2] = clampByte(0.32);
        metal[idx] = metal[idx + 1] = metal[idx + 2] = clampByte(0.88);
        height[y * size + x] = 0.92;
      } else if (isCellGapU || isCellGapV) {
        // Tedlar backsheet silver-white inter-cell gap
        albedo[idx] = clampByte(0.64);
        albedo[idx + 1] = clampByte(0.69);
        albedo[idx + 2] = clampByte(0.75);
        rough[idx] = rough[idx + 1] = rough[idx + 2] = clampByte(0.58);
        metal[idx] = metal[idx + 1] = metal[idx + 2] = clampByte(0.22);
        height[y * size + x] = 0.25;
      } else if (isBusbar) {
        // Silver-tinned copper ribbon busbar
        albedo[idx] = clampByte(0.76);
        albedo[idx + 1] = clampByte(0.81);
        albedo[idx + 2] = clampByte(0.87);
        rough[idx] = rough[idx + 1] = rough[idx + 2] = clampByte(0.22);
        metal[idx] = metal[idx + 1] = metal[idx + 2] = clampByte(0.92);
        height[y * size + x] = 0.62;
      } else {
        // Deep monocrystalline silicon anti-reflective coating
        const cellId = hash2D(Math.floor(u * cols), Math.floor(v * rows), 409);
        const fingerBoost = isMicroFinger ? 0.05 : 0.0;
        albedo[idx] = clampByte(0.05 + cellId * 0.025 + fingerBoost);
        albedo[idx + 1] = clampByte(0.11 + cellId * 0.045 + fingerBoost);
        albedo[idx + 2] = clampByte(0.24 + cellId * 0.08 + fingerBoost);
        rough[idx] = rough[idx + 1] = rough[idx + 2] = clampByte(0.14 + cellId * 0.05);
        metal[idx] = metal[idx + 1] = metal[idx + 2] = clampByte(0.58);
        height[y * size + x] = 0.5 + fingerBoost * 0.3;
      }
      albedo[idx + 3] = 255;
      rough[idx + 3] = 255;
      metal[idx + 3] = 255;
    }
  }

  const normalRgba = buildSobelNormal(height, size, 0.58);
  const map = makeTex(albedo, size, THREE.SRGBColorSpace, 1, 1);
  const normalMap = makeTex(normalRgba, size, THREE.NoColorSpace, 1, 1);
  const roughnessMap = makeTex(rough, size, THREE.NoColorSpace, 1, 1);
  const metalnessMap = makeTex(metal, size, THREE.NoColorSpace, 1, 1);
  const all = [map, normalMap, roughnessMap, metalnessMap];
  registry?.trackMany(all);

  const stack: PbrTextureStack = {
    id: 'solar-pv-monocrystalline',
    size,
    map,
    normalMap,
    roughnessMap,
    metalnessMap,
    setRepeat(rx: number, ry: number): PbrTextureStack {
      all.forEach((t) => t.repeat.set(rx, ry));
      return stack;
    },
    dispose(): void {
      all.forEach((t) => t.dispose());
    },
  };
  return stack;
}

/**
 * Utility Megapack BESS Architectural Enclosure PBR (4 unique textures).
 * Powder-coated slate-white/obsidian panels, louvered thermal vents, service seams & hazard trim.
 */
export function createBessLouverPbr(registry?: DisposableRegistry, size = 256): PbrTextureStack {
  const albedo = createRgba(size);
  const rough = createRgba(size);
  const metal = createRgba(size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const panelU = (u * 4) % 1;
      const isSeam = panelU < 0.025 || panelU > 0.975 || v < 0.03 || v > 0.97;
      const inLouverZone = v > 0.56 && v < 0.86 && panelU > 0.14 && panelU < 0.86;
      const louverRib = inLouverZone ? 0.5 + 0.5 * Math.sin(v * 165.0) : 0.0;
      const isHazardBand = v > 0.05 && v < 0.11;
      const stripe = ((u * 20 + v * 12) % 1) < 0.5;
      const micro = fbm2D(u * 10, v * 10, 2, 733) * 0.04;

      const idx = (y * size + x) * 4;
      if (isSeam) {
        albedo[idx] = clampByte(0.08);
        albedo[idx + 1] = clampByte(0.10);
        albedo[idx + 2] = clampByte(0.13);
        rough[idx] = rough[idx + 1] = rough[idx + 2] = clampByte(0.62);
        metal[idx] = metal[idx + 1] = metal[idx + 2] = clampByte(0.55);
        height[y * size + x] = 0.12;
      } else if (isHazardBand) {
        if (stripe) {
          albedo[idx] = clampByte(0.84);
          albedo[idx + 1] = clampByte(0.58);
          albedo[idx + 2] = clampByte(0.08);
        } else {
          albedo[idx] = clampByte(0.10);
          albedo[idx + 1] = clampByte(0.12);
          albedo[idx + 2] = clampByte(0.15);
        }
        rough[idx] = rough[idx + 1] = rough[idx + 2] = clampByte(0.42);
        metal[idx] = metal[idx + 1] = metal[idx + 2] = clampByte(0.28);
        height[y * size + x] = 0.52;
      } else if (inLouverZone) {
        const shade = lerp(0.09, 0.28, louverRib);
        albedo[idx] = clampByte(shade);
        albedo[idx + 1] = clampByte(shade * 1.06);
        albedo[idx + 2] = clampByte(shade * 1.14);
        rough[idx] = rough[idx + 1] = rough[idx + 2] = clampByte(0.46);
        metal[idx] = metal[idx + 1] = metal[idx + 2] = clampByte(0.76);
        height[y * size + x] = lerp(0.18, 0.72, louverRib);
      } else {
        // Satin powder-coated architectural steel enclosure
        const tone = 0.25 + micro;
        albedo[idx] = clampByte(tone * 0.94);
        albedo[idx + 1] = clampByte(tone * 1.00);
        albedo[idx + 2] = clampByte(tone * 1.10);
        rough[idx] = rough[idx + 1] = rough[idx + 2] = clampByte(0.34 + micro);
        metal[idx] = metal[idx + 1] = metal[idx + 2] = clampByte(0.68);
        height[y * size + x] = 0.56 + micro * 0.2;
      }
      albedo[idx + 3] = 255;
      rough[idx + 3] = 255;
      metal[idx + 3] = 255;
    }
  }

  const normalRgba = buildSobelNormal(height, size, 0.6);
  const map = makeTex(albedo, size, THREE.SRGBColorSpace, 1, 1);
  const normalMap = makeTex(normalRgba, size, THREE.NoColorSpace, 1, 1);
  const roughnessMap = makeTex(rough, size, THREE.NoColorSpace, 1, 1);
  const metalnessMap = makeTex(metal, size, THREE.NoColorSpace, 1, 1);
  const all = [map, normalMap, roughnessMap, metalnessMap];
  registry?.trackMany(all);

  const stack: PbrTextureStack = {
    id: 'bess-louver-enclosure',
    size,
    map,
    normalMap,
    roughnessMap,
    metalnessMap,
    setRepeat(rx: number, ry: number): PbrTextureStack {
      all.forEach((t) => t.repeat.set(rx, ry));
      return stack;
    },
    dispose(): void {
      all.forEach((t) => t.dispose());
    },
  };
  return stack;
}

export const TERRAIN_EXTENT = 148;
export const WATER_LEVEL_Y = -0.52;

/**
 * Deterministic Coastal Power-Corridor Terrain Elevation Function (world meters).
 * - Graded civil pads at exact Y=0.0 for all 4 onshore buses (BUS1, BUS2, BUS4, BUS5)
 * - Eastern coastal descent below WATER_LEVEL_Y into offshore estuary for BUS3 Wind Park
 * - Scenic sculpted coastal headlands / highland backdrop ridges on West/North perimeter
 */
export function sampleCoastalTerrainHeight(wx: number, wz: number): number {
  // Smooth coastal shoreline descending east of x = +10.5
  const coastDrop = smoothstep(8.2, 16.2, wx) * -2.9;

  // Background coastal highland ridges around outer perimeter (beyond radius 24m)
  const rFromCenter = Math.hypot(wx + 3.0, wz - 1.0);
  const ridgeEnvelope = smoothstep(20.0, 56.0, rFromCenter) * (1.0 - smoothstep(6.0, 15.0, wx));
  const n1 = fbm2D(wx * 0.036 + 11.4, wz * 0.036 - 7.2, 3, 501);
  const n2 = fbm2D(wx * 0.09 - 4.1, wz * 0.09 + 5.7, 2, 719);
  const ridgeRaw = 1.0 - Math.abs(n1 * 2.0 - 1.0);
  const hills = ridgeEnvelope * (2.6 + ridgeRaw * ridgeRaw * 9.8 + n2 * 2.4);

  // Subtle onshore micro-undulation outside campus pads
  const micro = (n2 - 0.5) * 0.55 * (1.0 - smoothstep(7.0, 12.0, wx));

  let h = hills + coastDrop + micro;

  // Flatten graded civil engineering terraces smoothly around the 4 onshore buses + service road corridor
  const pads: ReadonlyArray<readonly [number, number, number, number, number]> = [
    [0.0, -5.5, 7.2, 5.8, 0.0], // BUS1 HV Substation & GIS
    [-13.5, -2.5, 7.6, 8.0, 0.35], // BUS2 Solar Terrace (elevated 0.35m sunny bench)
    [-8.2, 9.2, 7.8, 5.8, 0.0], // BUS4 Megapack BESS Yard
    [4.8, 8.8, 7.6, 6.2, 0.0], // BUS5 AI Data Center Campus
    [-2.5, 2.2, 8.5, 5.2, 0.0], // Central switchyard access apron
  ];

  for (const [px, pz, rx, rz, targetY] of pads) {
    const dx = Math.max(0, Math.abs(wx - px) - rx * 0.72) / (rx * 0.55);
    const dz = Math.max(0, Math.abs(wz - pz) - rz * 0.72) / (rz * 0.55);
    const d = Math.hypot(dx, dz);
    const blend = 1.0 - smoothstep(0.0, 1.15, d);
    h = lerp(h, targetY, blend);
  }

  return h;
}

export interface CoastalTerrainBakedMaps {
  readonly splatMap: THREE.DataTexture;
  readonly normalMap: THREE.DataTexture;
  readonly dispose: () => void;
}

/**
 * Bakes slope, hypsometry, coastal gravel, basalt cliffs, and service-road grading
 * ONCE into a 512x512 DataTexture at init (Squadron 11D Section 0.2 law).
 */
export function createCoastalRidgeTerrainData(
  registry?: DisposableRegistry,
  size = 512,
): CoastalTerrainBakedMaps {
  const albedo = createRgba(size);
  const heightBuf = new Float32Array(size * size);
  const half = TERRAIN_EXTENT * 0.5;

  for (let py = 0; py < size; py++) {
    const v = py / (size - 1);
    const wz = lerp(-half, half, v);
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1);
      const wx = lerp(-half, half, u);
      heightBuf[py * size + px] = sampleCoastalTerrainHeight(wx, wz);
    }
  }

  const cellMeters = TERRAIN_EXTENT / size;
  for (let py = 0; py < size; py++) {
    const v = py / (size - 1);
    const wz = lerp(-half, half, v);
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1);
      const wx = lerp(-half, half, u);
      const h = heightBuf[py * size + px];

      const hL = heightBuf[py * size + Math.max(0, px - 1)];
      const hR = heightBuf[py * size + Math.min(size - 1, px + 1)];
      const hD = heightBuf[Math.max(0, py - 1) * size + px];
      const hU = heightBuf[Math.min(size - 1, py + 1) * size + px];
      const slope = clamp01(Math.hypot((hR - hL) / (2 * cellMeters), (hU - hD) / (2 * cellMeters)) * 1.45);

      const grain = fbm2D(wx * 0.25 + 3.1, wz * 0.25 - 1.9, 2, 919);

      // Coastal power-corridor palette: dark damp shoreline basalt -> olive-moss headland -> slate-granite ridges
      let r = lerp(0.15, 0.21, grain);
      let g = lerp(0.21, 0.28, grain);
      let b = lerp(0.16, 0.20, grain);

      // Wet coastal basalt / estuary seabed
      const shoreMask = 1.0 - smoothstep(-0.9, 0.55, h);
      r = lerp(r, 0.14 + grain * 0.05, shoreMask);
      g = lerp(g, 0.16 + grain * 0.05, shoreMask);
      b = lerp(b, 0.18 + grain * 0.06, shoreMask);

      // Exposed slate-granite cliff rock on steep ridge faces
      r = lerp(r, 0.26 + grain * 0.06, slope * 0.85);
      g = lerp(g, 0.28 + grain * 0.06, slope * 0.85);
      b = lerp(b, 0.31 + grain * 0.07, slope * 0.85);

      // High-altitude highland heather/rock highlight
      const highMask = smoothstep(4.2, 10.5, h);
      r = lerp(r, 0.29, highMask * 0.45);
      g = lerp(g, 0.31, highMask * 0.45);
      b = lerp(b, 0.34, highMask * 0.45);

      // Graded crushed-basalt utility campus yard around the 4 onshore buses
      const inCampus =
        wx > -20.5 && wx < 10.2 && wz > -12.5 && wz < 15.8 ? 1.0 : 0.0;
      if (inCampus > 0.5) {
        const campusFade =
          smoothstep(-20.5, -18.5, wx) *
          (1.0 - smoothstep(8.8, 10.2, wx)) *
          smoothstep(-12.5, -10.5, wz) *
          (1.0 - smoothstep(14.0, 15.8, wz));
        const gravelTone = 0.17 + grain * 0.055;
        r = lerp(r, gravelTone * 0.96, campusFade * 0.82);
        g = lerp(g, gravelTone * 1.01, campusFade * 0.82);
        b = lerp(b, gravelTone * 1.08, campusFade * 0.82);

        // Clean asphalt utility access spine connecting Substation -> BESS -> AI Campus
        const roadSpine =
          (Math.abs(wx + 1.2) < 1.35 && wz > -4.0 && wz < 11.5) ||
          (Math.abs(wz - 2.6) < 1.25 && wx > -11.0 && wx < 6.5);
        if (roadSpine) {
          r = lerp(r, 0.11, 0.85);
          g = lerp(g, 0.13, 0.85);
          b = lerp(b, 0.15, 0.85);
        }
      }

      const idx = (py * size + px) * 4;
      albedo[idx] = clampByte(r);
      albedo[idx + 1] = clampByte(g);
      albedo[idx + 2] = clampByte(b);
      albedo[idx + 3] = 255;
    }
  }

  // Normalize height buffer into [0, 1] for crisp, soft Sobel normal generation (strength <= 0.55)
  const normHeight = new Float32Array(size * size);
  for (let i = 0; i < heightBuf.length; i++) {
    normHeight[i] = clamp01((heightBuf[i] + 3.5) / 16.0);
  }
  const normalRgba = buildSobelNormal(normHeight, size, 0.55);

  const splatMap = makeTex(albedo, size, THREE.SRGBColorSpace, 1, 1, true);
  const normalMap = makeTex(normalRgba, size, THREE.NoColorSpace, 1, 1, true);
  registry?.trackMany([splatMap, normalMap]);

  return {
    splatMap,
    normalMap,
    dispose: () => {
      splatMap.dispose();
      normalMap.dispose();
    },
  };
}
