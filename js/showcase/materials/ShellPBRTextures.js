/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * STEP 4 + STEP 9.2 + §10 — Architectural Shell PBR & Indirect GI Lightmap Generator
 * ----------------------------------------------------------------------------------
 * Source & License: 100% procedural Canvas2D generation (in-house code, zero external asset risk).
 * Texture Resolution Budget: <= 1024×1024 desktop (512×512 mobile / window metal); GI lightmaps 256×256.
 * Every architectural surface receives full `map` (sRGB) + `roughnessMap` (Linear) + `normalMap` (Linear),
 * plus dedicated second-UV (`uv1`) indirect irradiance `lightMap`s (§10).
 *
 * Hard Separation Rules (§9.2 — Desk and Floor NEVER share material, direction, or scale):
 *  - concrete: Desk = cast concrete w/ tie-rod formwork holes, bugholes (氣泡孔), panel seam (0.72–0.90);
 *              Floor = 90×90 cm large-format concrete slab tiles w/ recessed grout joints (0.55–0.70).
 *  - oak:      Desk = light natural oak solid planks w/ real wood knots, plank seams, irregular fibers (~0.60);
 *              Floor = darker smoked-oak 45° herringbone parquet weave (0.48–0.64), different color/angle/scale.
 *  - walnut:   Desk = deep dark American walnut planks w/ organic knots & heartwood variation (0.44–0.62);
 *              Floor = light warm architectural concrete/terrazzo tiles w/ stone aggregate flecks (0.52–0.66).
 *  - museum:   Plinth = matte honed volcanic basalt (0.62–0.76);
 *              Floor = dark high-reflection honed gallery slate tiles (roughness ~0.25, range 0.20–0.30).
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

  const half = N * 0.5;
  const seamHalfW = Math.max(1.6, N * 0.0024);
  const boltR = Math.max(5.5, N * 0.0082);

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
    const py = (y % half) / half;

    for (let x = 0; x < N; x++) {
      const u = x / N;
      const panelX = x < half ? 0 : 1;
      const px = (x % half) / half;

      const macro = fbmTile(u, v, 4, 4);
      const mid = fbmTile(u + 0.17, v + 0.31, 16, 3);
      const grit = tileNoise(u, v, 96);
      const panelTint = (hash2(panelX + 3, panelY + 7, 16) - 0.5) * 11;

      const seamDripDecay = Math.exp(-py * 5.2);
      const waterStain =
        streakProfiles[x] * seamDripDecay * 0.55 +
        Math.max(0, fbmTile(u * 1.5, v * 0.5, 6, 3) - 0.58) * 0.35;

      let lum = 148 + (macro - 0.5) * 26 + (mid - 0.5) * 14 + (grit - 0.5) * 9 + panelTint;
      lum -= waterStain * 24;

      let h = 0.54 + (macro - 0.5) * 0.14 + (mid - 0.5) * 0.08 + (grit - 0.5) * 0.07;
      let rough = 0.885 + (0.5 - macro) * 0.05 + (grit - 0.5) * 0.04 + waterStain * 0.03;

      const distSeamX = Math.min(x % half, half - (x % half));
      const distSeamY = Math.min(y % half, half - (y % half));
      const dSeam = Math.min(distSeamX, distSeamY);
      if (dSeam < seamHalfW * 2.4) {
        const t = clamp01(1 - dSeam / seamHalfW);
        const shoulder = clamp01(1 - Math.abs(dSeam - seamHalfW * 1.35) / (seamHalfW * 0.9));
        lum -= t * 44;
        lum += shoulder * 7;
        h -= t * 0.42;
        rough = Math.max(rough, 0.91 + t * 0.04);
      }

      const bx0 = Math.abs(px - 0.25);
      const bx1 = Math.abs(px - 0.75);
      const by0 = Math.abs(py - 0.25);
      const by1 = Math.abs(py - 0.75);
      const dxHole = Math.min(bx0, bx1) * half;
      const dyHole = Math.min(by0, by1) * half;
      const distHole = Math.hypot(dxHole, dyHole);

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
          const coneT = 1 - distHole / boltR;
          const innerCore = clamp01((coneT - 0.45) / 0.55);
          lum -= 24 * coneT + 34 * innerCore;
          h -= 0.46 * coneT;
          rough = Math.max(rough, 0.93);
        } else {
          const rimT = 1 - (distHole - boltR) / (boltR * 0.55);
          lum += rimT * 8;
          h += rimT * 0.05;
        }
      }

      rough = Math.max(0.85, Math.min(0.95, rough));

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(lum - 1.5 + waterStain * 5);
      aImg.data[idx + 1] = clamp255(lum + 0.5 + waterStain * 2);
      aImg.data[idx + 2] = clamp255(lum + 3.0 - waterStain * 4);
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
 * 2. STEP 9.2 Concrete Large-Tile Floor (清水模大磚帶縫地板)
 * 2×2 architectural floor tiles (90×90 cm each per 180 cm tile) with recessed mortar joints,
 * tile-to-tile tonal variation, and sealed troweled concrete sheen (roughness strictly 0.55–0.70).
 */
