/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * STEP 4 — Architectural Shell PBR Texture Generator (`ShellPBRTextures.js`)
 * --------------------------------------------------------------------------
 * Source & License: 100% procedural Canvas2D generation (in-house code, zero external asset risk).
 * Texture Resolution Budget: <= 1024×1024 desktop (512×512 mobile / window metal).
 * Every architectural surface receives full `map` (sRGB) + `roughnessMap` (Linear) + `normalMap` (Linear).
 *
 * Physical Calibrations (SOP §4):
 *  - concrete wall:  90 cm formwork seam grid + 2×2 tie-rod bolt holes per panel + subtle water drips/stains,
 *                    roughness 0.85–0.95 (encoded directly in roughnessMap with material.roughness = 1.0)
 *  - concrete floor: troweled slab + hairline joints + mineral variation, roughness 0.55–0.70 (subtle window sheen)
 *  - oak:            long-axis Nordic oak planks (roughness ~0.60, range 0.54–0.68) + warm-white limewash wall (0.86–0.94)
 *  - walnut:         long-axis dark walnut wood grain (0.48–0.62) + dark grey-green plaster wall (0.86–0.94)
 *  - museum:         near-black micro-textured gallery wall (0.86–0.94) + reflective dark floor (roughness ~0.25, 0.20–0.30)
 *  - windowMetal:    dark architectural steel (metalness 0.90, roughness ~0.35) + subtle edge rust patina specks
 */

import * as THREE from 'three';

