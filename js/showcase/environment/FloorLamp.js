/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * STEP 9.3 — Realistic Standing Floor Lamp (`FloorLamp.js`)
 * ----------------------------------------------------------
 * Exact SOP §9.3 specifications (1 Three.js unit = 1 physical millimeter):
 *  - Placement: Right-rear floor beside the 120×60 cm desk, 40–60 cm from desk edge
 *    (desk right-back corner = (390, -330); lamp = (760, -720, -800) -> 59.8 cm clearance, never blocks specimen)
 *  - Total Height: 152 cm (1520 mm, within 150–160 cm; floor y = -720 -> shade top y = +800)
 *  - Base: Ø28 cm (r = 140 mm) weighted brushed bronze-black metal disc + calibrated Contact AO (opacity 0.52)
 *  - Stem: Ø2 cm (r = 10 mm) slender metal pole + switch collar
 *  - Shade: Woven linen/paper truncated cone (top Ø22 cm, bottom Ø28 cm, H 24 cm) w/ internal spider frame + frosted bulb
 *  - Materials: Full PBR (map + roughnessMap + normalMap):
 *      - Metal base/stem: metalness 0.80, roughnessMap centered 0.35
 *      - Linen shade: woven PBR + warm vertical emissiveMap (brightest at bulb height, triggers Bloom at night)
 *  - Lighting: Warm #FFD9A0 PointLight inside bulb + downward shadow-casting SpotLight (floor pool + desk spill)
 *      - Daytime (08:00–17:00): OFF
 *      - Evening/Night (>=19:00 / 22:30): Primary indoor warm light source!
 */

import * as THREE from 'three';
import { getContactShadowTexture, getLampHaloTexture } from '../proceduralAssets.js';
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

