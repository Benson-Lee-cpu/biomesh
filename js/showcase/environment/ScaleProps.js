/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * STEP 5 — Calibrated Architectural Scale Reference Props (`ScaleProps.js`)
 * -------------------------------------------------------------------------
 * 1 Three.js unit = 1 physical millimeter. Specimen base = y: 0, Floor = y: -720 (-72 cm).
 * All props stay in midground/background, never occlude the Bio Mesh column, carry lower
 * saturation than the hero plant, use full PBR maps (map + roughnessMap + normalMap),
 * and include calibrated fake Contact AO patches (opacity strictly 0.35–0.55).
 *
 * Exact SOP §5 + §9.4 Dimensions:
 *  1. Desk (concrete/oak/walnut): 120×60×3 cm tabletop (top at y=0), 4 cylindrical legs r=2 cm, total H=72 cm
 *     (museum mode hides ALL domestic props and uses RoomShell's monolithic gallery plinth + spotlight cone)
 *  2. Book Stack: 3 offset books ~24×17×3 cm, low-saturation matte linen covers + understated title (no fake publisher)
 *  3. Ceramic Mug: H=9 cm, mouth Ø=8 cm, matte stoneware roughness ~0.80
 *  4. Framed Botanical Herbarium Plate: enlarged 62×84 cm thin black frame on back wall right (§9.4)
 *  5. Solid 3D Potted Houseplant on Window Sill: terracotta pot + soil + 16 3D V-folded PBR leaves (§9.4)
 *  6. Metal Long-Spout Watering Can: brushed pewter/dark-bronze gooseneck can on tabletop right side
 *  7. Under-Desk Woven Bouclé Rug: 190×140×0.8 cm with border bands & edge fringe (§9.4)
 *  8. Minimalist Wood & Woven-Cane Side Chair: seat H=45 cm, backrest H=78 cm beside desk right (§9.4)
 *  9. Under-Desk Woven Storage Basket (36×28×24 cm) w/ linen rolls + Floor Monograph Stack (§9.4)
 */

import * as THREE from 'three';
import { getContactShadowTexture } from '../proceduralAssets.js';
import { SHELL_DIMS } from './RoomShell.js';

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function clamp255(v) {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function buildSimpleNormalCanvas(heights, w, h, strength = 1.8) {
  const can = makeCanvas(w, h);
  const ctx = can.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const sample = (x, y) => heights[((y + h) % h) * w + ((x + w) % w)];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const t = sample(x, y - 1);
      const b = sample(x, y + 1);
      let nx = -(r - l) * strength;
      let ny = -(b - t) * strength;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
      const idx = (y * w + x) * 4;
      d[idx] = clamp255((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = clamp255((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = clamp255((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return can;
}

function toTex(canvas, isColor = false, repeatX = 1, repeatY = 1, anisotropy = 4) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/**
 * Procedural fine stoneware ceramic PBR (roughness centered strictly at 0.80: 0.76–0.84)
 */
function createStonewarePBR(baseRGB, roughCenter = 0.80, anisotropy = 4) {
  const N = 256;
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    const turnBand = Math.sin((y / N) * Math.PI * 2 * 18) * 0.5 + 0.5; // faint wheel-thrown ribs
    for (let x = 0; x < N; x++) {
      const n = hash2(x, y);
      const speck = hash2(x * 1.7 + 13, y * 1.7 + 29);
      const isSpeck = speck > 0.982;
      const delta = (n - 0.5) * 10 + (turnBand - 0.5) * 5 - (isSpeck ? 38 : 0);
      const rough = Math.max(
        roughCenter - 0.04,
        Math.min(roughCenter + 0.04, roughCenter + (n - 0.5) * 0.06 + (isSpeck ? 0.03 : 0))
      );

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(baseRGB[0] + delta);
      aImg.data[idx + 1] = clamp255(baseRGB[1] + delta * 0.96);
      aImg.data[idx + 2] = clamp255(baseRGB[2] + delta * 0.9);
      aImg.data[idx + 3] = 255;

      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = 0.5 + (turnBand - 0.5) * 0.18 + (n - 0.5) * 0.12 - (isSpeck ? 0.25 : 0);
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildSimpleNormalCanvas(heights, N, N, 1.4);

  return {
    map: toTex(aCan, true, 2, 1, anisotropy),
    roughnessMap: toTex(rCan, false, 2, 1, anisotropy),
    normalMap: toTex(nCan, false, 2, 1, anisotropy),
  };
}

/**
 * Procedural brushed satin metal PBR (desk legs, frame metal, watering can)
 */
function createBrushedMetalPBR(baseRGB, roughMin = 0.34, roughMax = 0.46, anisotropy = 4) {
  const N = 256;
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    const streak = hash2(y, 41);
    for (let x = 0; x < N; x++) {
      const micro = hash2(x * 0.25, y);
      const v = streak * 0.65 + micro * 0.35;
      const delta = (v - 0.5) * 18;
      const rough = roughMin + v * (roughMax - roughMin);
      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(baseRGB[0] + delta);
      aImg.data[idx + 1] = clamp255(baseRGB[1] + delta);
      aImg.data[idx + 2] = clamp255(baseRGB[2] + delta);
      aImg.data[idx + 3] = 255;

      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = 0.5 + (v - 0.5) * 0.22;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildSimpleNormalCanvas(heights, N, N, 1.3);

  return {
    map: toTex(aCan, true, 2, 2, anisotropy),
    roughnessMap: toTex(rCan, false, 2, 2, anisotropy),
    normalMap: toTex(nCan, false, 2, 2, anisotropy),
  };
}

/**
 * Procedural matte woven book-cloth cover with understated fine title (NO fake publisher names)
 */
function createBookCoverPBR(baseHex, titleLine1, titleLine2, anisotropy = 4) {
  const N = 256;
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');

  aCtx.fillStyle = baseHex;
  aCtx.fillRect(0, 0, N, N);

  // Subtle woven book-cloth texture
  const heights = new Float32Array(N * N);
  const rImg = rCtx.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const warp = ((x % 3 === 0 ? 1 : 0) + (y % 3 === 0 ? 1 : 0)) * 0.5;
      const n = hash2(x, y);
      const rough = 0.85 + warp * 0.05 + (n - 0.5) * 0.04;
      const idx = (y * N + x) * 4;
      const rv = clamp255(Math.min(0.95, rough) * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
      heights[y * N + x] = 0.5 + warp * 0.14 + (n - 0.5) * 0.08;

      if (warp > 0) {
        aCtx.fillStyle = `rgba(255,255,255,${0.018 + n * 0.015})`;
        aCtx.fillRect(x, y, 1, 1);
      }
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  // Fine blind-debossed / understated minimalist title (no publisher, no brand)
  aCtx.strokeStyle = 'rgba(232, 228, 220, 0.24)';
  aCtx.lineWidth = 1;
  aCtx.strokeRect(22, 22, N - 44, N - 44);

  aCtx.fillStyle = 'rgba(235, 232, 225, 0.68)';
  aCtx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
  aCtx.textAlign = 'left';
  aCtx.fillText(titleLine1, 34, 72);
  if (titleLine2) {
    aCtx.fillStyle = 'rgba(235, 232, 225, 0.44)';
    aCtx.font = '400 10px "JetBrains Mono", ui-monospace, monospace';
    aCtx.fillText(titleLine2, 34, 92);
  }

  const nCan = buildSimpleNormalCanvas(heights, N, N, 1.2);
  return {
    map: toTex(aCan, true, 1, 1, anisotropy),
    roughnessMap: toTex(rCan, false, 1, 1, anisotropy),
    normalMap: toTex(nCan, false, 1, 1, anisotropy),
  };
}

/**
 * Procedural 62×84 cm Botanical Herbarium Specimen Plate (512×716, zero fake brands/publishers) (§9.4)
 */
function createBotanicalPlatePBR(anisotropy = 4) {
  const W = 512;
  const H = 716;
  const aCan = makeCanvas(W, H);
  const rCan = makeCanvas(W, H);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');

  // Warm archival cotton rag mat (#E3DED3)
  aCtx.fillStyle = '#E3DED3';
  aCtx.fillRect(0, 0, W, H);

  const heights = new Float32Array(W * H);
  const rImg = rCtx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const n = hash2(x, y);
      const rough = 0.86 + (n - 0.5) * 0.06;
      const idx = (y * W + x) * 4;
      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
      heights[y * W + x] = 0.5 + (n - 0.5) * 0.11;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  // Inner recessed archival specimen sheet + subtle bevel double rule
  const padX = 48;
  const padY = 56;
  aCtx.fillStyle = '#ECE7DC';
  aCtx.fillRect(padX, padY, W - padX * 2, H - padY * 2);
  aCtx.strokeStyle = 'rgba(42, 46, 44, 0.28)';
  aCtx.lineWidth = 1.4;
  aCtx.strokeRect(padX, padY, W - padX * 2, H - padY * 2);
  aCtx.strokeStyle = 'rgba(42, 46, 44, 0.14)';
  aCtx.lineWidth = 0.8;
  aCtx.strokeRect(padX + 10, padY + 10, W - (padX + 10) * 2, H - (padY + 10) * 2);

  // Pressed Herbarium Specimen: Platycerium willinckii (soft watercolor wash + fine ink botanical drawing)
  const cx = W * 0.5;
  const baseY = H * 0.65;
  aCtx.lineCap = 'round';
  aCtx.lineJoin = 'round';

  // Pressed shield frond rosette (organic olive-umber botanical wash)
  aCtx.fillStyle = 'rgba(118, 108, 86, 0.34)';
  aCtx.beginPath();
  aCtx.ellipse(cx, baseY + 14, 78, 66, 0, Math.PI * 0.82, Math.PI * 2.18);
  aCtx.quadraticCurveTo(cx + 28, baseY + 62, cx, baseY + 52);
  aCtx.quadraticCurveTo(cx - 28, baseY + 62, cx - 68, baseY + 46);
  aCtx.closePath();
  aCtx.fill();

  aCtx.strokeStyle = '#33362E';
  aCtx.lineWidth = 1.8;
  aCtx.stroke();

  // Reticulate basal shield venation
  for (let i = -4; i <= 4; i++) {
    aCtx.lineWidth = 1.05;
    aCtx.strokeStyle = 'rgba(46, 50, 42, 0.62)';
    aCtx.beginPath();
    aCtx.moveTo(cx, baseY + 34);
    aCtx.quadraticCurveTo(cx + i * 17, baseY - 4, cx + i * 21, baseY - 38 + Math.abs(i) * 5.5);
    aCtx.stroke();
  }

  // Pressed fertile antler fronds (muted sage-olive silhouette fill + dark ink contour + branching midrib)
  const drawPressedAntler = (ox, oy, dirX, scaleY, wScale = 1.0) => {
    // Broad botanical ribbon fill
    aCtx.fillStyle = 'rgba(72, 88, 66, 0.42)';
    aCtx.strokeStyle = '#252B24';
    aCtx.lineWidth = 1.65;
    aCtx.beginPath();
    aCtx.moveTo(ox - 8 * wScale, oy);
    aCtx.bezierCurveTo(
      ox + dirX * 42, oy - 78 * scaleY,
      ox + dirX * 86, oy - 160 * scaleY,
      ox + dirX * 68, oy - 252 * scaleY
    );
    aCtx.quadraticCurveTo(
      ox + dirX * 76, oy - 270 * scaleY,
      ox + dirX * 84, oy - 248 * scaleY
    );
    aCtx.bezierCurveTo(
      ox + dirX * 102, oy - 180 * scaleY,
      ox + dirX * 124, oy - 220 * scaleY,
      ox + dirX * 134, oy - 266 * scaleY
    );
    aCtx.quadraticCurveTo(
      ox + dirX * 144, oy - 272 * scaleY,
      ox + dirX * 142, oy - 250 * scaleY
    );
    aCtx.bezierCurveTo(
      ox + dirX * 126, oy - 165 * scaleY,
      ox + dirX * 76, oy - 96 * scaleY,
      ox + 12 * wScale, oy + 2
    );
    aCtx.closePath();
    aCtx.fill();
    aCtx.stroke();

    // Central botanical midrib & secondary bifurcation vein
    aCtx.strokeStyle = 'rgba(34, 42, 32, 0.80)';
    aCtx.lineWidth = 1.45;
    aCtx.beginPath();
    aCtx.moveTo(ox, oy);
    aCtx.bezierCurveTo(
      ox + dirX * 52, oy - 82 * scaleY,
      ox + dirX * 96, oy - 162 * scaleY,
      ox + dirX * 76, oy - 254 * scaleY
    );
    aCtx.stroke();

    aCtx.lineWidth = 1.15;
    aCtx.beginPath();
    aCtx.moveTo(ox + dirX * 76, oy - 148 * scaleY);
    aCtx.bezierCurveTo(
      ox + dirX * 112, oy - 182 * scaleY,
      ox + dirX * 132, oy - 218 * scaleY,
      ox + dirX * 138, oy - 258 * scaleY
    );
    aCtx.stroke();
  };

  drawPressedAntler(cx - 12, baseY - 12, -1.0, 1.06, 1.0);
  drawPressedAntler(cx + 14, baseY - 14, 1.0, 0.98, 1.0);
  drawPressedAntler(cx - 2, baseY - 22, -0.34, 1.15, 0.85);

  // Archival parchment specimen mounting tape strips (authentic herbarium detail)
  const drawTape = (tx, ty, ang) => {
    aCtx.save();
    aCtx.translate(tx, ty);
    aCtx.rotate(ang);
    aCtx.fillStyle = 'rgba(204, 188, 152, 0.78)';
    aCtx.fillRect(-26, -6, 52, 12);
    aCtx.strokeStyle = 'rgba(130, 114, 82, 0.35)';
    aCtx.lineWidth = 0.8;
    aCtx.strokeRect(-26, -6, 52, 12);
    aCtx.restore();
  };
  drawTape(cx - 48, baseY - 78, -0.32);
  drawTape(cx + 52, baseY - 94, 0.28);

  // Small architectural cellular pore cross-section inset (bottom right of plate)
  const insetX = W - 124;
  const insetY = H - 150;
  aCtx.strokeStyle = 'rgba(43, 47, 44, 0.62)';
  aCtx.lineWidth = 1.15;
  aCtx.beginPath();
  aCtx.arc(insetX, insetY, 34, 0, Math.PI * 2);
  aCtx.stroke();
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    aCtx.beginPath();
    aCtx.ellipse(
      insetX + Math.cos(ang) * 15,
      insetY + Math.sin(ang) * 15,
      7.2,
      4.5,
      ang,
      0,
      Math.PI * 2
    );
    aCtx.stroke();
  }

  // Minimalist archival specimen notation (NO fake brand / publisher)
  aCtx.fillStyle = 'rgba(34, 38, 35, 0.82)';
  aCtx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
  aCtx.textAlign = 'left';
  aCtx.fillText('PLATE 01 — PLATYCERIUM WILLINCKII', padX + 22, H - padY - 34);
  aCtx.fillStyle = 'rgba(34, 38, 35, 0.52)';
  aCtx.font = '400 10px "JetBrains Mono", ui-monospace, monospace';
  aCtx.fillText('HERBARIUM SPECIMEN · EPIPHYTIC MORPHOLOGY · 1:5', padX + 22, H - padY - 16);

  const nCan = buildSimpleNormalCanvas(heights, W, H, 0.9);
  return {
    map: toTex(aCan, true, 1, 1, anisotropy),
    roughnessMap: toTex(rCan, false, 1, 1, anisotropy),
    normalMap: toTex(nCan, false, 1, 1, anisotropy),
  };
}

/**
 * Procedural 3-map Botanical Leaf PBR + Alpha Mask for solid 3D window-sill houseplant (§9.4)
 */
function createBotanicalLeafPBR(anisotropy = 4) {
  const N = 256;
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const alphaCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const alCtx = alphaCan.getContext('2d');

  // Rich organic muted olive-green foliage base (lower saturation than hero Platycerium)
  const grad = aCtx.createLinearGradient(0, N, 0, 0);
  grad.addColorStop(0.0, '#33452E');
  grad.addColorStop(0.55, '#465E3D');
  grad.addColorStop(1.0, '#536D47');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, N, N);

  const heights = new Float32Array(N * N);
  const rImg = rCtx.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = Math.abs(x - N * 0.5) / (N * 0.5);
      const midRib = Math.exp(-dx * dx * 95);
      const vWave = Math.sin((y * 0.24 - dx * 28)) * 0.5 + 0.5;
      const n = hash2(x, y);
      const rough = Math.max(0.48, Math.min(0.72, 0.56 + dx * 0.08 + (n - 0.5) * 0.05));
      const idx = (y * N + x) * 4;
      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
      heights[y * N + x] = 0.5 + midRib * 0.35 + vWave * 0.08 + (n - 0.5) * 0.04;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  // Subtle botanical midrib & lateral feather veins
  aCtx.strokeStyle = 'rgba(138, 166, 118, 0.48)';
  aCtx.lineWidth = 3.2;
  aCtx.beginPath();
  aCtx.moveTo(N * 0.5, N * 0.98);
  aCtx.lineTo(N * 0.5, N * 0.08);
  aCtx.stroke();

  aCtx.strokeStyle = 'rgba(124, 152, 108, 0.28)';
  aCtx.lineWidth = 1.4;
  for (let k = 0; k < 8; k++) {
    const sy = N * (0.86 - k * 0.095);
    aCtx.beginPath();
    aCtx.moveTo(N * 0.5, sy);
    aCtx.quadraticCurveTo(N * 0.36, sy - 14, N * 0.26, sy - 26);
    aCtx.moveTo(N * 0.5, sy);
    aCtx.quadraticCurveTo(N * 0.64, sy - 14, N * 0.74, sy - 26);
    aCtx.stroke();
  }

  // Crisp pointed lance-leaf alpha mask
  alCtx.fillStyle = '#000000';
  alCtx.fillRect(0, 0, N, N);
  alCtx.fillStyle = '#FFFFFF';
  alCtx.beginPath();
  alCtx.moveTo(N * 0.5, N * 0.97);
  alCtx.bezierCurveTo(N * 0.18, N * 0.72, N * 0.16, N * 0.32, N * 0.5, N * 0.04);
  alCtx.bezierCurveTo(N * 0.84, N * 0.32, N * 0.82, N * 0.72, N * 0.5, N * 0.97);
  alCtx.closePath();
  alCtx.fill();

  const nCan = buildSimpleNormalCanvas(heights, N, N, 1.5);
  const map = toTex(aCan, true, 1, 1, anisotropy);
  const roughnessMap = toTex(rCan, false, 1, 1, anisotropy);
  const normalMap = toTex(nCan, false, 1, 1, anisotropy);
  const alphaMap = toTex(alphaCan, false, 1, 1, anisotropy);
  [map, roughnessMap, normalMap, alphaMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  });
  return { map, roughnessMap, normalMap, alphaMap };
}

/**
 * Procedural 3-map Woven Wool Bouclé Rug PBR with architectural end-border bands (512×512) (§9.4)
 */
function createWovenRugPBR(anisotropy = 4) {
  const N = 512;
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      // 2×2 basketweave warp & weft yarn interlacing
      const cellX = Math.floor(x / 3);
      const cellY = Math.floor(y / 3);
      const lx = (x % 3) / 3;
      const ly = (y % 3) / 3;
      const over = ((cellX + cellY) & 1) === 0;
      const crown = over ? Math.sin(lx * Math.PI) : Math.sin(ly * Math.PI);
      const fiber = hash2(x, y) * 0.55 + hash2(cellX * 1.3, cellY * 1.7) * 0.45;

      // Subtle architectural woven dark-taupe border bands near short ends
      const inBand =
        (u > 0.055 && u < 0.082) ||
        (u > 0.095 && u < 0.106) ||
        (u > 0.894 && u < 0.905) ||
        (u > 0.918 && u < 0.945);

      const baseR = inBand ? 104 : 186;
      const baseG = inBand ? 98 : 178;
      const baseB = inBand ? 90 : 164;
      const shade = (crown - 0.5) * 26 + (fiber - 0.5) * 22;

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(baseR + shade);
      aImg.data[idx + 1] = clamp255(baseG + shade * 0.96);
      aImg.data[idx + 2] = clamp255(baseB + shade * 0.92);
      aImg.data[idx + 3] = 255;

      const rough = Math.max(0.84, Math.min(0.97, 0.91 - crown * 0.05 + (fiber - 0.5) * 0.05));
      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = 0.35 + crown * 0.52 + (fiber - 0.5) * 0.14;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildSimpleNormalCanvas(heights, N, N, 2.6);

  return {
    map: toTex(aCan, true, 1, 1, anisotropy),
    roughnessMap: toTex(rCan, false, 1, 1, anisotropy),
    normalMap: toTex(nCan, false, 1, 1, anisotropy),
  };
}

/**
 * Procedural Rug Fringe Tassel Alpha Strip (256×64) — gives realistic cotton fringe in just 2 draw calls!
 */
function createRugFringeMaps(anisotropy = 4) {
  const W = 256;
  const H = 64;
  const aCan = makeCanvas(W, H);
  const alCan = makeCanvas(W, H);
  const aCtx = aCan.getContext('2d');
  const alCtx = alCan.getContext('2d');

  aCtx.fillStyle = '#C8C0B2';
  aCtx.fillRect(0, 0, W, H);
  alCtx.fillStyle = '#000000';
  alCtx.fillRect(0, 0, W, H);

  const strandCount = 46;
  for (let i = 0; i < strandCount; i++) {
    const sx = (i + 0.5) * (W / strandCount);
    const sway = (hash2(i, 71) - 0.5) * 2.4;
    const len = H * (0.72 + hash2(i, 83) * 0.24);
    const tone = 192 + Math.round((hash2(i, 97) - 0.5) * 26);

    aCtx.strokeStyle = `rgb(${tone}, ${tone - 7}, ${tone - 16})`;
    aCtx.lineWidth = 2.6;
    aCtx.beginPath();
    aCtx.moveTo(sx, 0);
    aCtx.quadraticCurveTo(sx + sway * 0.6, len * 0.55, sx + sway, len);
    aCtx.stroke();

    alCtx.strokeStyle = '#FFFFFF';
    alCtx.lineWidth = 2.6;
    alCtx.beginPath();
    alCtx.moveTo(sx, 0);
    alCtx.quadraticCurveTo(sx + sway * 0.6, len * 0.55, sx + sway, len);
    alCtx.stroke();
  }

  const map = toTex(aCan, true, 3, 1, anisotropy);
  const alphaMap = toTex(alCan, false, 3, 1, anisotropy);
  map.wrapT = alphaMap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, alphaMap };
}

/**
 * Procedural 3-map Natural Smoked-Oak Chair Wood PBR (256×256) (§9.4)
 */
function createChairWoodPBR(anisotropy = 4) {
  const N = 256;
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const grain = Math.sin(x * 0.28 + Math.sin(y * 0.03) * 2.4) * 0.5 + 0.5;
      const pore = hash2(Math.floor(x * 0.7), y) > 0.94 ? -0.35 : 0;
      const n = hash2(x, y);
      const delta = (grain - 0.5) * 22 + pore * 28 + (n - 0.5) * 8;

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(132 + delta);
      aImg.data[idx + 1] = clamp255(104 + delta * 0.88);
      aImg.data[idx + 2] = clamp255(78 + delta * 0.74);
      aImg.data[idx + 3] = 255;

      const rough = Math.max(0.46, Math.min(0.68, 0.56 - grain * 0.06 - pore * 0.14 + (n - 0.5) * 0.04));
      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = 0.5 + (grain - 0.5) * 0.22 + pore * 0.3;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildSimpleNormalCanvas(heights, N, N, 1.5);

  return {
    map: toTex(aCan, true, 1, 2, anisotropy),
    roughnessMap: toTex(rCan, false, 1, 2, anisotropy),
    normalMap: toTex(nCan, false, 1, 2, anisotropy),
  };
}

/**
 * Procedural 3-map Woven Rattan Cane Seat PBR (256×256) (§9.4)
 */
function createWovenCanePBR(anisotropy = 4) {
  const N = 256;
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  const pitch = 16;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const mx = (x % pitch) / pitch;
      const my = (y % pitch) / pitch;
      const d1 = Math.abs(((x + y) % pitch) / pitch - 0.5);
      const d2 = Math.abs((((x - y) % pitch) + pitch) % pitch / pitch - 0.5);
      const onH = Math.abs(my - 0.5) < 0.16;
      const onV = Math.abs(mx - 0.5) < 0.16;
      const onDiag = d1 < 0.11 || d2 < 0.11;
      const isStrand = onH || onV || onDiag;
      const n = hash2(x, y);

      const idx = (y * N + x) * 4;
      if (isStrand) {
        const crown = (onH && onV ? 18 : 6) + (n - 0.5) * 14;
        aImg.data[idx] = clamp255(184 + crown);
        aImg.data[idx + 1] = clamp255(156 + crown * 0.9);
        aImg.data[idx + 2] = clamp255(114 + crown * 0.8);
        const rv = clamp255((0.68 + (n - 0.5) * 0.08) * 255);
        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
        heights[y * N + x] = onH && onV ? 0.88 : 0.72;
      } else {
        // Recessed shadowed woven aperture
        aImg.data[idx] = clamp255(54 + (n - 0.5) * 10);
        aImg.data[idx + 1] = clamp255(44 + (n - 0.5) * 8);
        aImg.data[idx + 2] = clamp255(34 + (n - 0.5) * 8);
        const rv = clamp255(0.92 * 255);
        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
        heights[y * N + x] = 0.15;
      }
      aImg.data[idx + 3] = 255;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildSimpleNormalCanvas(heights, N, N, 2.4);

  return {
    map: toTex(aCan, true, 3, 3, anisotropy),
    roughnessMap: toTex(rCan, false, 3, 3, anisotropy),
    normalMap: toTex(nCan, false, 3, 3, anisotropy),
  };
}

/**
 * Procedural 3-map Coiled Woven Seagrass Storage Basket PBR (256×256) (§9.4)
 */
function createWovenBasketPBR(anisotropy = 4) {
  const N = 256;
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    const coilRow = Math.floor(y / 12);
    const coilPhase = (y % 12) / 12;
    const coilCrown = Math.sin(coilPhase * Math.PI);
    for (let x = 0; x < N; x++) {
      const braid = Math.sin((x / 10 + (coilRow & 1) * 0.5) * Math.PI * 2) * 0.5 + 0.5;
      const n = hash2(x, y);
      const v = coilCrown * 0.65 + braid * 0.35;
      const delta = (v - 0.5) * 34 + (n - 0.5) * 14;

      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(158 + delta);
      aImg.data[idx + 1] = clamp255(140 + delta * 0.92);
      aImg.data[idx + 2] = clamp255(112 + delta * 0.82);
      aImg.data[idx + 3] = 255;

      const rv = clamp255(Math.max(0.76, Math.min(0.95, 0.88 - coilCrown * 0.08 + (n - 0.5) * 0.06)) * 255);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = 0.22 + v * 0.72;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildSimpleNormalCanvas(heights, N, N, 2.5);

  return {
    map: toTex(aCan, true, 3, 2, anisotropy),
    roughnessMap: toTex(rCan, false, 3, 2, anisotropy),
    normalMap: toTex(nCan, false, 3, 2, anisotropy),
  };
}

export class ScaleProps {
  constructor({ roomShell, maxAnisotropy = 4 } = {}) {
    this.roomShell = roomShell;
    this.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
    this.group = new THREE.Group();
    this.group.name = 'ScaleReferenceProps';

    this._geometries = [];
    this._materials = [];
    this._textures = [];

    this._deskGroup = new THREE.Group();
    this._deskGroup.name = 'Prop_ArchitecturalDesk';
    this._tabletopPropsGroup = new THREE.Group();
    this._tabletopPropsGroup.name = 'Prop_TabletopGroup';
    this._framedPrintGroup = new THREE.Group();
    this._framedPrintGroup.name = 'Prop_FramedPrintGroup';
    this._windowSillPlantGroup = new THREE.Group();
    this._windowSillPlantGroup.name = 'Prop_WindowSillPlantGroup';
    this._rugGroup = new THREE.Group();
    this._rugGroup.name = 'Prop_WovenRugGroup';
    this._chairGroup = new THREE.Group();
    this._chairGroup.name = 'Prop_SideChairGroup';
    this._underDeskGroup = new THREE.Group();
    this._underDeskGroup.name = 'Prop_UnderDeskGroup';

    this.group.add(this._deskGroup);
    this.group.add(this._tabletopPropsGroup);
    this.group.add(this._framedPrintGroup);
    this.group.add(this._windowSillPlantGroup);
    this.group.add(this._rugGroup);
    this.group.add(this._chairGroup);
    this.group.add(this._underDeskGroup);

    this._buildDesk();
    this._buildBookStack();
    this._buildCeramicMug();
    this._buildFramedWallPrint();
    this._buildWindowSillPlant();
    this._buildWateringCan();
    this._buildWovenRug();
    this._buildSideChair();
    this._buildUnderDeskProps();
  }

  _trackGeo(g) {
    this._geometries.push(g);
    return g;
  }

  _trackMat(m) {
    this._materials.push(m);
    return m;
  }

  _trackTex(t) {
    if (t && !t.userData?.sharedCached) this._textures.push(t);
    return t;
  }

  _trackPBR(set) {
    if (!set) return set;
    this._trackTex(set.map);
    this._trackTex(set.roughnessMap);
    this._trackTex(set.normalMap);
    this._trackTex(set.alphaMap);
    return set;
  }

  _addContactDisc(parent, name, x, z, radius, opacity, y) {
    const mat = this._trackMat(
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        opacity,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2)),
      mat
    );
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.renderOrder = 2;
    parent.add(mesh);
    return mesh;
  }

  _addRectContact(parent, name, x, z, width, depth, opacity, y, rotY = 0) {
    const tex = this.roomShell?._rectAoTex || this.roomShell?._createRectContactAOTexture?.();
    const mat = this._trackMat(
      new THREE.MeshBasicMaterial({
        map: tex || getContactShadowTexture(),
        transparent: true,
        opacity,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2)),
      mat
    );
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.renderOrder = 2;
    parent.add(mesh);
    return mesh;
  }

  /**
   * 1. Architectural Desk: 120×60×3 cm slab (top at y=0), 4 cylindrical legs r=2 cm, total H=72 cm
   */
  _buildDesk() {
    const W = 1200; // 120 cm
    const D = 600;  // 60 cm
    const T = 30;   // 3 cm slab thickness
    // Shift desk slightly left (x ∈ [-810, +390]) so the right desk edge & floor are immediately
    // visible beside the 56–60% hero Bio Mesh column, clearly demonstrating desk/floor separation (§9.2)
    // and leaving natural room on the right-back floor for the STEP 9.3 floor lamp!
    const cx = -210;
    const cz = -30;
    const floorY = SHELL_DIMS.FLOOR_Y; // -720 mm
    const legH = Math.abs(floorY) - T; // 690 mm under 30 mm slab -> total height 720 mm (72 cm)

    // Tabletop uses dedicated desk PBR (wood planks w/ knots OR cast concrete w/ tie holes & bugholes)
    // mapped 1:1 across the 120×60 cm slab + normalized uv1 for §10 indirect GI lightmap
    const slabGeo = this._trackGeo(new THREE.BoxGeometry(W, T, D));
    const sPos = slabGeo.attributes.position;
    const sNorm = slabGeo.attributes.normal;
    const sUv = slabGeo.attributes.uv;
    const sUv1 = new Float32Array(sPos.count * 2);
    for (let i = 0; i < sPos.count; i++) {
      const lx = sPos.getX(i); // [-600, +600]
      const ly = sPos.getY(i); // [-15, +15]
      const lz = sPos.getZ(i); // [-300, +300]
      const ny = Math.abs(sNorm.getY(i));
      const nx = Math.abs(sNorm.getX(i));
      const uNorm = (lx + W * 0.5) / W;
      const vNorm = (lz + D * 0.5) / D;
      if (ny > 0.5) {
        sUv.setXY(i, uNorm, vNorm);
      } else if (nx > 0.5) {
        sUv.setXY(i, vNorm, (ly + T * 0.5) / W);
      } else {
        sUv.setXY(i, uNorm, (ly + T * 0.5) / D);
      }
      sUv1[i * 2] = Math.max(0, Math.min(1, uNorm));
      sUv1[i * 2 + 1] = Math.max(0, Math.min(1, vNorm));
    }
    sUv.needsUpdate = true;
    slabGeo.setAttribute('uv1', new THREE.BufferAttribute(sUv1, 2));

    const slab = new THREE.Mesh(slabGeo, this.roomShell.plinthMat);
    slab.name = 'Desk_Tabletop_120x60x3cm';
    slab.position.set(cx, -T * 0.5, cz);
    slab.castShadow = true;
    slab.receiveShadow = true;
    this._deskGroup.add(slab);

    // Subtle matte dark steel apron & 4 cylindrical legs (r = 20 mm = 2 cm)
    const steelPbr = this._trackPBR(createBrushedMetalPBR([46, 50, 54], 0.36, 0.48, this.anisotropy));
    this._legMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'DeskSteelLegMat',
        color: new THREE.Color('#FFFFFF'),
        map: steelPbr.map,
        roughnessMap: steelPbr.roughnessMap,
        normalMap: steelPbr.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 1.0,
        metalness: 0.86,
        envMapIntensity: 1.1,
      })
    );

    // Recessed structural apron rails under tabletop
    const apron = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(W - 140, 26, D - 140)),
      this._legMat
    );
    apron.name = 'Desk_UnderApron';
    apron.position.set(cx, -T - 13, cz);
    apron.castShadow = true;
    apron.receiveShadow = true;
    this._deskGroup.add(apron);

    const legGeo = this._trackGeo(new THREE.CylinderGeometry(20, 20, legH, 20, 1, true));
    const footGeo = this._trackGeo(new THREE.CylinderGeometry(22, 22, 8, 20, 1, true));
    const legOffsets = [
      [-W * 0.5 + 65, -D * 0.5 + 65],
      [W * 0.5 - 65, -D * 0.5 + 65],
      [-W * 0.5 + 65, D * 0.5 - 65],
      [W * 0.5 - 65, D * 0.5 - 65],
    ];

    legOffsets.forEach(([ox, oz], idx) => {
      const lx = cx + ox;
      const lz = cz + oz;
      const leg = new THREE.Mesh(legGeo, this._legMat);
      leg.name = `Desk_Leg_${idx + 1}`;
      leg.position.set(lx, floorY + legH * 0.5, lz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      this._deskGroup.add(leg);

      const foot = new THREE.Mesh(footGeo, this._legMat);
      foot.position.set(lx, floorY + 4, lz);
      foot.castShadow = false;
      foot.receiveShadow = true;
      this._deskGroup.add(foot);

      // Leg-to-floor calibrated Contact AO (opacity 0.50)
      this._addContactDisc(
        this._deskGroup,
        `ContactAO_DeskLeg_${idx + 1}`,
        lx,
        lz,
        66,
        0.50,
        floorY + 1.0
      );
    });

    // Broad soft ambient occlusion footprint beneath the desk (opacity 0.36)
    this._addRectContact(
      this._deskGroup,
      'ContactAO_DeskFootprint',
      cx,
      cz,
      W + 180,
      D + 160,
      0.36,
      floorY + 0.6
    );
  }

  /**
   * 2. Stack of 3 Books (~24×17×3 cm each, slightly offset, low-saturation matte covers)
   */
  _buildBookStack() {
    const pagePbr = this._trackPBR(createStonewarePBR([218, 213, 203], 0.90, this.anisotropy));
    const pageMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'BookPagesMat',
        color: new THREE.Color('#FFFFFF'),
        map: pagePbr.map,
        roughnessMap: pagePbr.roughnessMap,
        normalMap: pagePbr.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 1.0,
        metalness: 0.0,
      })
    );

    const specs = [
      { w: 240, h: 30, d: 172, dx: 0, dz: 0, rotY: 0.09, hex: '#6A6760', t1: 'BOTANICAL ARCHIVE', t2: 'VOL. I' },
      { w: 234, h: 28, d: 168, dx: 8, dz: -6, rotY: -0.05, hex: '#59615C', t1: 'EPIPHYTE SUBSTRATES', t2: 'MORPHOLOGY' },
      { w: 228, h: 26, d: 164, dx: -5, dz: 4, rotY: 0.14, hex: '#7A7267', t1: 'FIELD NOTES 01', t2: 'MICROCLIMATE' },
    ];

    const stackGroup = new THREE.Group();
    stackGroup.name = 'Prop_BookStack';
    const baseX = -265;
    const baseZ = -112;
    stackGroup.position.set(baseX, 0, baseZ);

    let cursorY = 0;
    specs.forEach((b, idx) => {
      const coverPbr = this._trackPBR(createBookCoverPBR(b.hex, b.t1, b.t2, this.anisotropy));
      const coverMat = this._trackMat(
        new THREE.MeshStandardMaterial({
          name: `BookCoverMat_${idx + 1}`,
          color: new THREE.Color('#FFFFFF'),
          map: coverPbr.map,
          roughnessMap: coverPbr.roughnessMap,
          normalMap: coverPbr.normalMap,
          normalScale: new THREE.Vector2(0.32, 0.32),
          roughness: 1.0,
          metalness: 0.0,
        })
      );

      const book = new THREE.Group();
      book.position.set(b.dx, cursorY, b.dz);
      book.rotation.y = b.rotY;

      // Top cover board, bottom cover board, spine, and recessed page block
      const boardT = 3.2;
      const topBoard = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(b.w, boardT, b.d)), coverMat);
      topBoard.position.y = b.h - boardT * 0.5;
      topBoard.castShadow = true;
      topBoard.receiveShadow = true;
      book.add(topBoard);

      const botBoard = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(b.w, boardT, b.d)), coverMat);
      botBoard.position.y = boardT * 0.5;
      botBoard.castShadow = true;
      botBoard.receiveShadow = true;
      book.add(botBoard);

      const spine = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(b.w, b.h, 5)), coverMat);
      spine.position.set(0, b.h * 0.5, -b.d * 0.5 + 2.5);
      spine.castShadow = true;
      spine.receiveShadow = true;
      book.add(spine);

      const pages = new THREE.Mesh(
        this._trackGeo(new THREE.BoxGeometry(b.w - 8, b.h - boardT * 2, b.d - 8)),
        pageMat
      );
      pages.position.set(0, b.h * 0.5, 2.5);
      pages.castShadow = true;
      pages.receiveShadow = true;
      book.add(pages);

      stackGroup.add(book);
      cursorY += b.h;
    });

    this._tabletopPropsGroup.add(stackGroup);

    // Contact AO beneath bottom book on tabletop (opacity 0.48)
    this._addRectContact(
      this._tabletopPropsGroup,
      'ContactAO_BookStack',
      baseX,
      baseZ,
      305,
      230,
      0.48,
      0.55,
      0.09
    );
  }

  /**
   * 3. Matte Ceramic Mug: H=9 cm (90 mm), mouth Ø=8 cm (80 mm), roughness 0.80
   */
  _buildCeramicMug() {
    const mugPbr = this._trackPBR(createStonewarePBR([182, 174, 162], 0.80, this.anisotropy));
    const mugMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'CeramicMugMat',
        color: new THREE.Color('#FFFFFF'),
        map: mugPbr.map,
        roughnessMap: mugPbr.roughnessMap,
        normalMap: mugPbr.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughness: 1.0, // roughnessMap strictly centered at 0.80 (0.76–0.84)
        metalness: 0.0,
      })
    );

    const mugGroup = new THREE.Group();
    mugGroup.name = 'Prop_CeramicMug_H9_D8';
    const mx = -158;
    const mz = 54;
    mugGroup.position.set(mx, 0, mz);
    mugGroup.rotation.y = 0.72;

    // Lathe profile: foot ring -> body -> rounded lip (Ø = 80 mm, H = 90 mm) -> hollow interior
    // Use r=0.8 mm at axis endpoints (never 0) to prevent degenerate UV tangents / NaN in HalfFloat Bloom!
    const profile = [
      new THREE.Vector2(0.8, 0),
      new THREE.Vector2(33, 0),
      new THREE.Vector2(36, 4),
      new THREE.Vector2(38, 18),
      new THREE.Vector2(39.5, 62),
      new THREE.Vector2(40, 88),
      new THREE.Vector2(38, 90),
      new THREE.Vector2(35.5, 88),
      new THREE.Vector2(34.5, 16),
      new THREE.Vector2(0.8, 14),
    ];
    const body = new THREE.Mesh(this._trackGeo(new THREE.LatheGeometry(profile, 32)), mugMat);
    body.castShadow = true;
    body.receiveShadow = true;
    mugGroup.add(body);

    // Ergonomic loop handle
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(38, 74, 0),
      new THREE.Vector3(59, 72, 0),
      new THREE.Vector3(62, 46, 0),
      new THREE.Vector3(56, 22, 0),
      new THREE.Vector3(36, 20, 0),
    ]);
    const handle = new THREE.Mesh(
      this._trackGeo(new THREE.TubeGeometry(handleCurve, 20, 4.6, 10, false)),
      mugMat
    );
    handle.castShadow = true;
    handle.receiveShadow = true;
    mugGroup.add(handle);

    // Subtle dark roasted tea/coffee surface inside mug
    const liquidMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'MugLiquidMat',
        color: new THREE.Color('#271E17'),
        roughness: 0.22,
        metalness: 0.0,
      })
    );
    const liquid = new THREE.Mesh(
      this._trackGeo(new THREE.CircleGeometry(34.2, 24).rotateX(-Math.PI / 2)),
      liquidMat
    );
    liquid.position.y = 66;
    mugGroup.add(liquid);

    this._tabletopPropsGroup.add(mugGroup);

    // Contact AO beneath mug (opacity 0.50)
    this._addContactDisc(this._tabletopPropsGroup, 'ContactAO_CeramicMug', mx, mz, 64, 0.50, 0.55);
  }

  /**
   * 4. Enlarged Framed Botanical Herbarium Plate: 62×84 cm thin black frame on back wall right (§9.4)
   */
  _buildFramedWallPrint() {
    const W = 620; // 62 cm (§9.4 enlarged from 50×70 cm)
    const H = 840; // 84 cm
    const D = 28;  // 2.8 cm frame depth
    const rail = 18;

    const fx = 595;
    const fy = 265; // Cleanly framed on open back wall right between column and FloorLamp, clear of HUD (§9.5)
    const fz = SHELL_DIMS.BACK_WALL_Z + D * 0.5;

    const frameGroup = new THREE.Group();
    frameGroup.name = 'Prop_FramedBotanicalPrint_62x84';
    frameGroup.position.set(fx, fy, fz);

    const framePbr = this._trackPBR(createBrushedMetalPBR([30, 32, 35], 0.38, 0.48, this.anisotropy));
    const frameMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'WallFrameBlackMat',
        color: new THREE.Color('#FFFFFF'),
        map: framePbr.map,
        roughnessMap: framePbr.roughnessMap,
        normalMap: framePbr.normalMap,
        normalScale: new THREE.Vector2(0.3, 0.3),
        roughness: 1.0,
        metalness: 0.35,
      })
    );

    const addRail = (rw, rh, x, y) => {
      const m = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(rw, rh, D)), frameMat);
      m.position.set(x, y, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      frameGroup.add(m);
    };
    addRail(W, rail, 0, H * 0.5 - rail * 0.5);
    addRail(W, rail, 0, -H * 0.5 + rail * 0.5);
    addRail(rail, H - rail * 2, -W * 0.5 + rail * 0.5, 0);
    addRail(rail, H - rail * 2, W * 0.5 - rail * 0.5, 0);

    // Backing board + botanical herbarium specimen plate
    const platePbr = this._trackPBR(createBotanicalPlatePBR(this.anisotropy));
    const plateMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'BotanicalLineArtMat',
        color: new THREE.Color('#FFFFFF'),
        map: platePbr.map,
        roughnessMap: platePbr.roughnessMap,
        normalMap: platePbr.normalMap,
        normalScale: new THREE.Vector2(0.25, 0.25),
        roughness: 1.0,
        metalness: 0.0,
      })
    );
    const artMesh = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(W - rail * 2, H - rail * 2)),
      plateMat
    );
    artMesh.position.z = 2;
    artMesh.receiveShadow = true;
    frameGroup.add(artMesh);

    // Subtle low-glare museum glass cover
    const glassMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'FrameGlassMat',
        color: new THREE.Color('#FFFFFF'),
        roughness: 0.14,
        metalness: 0.0,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
      })
    );
    const glass = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(W - rail * 2, H - rail * 2)),
      glassMat
    );
    glass.position.z = D * 0.5 - 3;
    frameGroup.add(glass);

    this._framedPrintGroup.add(frameGroup);

    // Wall-to-frame Contact AO directly behind the frame (opacity 0.42)
    const tex = this.roomShell?._rectAoTex || this.roomShell?._createRectContactAOTexture?.();
    const wallAo = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(W + 84, H + 84)),
      this._trackMat(
        new THREE.MeshBasicMaterial({
          map: tex || getContactShadowTexture(),
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        })
      )
    );
    wallAo.name = 'ContactAO_FramedPrintWall';
    wallAo.position.set(fx + 6, fy - 8, SHELL_DIMS.BACK_WALL_Z + 3);
    wallAo.renderOrder = 1;
    this._framedPrintGroup.add(wallAo);
  }

  /**
   * 5. Solid 3D Potted Houseplant on the Left Window Sill (terracotta pot + soil + 16 3D V-folded PBR leaves) (§9.4)
   */
  _buildWindowSillPlant() {
    const winSillTopY = SHELL_DIMS.FLOOR_Y + SHELL_DIMS.WIN_SILL_H + 5; // -15 mm (top of WinSillLedge)
    const px = SHELL_DIMS.LEFT_WALL_X - 36;
    const pz = -780;

    const plantGroup = new THREE.Group();
    plantGroup.name = 'Prop_WindowSill3DPottedPlant';
    plantGroup.position.set(px, winSillTopY, pz);

    // Warm unglazed terracotta-stoneware planter (H=12.5 cm, Ø=14 cm)
    const potPbr = this._trackPBR(createStonewarePBR([134, 96, 76], 0.82, this.anisotropy));
    const potMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'SillPotMat',
        color: new THREE.Color('#FFFFFF'),
        map: potPbr.map,
        roughnessMap: potPbr.roughnessMap,
        normalMap: potPbr.normalMap,
        normalScale: new THREE.Vector2(0.38, 0.38),
        roughness: 1.0,
        metalness: 0.0,
      })
    );
    const potProfile = [
      new THREE.Vector2(0.8, 0),
      new THREE.Vector2(48, 0),
      new THREE.Vector2(66, 118),
      new THREE.Vector2(70, 125),
      new THREE.Vector2(61, 125),
      new THREE.Vector2(57, 102),
      new THREE.Vector2(0.8, 98),
    ];
    const pot = new THREE.Mesh(this._trackGeo(new THREE.LatheGeometry(potProfile, 26)), potMat);
    pot.castShadow = true;
    pot.receiveShadow = true;
    plantGroup.add(pot);

    // Organic dark potting soil disc inside rim (no normalMap on CircleGeometry)
    const soilMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'SillPotSoilMat',
        color: new THREE.Color('#342B22'),
        roughness: 0.96,
        metalness: 0.0,
      })
    );
    const soil = new THREE.Mesh(
      this._trackGeo(new THREE.CircleGeometry(57, 22).rotateX(-Math.PI / 2)),
      soilMat
    );
    soil.position.y = 104;
    soil.receiveShadow = true;
    plantGroup.add(soil);

    // 16 solid 3D V-folded arched botanical leaves with 3-map PBR (replaces flat silhouette)
    const leafPbr = this._trackPBR(createBotanicalLeafPBR(this.anisotropy));
    const leafMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'SillPlant3DLeafMat',
        color: new THREE.Color('#FFFFFF'),
        map: leafPbr.map,
        roughnessMap: leafPbr.roughnessMap,
        normalMap: leafPbr.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        alphaMap: leafPbr.alphaMap,
        alphaTest: 0.45,
        transparent: false,
        side: THREE.DoubleSide,
        roughness: 1.0,
        metalness: 0.0,
      })
    );

    const leafCount = 16;
    for (let i = 0; i < leafCount; i++) {
      const h = hash2(i, 19);
      const isInner = i < 6;
      const leafH = (isInner ? 135 : 175) + h * 85;
      const leafW = (isInner ? 44 : 56) + hash2(i, 53) * 22;
      const geo = this._trackGeo(new THREE.PlaneGeometry(leafW, leafH, 4, 8));
      const pos = geo.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const xNorm = pos.getX(v) / (leafW * 0.5); // -1..+1
        const yNorm = Math.max(0, Math.min(1, (pos.getY(v) + leafH * 0.5) / leafH));
        // Natural V-fold along midrib + graceful outward botanical arch
        const vFold = Math.abs(xNorm) * 7.5 * Math.sin(yNorm * Math.PI);
        const arch = Math.pow(yNorm, 1.75) * (isInner ? 28 + h * 26 : 52 + h * 54);
        pos.setY(v, yNorm * leafH);
        pos.setZ(v, arch - vFold);
      }
      geo.computeVertexNormals();

      const blade = new THREE.Mesh(geo, leafMat);
      blade.position.set(
        (hash2(i, 7) - 0.5) * 32,
        102,
        (hash2(i, 11) - 0.5) * 32
      );
      blade.rotation.y = (i / leafCount) * Math.PI * 2 + hash2(i, 31) * 0.32;
      blade.rotation.x = (isInner ? 0.08 : 0.22) + hash2(i, 43) * 0.32;
      blade.castShadow = true;
      blade.receiveShadow = true;
      plantGroup.add(blade);
    }

    this._windowSillPlantGroup.add(plantGroup);

    // Pot-to-sill Contact AO (opacity 0.48)
    this._addContactDisc(
      this._windowSillPlantGroup,
      'ContactAO_WindowSillPlant',
      px,
      pz,
      86,
      0.48,
      winSillTopY + 0.6
    );
  }

  /**
   * 6. Brushed Metal Long-Spout Watering Can (tabletop right side; floor beside plinth in museum)
   */
  _buildWateringCan() {
    const canPbr = this._trackPBR(createBrushedMetalPBR([116, 110, 102], 0.34, 0.46, this.anisotropy));
    const canMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'WateringCanMetalMat',
        color: new THREE.Color('#FFFFFF'),
        map: canPbr.map,
        roughnessMap: canPbr.roughnessMap,
        normalMap: canPbr.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 1.0,
        metalness: 0.86,
        envMapIntensity: 1.2,
      })
    );

    this._wateringCanGroup = new THREE.Group();
    this._wateringCanGroup.name = 'Prop_MetalWateringCan';

    // Tapered architectural cylindrical vessel (base Ø=9.6 cm, top Ø=7.2 cm, H=12.8 cm)
    const bodyProfile = [
      new THREE.Vector2(0.8, 0),
      new THREE.Vector2(48, 0),
      new THREE.Vector2(48, 8),
      new THREE.Vector2(36, 126),
      new THREE.Vector2(37, 128),
      new THREE.Vector2(34, 128),
      new THREE.Vector2(33, 102),
      new THREE.Vector2(0.8, 100),
    ];
    const body = new THREE.Mesh(this._trackGeo(new THREE.LatheGeometry(bodyProfile, 28)), canMat);
    body.castShadow = true;
    body.receiveShadow = true;
    this._wateringCanGroup.add(body);

    // Half-moon splash guard lid at front top (avoid CircleGeometry center pole with normalMap)
    const lidMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'WateringCanLidMat',
        color: new THREE.Color('#746E66'),
        roughness: 0.40,
        metalness: 0.86,
        envMapIntensity: 1.2,
      })
    );
    const lid = new THREE.Mesh(
      this._trackGeo(new THREE.CircleGeometry(35, 24, -Math.PI * 0.5, Math.PI).rotateX(-Math.PI / 2)),
      lidMat
    );
    lid.position.y = 127;
    lid.castShadow = true;
    this._wateringCanGroup.add(lid);

    // Slender long gooseneck spout (~17.5 cm reach)
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(38, 22, 0),
      new THREE.Vector3(96, 56, 0),
      new THREE.Vector3(148, 118, 0),
      new THREE.Vector3(176, 152, 0),
    ]);
    const spoutGeo = this._trackGeo(new THREE.TubeGeometry(spoutCurve, 22, 5.2, 10, false));
    // Taper spout gently toward tip
    const sPos = spoutGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const t = Math.max(0, Math.min(1, (sPos.getX(i) - 38) / 140));
      const cPt = spoutCurve.getPoint(t);
      const shrink = 1 - t * 0.42;
      sPos.setY(i, cPt.y + (sPos.getY(i) - cPt.y) * shrink);
      sPos.setZ(i, cPt.z + (sPos.getZ(i) - cPt.z) * shrink);
    }
    spoutGeo.computeVertexNormals();
    const spout = new THREE.Mesh(spoutGeo, canMat);
    spout.castShadow = true;
    spout.receiveShadow = true;
    this._wateringCanGroup.add(spout);

    // Slender curved rear strap handle
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-34, 116, 0),
      new THREE.Vector3(-74, 112, 0),
      new THREE.Vector3(-82, 62, 0),
      new THREE.Vector3(-68, 20, 0),
      new THREE.Vector3(-44, 14, 0),
    ]);
    const handle = new THREE.Mesh(
      this._trackGeo(new THREE.TubeGeometry(handleCurve, 20, 3.8, 8, false)),
      canMat
    );
    handle.castShadow = true;
    handle.receiveShadow = true;
    this._wateringCanGroup.add(handle);

    // Contact AO attached beneath the watering can so it relocates automatically between desk & museum
    this._addContactDisc(this._wateringCanGroup, 'ContactAO_WateringCan', 0, 0, 76, 0.50, 0.55);

    this._wateringCanGroup.position.set(228, 0, -82);
    this._wateringCanGroup.rotation.y = -2.28;
    this.group.add(this._wateringCanGroup);
  }

  /**
   * 7. Under-Desk Woven Wool Bouclé Rug (190×140×0.8 cm) with braided edge binding & cotton fringe (§9.4)
   */
  _buildWovenRug() {
    const W = 1900;
    const D = 1400;
    const T = 8;
    const cx = -160;
    const cz = -180;
    const floorY = SHELL_DIMS.FLOOR_Y;

    const rugPbr = this._trackPBR(createWovenRugPBR(this.anisotropy));
    const rugMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'WovenBoucleRugMat',
        color: new THREE.Color('#FFFFFF'),
        map: rugPbr.map,
        roughnessMap: rugPbr.roughnessMap,
        normalMap: rugPbr.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 1.0,
        metalness: 0.0,
      })
    );

    const rugBody = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(W, T, D)), rugMat);
    rugBody.name = 'Prop_WovenRug_190x140';
    rugBody.position.set(cx, floorY + T * 0.5, cz);
    rugBody.castShadow = false;
    rugBody.receiveShadow = true;
    this._rugGroup.add(rugBody);

    // Braided cotton edge binding along both long edges
    const bindMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'RugBindingMat',
        color: new THREE.Color('#ACA395'),
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    for (const sz of [-D * 0.5 - 4, D * 0.5 + 4]) {
      const strip = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(W + 8, T - 1, 10)), bindMat);
      strip.position.set(cx, floorY + (T - 1) * 0.5, cz + sz);
      strip.receiveShadow = true;
      this._rugGroup.add(strip);
    }

    // Woven cotton fringe strips on left & right short ends (2 draw calls total)
    const fringeMaps = this._trackPBR(createRugFringeMaps(this.anisotropy));
    const fringeMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'RugFringeMat',
        color: new THREE.Color('#FFFFFF'),
        map: fringeMaps.map,
        alphaMap: fringeMaps.alphaMap,
        alphaTest: 0.42,
        roughness: 0.94,
        metalness: 0.0,
      })
    );
    const fringeLen = 78;
    const rightFringe = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(D, fringeLen).rotateX(-Math.PI / 2).rotateY(Math.PI * 0.5)),
      fringeMat
    );
    rightFringe.name = 'Prop_WovenRug_FringeRight';
    rightFringe.position.set(cx + W * 0.5 + fringeLen * 0.5 - 2, floorY + 2.2, cz);
    rightFringe.receiveShadow = true;
    this._rugGroup.add(rightFringe);

    const leftFringe = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(D, fringeLen).rotateX(-Math.PI / 2).rotateY(-Math.PI * 0.5)),
      fringeMat
    );
    leftFringe.name = 'Prop_WovenRug_FringeLeft';
    leftFringe.position.set(cx - W * 0.5 - fringeLen * 0.5 + 2, floorY + 2.2, cz);
    leftFringe.receiveShadow = true;
    this._rugGroup.add(leftFringe);

    // Subtle under-rug Contact AO (opacity 0.40)
    this._addRectContact(
      this._rugGroup,
      'ContactAO_WovenRug',
      cx,
      cz,
      W + 90,
      D + 90,
      0.40,
      floorY + 0.5
    );
  }

  /**
   * 8. Minimalist Wood & Woven-Cane Side Chair beside desk right (Seat H=45 cm, Backrest H=78 cm) (§9.4)
   */
  _buildSideChair() {
    const floorY = SHELL_DIMS.FLOOR_Y;
    const woodPbr = this._trackPBR(createChairWoodPBR(this.anisotropy));
    const woodMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'SideChairWoodMat',
        color: new THREE.Color('#FFFFFF'),
        map: woodPbr.map,
        roughnessMap: woodPbr.roughnessMap,
        normalMap: woodPbr.normalMap,
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughness: 1.0,
        metalness: 0.0,
      })
    );

    const canePbr = this._trackPBR(createWovenCanePBR(this.anisotropy));
    const caneMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'SideChairCaneMat',
        color: new THREE.Color('#FFFFFF'),
        map: canePbr.map,
        roughnessMap: canePbr.roughnessMap,
        normalMap: canePbr.normalMap,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 1.0,
        metalness: 0.0,
      })
    );

    const chair = new THREE.Group();
    chair.name = 'Prop_WoodCaneSideChair';
    const seatY = 450; // 45 cm ergonomic dining/studio seat height
    const seatW = 440;
    const seatD = 430;
    const railW = 34;
    const railH = 32;

    // 4-sided wooden seat apron framing the recessed woven cane inlay
    const addSeatRail = (w, h, d, x, y, z) => {
      const m = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(w, h, d)), woodMat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      chair.add(m);
    };
    addSeatRail(seatW, railH, railW, 0, seatY - railH * 0.5, seatD * 0.5 - railW * 0.5);
    addSeatRail(seatW, railH, railW, 0, seatY - railH * 0.5, -seatD * 0.5 + railW * 0.5);
    addSeatRail(railW, railH, seatD - railW * 2, -seatW * 0.5 + railW * 0.5, seatY - railH * 0.5, 0);
    addSeatRail(railW, railH, seatD - railW * 2, seatW * 0.5 - railW * 0.5, seatY - railH * 0.5, 0);

    // Woven rattan cane seat inlay
    const canePanel = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(seatW - railW * 1.8, 10, seatD - railW * 1.8)),
      caneMat
    );
    canePanel.name = 'SideChair_WovenCaneSeat';
    canePanel.position.set(0, seatY - 6, 0);
    canePanel.castShadow = true;
    canePanel.receiveShadow = true;
    chair.add(canePanel);

    // 4 gently splayed tapered wooden legs (openEnded=true avoids CylinderGeometry cap-pole NaN)
    const legGeo = this._trackGeo(new THREE.CylinderGeometry(16, 11.5, seatY, 16, 1, true));
    const legSpecs = [
      { x: -186, z: 182, rx: 0.055, rz: -0.055 },
      { x: 186, z: 182, rx: 0.055, rz: 0.055 },
      { x: -186, z: -182, rx: -0.055, rz: -0.055 },
      { x: 186, z: -182, rx: -0.055, rz: 0.055 },
    ];
    legSpecs.forEach((l, idx) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.name = `SideChair_Leg_${idx + 1}`;
      leg.position.set(l.x, seatY * 0.5, l.z);
      leg.rotation.set(l.rx, 0, l.rz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      chair.add(leg);

      // Floor Contact AO under each splayed foot (opacity 0.48)
      const footX = l.x + Math.sin(l.rz) * (seatY * 0.5);
      const footZ = l.z + Math.sin(l.rx) * (seatY * 0.5);
      this._addContactDisc(chair, `ContactAO_ChairLeg_${idx + 1}`, footX, footZ, 42, 0.48, 1.0);
    });

    // Side & center stretchers
    const sideStrGeo = this._trackGeo(new THREE.CylinderGeometry(9, 9, 368, 12, 1, true));
    for (const sx of [-194, 194]) {
      const s = new THREE.Mesh(sideStrGeo, woodMat);
      s.position.set(sx, 165, 0);
      s.rotation.x = Math.PI * 0.5;
      s.castShadow = true;
      s.receiveShadow = true;
      chair.add(s);
    }
    const crossStr = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(9, 9, 386, 12, 1, true)),
      woodMat
    );
    crossStr.position.set(0, 165, 0);
    crossStr.rotation.z = Math.PI * 0.5;
    crossStr.castShadow = true;
    crossStr.receiveShadow = true;
    chair.add(crossStr);

    // 2 slender angled rear stiles rising from seat (45 cm) to backrest top (78 cm -> world y=+60 mm!)
    const stileH = 340;
    const stileGeo = this._trackGeo(new THREE.CylinderGeometry(14, 16, stileH, 16, 1, true));
    for (const sx of [-182, 182]) {
      const stile = new THREE.Mesh(stileGeo, woodMat);
      stile.position.set(sx, seatY + stileH * 0.48, -196);
      stile.rotation.x = -0.11;
      stile.castShadow = true;
      stile.receiveShadow = true;
      chair.add(stile);
    }

    // Curved bentwood ergonomic backrest rail (H=78 cm at top edge)
    const backCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-212, 738, -158),
      new THREE.Vector3(-140, 748, -220),
      new THREE.Vector3(0, 756, -242),
      new THREE.Vector3(140, 748, -220),
      new THREE.Vector3(212, 738, -158),
    ]);
    const backGeo = this._trackGeo(new THREE.TubeGeometry(backCurve, 28, 28, 12, false));
    // Flatten tube vertically into an architectural bentwood crest rail (H~92 mm × D~26 mm)
    const bPos = backGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const x = bPos.getX(i);
      const t = Math.max(0, Math.min(1, (x + 212) / 424));
      const cPt = backCurve.getPoint(t);
      bPos.setY(i, cPt.y + (bPos.getY(i) - cPt.y) * 1.68);
      bPos.setZ(i, cPt.z + (bPos.getZ(i) - cPt.z) * 0.48);
    }
    backGeo.computeVertexNormals();
    const backrest = new THREE.Mesh(backGeo, woodMat);
    backrest.name = 'SideChair_BentwoodBackrest';
    backrest.castShadow = true;
    backrest.receiveShadow = true;
    chair.add(backrest);

    // Sculpted rounded end-caps for the bentwood crest rail (prevents open TubeGeometry ends)
    const capGeo = this._trackGeo(new THREE.SphereGeometry(27, 12, 10));
    for (const sx of [-212, 212]) {
      const cap = new THREE.Mesh(capGeo, woodMat);
      cap.position.set(sx, 738, -158);
      cap.scale.set(0.65, 1.68, 0.48);
      cap.castShadow = true;
      cap.receiveShadow = true;
      chair.add(cap);
    }

    // Position cleanly beside right-rear of desk, well clear of FloorLamp (760, -720, -800) & desk corner (390, -330)
    chair.position.set(515, floorY, -540);
    chair.rotation.y = -2.18;
    this._chairGroup.add(chair);
  }

  /**
   * 9. Under-Desk Woven Seagrass Storage Basket (36×28×24 cm) w/ linen rolls + Floor Monograph Stack (§9.4)
   */
  _buildUnderDeskProps() {
    const rugTopY = SHELL_DIMS.FLOOR_Y + 8;

    // A. Woven Seagrass Storage Basket (36×28×24 cm)
    const basketPbr = this._trackPBR(createWovenBasketPBR(this.anisotropy));
    const basketMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'WovenBasketMat',
        color: new THREE.Color('#FFFFFF'),
        map: basketPbr.map,
        roughnessMap: basketPbr.roughnessMap,
        normalMap: basketPbr.normalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 1.0,
        metalness: 0.0,
      })
    );

    const basketGroup = new THREE.Group();
    basketGroup.name = 'Prop_UnderDeskWovenBasket';
    const bx = -420;
    const bz = -145;
    basketGroup.position.set(bx, rugTopY, bz);
    basketGroup.rotation.y = 0.22;

    // Tapered coiled basket shell (r >= 0.8 at bottom axis to prevent HalfFloat Bloom NaN)
    const bProfile = [
      new THREE.Vector2(0.8, 0),
      new THREE.Vector2(142, 0),
      new THREE.Vector2(168, 120),
      new THREE.Vector2(180, 232),
      new THREE.Vector2(182, 240),
      new THREE.Vector2(168, 240),
      new THREE.Vector2(158, 118),
      new THREE.Vector2(134, 14),
      new THREE.Vector2(0.8, 14),
    ];
    const basketMesh = new THREE.Mesh(this._trackGeo(new THREE.LatheGeometry(bProfile, 28)), basketMat);
    basketMesh.scale.set(1.0, 1.0, 0.78); // 360×280×240 mm (36×28×24 cm)
    basketMesh.castShadow = true;
    basketMesh.receiveShadow = true;
    basketGroup.add(basketMesh);

    // 2 braided side loop handles
    for (const side of [-1, 1]) {
      const hCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 172, 232, -46),
        new THREE.Vector3(side * 188, 266, 0),
        new THREE.Vector3(side * 172, 232, 46),
      ]);
      const hMesh = new THREE.Mesh(
        this._trackGeo(new THREE.TubeGeometry(hCurve, 14, 7.5, 8, false)),
        basketMat
      );
      hMesh.castShadow = true;
      basketGroup.add(hMesh);
    }

    // 2 softly rolled muted linen throws tucked inside basket (openEnded=true)
    const linenColors = ['#C8C2B6', '#868D85'];
    linenColors.forEach((hex, idx) => {
      const rollMat = this._trackMat(
        new THREE.MeshStandardMaterial({
          name: `BasketLinenRollMat_${idx + 1}`,
          color: new THREE.Color(hex),
          roughness: 0.92,
          metalness: 0.0,
        })
      );
      const roll = new THREE.Mesh(
        this._trackGeo(new THREE.CylinderGeometry(48, 52, 230, 16, 1, true)),
        rollMat
      );
      roll.position.set(idx === 0 ? -48 : 54, 152, idx === 0 ? -12 : 16);
      roll.rotation.set(idx === 0 ? 0.14 : -0.18, 0, idx === 0 ? 0.22 : -0.26);
      roll.castShadow = true;
      roll.receiveShadow = true;
      basketGroup.add(roll);
    });

    this._underDeskGroup.add(basketGroup);
    this._addContactDisc(this._underDeskGroup, 'ContactAO_UnderDeskBasket', bx, bz, 205, 0.48, rugTopY + 0.8);

    // B. Under-Desk Floor Monograph Stack (2 large-format archival books 30×23×3.5 cm)
    const floorBookGroup = new THREE.Group();
    floorBookGroup.name = 'Prop_UnderDeskBookStack';
    const fx = 115;
    const fz = -255;
    floorBookGroup.position.set(fx, rugTopY, fz);

    const fPageMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'FloorBookPagesMat',
        color: new THREE.Color('#DDD8CE'),
        roughness: 0.90,
        metalness: 0.0,
      })
    );
    const floorBooks = [
      { w: 300, h: 36, d: 230, rotY: -0.22, hex: '#545855', t1: 'ARCHITECTURAL PLATES', t2: 'ARCHIVE II' },
      { w: 288, h: 34, d: 222, rotY: -0.08, hex: '#71685E', t1: 'BOTANICAL SPECIMENS', t2: 'FOLIO' },
    ];
    let fy = 0;
    floorBooks.forEach((b, idx) => {
      const cPbr = this._trackPBR(createBookCoverPBR(b.hex, b.t1, b.t2, this.anisotropy));
      const cMat = this._trackMat(
        new THREE.MeshStandardMaterial({
          name: `FloorBookCoverMat_${idx + 1}`,
          color: new THREE.Color('#FFFFFF'),
          map: cPbr.map,
          roughnessMap: cPbr.roughnessMap,
          normalMap: cPbr.normalMap,
          normalScale: new THREE.Vector2(0.32, 0.32),
          roughness: 1.0,
          metalness: 0.0,
        })
      );
      const bk = new THREE.Group();
      bk.position.set(idx * 6, fy, idx * -8);
      bk.rotation.y = b.rotY;

      const body = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(b.w, b.h, b.d)), cMat);
      body.position.y = b.h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      bk.add(body);

      const pageEdge = new THREE.Mesh(
        this._trackGeo(new THREE.BoxGeometry(b.w - 8, b.h - 7, b.d - 4)),
        fPageMat
      );
      pageEdge.position.set(4, b.h * 0.5, 2);
      bk.add(pageEdge);

      floorBookGroup.add(bk);
      fy += b.h;
    });

    this._underDeskGroup.add(floorBookGroup);
    this._addRectContact(
      this._underDeskGroup,
      'ContactAO_UnderDeskBooks',
      fx,
      fz,
      360,
      290,
      0.48,
      rugTopY + 0.8,
      -0.22
    );
  }

  applySceneMode(sceneId = 'concrete') {
    const isMuseum = sceneId === 'museum';
    // §9.4 Dark Museum Mode: hide ALL domestic props (desk, tabletop props, framed print,
    // window-sill plant, watering can, rug, side chair, under-desk basket/books) so only the
    // monolithic plinth + Bio Mesh column appear beneath the overhead volumetric spotlight cone.
    this._deskGroup.visible = !isMuseum;
    this._tabletopPropsGroup.visible = !isMuseum;
    this._framedPrintGroup.visible = !isMuseum;
    this._windowSillPlantGroup.visible = !isMuseum;
    this._wateringCanGroup.visible = !isMuseum;
    this._rugGroup.visible = !isMuseum;
    this._chairGroup.visible = !isMuseum;
    this._underDeskGroup.visible = !isMuseum;

    if (!isMuseum) {
      // Desk scenes: watering can frames right-rear of hero column cleanly inside 58% hero view
      this._wateringCanGroup.position.set(228, 0, -82);
      this._wateringCanGroup.rotation.y = -2.28;
    }
  }

  dispose() {
    this._geometries.forEach((g) => g.dispose());
    this._geometries = [];
    this._materials.forEach((m) => m.dispose());
    this._materials = [];
    this._textures.forEach((t) => t.dispose());
    this._textures = [];
  }
}
