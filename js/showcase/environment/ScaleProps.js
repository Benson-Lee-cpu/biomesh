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
 * Exact SOP §5 Dimensions:
 *  1. Desk (concrete/oak/walnut): 120×60×3 cm tabletop (top at y=0), 4 cylindrical legs r=2 cm, total H=72 cm
 *     (museum mode hides desk and uses RoomShell's monolithic gallery plinth instead)
 *  2. Book Stack: 3 offset books ~24×17×3 cm, low-saturation matte linen covers + understated title (no fake publisher)
 *  3. Ceramic Mug: H=9 cm, mouth Ø=8 cm, matte stoneware roughness ~0.80
 *  4. Framed Botanical Line-Art Print: 50×70 cm thin black frame on back wall right
 *  5. Small Backlit Potted Plant Silhouette: window sill pot + alpha-cutout curved leaf cards
 *  6. Metal Long-Spout Watering Can: brushed pewter/dark-bronze gooseneck can on tabletop right side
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
 * Procedural 50×70 cm Botanical Line-Art Archival Plate (512×720, zero fake brands/publishers)
 */
function createBotanicalPlatePBR(anisotropy = 4) {
  const W = 512;
  const H = 716;
  const aCan = makeCanvas(W, H);
  const rCan = makeCanvas(W, H);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');

  // Warm archival rag paper mat (#E1DCD2) with subtle cotton grain
  aCtx.fillStyle = '#E1DCD2';
  aCtx.fillRect(0, 0, W, H);

  const heights = new Float32Array(W * H);
  const rImg = rCtx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const n = hash2(x, y);
      const rough = 0.87 + (n - 0.5) * 0.06;
      const idx = (y * W + x) * 4;
      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
      heights[y * W + x] = 0.5 + (n - 0.5) * 0.10;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  // Subtle inner plate indentation rectangle
  const padX = 52;
  const padY = 64;
  aCtx.fillStyle = '#E8E3D9';
  aCtx.fillRect(padX, padY, W - padX * 2, H - padY * 2);
  aCtx.strokeStyle = 'rgba(42, 46, 44, 0.24)';
  aCtx.lineWidth = 1.2;
  aCtx.strokeRect(padX, padY, W - padX * 2, H - padY * 2);

  // Minimalist botanical ink line-drawing: Platycerium staghorn antler fronds & shield base
  const cx = W * 0.5;
  const baseY = H * 0.66;
  aCtx.strokeStyle = '#2B2F2C';
  aCtx.lineCap = 'round';
  aCtx.lineJoin = 'round';

  // Shield frond rosette ribs (basal lobe)
  aCtx.lineWidth = 1.6;
  aCtx.beginPath();
  aCtx.ellipse(cx, baseY + 12, 62, 54, 0, Math.PI * 0.9, Math.PI * 2.1);
  aCtx.stroke();

  for (let i = -3; i <= 3; i++) {
    aCtx.lineWidth = 0.9;
    aCtx.strokeStyle = 'rgba(43, 47, 44, 0.58)';
    aCtx.beginPath();
    aCtx.moveTo(cx, baseY + 26);
    aCtx.quadraticCurveTo(cx + i * 16, baseY - 2, cx + i * 19, baseY - 30 + Math.abs(i) * 5);
    aCtx.stroke();
  }

  // Forking fertile antler fronds (3 graceful botanical branches)
  const drawAntler = (ox, oy, dirX, scaleY) => {
    aCtx.strokeStyle = '#262A27';
    aCtx.lineWidth = 1.9;
    aCtx.beginPath();
    aCtx.moveTo(ox, oy);
    aCtx.bezierCurveTo(
      ox + dirX * 45, oy - 75 * scaleY,
      ox + dirX * 92, oy - 155 * scaleY,
      ox + dirX * 72, oy - 240 * scaleY
    );
    aCtx.stroke();

    // Primary bifurcation
    aCtx.lineWidth = 1.45;
    aCtx.beginPath();
    aCtx.moveTo(ox + dirX * 66, oy - 135 * scaleY);
    aCtx.bezierCurveTo(
      ox + dirX * 108, oy - 165 * scaleY,
      ox + dirX * 124, oy - 205 * scaleY,
      ox + dirX * 116, oy - 252 * scaleY
    );
    aCtx.stroke();

    // Secondary terminal fork
    aCtx.lineWidth = 1.15;
    aCtx.beginPath();
    aCtx.moveTo(ox + dirX * 76, oy - 196 * scaleY);
    aCtx.quadraticCurveTo(
      ox + dirX * 46, oy - 228 * scaleY,
      ox + dirX * 34, oy - 266 * scaleY
    );
    aCtx.stroke();

    // Delicate parallel frond contour edge
    aCtx.strokeStyle = 'rgba(43, 47, 44, 0.42)';
    aCtx.lineWidth = 0.85;
    aCtx.beginPath();
    aCtx.moveTo(ox + dirX * 8, oy - 6);
    aCtx.bezierCurveTo(
      ox + dirX * 56, oy - 78 * scaleY,
      ox + dirX * 102, oy - 152 * scaleY,
      ox + dirX * 82, oy - 236 * scaleY
    );
    aCtx.stroke();
  };

  drawAntler(cx - 10, baseY - 12, -1.0, 1.04);
  drawAntler(cx + 12, baseY - 16, 1.0, 0.96);
  drawAntler(cx - 2, baseY - 20, -0.38, 1.12);

  // Small architectural cellular pore cross-section inset (bottom right of plate)
  const insetX = W - 132;
  const insetY = H - 154;
  aCtx.strokeStyle = 'rgba(43, 47, 44, 0.55)';
  aCtx.lineWidth = 1.0;
  aCtx.beginPath();
  aCtx.arc(insetX, insetY, 32, 0, Math.PI * 2);
  aCtx.stroke();
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    aCtx.beginPath();
    aCtx.ellipse(
      insetX + Math.cos(ang) * 14,
      insetY + Math.sin(ang) * 14,
      6.5,
      4.2,
      ang,
      0,
      Math.PI * 2
    );
    aCtx.stroke();
  }

  // Minimalist archival specimen notation (NO fake brand / publisher)
  aCtx.fillStyle = 'rgba(38, 42, 39, 0.72)';
  aCtx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
  aCtx.textAlign = 'left';
  aCtx.fillText('FIG. 01 — PLATYCERIUM WILLINCKII', padX + 20, H - padY - 32);
  aCtx.fillStyle = 'rgba(38, 42, 39, 0.45)';
  aCtx.font = '400 10px "JetBrains Mono", ui-monospace, monospace';
  aCtx.fillText('EPIPHYTIC MORPHOLOGY · SCALE 1:5', padX + 20, H - padY - 14);

  const nCan = buildSimpleNormalCanvas(heights, W, H, 0.9);
  return {
    map: toTex(aCan, true, 1, 1, anisotropy),
    roughnessMap: toTex(rCan, false, 1, 1, anisotropy),
    normalMap: toTex(nCan, false, 1, 1, anisotropy),
  };
}