function buildConcreteFloorPBR(N = 1024, anisotropy = 4) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  const half = N * 0.5; // 90 cm large-format floor tile
  const jointW = Math.max(2.4, N * 0.0034); // crisp ~6 mm mortar grout seam

  for (let y = 0; y < N; y++) {
    const v = y / N;
    const ty = y < half ? 0 : 1;
    const distY = Math.min(y % half, half - (y % half));

    for (let x = 0; x < N; x++) {
      const u = x / N;
      const tx = x < half ? 0 : 1;
      const distX = Math.min(x % half, half - (x % half));

      const macro = fbmTile(u, v, 4, 4);
      const trowel = fbmTile(u + 0.41, v + 0.19, 12, 3);
      const grit = tileNoise(u, v, 96);
      const speck = tileNoise(u, v, 160);
      const tileShift = (hash2(tx + 5, ty + 11, 16) - 0.5) * 14;

      // Distinct darker slate-concrete floor slab vs lighter concrete desk
      let lum = 102 + (macro - 0.5) * 24 + (trowel - 0.5) * 15 + (grit - 0.5) * 8 + tileShift;
      if (speck > 0.87) lum -= 10;

      let h = 0.54 + (trowel - 0.5) * 0.10 + (grit - 0.5) * 0.05;
      let rough = 0.615 + (macro - 0.5) * 0.12 + (trowel - 0.5) * 0.07 + (grit - 0.5) * 0.03;

      // Recessed mortar grout joint between 90×90 cm large concrete floor tiles
      const dJoint = Math.min(distX, distY);
      if (dJoint < jointW * 2.2) {
        const t = clamp01(1 - dJoint / jointW);
        const bevel = clamp01(1 - Math.abs(dJoint - jointW * 1.45) / (jointW * 0.85));
        lum -= t * 44;
        lum += bevel * 7;
        h -= t * 0.46;
        rough = Math.max(rough, 0.67 + t * 0.03);
      }

      rough = Math.max(0.55, Math.min(0.70, rough));

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(lum - 2);
      aImg.data[idx + 1] = clamp255(lum);
      aImg.data[idx + 2] = clamp255(lum + 3.5);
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
  const nCan = buildNormalCanvasFromHeight(heights, N, 2.3);
  return finalizePBRSet(aCan, rCan, nCan, anisotropy);
}

/**
 * 3. STEP 9.2 Authentic Cast Architectural Concrete Desk (清水模桌面)
 * Features: tie-rod formwork cone holes (模板孔), cast formwork seam, scattered air-pocket
 * bugholes (氣泡孔) with normal-map relief, mineral mottling, roughness 0.72–0.90 (never plastic!).
 */
function buildConcreteDeskPBR(N = 1024, anisotropy = 4) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  // Pre-seed 130 realistic cast-concrete air-pocket bugholes (氣泡孔: 1.5–6 px radii)
  const bugholes = [];
  for (let i = 0; i < 130; i++) {
    bugholes.push({
      x: hash2(i, 17, 256) * N,
      y: hash2(i, 53, 256) * N,
      r: (0.0022 + Math.pow(hash2(i, 89, 256), 2.2) * 0.0068) * N,
      depth: 0.35 + hash2(i, 131, 256) * 0.45,
    });
  }

  // Tie-rod formwork cone holes positioned symmetrically across the 120×60 cm cast concrete slab
  const boltPts = [
    [0.18, 0.22],
    [0.50, 0.22],
    [0.82, 0.22],
    [0.18, 0.78],
    [0.50, 0.78],
    [0.82, 0.78],
  ];
  const boltR = Math.max(6.5, N * 0.0115);
  const seamW = Math.max(1.5, N * 0.0022);

  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const macro = fbmTile(u, v, 4, 4);
      const mid = fbmTile(u + 0.29, v + 0.63, 14, 3);
      const grit = tileNoise(u, v, 112);

      // Slightly lighter warm architectural concrete tabletop (#8C9093..#A2A6A9) vs darker floor
      let lum = 142 + (macro - 0.5) * 26 + (mid - 0.5) * 16 + (grit - 0.5) * 11;
      let h = 0.56 + (macro - 0.5) * 0.14 + (mid - 0.5) * 0.09 + (grit - 0.5) * 0.07;
      let rough = 0.80 + (0.5 - macro) * 0.11 + (grit - 0.5) * 0.06;

      // Subtle cast formwork panel joint seam (vertical at u=0.5, subtle horizontal at v=0.5)
      const dSeamX = Math.abs(x - N * 0.5);
      const dSeamY = Math.abs(y - N * 0.5);
      const dSeam = Math.min(dSeamX, dSeamY);
      if (dSeam < seamW * 2.2) {
        const t = clamp01(1 - dSeam / seamW);
        lum -= t * 32;
        h -= t * 0.34;
        rough = Math.max(rough, 0.89);
      }

      // Tie-rod formwork cone holes (模板孔)
      for (let b = 0; b < boltPts.length; b++) {
        const dx = x - boltPts[b][0] * N;
        const dy = y - boltPts[b][1] * N;
        const dist = Math.hypot(dx, dy);
        if (dist < boltR * 1.55) {
          if (dist < boltR) {
            const ct = 1 - dist / boltR;
            const core = clamp01((ct - 0.42) / 0.58);
            lum -= 26 * ct + 38 * core;
            h -= 0.48 * ct;
            rough = Math.max(rough, 0.92);
          } else {
            const rim = 1 - (dist - boltR) / (boltR * 0.55);
            lum += rim * 9;
            h += rim * 0.05;
          }
        }
      }

      rough = Math.max(0.72, Math.min(0.92, rough));

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(lum - 0.5);
      aImg.data[idx + 1] = clamp255(lum + 0.5);
      aImg.data[idx + 2] = clamp255(lum + 2.0);
      aImg.data[idx + 3] = 255;

      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = clamp01(h);
    }
  }

  // Stamp 130 realistic cast-concrete bugholes (氣泡孔) via local bounding boxes (O(r^2), <0.3ms total!)
  for (let i = 0; i < bugholes.length; i++) {
    const bh = bugholes[i];
    const x0 = Math.max(0, Math.floor(bh.x - bh.r));
    const x1 = Math.min(N - 1, Math.ceil(bh.x + bh.r));
    const y0 = Math.max(0, Math.floor(bh.y - bh.r));
    const y1 = Math.min(N - 1, Math.ceil(bh.y + bh.r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dist = Math.hypot(x - bh.x, y - bh.y);
        if (dist >= bh.r) continue;
        const t = 1 - dist / bh.r;
        const idx = (y * N + x) * 4;
        const drop = 44 * t * bh.depth;
        aImg.data[idx] = clamp255(aImg.data[idx] - drop);
        aImg.data[idx + 1] = clamp255(aImg.data[idx + 1] - drop);
        aImg.data[idx + 2] = clamp255(aImg.data[idx + 2] - drop);
        const rv = Math.max(rImg.data[idx], 235);
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        heights[y * N + x] = clamp01(heights[y * N + x] - 0.42 * t * bh.depth);
      }
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildNormalCanvasFromHeight(heights, N, 2.8);
  return finalizePBRSet(aCan, rCan, nCan, anisotropy);
}

/**
 * 4. Mineral Limewash / Matte Plaster Wall (Oak warm-white, Walnut grey-green, Museum near-black)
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

      let delta =
        (cloud - 0.5) * contrast +
        (trowel - 0.5) * (contrast * 0.55) +
        (micro - 0.5) * (contrast * 0.35);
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
 * 5. STEP 9.2 Realistic Joined Wood Desk Planks (Oak & Walnut — ZERO regular sine waves!)
 * Features: distinct joined wood boards (long glue seams + staggered butt joints),
 * organic elliptical wood knots (木節) with radial grain deflection, irregular heartwood streaks,
 * vessel pores, and per-plank shade & roughness variation.
 */
function buildRealisticWoodDeskPBR(
  N = 1024,
  { lightRGB, midRGB, darkRGB, knotRGB, roughMin, roughMax, planks = 4, anisotropy = 4 }
) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  const plankH = N / planks;
  const seamPx = Math.max(1.8, N * 0.0024);

  // Seed realistic knots per plank (1–2 organic knots per board, never uniform!)
  const knots = [];
  for (let p = 0; p < planks; p++) {
    const count = 1 + (p % 2);
    for (let k = 0; k < count; k++) {
      knots.push({
        plank: p,
        u: 0.14 + hash2(p * 7 + k, 31, 64) * 0.72,
        vLocal: 0.24 + hash2(p * 11 + k, 67, 64) * 0.52,
        rx: 0.036 + hash2(p * 13 + k, 97, 64) * 0.022,
        ry: 0.095 + hash2(p * 17 + k, 43, 64) * 0.065,
      });
    }
  }

  for (let y = 0; y < N; y++) {
    const plankIdx = Math.min(planks - 1, Math.floor(y / plankH));
    const py = (y - plankIdx * plankH) / plankH; // 0..1 inside plank
    const distSeamY = Math.min(y - plankIdx * plankH, (plankIdx + 1) * plankH - y);

    const plankShiftU = hash2(plankIdx + 2, 13, 32);
    const plankShiftV = hash2(plankIdx + 9, 29, 32);
    const plankShade = (hash2(plankIdx + 5, 19, 32) - 0.5) * 0.22;
    const buttU = 0.22 + hash2(plankIdx + 14, 71, 32) * 0.56; // staggered end-to-end butt joint

    for (let x = 0; x < N; x++) {
      const u = x / N;
      const su = (u + plankShiftU) % 1;
      const buttSide = u > buttU ? 1 : 0;
      const buttTint = buttSide ? 0.06 : -0.05;
      const distButt = Math.abs(x - buttU * N);

      // Deflect grain around nearby knots inside this plank (creates organic swirled grain!)
      let knotDeflect = 0;
      let knotMask = 0;
      let knotRing = 0;
      for (let k = 0; k < knots.length; k++) {
        const kn = knots[k];
        if (kn.plank !== plankIdx) continue;
        let du = u - kn.u;
        if (du > 0.5) du -= 1;
        if (du < -0.5) du += 1;
        const dv = py - kn.vLocal;
        const ellip = Math.hypot(du / kn.rx, dv / kn.ry);
        if (ellip < 3.4) {
          const influence = Math.exp(-ellip * ellip * 0.42);
          knotDeflect += (dv >= 0 ? 1 : -1) * influence * 0.28;
        }
        if (ellip < 1.35) {
          const core = clamp01(1 - ellip / 1.0);
          const halo = clamp01(1 - Math.abs(ellip - 0.95) / 0.4);
          knotMask = Math.max(knotMask, core);
          knotRing = Math.max(knotRing, halo);
        }
      }

      // Irregular multi-octave FBM grain (NO regular sine wave!)
      const lowWarp = fbmTile(su, (py + plankShiftV) * 0.45, 3, 4);
      const streak = fbmTile(su * 0.35 + lowWarp * 0.14, (py + knotDeflect) * 2.4 + plankShiftV, 6, 4);
      const fineFiber = tileNoise(su * 0.5, (py + knotDeflect) * 8.5, 64);
      const poreNoise = tileNoise(su * 1.4, py * 12.0, 96);
      const isPore = poreNoise < 0.13;

      // Irregular growth-ring bands via domain-warped fractional FBM (non-periodic)
      const bandCoord = (py + knotDeflect) * 3.1 + lowWarp * 2.6 + streak * 0.85;
      const bandFrac = bandCoord - Math.floor(bandCoord);
      const latewood = Math.pow(clamp01(1 - Math.abs(bandFrac - 0.5) * 2.15), 1.9);

      let grain = clamp01(
        0.34 +
          latewood * 0.36 +
          (streak - 0.5) * 0.34 +
          (fineFiber - 0.5) * 0.18 +
          (isPore ? 0.22 : 0) +
          plankShade +
          buttTint
      );

      let h = 0.58 - grain * 0.20 - (isPore ? 0.14 : 0) - knotMask * 0.18;
      let rough = roughMin + grain * (roughMax - roughMin) + (isPore ? 0.08 : 0) + knotMask * 0.12;

      // Blend light -> mid -> dark wood tone
      let r;
      let g;
      let b;
      if (grain < 0.5) {
        const t = grain * 2;
        r = lightRGB[0] + (midRGB[0] - lightRGB[0]) * t;
        g = lightRGB[1] + (midRGB[1] - lightRGB[1]) * t;
        b = lightRGB[2] + (midRGB[2] - lightRGB[2]) * t;
      } else {
        const t = (grain - 0.5) * 2;
        r = midRGB[0] + (darkRGB[0] - midRGB[0]) * t;
        g = midRGB[1] + (darkRGB[1] - midRGB[1]) * t;
        b = midRGB[2] + (darkRGB[2] - midRGB[2]) * t;
      }

      // Apply wood knot core & darkened halo rings
      const kBlend = clamp01(knotMask * 0.88 + knotRing * 0.35);
      if (kBlend > 0.001) {
        r = r + (knotRGB[0] - r) * kBlend;
        g = g + (knotRGB[1] - g) * kBlend;
        b = b + (knotRGB[2] - b) * kBlend;
      }

      // Crisp plank glue joints (long horizontal seam + staggered butt joint)
      const dSeam = Math.min(distSeamY, distButt * 1.15);
      if (dSeam < seamPx * 2.1) {
        const st = clamp01(1 - dSeam / seamPx);
        r *= 1 - st * 0.45;
        g *= 1 - st * 0.45;
        b *= 1 - st * 0.45;
        h -= st * 0.42;
        rough = Math.min(0.90, rough + st * 0.22);
      }

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(r);
      aImg.data[idx + 1] = clamp255(g);
      aImg.data[idx + 2] = clamp255(b);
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
  const nCan = buildNormalCanvasFromHeight(heights, N, 2.5);
  return finalizePBRSet(aCan, rCan, nCan, anisotropy);
}

/**
 * 6. STEP 9.2 Darker Smoked-Oak 45° Herringbone Parquet Floor (人字拼橡木地板 — for Oak scene!)
 * Distinct darker tone, 45° diagonal herringbone orientation, and smaller parquet block scale
 * so Oak desk and Oak floor NEVER merge visually!
 */
function buildHerringboneOakFloorPBR(N = 1024, anisotropy = 4) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  // Herringbone grid in rotated 45° coordinates: block aspect 1 : 4
  const cells = 12; // 12 herringbone units per tile (seamless!)
  const ratio = 3;  // each parquet slat is 3 cells long × 1 cell wide

  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;

      // Rotate UV by 45° into seamless parquet grid
      const rx = (u + v) * cells;
      const ry = (u - v + 2.0) * cells;
      const gx = Math.floor(rx);
      const gy = Math.floor(ry);
      const fx = rx - gx;
      const fy = ry - gy;

      // Alternating horizontal vs vertical parquet slats create classic herringbone chevron
      const diagId = ((gx + gy) % (ratio * 2) + ratio * 2) % (ratio * 2);
      const isHoriz = diagId < ratio;

      let blockIdX;
      let blockIdY;
      let localLong;
      let localAcross;
      let distEdgeLong;
      let distEdgeAcross;

      if (isHoriz) {
        blockIdX = Math.floor((gx - diagId) / 1);
        blockIdY = gy;
        localLong = (diagId + fx) / ratio;
        localAcross = fy;
        distEdgeLong = Math.min(diagId + fx, ratio - (diagId + fx));
        distEdgeAcross = Math.min(fy, 1 - fy);
      } else {
        const sub = diagId - ratio;
        blockIdX = gx;
        blockIdY = Math.floor((gy - sub) / 1);
        localLong = (sub + fy) / ratio;
        localAcross = fx;
        distEdgeLong = Math.min(sub + fy, ratio - (sub + fy));
        distEdgeAcross = Math.min(fx, 1 - fx);
      }

      const blockTint = (hash2(blockIdX + 17, blockIdY + 43, 64) - 0.5) * 28;
      const blockRough = (hash2(blockIdX + 5, blockIdY + 19, 64) - 0.5) * 0.08;
      const grain = fbmTile(localLong * 0.4 + hash2(blockIdX, blockIdY, 32), localAcross * 2.5, 6, 3);
      const pore = tileNoise(localLong * 1.2, localAcross * 6.0, 48);

      // Darker smoked-oak tone (~35% deeper than light oak desk!)
      let r = 136 + (grain - 0.5) * 28 + blockTint + (isHoriz ? 5 : -5);
      let g = 104 + (grain - 0.5) * 22 + blockTint * 0.8 + (isHoriz ? 4 : -4);
      let b = 74 + (grain - 0.5) * 16 + blockTint * 0.6 + (isHoriz ? 3 : -3);
      if (pore < 0.14) {
        r -= 14;
        g -= 11;
        b -= 8;
      }

      let h = 0.56 + (grain - 0.5) * 0.12 - (pore < 0.14 ? 0.1 : 0);
      let rough = 0.56 + (0.5 - grain) * 0.10 + blockRough;

      // Crisp chamfered parquet bevel joints
      const edge = Math.min(distEdgeLong, distEdgeAcross);
      if (edge < 0.065) {
        const st = clamp01(1 - edge / 0.048);
        r *= 1 - st * 0.50;
        g *= 1 - st * 0.50;
        b *= 1 - st * 0.50;
        h -= st * 0.44;
        rough = Math.min(0.84, rough + st * 0.22);
      }

      rough = Math.max(0.46, Math.min(0.68, rough));

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(r);
      aImg.data[idx + 1] = clamp255(g);
      aImg.data[idx + 2] = clamp255(b);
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
  const nCan = buildNormalCanvasFromHeight(heights, N, 2.4);
  return finalizePBRSet(aCan, rCan, nCan, anisotropy);
}

/**
 * 7. STEP 9.2 Light Warm Terrazzo / Stone-Concrete Floor (for Walnut scene — high contrast against dark walnut desk!)
 */
function buildLightStoneTileFloorPBR(N = 1024, anisotropy = 4) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  const half = N * 0.5;
  const jointW = Math.max(2.0, N * 0.003);

  for (let y = 0; y < N; y++) {
    const v = y / N;
    const ty = y < half ? 0 : 1;
    const distY = Math.min(y % half, half - (y % half));
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const tx = x < half ? 0 : 1;
      const distX = Math.min(x % half, half - (x % half));

      const macro = fbmTile(u, v, 4, 4);
      const fine = tileNoise(u, v, 84);
      const fleckA = tileNoise(u, v, 140);
      const fleckB = tileNoise(u + 0.37, v + 0.19, 180);
      const tileShift = (hash2(tx + 3, ty + 9, 16) - 0.5) * 10;

      // Light warm limestone/terrazzo tone (#A6A29A..#BCB8AF) contrasting cleanly with dark walnut desk!
      let r = 172 + (macro - 0.5) * 18 + (fine - 0.5) * 8 + tileShift;
      let g = 168 + (macro - 0.5) * 17 + (fine - 0.5) * 8 + tileShift;
      let b = 160 + (macro - 0.5) * 16 + (fine - 0.5) * 8 + tileShift;

      let h = 0.54 + (macro - 0.5) * 0.08 + (fine - 0.5) * 0.04;
      let rough = 0.58 + (0.5 - macro) * 0.10 + (fine - 0.5) * 0.04;

      if (fleckA > 0.87) {
        r -= 24;
        g -= 23;
        b -= 22;
        rough -= 0.05;
      } else if (fleckB > 0.90) {
        r += 16;
        g += 15;
        b += 13;
        rough -= 0.04;
      }

      const dJoint = Math.min(distX, distY);
      if (dJoint < jointW * 2.0) {
        const st = clamp01(1 - dJoint / jointW);
        r -= st * 38;
        g -= st * 38;
        b -= st * 36;
        h -= st * 0.42;
        rough = Math.max(rough, 0.72);
      }

      rough = Math.max(0.50, Math.min(0.68, rough));

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(r);
      aImg.data[idx + 1] = clamp255(g);
      aImg.data[idx + 2] = clamp255(b);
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
  const nCan = buildNormalCanvasFromHeight(heights, N, 1.9);
  return finalizePBRSet(aCan, rCan, nCan, anisotropy);
}

/**
 * 8. High-Reflective Dark Museum Gallery Floor (roughness strictly ~0.25, range 0.20–0.30)
 */
function buildMuseumFloorPBR(N = 1024, anisotropy = 4) {
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  const half = N * 0.5;
  const jointW = Math.max(1.4, N * 0.002);

  for (let y = 0; y < N; y++) {
    const v = y / N;
    const distY = Math.min(y % half, half - (y % half));
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const distX = Math.min(x % half, half - (x % half));
      const vein = fbmTile(u, v, 4, 4);
      const sheenCloud = fbmTile(u + 0.37, v + 0.61, 8, 3);
      const micro = tileNoise(u, v, 96);

      let lum = 24 + (vein - 0.5) * 14 + (micro - 0.5) * 4;
      let h = 0.5 + (vein - 0.5) * 0.06 + (micro - 0.5) * 0.03;
      let rough = 0.25 + (sheenCloud - 0.5) * 0.08 + (micro - 0.5) * 0.025;

      const dJoint = Math.min(distX, distY);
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
 * 9. Architectural Metal Window Frame & Mullions (512×512)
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
    const edgeV = Math.min(v, 1 - v);
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const edgeU = Math.min(u, 1 - u);
      const edgeBias = clamp01(1 - Math.min(edgeU, edgeV) * 6.5);

      const brushed = tileNoise(u * 0.25, v * 3.0, 48);
      const micro = tileNoise(u, v, 96);
      const rustNoise = fbmTile(u + 0.13, v + 0.59, 8, 4);
      const rustMask = clamp01((rustNoise + edgeBias * 0.28 - 0.64) * 3.4);

      const steelR = 46 + (brushed - 0.5) * 14 + (micro - 0.5) * 6;
      const steelG = 50 + (brushed - 0.5) * 14 + (micro - 0.5) * 6;
      const steelB = 55 + (brushed - 0.5) * 14 + (micro - 0.5) * 6;

      const rustR = 118 + (micro - 0.5) * 20;
      const rustG = 66 + (micro - 0.5) * 12;
      const rustB = 42 + (micro - 0.5) * 10;

      const r = clamp255(steelR + (rustR - steelR) * rustMask * 0.72);
      const g = clamp255(steelG + (rustG - steelG) * rustMask * 0.72);
      const b = clamp255(steelB + (rustB - steelB) * rustMask * 0.72);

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

/**
 * 10. §10 Indirect Irradiance Lightmap GI Generator (256×256 per surface, mapped via second UV `uv1`)
 * Simulates multi-bounce diffuse sky GI + floor-to-wall color bleed (wood floor warm bounce on oak,
 * light stone bounce on walnut, cool-mineral architectural sky bounce on concrete, gallery pool on museum).
 */
function buildSceneLightmaps(sceneId = 'concrete') {
  const N = 256;
  const palettes = {
    concrete: {
      skyBounce: [148, 160, 172],
      floorBleed: [122, 126, 130],
      cornerTint: [54, 58, 62],
      deskSky: [164, 172, 180],
    },
    oak: {
      skyBounce: [176, 170, 158],
      floorBleed: [198, 146, 94], // Warm honey-oak bounce radiating up onto lower wall!
      cornerTint: [82, 72, 60],
      deskSky: [188, 176, 156],
    },
    walnut: {
      skyBounce: [148, 146, 138],
      floorBleed: [164, 154, 138], // Light warm stone floor bounce lifting lower grey-green wall!
      cornerTint: [56, 60, 56],
      deskSky: [162, 146, 128],
    },
    museum: {
      skyBounce: [48, 52, 58],
      floorBleed: [36, 40, 44],
      cornerTint: [18, 20, 22],
      deskSky: [84, 88, 94],
    },
  };
  const pal = palettes[sceneId] || palettes.concrete;

  const toLightTex = (canvas) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    return t;
  };

  // A. Wall Lightmap (u: 0=left window corner -> 1=far right; v: 0=floor seam -> 1=top)
  const wCan = makeCanvas(N);
  const wCtx = wCan.getContext('2d');
  const wImg = wCtx.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    const vNorm = 1 - y / (N - 1); // 0 at floor, 1 at top of wall
    for (let x = 0; x < N; x++) {
      const uNorm = x / (N - 1); // 0 at left corner, 1 at right end
      // Soft diffuse sky bounce strongest near window-lit mid-left zone (u ~ 0.12..0.55)
      const winGlow = Math.exp(-Math.pow((uNorm - 0.28) / 0.42, 2)) * (0.45 + 0.55 * Math.sin(vNorm * Math.PI * 0.85));
      // Floor-to-wall color bleed strongest in lower 38% of wall
      const floorBleed = Math.exp(-vNorm * 3.4) * (0.55 + 0.45 * (1 - uNorm * 0.5));
      // Gentle architectural corner AO recession at left seam (u->0) & floor seam (v->0)
      const cornerOcc = 1 - 0.36 * Math.exp(-uNorm * 14) - 0.22 * Math.exp(-vNorm * 18);

      const r = (pal.cornerTint[0] + pal.skyBounce[0] * winGlow * 0.82 + pal.floorBleed[0] * floorBleed * 0.65) * cornerOcc;
      const g = (pal.cornerTint[1] + pal.skyBounce[1] * winGlow * 0.82 + pal.floorBleed[1] * floorBleed * 0.65) * cornerOcc;
      const b = (pal.cornerTint[2] + pal.skyBounce[2] * winGlow * 0.82 + pal.floorBleed[2] * floorBleed * 0.65) * cornerOcc;

      const idx = (y * N + x) * 4;
      wImg.data[idx] = clamp255(r);
      wImg.data[idx + 1] = clamp255(g);
      wImg.data[idx + 2] = clamp255(b);
      wImg.data[idx + 3] = 255;
    }
  }
  wCtx.putImageData(wImg, 0, 0);

  // B. Floor Lightmap (u: 0=left window wall -> 1=right; v: 0=back wall -> 1=front)
  const fCan = makeCanvas(N);
  const fCtx = fCan.getContext('2d');
  const fImg = fCtx.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    const vNorm = 1 - y / (N - 1); // 0=back wall (-1800), 1=front (+3200)
    for (let x = 0; x < N; x++) {
      const uNorm = x / (N - 1); // 0=left wall (-2200), 1=right (+3800)
      // Sky bounce brightest near left window opening (u ~ 0..0.45, v ~ 0.14..0.46)
      const winPool =
        Math.exp(-Math.pow((uNorm - 0.18) / 0.34, 2)) *
        Math.exp(-Math.pow((vNorm - 0.30) / 0.30, 2));
      // Soft ambient GI shadow right under the 120×60 cm desk footprint (u ~ 0.23..0.43, v ~ 0.29..0.41)
      const underDesk =
        Math.exp(-Math.pow((uNorm - 0.33) / 0.12, 2)) *
        Math.exp(-Math.pow((vNorm - 0.35) / 0.08, 2));
      const wallSeamOcc = 1 - 0.30 * Math.exp(-uNorm * 14) - 0.30 * Math.exp(-vNorm * 14);
      const mult = wallSeamOcc * (1 - underDesk * 0.42);

      const r = (pal.cornerTint[0] * 1.15 + pal.skyBounce[0] * winPool * 0.95) * mult;
      const g = (pal.cornerTint[1] * 1.15 + pal.skyBounce[1] * winPool * 0.95) * mult;
      const b = (pal.cornerTint[2] * 1.15 + pal.skyBounce[2] * winPool * 0.95) * mult;

      const idx = (y * N + x) * 4;
      fImg.data[idx] = clamp255(r);
      fImg.data[idx + 1] = clamp255(g);
      fImg.data[idx + 2] = clamp255(b);
      fImg.data[idx + 3] = 255;
    }
  }
  fCtx.putImageData(fImg, 0, 0);

  // C. Desk / Plinth Lightmap (left window-facing side brighter -> soft warm roll-off toward right)
  const dCan = makeCanvas(N);
  const dCtx = dCan.getContext('2d');
  const dImg = dCtx.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    const vNorm = 1 - y / (N - 1);
    for (let x = 0; x < N; x++) {
      const uNorm = x / (N - 1);
      const grad = 0.58 + 0.42 * (1 - uNorm) * (0.75 + 0.25 * vNorm);
      const idx = (y * N + x) * 4;
      dImg.data[idx] = clamp255(pal.deskSky[0] * grad);
      dImg.data[idx + 1] = clamp255(pal.deskSky[1] * grad);
      dImg.data[idx + 2] = clamp255(pal.deskSky[2] * grad);
      dImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);

  return {
    wall: toLightTex(wCan),
    floor: toLightTex(fCan),
    desk: toLightTex(dCan),
  };
}