function buildNormalFromHeight(heights, N, strength = 1.5) {
  const can = makeCanvas(N);
  const ctx = can.getContext('2d');
  const img = ctx.createImageData(N, N);
  const d = img.data;
  const s = (x, y) => heights[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let nx = -(s(x + 1, y) - s(x - 1, y)) * strength;
      let ny = -(s(x, y + 1) - s(x, y - 1)) * strength;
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
  return can;
}

function toTex(canvas, isColor = false, rx = 1, ry = 1, aniso = 4) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

function createBronzeMetalPBR(aniso = 4) {
  const N = 256;
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    const streak = hash2(y, 19);
    for (let x = 0; x < N; x++) {
      const m = hash2(x * 0.3, y);
      const v = streak * 0.65 + m * 0.35;
      const delta = (v - 0.5) * 14;
      // Dark architectural bronze-black (#2C2621), roughness strictly ~0.35 (0.30–0.40)
      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(46 + delta);
      aImg.data[idx + 1] = clamp255(40 + delta * 0.9);
      aImg.data[idx + 2] = clamp255(35 + delta * 0.85);
      aImg.data[idx + 3] = 255;

      const rough = Math.max(0.30, Math.min(0.40, 0.35 + (v - 0.5) * 0.09));
      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * N + x] = 0.5 + (v - 0.5) * 0.18;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCan = buildNormalFromHeight(heights, N, 1.3);

  return {
    map: toTex(aCan, true, 2, 2, aniso),
    roughnessMap: toTex(rCan, false, 2, 2, aniso),
    normalMap: toTex(nCan, false, 2, 2, aniso),
  };
}

function createWovenLinenShadePBR(aniso = 4) {
  const N = 256;
  const aCan = makeCanvas(N);
  const rCan = makeCanvas(N);
  const eCan = makeCanvas(N);
  const aCtx = aCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  const eCtx = eCan.getContext('2d');
  const aImg = aCtx.createImageData(N, N);
  const rImg = rCtx.createImageData(N, N);
  const eImg = eCtx.createImageData(N, N);
  const heights = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    const vNorm = y / (N - 1); // 0=top rim -> 1=bottom rim
    // Backlit translucent bulb-falloff profile: brightest warm core at center bulb height (~0.52)
    const bulbGlow = Math.exp(-Math.pow((vNorm - 0.52) / 0.42, 2));
    const rimShade = 0.42 + 0.58 * bulbGlow;

    for (let x = 0; x < N; x++) {
      const warp = x % 3 === 0 ? 1 : 0;
      const weft = y % 3 === 0 ? 1 : 0;
      const slub = hash2(Math.floor(x / 2), Math.floor(y / 2));
      const weave = (warp * 0.5 + weft * 0.5) * 0.7 + slub * 0.3;

      // Natural warm unbleached oatmeal linen (#DDD4C4)
      const delta = (weave - 0.5) * 20;
      const idx = (y * N + x) * 4;
      aImg.data[idx] = clamp255(224 + delta);
      aImg.data[idx + 1] = clamp255(214 + delta * 0.95);
      aImg.data[idx + 2] = clamp255(198 + delta * 0.9);
      aImg.data[idx + 3] = 255;

      const rough = Math.max(0.84, Math.min(0.95, 0.89 + (weave - 0.5) * 0.08));
      const rv = clamp255(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      // Emissive transmittance shows subtle linen thread grain when backlit at night!
      const trans = rimShade * (0.86 + (1 - weave) * 0.24);
      eImg.data[idx] = clamp255(255 * trans);
      eImg.data[idx + 1] = clamp255(212 * trans);
      eImg.data[idx + 2] = clamp255(146 * trans);
      eImg.data[idx + 3] = 255;

      heights[y * N + x] = 0.5 + (weave - 0.5) * 0.26;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);
  const nCan = buildNormalFromHeight(heights, N, 1.8);

  const emissiveMap = toTex(eCan, true, 1, 1, aniso);
  emissiveMap.wrapT = THREE.ClampToEdgeWrapping;

  return {
    map: toTex(aCan, true, 3, 1, aniso),
    roughnessMap: toTex(rCan, false, 3, 1, aniso),
    normalMap: toTex(nCan, false, 3, 1, aniso),
    emissiveMap,
  };
}

function createWarmFloorPoolTexture() {
  const N = 256;
  const c = makeCanvas(N);
  const ctx = c.getContext('2d');
  const cx = N * 0.5;
  const g = ctx.createRadialGradient(cx, cx, N * 0.04, cx, cx, N * 0.5);
  g.addColorStop(0.0, 'rgba(255, 217, 160, 0.55)');
  g.addColorStop(0.32, 'rgba(255, 206, 138, 0.30)');
  g.addColorStop(0.68, 'rgba(255, 190, 114, 0.09)');
  g.addColorStop(1.0, 'rgba(255, 180, 100, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class FloorLamp {
  constructor({ isMobile = false, maxAnisotropy = 4 } = {}) {
    this.isMobile = !!isMobile;
    this.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));

    this.group = new THREE.Group();
    this.group.name = 'Prop_StandingFloorLamp_H152';

    // Positioned 59.8 cm from right-back corner of desk (desk right=390, back=-330) -> strictly within 40–60 cm!
    this.positionX = 760;
    this.positionZ = -800;
    this.group.position.set(this.positionX, SHELL_DIMS.FLOOR_Y, this.positionZ);

    this._geometries = [];
    this._materials = [];
    this._textures = [];

    this._buildGeometryAndMaterials();
    this._buildLights();
    this.updateTime(13.0, 'concrete');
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

  _buildGeometryAndMaterials() {
    const metalPbr = createBronzeMetalPBR(this.anisotropy);
    this._trackTex(metalPbr.map);
    this._trackTex(metalPbr.roughnessMap);
    this._trackTex(metalPbr.normalMap);

    const metalMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'FloorLampBronzeMetal',
        color: new THREE.Color('#FFFFFF'),
        map: metalPbr.map,
        roughnessMap: metalPbr.roughnessMap,
        normalMap: metalPbr.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughness: 1.0, // roughnessMap centered 0.35 (0.30–0.40)
        metalness: 0.80,
        envMapIntensity: 1.15,
      })
    );

    const shadePbr = createWovenLinenShadePBR(this.anisotropy);
    this._trackTex(shadePbr.map);
    this._trackTex(shadePbr.roughnessMap);
    this._trackTex(shadePbr.normalMap);
    this._trackTex(shadePbr.emissiveMap);

    this._shadeMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'FloorLampLinenShade',
        color: new THREE.Color('#FFFFFF'),
        map: shadePbr.map,
        roughnessMap: shadePbr.roughnessMap,
        normalMap: shadePbr.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        emissive: new THREE.Color('#FFD9A0'),
        emissiveMap: shadePbr.emissiveMap,
        emissiveIntensity: 0.0,
        roughness: 1.0,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );

    this._bulbMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'FloorLampBulb',
        color: new THREE.Color('#F5EFE4'),
        emissive: new THREE.Color('#FFE4B0'),
        emissiveIntensity: 0.0,
        roughness: 0.25,
        metalness: 0.0,
      })
    );

    // 1. Weighted Metal Disc Base: Ø28 cm (r = 140 mm), H = 18 mm + stepped stem collar
    // Pole radius >= 0.8 mm to avoid degenerate UV tangents in HalfFloat Bloom
    const baseProfile = [
      new THREE.Vector2(0.8, 0),
      new THREE.Vector2(140, 0),
      new THREE.Vector2(140, 12),
      new THREE.Vector2(134, 18),
      new THREE.Vector2(26, 20),
      new THREE.Vector2(22, 42),
      new THREE.Vector2(12, 44),
      new THREE.Vector2(0.8, 44),
    ];
    const baseMesh = new THREE.Mesh(this._trackGeo(new THREE.LatheGeometry(baseProfile, 36)), metalMat);
    baseMesh.name = 'FloorLamp_Base_D28cm';
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    this.group.add(baseMesh);

    // 2. Slim Vertical Metal Stem: Ø2 cm (r = 10 mm), spanning y = 40 -> 1365 mm (floor-relative)
    const stemH = 1325;
    const stem = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(10, 10, stemH, 20, 1, true)),
      metalMat
    );
    stem.name = 'FloorLamp_Stem_D2cm';
    stem.position.y = 40 + stemH * 0.5;
    stem.castShadow = true;
    stem.receiveShadow = true;
    this.group.add(stem);

    // Socket & brass switch collar inside shade
    const socket = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(18, 16, 48, 20, 1, true)),
      metalMat
    );
    socket.position.y = 1352;
    this.group.add(socket);

    // 3. Conical Woven Linen Shade: Top Ø22 cm (r=110), Bottom Ø28 cm (r=140), H = 24 cm (240 mm)
    // Floor-relative y = 1280..1520 -> World y = +560..+800 (total height strictly 152 cm!)
    const shadeBottomY = 1280;
    const shadeH = 240;
    const shadeMidY = shadeBottomY + shadeH * 0.5; // 1400 mm above floor -> world y = +680
    const shade = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(110, 140, shadeH, 36, 1, true)),
      this._shadeMat
    );
    shade.name = 'FloorLamp_Shade_22x28x24cm';
    shade.position.y = shadeMidY;
    shade.castShadow = true;
    shade.receiveShadow = true;
    this.group.add(shade);

    // Thin dark-bronze top & bottom structural wire trim rings + 3 internal spider rods
    const topRing = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(110, 2.2, 8, 36).rotateX(Math.PI / 2)), metalMat);
    topRing.position.y = shadeBottomY + shadeH;
    this.group.add(topRing);

    const botRing = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(140, 2.4, 8, 36).rotateX(Math.PI / 2)), metalMat);
    botRing.position.y = shadeBottomY;
    this.group.add(botRing);

    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const rod = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(1.5, 1.5, 118, 6, 1, true)), metalMat);
      rod.position.set(Math.cos(ang) * 60, 1345, Math.sin(ang) * 60);
      rod.rotation.z = Math.PI * 0.5;
      rod.rotation.y = -ang;
      this.group.add(rod);
    }

    // 4. Internal Frosted Glass Bulb (triggers soft Bloom halation at night)
    const bulb = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(28, 18, 14)), this._bulbMat);
    bulb.name = 'FloorLamp_Bulb';
    bulb.position.y = 1396;
    this.group.add(bulb);

    // 5. Base Contact AO Disc (opacity 0.52)
    const aoMesh = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2)),
      this._trackMat(
        new THREE.MeshBasicMaterial({
          map: getContactShadowTexture(),
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
        })
      )
    );
    aoMesh.name = 'ContactAO_FloorLamp';
    aoMesh.position.y = 1.0;
    aoMesh.renderOrder = 2;
    this.group.add(aoMesh);

    // 6. Warm Floor Light Pool Disc (additive, scales smoothly with lamp night intensity)
    const poolTex = this._trackTex(createWarmFloorPoolTexture());
    this._floorPoolMat = this._trackMat(
      new THREE.MeshBasicMaterial({
        map: poolTex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    const floorPool = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(1350, 1350).rotateX(-Math.PI / 2)),
      this._floorPoolMat
    );
    floorPool.name = 'FloorLamp_WarmFloorPool';
    floorPool.position.y = 1.6;
    floorPool.renderOrder = 3;
    this.group.add(floorPool);

    // 7. Soft Warm Optical Halo Sprite wrapping the glowing shade at night
    this._haloMat = this._trackMat(
      new THREE.SpriteMaterial({
        map: getLampHaloTexture(),
        color: new THREE.Color('#FFD699'),
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    const halo = new THREE.Sprite(this._haloMat);
    halo.name = 'FloorLamp_OpticalHalo';
    halo.position.y = shadeMidY;
    halo.scale.set(780, 620, 1);
    halo.renderOrder = 4;
    this.group.add(halo);
  }

  _buildLights() {
    // 1. Primary Warm Ambient-Wrap PointLight (#FFD9A0) inside the shade
    this.pointLight = new THREE.PointLight('#FFD9A0', 0, 3800, 1.35);
    this.pointLight.position.set(0, 1385, 0);
    this.pointLight.castShadow = false;
    this.group.add(this.pointLight);

    // 2. Downward & Desk-Spill Warm SpotLight (#FFD9A0) casting real lamp shadow at night
    this.spotLight = new THREE.SpotLight('#FFD9A0', 0, 3400, Math.PI * 0.42, 0.78, 1.15);
    this.spotLight.position.set(-20, 1340, 20);
    this.spotLight.target.position.set(-480, 0, 480); // Aimed toward right side of desk + specimen + floor
    this.spotLight.castShadow = !this.isMobile;
    if (this.spotLight.castShadow) {
      this.spotLight.shadow.mapSize.set(1024, 1024);
      this.spotLight.shadow.camera.near = 120;
      this.spotLight.shadow.camera.far = 3200;
      this.spotLight.shadow.bias = -0.0005;
      this.spotLight.shadow.normalBias = 1.6;
      this.spotLight.shadow.radius = 3.5;
    }
    this.group.add(this.spotLight);
    this.group.add(this.spotLight.target);
  }

  /**
   * Update floor lamp glow & warm illumination by time-of-day:
   *  - Daytime (08:00–17:00): OFF
   *  - Dusk (17:00–19:30): Smooth warm ramp-up
   *  - Night (>=19:30 or <5:30, incl. 22:30): Full primary warm indoor light source!
   *  - Museum mode: Hidden completely.
   */
  updateTime(hours = 13.0, sceneId = 'concrete') {
    const isMuseum = sceneId === 'museum';
    this.group.visible = !isMuseum;
    if (isMuseum) {
      this.pointLight.intensity = 0;
      this.spotLight.intensity = 0;
      this.spotLight.castShadow = false;
      return 0;
    }

    const h = ((Number(hours) % 24) + 24) % 24;
    let power = 0;
    if (h >= 19.2 || h < 5.5) {
      power = 1.0;
    } else if (h >= 17.0 && h < 19.2) {
      // Smooth warm evening turn-on from 17:00 -> 19:12
      const t = (h - 17.0) / 2.2;
      power = t * t * (3 - 2 * t);
    } else if (h >= 5.5 && h < 7.8) {
      // Gentle morning fade-off from 05:30 -> 07:48
      const t = 1 - (h - 5.5) / 2.3;
      power = t * t * (3 - 2 * t) * 0.72;
    } else {
      power = 0.0; // Strictly OFF during daytime
    }

    // Backlit translucent linen shade + HDR frosted bulb (triggers Bloom naturally at night!)
    this._shadeMat.emissiveIntensity = power * 1.65;
    this._bulbMat.emissiveIntensity = power * 4.2;
    this._floorPoolMat.opacity = power * 0.62;
    this._haloMat.opacity = power * 0.24;

    // Calibrated physical Three.js r155+ decay-scaled intensities: warm cozy 22:30 glow without clipping concrete desk
    this.pointLight.intensity = power * 15500;
    this.spotLight.intensity = power * 8200;
    this.spotLight.castShadow = !this.isMobile && power > 0.15;
    this.spotLight.target.updateMatrixWorld();

    return power;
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