/**
 * Procedural alpha-cutout lance-leaf texture for the backlit window-sill silhouette plant
 */
function createSilhouetteLeafMaps(anisotropy = 4) {
  const N = 256;
  const aCan = makeCanvas(N);
  const alphaCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const alCtx = alphaCan.getContext('2d');

  // Low-saturation dark olive-slate silhouette tone
  aCtx.fillStyle = '#2B3529';
  aCtx.fillRect(0, 0, N, N);
  // Subtle central vein
  aCtx.strokeStyle = '#384435';
  aCtx.lineWidth = 3;
  aCtx.beginPath();
  aCtx.moveTo(N * 0.5, N * 0.96);
  aCtx.lineTo(N * 0.5, N * 0.08);
  aCtx.stroke();

  // Crisp botanical leaf silhouette alpha mask
  alCtx.fillStyle = '#000000';
  alCtx.fillRect(0, 0, N, N);
  alCtx.fillStyle = '#FFFFFF';
  alCtx.beginPath();
  alCtx.moveTo(N * 0.5, N * 0.96);
  alCtx.bezierCurveTo(N * 0.24, N * 0.72, N * 0.20, N * 0.34, N * 0.5, N * 0.05);
  alCtx.bezierCurveTo(N * 0.80, N * 0.34, N * 0.76, N * 0.72, N * 0.5, N * 0.96);
  alCtx.closePath();
  alCtx.fill();

  const map = toTex(aCan, true, 1, 1, anisotropy);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const alphaMap = toTex(alphaCan, false, 1, 1, anisotropy);
  alphaMap.wrapS = alphaMap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, alphaMap };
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

    this.group.add(this._deskGroup);
    this.group.add(this._tabletopPropsGroup);

    this._buildDesk();
    this._buildBookStack();
    this._buildCeramicMug();
    this._buildFramedWallPrint();
    this._buildWindowSillPlant();
    this._buildWateringCan();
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
   * 4. Framed Botanical Line-Art Print: 50×70 cm thin black frame, hung on back wall right
   */
  _buildFramedWallPrint() {
    const W = 500; // 50 cm
    const H = 700; // 70 cm
    const D = 26;  // 2.6 cm frame depth
    const rail = 16;

    const fx = 420;
    const fy = 280; // Positioned cleanly on back wall right, below top-right HUD buttons (§9.5)
    const fz = SHELL_DIMS.BACK_WALL_Z + D * 0.5;

    const frameGroup = new THREE.Group();
    frameGroup.name = 'Prop_FramedBotanicalPrint_50x70';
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

    // Backing board + botanical line-art plate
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

    this.group.add(frameGroup);

    // Wall-to-frame Contact AO directly behind the frame (opacity 0.42)
    const tex = this.roomShell?._rectAoTex || this.roomShell?._createRectContactAOTexture?.();
    const wallAo = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(W + 76, H + 76)),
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
    this.group.add(wallAo);
  }

  /**
   * 5. Small Backlit Silhouetted Potted Plant on the Left Window Sill (alpha leaf cards)
   */
  _buildWindowSillPlant() {
    const winSillTopY = SHELL_DIMS.FLOOR_Y + SHELL_DIMS.WIN_SILL_H + 5; // -15 mm (top of WinSillLedge)
    const px = SHELL_DIMS.LEFT_WALL_X - 42;
    const pz = -780; // Framed cleanly inside the lower-left visible window pane!

    const plantGroup = new THREE.Group();
    plantGroup.name = 'Prop_WindowSillSilhouettePlant';
    plantGroup.position.set(px, winSillTopY, pz);

    // Minimal matte dark-clay planter (H=11.5 cm, Ø=12.8 cm)
    const potPbr = this._trackPBR(createStonewarePBR([64, 60, 56], 0.85, this.anisotropy));
    const potMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'SillPotMat',
        color: new THREE.Color('#FFFFFF'),
        map: potPbr.map,
        roughnessMap: potPbr.roughnessMap,
        normalMap: potPbr.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 1.0,
        metalness: 0.0,
      })
    );
    const potProfile = [
      new THREE.Vector2(0.8, 0),
      new THREE.Vector2(46, 0),
      new THREE.Vector2(62, 110),
      new THREE.Vector2(64, 115),
      new THREE.Vector2(56, 115),
      new THREE.Vector2(52, 92),
      new THREE.Vector2(0.8, 90),
    ];
    const pot = new THREE.Mesh(this._trackGeo(new THREE.LatheGeometry(potProfile, 24)), potMat);
    pot.castShadow = true;
    pot.receiveShadow = true;
    plantGroup.add(pot);

    // Simple curved alpha-cutout leaf cards for clean backlit botanical silhouette
    const leafMaps = this._trackPBR(createSilhouetteLeafMaps(this.anisotropy));
    const leafMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'SilhouetteLeafCardMat',
        map: leafMaps.map,
        alphaMap: leafMaps.alphaMap,
        alphaTest: 0.45,
        transparent: false,
        side: THREE.DoubleSide,
        roughness: 0.72,
        metalness: 0.0,
      })
    );

    const leafCount = 14;
    for (let i = 0; i < leafCount; i++) {
      const h = hash2(i, 19);
      const leafH = 145 + h * 95;
      const leafW = 46 + hash2(i, 53) * 26;
      const geo = this._trackGeo(new THREE.PlaneGeometry(leafW, leafH, 2, 6));
      const pos = geo.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const yNorm = Math.max(0, Math.min(1, (pos.getY(v) + leafH * 0.5) / leafH)); // 0 base -> 1 tip
        pos.setY(v, yNorm * leafH);
        // Gentle outward botanical arch
        pos.setZ(v, Math.pow(yNorm, 1.85) * (38 + h * 46));
      }
      geo.computeVertexNormals();

      const blade = new THREE.Mesh(geo, leafMat);
      blade.position.set(
        (hash2(i, 7) - 0.5) * 28,
        92,
        (hash2(i, 11) - 0.5) * 28
      );
      blade.rotation.y = (i / leafCount) * Math.PI * 2 + hash2(i, 31) * 0.35;
      blade.rotation.x = 0.14 + hash2(i, 43) * 0.34;
      blade.castShadow = true;
      blade.receiveShadow = false;
      plantGroup.add(blade);
    }

    this.group.add(plantGroup);

    // Pot-to-sill Contact AO (opacity 0.48)
    this._addContactDisc(
      this.group,
      'ContactAO_WindowSillPlant',
      px,
      pz,
      82,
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

  applySceneMode(sceneId = 'concrete') {
    const isMuseum = sceneId === 'museum';
    this._deskGroup.visible = !isMuseum;
    this._tabletopPropsGroup.visible = !isMuseum;

    if (isMuseum) {
      // Restrained dark gallery mode: watering can sits quietly on floor beside right-rear of plinth
      this._wateringCanGroup.position.set(340, SHELL_DIMS.FLOOR_Y, -240);
      this._wateringCanGroup.rotation.y = -2.25;
    } else {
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