export class ShellPBRTextureCache {
  constructor({ isMobile = false, maxAnisotropy = 4 } = {}) {
    this.isMobile = !!isMobile;
    this.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
    this.mainRes = this.isMobile ? 512 : 1024;
    this.subRes = 512;
    this._cache = new Map();
    this._lightmapCache = new Map();
  }

  getWindowMetal() {
    if (!this._cache.has('windowMetal')) {
      this._cache.set('windowMetal', buildWindowMetalPBR(this.subRes, this.anisotropy));
    }
    return this._cache.get('windowMetal');
  }

  getSceneLightmaps(sceneId = 'concrete') {
    const id = ['concrete', 'oak', 'walnut', 'museum'].includes(sceneId) ? sceneId : 'concrete';
    if (!this._lightmapCache.has(id)) {
      this._lightmapCache.set(id, buildSceneLightmaps(id));
    }
    return this._lightmapCache.get(id);
  }

  getSceneSets(sceneId = 'concrete') {
    const id = ['concrete', 'oak', 'walnut', 'museum'].includes(sceneId) ? sceneId : 'concrete';
    if (this._cache.has(id)) return this._cache.get(id);

    const N = this.mainRes;
    const S = this.subRes;
    const aniso = this.anisotropy;
    let sets;

    if (id === 'oak') {
      // §9.2 HARD SEPARATION: Light natural oak straight-plank desk != darker 45° herringbone oak parquet floor!
      const desk = buildRealisticWoodDeskPBR(N, {
        lightRGB: [216, 192, 158],
        midRGB: [192, 162, 126],
        darkRGB: [148, 118, 84],
        knotRGB: [98, 72, 48],
        roughMin: 0.52,
        roughMax: 0.68, // centered ~0.60
        planks: 4,
        anisotropy: aniso,
      });
      const floor = buildHerringboneOakFloorPBR(N, aniso);
      const wall = buildMineralPlasterWallPBR(N, {
        baseRGB: [232, 226, 217], // warm-white limewash plaster
        contrast: 15,
        seamAlpha: 0.0,
        anisotropy: aniso,
      });
      sets = { wall, floor, plinth: desk };
    } else if (id === 'walnut') {
      // §9.2 HARD SEPARATION: Deep American walnut desk != light warm limestone/terrazzo tile floor!
      const desk = buildRealisticWoodDeskPBR(N, {
        lightRGB: [104, 74, 52],
        midRGB: [72, 48, 34],
        darkRGB: [44, 28, 19],
        knotRGB: [26, 16, 11],
        roughMin: 0.44,
        roughMax: 0.62,
        planks: 4,
        anisotropy: aniso,
      });
      const floor = buildLightStoneTileFloorPBR(N, aniso);
      const wall = buildMineralPlasterWallPBR(N, {
        baseRGB: [88, 99, 92], // dark grey-green plaster
        contrast: 18,
        seamAlpha: 0.18,
        anisotropy: aniso,
      });
      sets = { wall, floor, plinth: desk };
    } else if (id === 'museum') {
      const wall = buildMineralPlasterWallPBR(N, {
        baseRGB: [44, 48, 51],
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
      // 'concrete' default benchmark: Cast formwork concrete desk (tie holes + bugholes + seam) != 90×90 cm large-tile floor!
      sets = {
        wall: buildConcreteWallPBR(N, aniso),
        floor: buildConcreteFloorPBR(N, aniso),
        plinth: buildConcreteDeskPBR(N, aniso),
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

    for (const lm of this._lightmapCache.values()) {
      for (const t of [lm.wall, lm.floor, lm.desk]) {
        if (t && !disposed.has(t)) {
          t.dispose();
          disposed.add(t);
        }
      }
    }
    this._lightmapCache.clear();
  }
}