function hash2(ix, iy, period = 64) {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileNoise(u, v, freq) {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, freq);
  const b = hash2(ix + 1, iy, freq);
  const c = hash2(ix, iy + 1, freq);
  const d = hash2(ix + 1, iy + 1, freq);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbmTile(u, v, baseFreq = 4, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += tileNoise(u, v, freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clamp255(v) {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function buildNormalCanvasFromHeight(heights, N, strength = 2.4) {
  const canvas = makeCanvas(N);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(N, N);
  const d = img.data;
  const sample = (x, y) => heights[((y + N) % N) * N + ((x + N) % N)];

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);
      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;

      const idx = (y * N + x) * 4;
      d[idx] = clamp255((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = clamp255((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = clamp255((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function finalizePBRSet(albedoCanvas, roughCanvas, normalCanvas, anisotropy = 4) {
  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = anisotropy;
  roughnessMap.needsUpdate = true;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.anisotropy = anisotropy;
  normalMap.needsUpdate = true;

  return { map, roughnessMap, normalMap };
}

/**
 * 1. Exposed Architectural Concrete Wall (清水模牆面)
 * Tile physical size = 180×180 cm -> 2×2 formwork panels of EXACTLY 90×90 cm!
 * Includes: 90 cm formwork grooves, 2×2 recessed tie-rod bolt holes per panel,
 * vertical water-stain drips, aggregate grain, roughness strictly 0.85–0.95.
 */
function buildConcreteWallPBR(N = 1024, anisotropy = 4) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  const half = N * 0.5; // 90 cm formwork panel width in pixels
  const seamHalfW = Math.max(1.6, N * 0.0024); // ~4.3 mm fine formwork groove
  const boltR = Math.max(5.5, N * 0.0082);     // ~3.0 cm architectural tie-rod cone diameter

  // Precompute subtle water-stain streak column profiles anchored near tie holes & top seam
  const streakProfiles = new Float32Array(N);
  for (let x = 0; x < N; x++) {
    const u = x / N;
    const fine = tileNoise(u, 0.31, 48);
    const broad = tileNoise(u, 0.77, 16);
    streakProfiles[x] = Math.max(0, fine * 0.65 + broad * 0.35 - 0.52) * 2.1;
  }

  for (let y = 0; y < N; y++) {
    const v = y / N;
    const panelY = y < half ? 0 : 1;
    const py = (y % half) / half; // 0..1 inside 90 cm panel (0 = top of panel in canvas)

    for (let x = 0; x < N; x++) {
      const u = x / N;
      const panelX = x < half ? 0 : 1;
      const px = (x % half) / half; // 0..1 inside 90 cm panel

      // Multi-scale mineral concrete mottling & fine sand aggregate
      const macro = fbmTile(u, v, 4, 4);
      const mid = fbmTile(u + 0.17, v + 0.31, 16, 3);
      const grit = tileNoise(u, v, 96);

      // Subtle pour-to-pour tonal variation across the 4 90×90 cm panels
      const panelTint = (hash2(panelX + 3, panelY + 7, 16) - 0.5) * 11;

      // Subtle vertical water/condensation staining weeping down below horizontal seams
      const seamDripDecay = Math.exp(-py * 5.2);
      const waterStain = streakProfiles[x] * seamDripDecay * 0.55 + Math.max(0, fbmTile(u * 1.5, v * 0.5, 6, 3) - 0.58) * 0.35;

      // Base warm-cool architectural grey (#93979A range)
      let lum = 148 + (macro - 0.5) * 26 + (mid - 0.5) * 14 + (grit - 0.5) * 9 + panelTint;
      lum -= waterStain * 24;

      let h = 0.54 + (macro - 0.5) * 0.14 + (mid - 0.5) * 0.08 + (grit - 0.5) * 0.07;
      let rough = 0.885 + (0.5 - macro) * 0.05 + (grit - 0.5) * 0.04 + waterStain * 0.03;

      // 1. 90 cm Formwork Seam Lines (x = 0, half; y = 0, half)
      const distSeamX = Math.min(x % half, half - (x % half));
      const distSeamY = Math.min(y % half, half - (y % half));
      const dSeam = Math.min(distSeamX, distSeamY);
      if (dSeam < seamHalfW * 2.4) {
        const t = clamp01(1 - dSeam / seamHalfW);
        const shoulder = clamp01(1 - Math.abs(dSeam - seamHalfW * 1.35) / (seamHalfW * 0.9));
        lum -= t * 44;
        lum += shoulder * 7; // faint formwork mortar lip highlight
        h -= t * 0.42;
        rough = Math.max(rough, 0.91 + t * 0.04);
      }

      // 2. Tie-Rod Cone Bolt Hole Grid (2×2 holes per 90×90 cm panel at 0.25 & 0.75)
      const bx0 = Math.abs(px - 0.25);
      const bx1 = Math.abs(px - 0.75);
      const by0 = Math.abs(py - 0.25);
      const by1 = Math.abs(py - 0.75);
      const dxHole = Math.min(bx0, bx1) * half;
      const dyHole = Math.min(by0, by1) * half;
      const distHole = Math.hypot(dxHole, dyHole);

      // Subtle rust/water weep streak directly beneath each tie-rod hole
      if (dxHole < boltR * 1.05) {
        const below0 = py > 0.25 && py < 0.44 ? (py - 0.25) / 0.19 : 9;
        const below1 = py > 0.75 && py < 0.94 ? (py - 0.75) / 0.19 : 9;
        const below = Math.min(below0, below1);
        if (below < 1) {
          const wFade = (1 - below) * (1 - dxHole / (boltR * 1.05)) * (0.45 + grit * 0.55);
          lum -= wFade * 15;
          rough = Math.min(0.95, rough + wFade * 0.02);
        }
      }

      if (distHole < boltR * 1.55) {
        if (distHole < boltR) {
          const coneT = 1 - distHole / boltR; // 1 at hole center -> 0 at lip
          const innerCore = clamp01((coneT - 0.45) / 0.55);
          lum -= 24 * coneT + 34 * innerCore;
          h -= 0.46 * coneT;
          rough = Math.max(rough, 0.93);
        } else {
          // Subtle chamfered concrete rim around bolt cone
          const rimT = 1 - (distHole - boltR) / (boltR * 0.55);
          lum += rimT * 8;
          h += rimT * 0.05;
        }
      }

      // Clamp wall roughness strictly within SOP §4 [0.85, 0.95]
      rough = Math.max(0.85, Math.min(0.95, rough));

      // Slight cool-stone mineral tint with warm water stain shift
      const r = clamp255(lum - 1.5 + waterStain * 5);
      const g = clamp255(lum + 0.5 + waterStain * 2);
      const b = clamp255(lum + 3.0 - waterStain * 4);

      const idx = (y * N + x) * 4;
      aImg.data[idx] = r;
      aImg.data[idx + 1] = g;
      aImg.data[idx + 2] = b;
      aImg.data[idx + 3] = 255;

      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = clamp01(h);
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildNormalCanvasFromHeight(heights, N, 2.8);
  return finalizePBRSet(aCan, rCan, nCan, anisotropy);
}

/**
 * 2. Sealed Architectural Concrete Floor (清水模地面)
 * Roughness strictly 0.55–0.70 with troweled polish clouds so window light reflects softly!
 */
function buildConcreteFloorPBR(N = 1024, anisotropy = 4) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  const jointW = Math.max(1.4, N * 0.0020);

  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const macro = fbmTile(u, v, 3, 4);
      const trowel = fbmTile(u + 0.41, v + 0.19, 10, 3);
      const grit = tileNoise(u, v, 84);
      const speck = tileNoise(u, v, 140);

      // Slightly darker concrete family than wall (#6A6E72..#808488)
      let lum = 114 + (macro - 0.5) * 24 + (trowel - 0.5) * 14 + (grit - 0.5) * 8;
      if (speck > 0.88) lum -= 9;

      let h = 0.52 + (trowel - 0.5) * 0.10 + (grit - 0.5) * 0.05;
      // Troweled sheen patches (0.55 smooth sealed concrete -> 0.70 matte mineral zones)
      let rough = 0.625 + (macro - 0.5) * 0.12 + (trowel - 0.5) * 0.06 + (grit - 0.5) * 0.03;

      // Hairline 180 cm expansion control joint along tile border
      const dJoint = Math.min(Math.min(x, N - x), Math.min(y, N - y));
      if (dJoint < jointW * 2.0) {
        const t = clamp01(1 - dJoint / jointW);
        lum -= t * 34;
        h -= t * 0.34;
        rough = Math.max(rough, 0.68);
      }

      rough = Math.max(0.55, Math.min(0.70, rough));

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(lum - 1);
      aImg.data[idx + 1] = clamp255(lum + 0.5);
      aImg.data[idx + 2] = clamp255(lum + 2.5);
      aImg.data[idx + 3] = 255;

      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = clamp01(h);
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildNormalCanvasFromHeight(heights, N, 1.8);
  return finalizePBRSet(aCan, rCan, nCan, anisotropy);
}

/**
 * 3. Architectural Cast Concrete Plinth (512×512)
 */
function buildConcretePlinthPBR(N = 512, anisotropy = 4) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const macro = fbmTile(u, v, 4, 4);
      const fine = tileNoise(u, v, 64);
      const pit = tileNoise(u, v, 112);

      let lum = 132 + (macro - 0.5) * 20 + (fine - 0.5) * 10;
      let h = 0.52 + (macro - 0.5) * 0.12 + (fine - 0.5) * 0.06;
      if (pit < 0.045) {
        lum -= 22;
        h -= 0.28;
      }
      const rough = Math.max(0.78, Math.min(0.90, 0.84 + (0.5 - macro) * 0.08 + (fine - 0.5) * 0.04));

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(lum - 1);
      aImg.data[idx + 1] = clamp255(lum);
      aImg.data[idx + 2] = clamp255(lum + 2);
      aImg.data[idx + 3] = 255;

      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = clamp01(h);
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildNormalCanvasFromHeight(heights, N, 2.0);
  return finalizePBRSet(aCan, rCan, nCan, anisotropy);
}

/**
 * 4. Mineral Limewash / Matte Plaster Wall (used by Oak warm-white, Walnut grey-green, Museum near-black)
 * Roughness strictly 0.86–0.94; never flat solid color.
 */
function buildMineralPlasterWallPBR(N = 1024, { baseRGB, contrast = 16, seamAlpha = 0.0, anisotropy = 4 }) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  const half = N * 0.5;
  const seamW = Math.max(1.2, N * 0.0018);

  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const cloud = fbmTile(u, v, 3, 4);
      const trowel = fbmTile(u * 1.4 + 0.23, v * 0.9 + 0.11, 10, 3);
      const micro = tileNoise(u, v, 96);

      let delta = (cloud - 0.5) * contrast + (trowel - 0.5) * (contrast * 0.55) + (micro - 0.5) * (contrast * 0.35);
      let h = 0.5 + (trowel - 0.5) * 0.14 + (micro - 0.5) * 0.07;
      let rough = 0.90 + (0.5 - cloud) * 0.05 + (micro - 0.5) * 0.03;

      if (seamAlpha > 0) {
        const dSeam = Math.min(x % half, half - (x % half));
        if (dSeam < seamW * 1.8) {
          const t = clamp01(1 - dSeam / seamW) * seamAlpha;
          delta -= t * 14;
          h -= t * 0.24;
          rough = Math.min(0.95, rough + t * 0.03);
        }
      }

      rough = Math.max(0.86, Math.min(0.94, rough));
      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(baseRGB[0] + delta);
      aImg.data[idx + 1] = clamp255(baseRGB[1] + delta);
      aImg.data[idx + 2] = clamp255(baseRGB[2] + delta * 0.95);
      aImg.data[idx + 3] = 255;

      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = clamp01(h);
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildNormalCanvasFromHeight(heights, N, 1.8);
  return finalizePBRSet(aCan, rCan, nCan, anisotropy);
}

/**
 * 5. Long-Axis Architectural Wood Planks (Oak: roughness ~0.60 | Walnut: roughness ~0.55)
 * Grain runs strictly along the horizontal long axis (`u`).
 */
function buildWoodPlankPBR(N = 1024, { baseRGB, darkRGB, roughMin, roughMax, planks = 6, anisotropy = 4 }) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  const plankH = N / planks;
  const seamPx = Math.max(1.2, N * 0.0018);

  for (let y = 0; y < N; y++) {
    const plankIdx = Math.floor(y / plankH);
    const py = (y % plankH) / plankH;
    const distSeamY = Math.min(y % plankH, plankH - (y % plankH));
    const plankShiftU = hash2(plankIdx + 2, 11, 32);
    const plankTint = (hash2(plankIdx + 5, 19, 32) - 0.5) * 0.14;
    const v = y / N;

    for (let x = 0; x < N; x++) {
      const u = x / N;
      const su = (u + plankShiftU) % 1;

      // Longitudinal wood cathedral rings & fine pore fibers along U
      const warp = fbmTile(su, v, 4, 3) * 0.24;
      const ringPhase = (py * 4.2 + warp * 5.8 + Math.sin(su * Math.PI * 2 * 2) * 0.35) * Math.PI * 2;
      const ring = Math.pow(Math.sin(ringPhase) * 0.5 + 0.5, 1.45);
      const fiber = tileNoise(su * 0.5, v * 4.0, 48);
      const pore = tileNoise(su, v * 6.0, 96);

      let mix = clamp01(ring * 0.55 + fiber * 0.32 + (pore < 0.18 ? 0.25 : 0) + plankTint);
      let h = 0.56 - mix * 0.22 - (pore < 0.16 ? 0.12 : 0);
      let rough = roughMin + mix * (roughMax - roughMin);

      // Subtle hairline plank bevel seam
      if (distSeamY < seamPx * 2.0) {
        const t = clamp01(1 - distSeamY / seamPx);
        mix = clamp01(mix + t * 0.55);
        h -= t * 0.40;
        rough = Math.min(0.85, rough + t * 0.18);
      }

      const r = clamp255(baseRGB[0] + (darkRGB[0] - baseRGB[0]) * mix);
      const g = clamp255(baseRGB[1] + (darkRGB[1] - baseRGB[1]) * mix);
      const b = clamp255(baseRGB[2] + (darkRGB[2] - baseRGB[2]) * mix);

      const idx = (y * N + x) * 4;
      aImg.data[idx] = r;
      aImg.data[idx + 1] = g;
      aImg.data[idx + 2] = b;
      aImg.data[idx + 3] = 255;

      const rv = clamp255(clamp01(rough) * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = clamp01(h);
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildNormalCanvasFromHeight(heights, N, 2.2);
  return finalizePBRSet(aCan, rCan, nCan, anisotropy);
}

/**
 * 6. High-Reflective Dark Museum Gallery Floor (roughness strictly ~0.25, range 0.20–0.30)
 */
function buildMuseumFloorPBR(N = 1024, anisotropy = 4) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  const jointW = Math.max(1.2, N * 0.0016);

  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const vein = fbmTile(u, v, 4, 4);
      const sheenCloud = fbmTile(u + 0.37, v + 0.61, 8, 3);
      const micro = tileNoise(u, v, 96);

      let lum = 24 + (vein - 0.5) * 14 + (micro - 0.5) * 4;
      let h = 0.5 + (vein - 0.5) * 0.06 + (micro - 0.5) * 0.03;
      // Centered strictly at 0.25 (0.20..0.30) for crisp dark museum specular reflection
      let rough = 0.25 + (sheenCloud - 0.5) * 0.08 + (micro - 0.5) * 0.025;

      const dJoint = Math.min(Math.min(x, N - x), Math.min(y, N - y));
      if (dJoint < jointW * 1.8) {
        const t = clamp01(1 - dJoint / jointW);
        lum -= t * 8;
        h -= t * 0.18;
        rough = Math.min(0.45, rough + t * 0.15);
      }

      rough = Math.max(0.20, Math.min(0.30, rough));

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(lum - 1);
      aImg.data[idx + 1] = clamp255(lum + 1);
      aImg.data[idx + 2] = clamp255(lum + 3);
      aImg.data[idx + 3] = 255;

      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = clamp01(h);
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildNormalCanvasFromHeight(heights, N, 1.0);
  return finalizePBRSet(aCan, rCan, nCan, anisotropy);
}

/**
 * 7. Architectural Metal Window Frame & Mullions (512×512)
 * SOP §4: metalness 0.90, roughness 0.35 (0.30–0.40 on steel), subtle edge rust patina specks (rougher 0.72–0.84).
 */
function buildWindowMetalPBR(N = 512, anisotropy = 4) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    const v = y / N;
    const edgeV = Math.min(v, 1 - v); // stronger oxidation patina near frame edges/seams
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const edgeU = Math.min(u, 1 - u);
      const edgeBias = clamp01(1 - Math.min(edgeU, edgeV) * 6.5);

      const brushed = tileNoise(u * 0.25, v * 3.0, 48);
      const micro = tileNoise(u, v, 96);
      const rustNoise = fbmTile(u + 0.13, v + 0.59, 8, 4);
      const rustMask = clamp01((rustNoise + edgeBias * 0.28 - 0.64) * 3.4);

      // Base dark architectural rolled steel (#2D3136..#3B4046)
      const steelR = 46 + (brushed - 0.5) * 14 + (micro - 0.5) * 6;
      const steelG = 50 + (brushed - 0.5) * 14 + (micro - 0.5) * 6;
      const steelB = 55 + (brushed - 0.5) * 14 + (micro - 0.5) * 6;

      // Subtle warm oxidized iron-rust patina (#744228)
      const rustR = 118 + (micro - 0.5) * 20;
      const rustG = 66 + (micro - 0.5) * 12;
      const rustB = 42 + (micro - 0.5) * 10;

      const r = clamp255(steelR + (rustR - steelR) * rustMask * 0.72);
      const g = clamp255(steelG + (rustG - steelG) * rustMask * 0.72);
      const b = clamp255(steelB + (rustB - steelB) * rustMask * 0.72);

      // Clean steel centered at roughness 0.35 (0.30..0.40); oxidized rust specks matte (~0.78)
      const rough = clamp01(0.35 + (brushed - 0.5) * 0.08 + (micro - 0.5) * 0.03 + rustMask * 0.42);
      const h = clamp01(0.54 + (brushed - 0.5) * 0.08 - rustMask * 0.22 + (micro - 0.5) * 0.06);

      const idx = (y * N + x) * 4;
      aImg.data[idx] = r;
      aImg.data[idx + 1] = g;
      aImg.data[idx + 2] = b;
      aImg.data[idx + 3] = 255;

      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = h;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildNormalCanvasFromHeight(heights, N, 2.0);
  return finalizePBRSet(aCan, rCan, nCan, anisotropy);
}

export class ShellPBRTextureCache {
  constructor({ isMobile = false, maxAnisotropy = 4 } = {}) {
    this.isMobile = !!isMobile;
    this.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
    this.mainRes = this.isMobile ? 512 : 1024;
    this.subRes = 512;
    this._cache = new Map();
  }

  getWindowMetal() {
    if (!this._cache.has('windowMetal')) {
      this._cache.set('windowMetal', buildWindowMetalPBR(this.subRes, this.anisotropy));
    }
    return this._cache.get('windowMetal');
  }

  getSceneSets(sceneId = 'concrete') {
    const id = ['concrete', 'oak', 'walnut', 'museum'].includes(sceneId) ? sceneId : 'concrete';
    if (this._cache.has(id)) return this._cache.get(id);

    const N = this.mainRes;
    const S = this.subRes;
    const aniso = this.anisotropy;
    let sets;

    if (id === 'oak') {
      const wood = buildWoodPlankPBR(N, {
        baseRGB: [204, 178, 144],
        darkRGB: [148, 118, 84],
        roughMin: 0.54,
        roughMax: 0.66, // centered ~0.60
        planks: 6,
        anisotropy: aniso,
      });
      const wall = buildMineralPlasterWallPBR(N, {
        baseRGB: [232, 226, 217], // warm-white micro-textured plaster
        contrast: 15,
        seamAlpha: 0.0,
        anisotropy: aniso,
      });
      sets = { wall, floor: wood, plinth: wood };
    } else if (id === 'walnut') {
      const wood = buildWoodPlankPBR(N, {
        baseRGB: [88, 62, 44],
        darkRGB: [46, 30, 20],
        roughMin: 0.48,
        roughMax: 0.62,
        planks: 6,
        anisotropy: aniso,
      });
      const wall = buildMineralPlasterWallPBR(N, {
        baseRGB: [88, 99, 92], // dark grey-green plaster (readable under warm low light)
        contrast: 18,
        seamAlpha: 0.18,
        anisotropy: aniso,
      });
      sets = { wall, floor: wood, plinth: wood };
    } else if (id === 'museum') {
      const wall = buildMineralPlasterWallPBR(N, {
        baseRGB: [44, 48, 51], // near-black matte gallery wall with readable micro-plaster grain
        contrast: 16,
        seamAlpha: 0.42,
        anisotropy: aniso,
      });
      const floor = buildMuseumFloorPBR(N, aniso); // roughness ~0.25
      const plinth = buildMineralPlasterWallPBR(S, {
        baseRGB: [48, 53, 57],
        contrast: 14,
        seamAlpha: 0.0,
        anisotropy: aniso,
      });
      sets = { wall, floor, plinth };
    } else {
      // 'concrete' default benchmark
      sets = {
        wall: buildConcreteWallPBR(N, aniso),
        floor: buildConcreteFloorPBR(N, aniso),
        plinth: buildConcretePlinthPBR(S, aniso),
      };
    }

    this._cache.set(id, sets);
    return sets;
  }

  dispose() {
    const disposed = new Set();
    for (const val of this._cache.values()) {
      const list = val.map ? [val] : [val.wall, val.floor, val.plinth];
      for (const s of list) {
        if (!s) continue;
        for (const t of [s.map, s.roughnessMap, s.normalMap]) {
          if (t && !disposed.has(t)) {
            t.dispose();
            disposed.add(t);
          }
        }
      }
    }
    this._cache.clear();
  }
}
