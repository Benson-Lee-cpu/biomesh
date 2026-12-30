/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * STEP 1 — Architectural Room Shell (`RoomShell.js`)
 * --------------------------------------------------
 * Exact millimeter dimensions (1 Three.js unit = 1 mm, FLOOR_Y = -720 mm, SPECIMEN_BASE_Y = 0 mm):
 *  - Back Wall:  W 600 cm (6000 mm) × H 320 cm (3200 mm), z = -180 cm (-1800 mm) behind specimen
 *  - Left Wall:  D 500 cm (5000 mm) × H 320 cm (3200 mm), x = -220 cm (-2200 mm) left of specimen
 *    - Window Cutout: W 140 cm (1400 mm) × H 200 cm (2000 mm), sill H 70 cm (700 mm above floor)
 *    - Dark Metal Frame + Cross Mullions (十字分格) casting shadows into the room
 *  - Floor:      600 × 500 cm (6000 × 5000 mm), same material family, slightly darker tone
 *  - Ceiling:    Omitted per spec
 *  - Corners:    2 cm (20 mm) beveled corner fillets + subtle corner AO gradients
 *  - Base Plinth: Minimal 40×40×72 cm architectural concrete pedestal grounding the specimen at y = 0
 *                 (keeps specimen grounded before STEP 5 tabletop/props are introduced)
 */

import * as THREE from 'three';
import { getContactShadowTexture, getCornerAOTexture } from '../proceduralAssets.js';
import { ShellPBRTextureCache } from '../materials/ShellPBRTextures.js';

export const SHELL_DIMS = {
  FLOOR_Y: -720,          // -72 cm (specimen sits at y = 0, matching future 72 cm desk height)
  WALL_H: 3200,           // 320 cm
  BACK_WALL_W: 6000,      // 600 cm
  BACK_WALL_Z: -1800,     // 180 cm behind specimen center (0, 0, 0)
  LEFT_WALL_X: -2200,     // 220 cm left of specimen center
  LEFT_WALL_D: 5000,      // 500 cm depth (z ∈ [-1800, +3200])
  WALL_THICK: 200,        // 20 cm architectural wall depth (gives real window reveal)
  WIN_W: 1400,            // 140 cm window width (z ∈ [-1100, +300])
  WIN_H: 2000,            // 200 cm window height
  WIN_SILL_H: 700,        // 70 cm above floor -> y = -20 mm
  WIN_CENTER_Z: -400,     // Centered cleanly in left wall for default 40° camera framing
  CHAMFER: 20,            // 2 cm corner chamfer
};

const SHELL_SCENE_PALETTES = {
  concrete: {
    bg: '#1A1D1E',
    sky: '#D9E4EE',
    wallEnv: 0.68,
    floorEnv: 1.48,
    plinthEnv: 0.82,
    wallNormal: 0.90,
    floorNormal: 0.46,
    plinthNormal: 0.56,
  },
  oak: {
    bg: '#201F1D',
    sky: '#E8EFF5',
    wallEnv: 0.56,
    floorEnv: 0.92,
    plinthEnv: 0.88,
    wallNormal: 0.42,
    floorNormal: 0.56,
    plinthNormal: 0.56,
  },
  walnut: {
    bg: '#151716',
    sky: '#D8C7B4',
    wallEnv: 0.48,
    floorEnv: 0.98,
    plinthEnv: 0.92,
    wallNormal: 0.48,
    floorNormal: 0.58,
    plinthNormal: 0.58,
  },
  museum: {
    bg: '#0A0C0A',
    sky: '#242C36',
    wallEnv: 0.55,
    floorEnv: 2.25,
    plinthEnv: 0.95,
    wallNormal: 0.48,
    floorNormal: 0.22,
    plinthNormal: 0.44,
  },
};

const MUSEUM_CONE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const MUSEUM_CONE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  void main() {
    // vUv.y = 1 at ceiling fixture apex, 0 at floor base
    float vert = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
    float falloff = pow(clamp(vUv.y, 0.0, 1.0), 0.55);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float edgeSoft = pow(abs(dot(normalize(vWorldNormal), viewDir)), 1.65);
    float alpha = uOpacity * vert * falloff * edgeSoft;
    if (alpha <= 0.0008) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export class RoomShell {
  constructor({ skyTexture = null, isMobile = false, maxAnisotropy = 4, initialSceneId = 'concrete' } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'ArchitecturalRoomShell';
    this._geometries = [];
    this._materials = [];
    this._textures = [];
    this._skyTexture = skyTexture;
    this._pbrCache = new ShellPBRTextureCache({ isMobile, maxAnisotropy });
    this._activeSceneId = null;
    this._windowGroup = new THREE.Group();
    this._windowGroup.name = 'ShellLeftWindowGroup';
    this._baseboardGroup = new THREE.Group();
    this._baseboardGroup.name = 'ShellBaseboardAndOutletGroup';
    this._museumSpotGroup = new THREE.Group();
    this._museumSpotGroup.name = 'MuseumVolumetricSpotGroup';
    this._museumWindowSeal = null;
    this.specimenContactInner = null;
    this.specimenContactOuter = null;

    this.group.add(this._windowGroup);
    this.group.add(this._baseboardGroup);
    this.group.add(this._museumSpotGroup);

    this._buildMaterials();
    this._buildGeometry();
    this._buildBaseboardsAndOutlet();
    this._buildMuseumSpotlightRig();
    this._buildContactAO();
    this.applyScenePalette(initialSceneId, 13.0);
  }

  _trackTex(t) {
    this._textures.push(t);
    return t;
  }

  _trackGeo(g) {
    this._geometries.push(g);
    return g;
  }

  _trackMat(m) {
    this._materials.push(m);
    return m;
  }

  _buildMaterials() {
    const p = SHELL_SCENE_PALETTES.concrete;
    const metalPbr = this._pbrCache.getWindowMetal();

    // STEP 4: Full PBR MeshStandardMaterials (color + roughnessMap + normalMap, zero flat surfaces).
    // roughness = 1.0 so roughnessMap encodes exact calibrated physical roughness values directly.
    this.wallMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'ShellWallMat',
        color: new THREE.Color('#FFFFFF'),
        roughness: 1.0,
        metalness: 0.0,
        normalScale: new THREE.Vector2(p.wallNormal, p.wallNormal),
        envMapIntensity: p.wallEnv,
      })
    );

    this.floorMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'ShellFloorMat',
        color: new THREE.Color('#FFFFFF'),
        roughness: 1.0,
        metalness: 0.0,
        normalScale: new THREE.Vector2(p.floorNormal, p.floorNormal),
        envMapIntensity: p.floorEnv,
      })
    );

    this.plinthMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'ShellPlinthMat',
        color: new THREE.Color('#FFFFFF'),
        roughness: 1.0,
        metalness: 0.0,
        normalScale: new THREE.Vector2(p.plinthNormal, p.plinthNormal),
        envMapIntensity: p.plinthEnv,
      })
    );

    // Dark architectural steel window frame & cross mullions (SOP §4: metalness 0.9, roughness 0.35 + edge rust)
    this.windowMetalMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'ShellWindowMetal',
        color: new THREE.Color('#FFFFFF'),
        map: metalPbr.map,
        roughnessMap: metalPbr.roughnessMap,
        normalMap: metalPbr.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 1.0, // roughnessMap centered at 0.35 on bare metal, ~0.78 on oxidized rust specks
        metalness: 0.90,
        envMapIntensity: 1.25,
      })
    );

    // Bright exterior daylight sky backdrop outside the left window opening (fog: false so sky never dims to grey)
    this.skyMat = this._trackMat(
      new THREE.MeshBasicMaterial({
        name: 'ShellWindowSky',
        color: new THREE.Color(p.sky),
        map: this._skyTexture || null,
        fog: false,
      })
    );
  }

  /**
   * Project world-space millimeter UVs onto every face of a BoxGeometry so:
   *  - Concrete 90×90 cm formwork panels (tileSizeMm = 1800 = 2×2 panels) align seamlessly across all wall segments
   *  - Wood grain runs cleanly along the long horizontal axis with physical plank scale
   *  - Window frame steel & plinth never exhibit stretched box UVs
   */
  _applyWorldScaleBoxUVs(geo, px, py, pz, tileSizeMm = 1800) {
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    const uv1Arr = new Float32Array(pos.count * 2);
    const inv = 1 / tileSizeMm;
    const D = SHELL_DIMS;

    for (let i = 0; i < pos.count; i++) {
      const wx = px + pos.getX(i);
      const wy = py + pos.getY(i);
      const wz = pz + pos.getZ(i);
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));

      let u;
      let v;
      let lu;
      let lv;
      if (ny > 0.5) {
        // Horizontal surfaces (floor, sill, plinth top): U along room X long axis
        u = (wx - D.LEFT_WALL_X) * inv;
        v = (wz - D.BACK_WALL_Z) * inv;
        lu = Math.max(0, Math.min(1, (wx - D.LEFT_WALL_X) / D.BACK_WALL_W));
        lv = Math.max(0, Math.min(1, (wz - D.BACK_WALL_Z) / D.LEFT_WALL_D));
      } else if (nx > 0.5) {
        // Left/right facing walls & jambs: U along room Z, V vertical from floor
        u = (wz - D.BACK_WALL_Z) * inv;
        v = (wy - D.FLOOR_Y) * inv;
        lu = Math.max(0, Math.min(1, (wz - D.BACK_WALL_Z) / D.LEFT_WALL_D));
        lv = Math.max(0, Math.min(1, (wy - D.FLOOR_Y) / D.WALL_H));
      } else {
        // Front/back facing walls: U along room X from left corner, V vertical from floor
        u = (wx - D.LEFT_WALL_X) * inv;
        v = (wy - D.FLOOR_Y) * inv;
        lu = Math.max(0, Math.min(1, (wx - D.LEFT_WALL_X) / D.BACK_WALL_W));
        lv = Math.max(0, Math.min(1, (wy - D.FLOOR_Y) / D.WALL_H));
      }
      uv.setXY(i, u, v);
      uv1Arr[i * 2] = lu;
      uv1Arr[i * 2 + 1] = lv;
    }
    uv.needsUpdate = true;
    geo.setAttribute('uv1', new THREE.BufferAttribute(uv1Arr, 2));
  }

  _addBox(
    name,
    w,
    h,
    d,
    x,
    y,
    z,
    mat,
    { castShadow = false, receiveShadow = true, tileSizeMm = 1800, parent = null } = {}
  ) {
    const geo = this._trackGeo(new THREE.BoxGeometry(w, h, d));
    this._applyWorldScaleBoxUVs(geo, x, y, z, tileSizeMm);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    (parent || this.group).add(mesh);
    return mesh;
  }

  _buildGeometry() {
    const D = SHELL_DIMS;
    const floorY = D.FLOOR_Y;
    const topY = floorY + D.WALL_H;
    const midY = floorY + D.WALL_H * 0.5;
    const backXCenter = D.LEFT_WALL_X + D.BACK_WALL_W * 0.5; // +800 mm
    const floorZCenter = D.BACK_WALL_Z + D.LEFT_WALL_D * 0.5; // +700 mm

    // 1. Floor: 600 × 500 cm (6000 × 5000 mm)
    this._addBox(
      'ShellFloor',
      D.BACK_WALL_W,
      60,
      D.LEFT_WALL_D,
      backXCenter,
      floorY - 30,
      floorZCenter,
      this.floorMat,
      { castShadow: false, receiveShadow: true }
    );

    // 2. Back Wall: 600 × 320 cm (6000 × 3200 mm) at z = -1800 mm
    this._addBox(
      'ShellBackWall',
      D.BACK_WALL_W,
      D.WALL_H,
      D.WALL_THICK,
      backXCenter,
      midY,
      D.BACK_WALL_Z - D.WALL_THICK * 0.5,
      this.wallMat,
      { castShadow: false, receiveShadow: true }
    );

    // 3. Left Wall: 500 × 320 cm at x = -2200 mm with 140 × 200 cm window cutout (sill 70 cm above floor)
    const winZMin = D.WIN_CENTER_Z - D.WIN_W * 0.5; // -1100 mm
    const winZMax = D.WIN_CENTER_Z + D.WIN_W * 0.5; // +300 mm
    const winYMin = floorY + D.WIN_SILL_H;          // -20 mm
    const winYMax = winYMin + D.WIN_H;              // +1980 mm
    const leftWallCenterX = D.LEFT_WALL_X - D.WALL_THICK * 0.5;

    // 3a. Segment behind window (z: -1800 .. -1100)
    const segBackD = winZMin - D.BACK_WALL_Z;
    this._addBox(
      'ShellLeftWall_Back',
      D.WALL_THICK,
      D.WALL_H,
      segBackD,
      leftWallCenterX,
      midY,
      D.BACK_WALL_Z + segBackD * 0.5,
      this.wallMat,
      { castShadow: true, receiveShadow: true }
    );

    // 3b. Segment in front of window (z: +300 .. +3200)
    const zFrontEnd = D.BACK_WALL_Z + D.LEFT_WALL_D;
    const segFrontD = zFrontEnd - winZMax;
    this._addBox(
      'ShellLeftWall_Front',
      D.WALL_THICK,
      D.WALL_H,
      segFrontD,
      leftWallCenterX,
      midY,
      winZMax + segFrontD * 0.5,
      this.wallMat,
      { castShadow: true, receiveShadow: true }
    );

    // 3c. Segment below window sill (y: -720 .. -20)
    this._addBox(
      'ShellLeftWall_BelowSill',
      D.WALL_THICK,
      D.WIN_SILL_H,
      D.WIN_W,
      leftWallCenterX,
      floorY + D.WIN_SILL_H * 0.5,
      D.WIN_CENTER_Z,
      this.wallMat,
      { castShadow: true, receiveShadow: true }
    );

    // 3d. Segment above window header (y: +1980 .. +2480)
    const headerH = topY - winYMax;
    this._addBox(
      'ShellLeftWall_AboveHeader',
      D.WALL_THICK,
      headerH,
      D.WIN_W,
      leftWallCenterX,
      winYMax + headerH * 0.5,
      D.WIN_CENTER_Z,
      this.wallMat,
      { castShadow: true, receiveShadow: true }
    );

    // 4. Dark Metal Window Frame + Cross Mullions (十字分格) — casts real cross shadow!
    const frameX = D.LEFT_WALL_X - D.WALL_THICK * 0.52;
    const frameFace = 48;
    const frameDepth = 95;
    const winMidY = (winYMin + winYMax) * 0.5;

    // Outer metal perimeter (top, bottom, back jamb, front jamb) -> placed inside _windowGroup so museum mode hides cleanly
    this._addBox('WinFrame_Top',   frameDepth, frameFace, D.WIN_W, frameX, winYMax - frameFace * 0.5, D.WIN_CENTER_Z, this.windowMetalMat, { castShadow: true, receiveShadow: true, tileSizeMm: 420, parent: this._windowGroup });
    this._addBox('WinFrame_Bot',   frameDepth, frameFace, D.WIN_W, frameX, winYMin + frameFace * 0.5, D.WIN_CENTER_Z, this.windowMetalMat, { castShadow: true, receiveShadow: true, tileSizeMm: 420, parent: this._windowGroup });
    this._addBox('WinFrame_Back',  frameDepth, D.WIN_H, frameFace, frameX, winMidY, winZMin + frameFace * 0.5, this.windowMetalMat, { castShadow: true, receiveShadow: true, tileSizeMm: 420, parent: this._windowGroup });
    this._addBox('WinFrame_Front', frameDepth, D.WIN_H, frameFace, frameX, winMidY, winZMax - frameFace * 0.5, this.windowMetalMat, { castShadow: true, receiveShadow: true, tileSizeMm: 420, parent: this._windowGroup });

    // Cross mullions (十字分格): 1 vertical center bar + 1 horizontal center bar
    const mullionW = 40;
    const mullionDepth = 75;
    this._addBox('WinMullion_V', mullionDepth, D.WIN_H - frameFace * 2, mullionW, frameX, winMidY, D.WIN_CENTER_Z, this.windowMetalMat, { castShadow: true, receiveShadow: true, tileSizeMm: 420, parent: this._windowGroup });
    this._addBox('WinMullion_H', mullionDepth, mullionW, D.WIN_W - frameFace * 2, frameX, winMidY, D.WIN_CENTER_Z, this.windowMetalMat, { castShadow: true, receiveShadow: true, tileSizeMm: 420, parent: this._windowGroup });

    // Architectural window sill ledge (sits cleanly inside reveal)
    this._addBox('WinSillLedge', D.WALL_THICK + 40, 26, D.WIN_W + 60, D.LEFT_WALL_X - D.WALL_THICK * 0.45, winYMin - 8, D.WIN_CENTER_Z, this.wallMat, { castShadow: true, receiveShadow: true, parent: this._windowGroup });

    // Solid left-wall seal panel shown ONLY in dark gallery `museum` mode (removes window opening completely per §9.4)
    this._museumWindowSeal = this._addBox(
      'ShellLeftWall_MuseumSeal',
      D.WALL_THICK,
      D.WIN_H,
      D.WIN_W,
      leftWallCenterX,
      winMidY,
      D.WIN_CENTER_Z,
      this.wallMat,
      { castShadow: false, receiveShadow: true }
    );
    this._museumWindowSeal.visible = false;

    // Exterior bright sky backdrop placed cleanly outside the left window opening
    const skyGeo = this._trackGeo(new THREE.PlaneGeometry(3600, 3200));
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    skyMesh.name = 'ShellExteriorSky';
    skyMesh.position.set(D.LEFT_WALL_X - 750, midY + 120, D.WIN_CENTER_Z);
    skyMesh.rotation.y = Math.PI * 0.5;
    this._windowGroup.add(skyMesh);

    // 5. Wall-Corner 2 cm (20 mm) Chamfers + Subtle AO Gradients (prevents dead-black 90° corners)
    const ch = D.CHAMFER;
    // Vertical left-back wall corner fillet
    const vCorner = this._addBox(
      'CornerChamfer_LeftBack',
      ch * 1.414,
      D.WALL_H,
      ch * 1.414,
      D.LEFT_WALL_X + ch * 0.35,
      midY,
      D.BACK_WALL_Z + ch * 0.35,
      this.wallMat,
      { castShadow: false, receiveShadow: true }
    );
    vCorner.rotation.y = Math.PI * 0.25;

    // Floor-to-back-wall 2 cm cove/chamfer
    const bFloorCorner = this._addBox(
      'CornerChamfer_BackFloor',
      D.BACK_WALL_W,
      ch * 1.414,
      ch * 1.414,
      backXCenter,
      floorY + ch * 0.35,
      D.BACK_WALL_Z + ch * 0.35,
      this.wallMat,
      { castShadow: false, receiveShadow: true }
    );
    bFloorCorner.rotation.x = Math.PI * 0.25;

    // Floor-to-left-wall 2 cm cove/chamfer
    const lFloorCorner = this._addBox(
      'CornerChamfer_LeftFloor',
      ch * 1.414,
      ch * 1.414,
      D.LEFT_WALL_D,
      D.LEFT_WALL_X + ch * 0.35,
      floorY + ch * 0.35,
      floorZCenter,
      this.wallMat,
      { castShadow: false, receiveShadow: true }
    );
    lFloorCorner.rotation.z = Math.PI * 0.25;

    // Subtle Corner AO Gradient Strips
    const cornerTex = getCornerAOTexture();
    const aoMat = this._trackMat(
      new THREE.MeshBasicMaterial({
        map: cornerTex,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    );

    const backFloorAo = new THREE.Mesh(this._trackGeo(new THREE.PlaneGeometry(D.BACK_WALL_W, 180)), aoMat);
    backFloorAo.position.set(backXCenter, floorY + 90, D.BACK_WALL_Z + 12);
    this.group.add(backFloorAo);

    const leftBackAo = new THREE.Mesh(this._trackGeo(new THREE.PlaneGeometry(D.WALL_H, 180)), aoMat);
    leftBackAo.position.set(D.LEFT_WALL_X + 90, midY, D.BACK_WALL_Z + 12);
    leftBackAo.rotation.z = -Math.PI * 0.5;
    this.group.add(leftBackAo);

    const leftFloorAo = new THREE.Mesh(this._trackGeo(new THREE.PlaneGeometry(D.LEFT_WALL_D, 180)), aoMat);
    leftFloorAo.position.set(D.LEFT_WALL_X + 12, floorY + 90, floorZCenter);
    leftFloorAo.rotation.y = Math.PI * 0.5;
    this.group.add(leftFloorAo);

    // 6. Monolithic Gallery Plinth (40×40×72 cm) — active in dark gallery `museum` mode
    // (concrete/oak/walnut use STEP 5's 120×60×3 cm desk with r=2 cm, H=72 cm cylindrical legs)
    this.plinthMesh = this._addBox(
      'ShellSpecimenPlinth',
      400,
      720,
      400,
      0,
      floorY + 360,
      0,
      this.plinthMat,
      { castShadow: true, receiveShadow: true, tileSizeMm: 900 }
    );
  }

  /**
   * Generate a soft rounded-rectangle radial falloff AO texture for square architectural bases
   * (plinth, tabletop props, books) — darkest at contact footprint, fading smoothly outward.
   */
  _createRectContactAOTexture() {
    const N = 256;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, N, N);

    // Layered soft blur-free rounded-rect falloff rings (outermost -> innermost contact core)
    const steps = [
      { pad: 12, alpha: 0.05 },
      { pad: 24, alpha: 0.09 },
      { pad: 36, alpha: 0.16 },
      { pad: 48, alpha: 0.28 },
      { pad: 58, alpha: 0.48 },
      { pad: 66, alpha: 0.82 },
    ];
    for (const s of steps) {
      const x = s.pad;
      const y = s.pad;
      const w = N - s.pad * 2;
      const r = Math.max(6, Math.round((N * 0.5 - s.pad) * 0.22));
      ctx.fillStyle = `rgba(6, 6, 6, ${s.alpha})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, w, r);
      ctx.fill();
    }
    return this._trackTex(new THREE.CanvasTexture(c));
  }

  /**
   * Helper: place a circular radial-gradient Contact AO patch (`opacity` strictly in [0.35, 0.55]).
   */
  addContactDisc(name, x, z, radius, opacity = 0.45, y = 0.6) {
    const tex = getContactShadowTexture();
    const mat = this._trackMat(
      new THREE.MeshBasicMaterial({
        map: tex,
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
    this.group.add(mesh);
    return mesh;
  }

  /**
   * Helper: place a rectangular soft-falloff Contact AO patch beneath boxy bases.
   */
  addRectContact(name, x, z, width, depth, opacity = 0.48, y = SHELL_DIMS.FLOOR_Y + 0.8) {
    if (!this._rectAoTex) this._rectAoTex = this._createRectContactAOTexture();
    const mat = this._trackMat(
      new THREE.MeshBasicMaterial({
        map: this._rectAoTex,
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
    mesh.renderOrder = 2;
    this.group.add(mesh);
    return mesh;
  }

  /**
   * STEP 3 — Grounded Contact Shadows (Realtime PCF Shadows + Calibrated Radial/Rect Fake AO Patches)
   * All patch opacities strictly within SOP §3 [0.35, 0.55].
   */
  _buildContactAO() {
    const D = SHELL_DIMS;
    const floorY = D.FLOOR_Y;
    const backXCenter = D.LEFT_WALL_X + D.BACK_WALL_W * 0.5;
    const floorZCenter = D.BACK_WALL_Z + D.LEFT_WALL_D * 0.5;

    // 1. Specimen Column -> Plinth Top Contact AO (y = 0)
    // Darkest right at the column contact ring, tapering softly outward across the plinth top.
    this.specimenContactInner = this.addContactDisc('ContactAO_SpecimenInner', 0, 0, 86, 0.54, 0.65);
    this.specimenContactOuter = this.addContactDisc('ContactAO_SpecimenOuter', 0, 0, 154, 0.36, 0.42);

    // 2. Monolithic Plinth (400×400 mm) -> Floor Contact AO (shown only when plinthMesh is active)
    this.plinthFloorAoInner = this.addRectContact('ContactAO_PlinthFloorInner', 0, 0, 560, 560, 0.52, floorY + 1.0);
    this.plinthFloorAoOuter = this.addRectContact('ContactAO_PlinthFloorOuter', 0, 0, 780, 780, 0.36, floorY + 0.6);

    // 3. Floor-side Architectural Wall-Seam AO Strips (complements STEP 1 wall-side strips)
    const cornerTex = getCornerAOTexture();
    const floorSeamMat = this._trackMat(
      new THREE.MeshBasicMaterial({
        map: cornerTex,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      })
    );

    // Floor strip along back wall (z = -1800 -> -1560)
    const backFloorHoriz = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(D.BACK_WALL_W, 240).rotateX(-Math.PI / 2)),
      floorSeamMat
    );
    backFloorHoriz.name = 'ContactAO_BackFloorHoriz';
    backFloorHoriz.position.set(backXCenter, floorY + 1.1, D.BACK_WALL_Z + 120);
    backFloorHoriz.rotation.y = Math.PI; // Dark edge pressed flush into back wall z = -1800
    backFloorHoriz.renderOrder = 1;
    this.group.add(backFloorHoriz);

    // Floor strip along left wall (x = -2200 -> -1960)
    const leftFloorHoriz = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(D.LEFT_WALL_D, 240).rotateX(-Math.PI / 2)),
      floorSeamMat
    );
    leftFloorHoriz.name = 'ContactAO_LeftFloorHoriz';
    leftFloorHoriz.position.set(D.LEFT_WALL_X + 120, floorY + 1.1, floorZCenter);
    leftFloorHoriz.rotation.y = -Math.PI * 0.5; // Dark edge pressed flush into left wall x = -2200
    leftFloorHoriz.renderOrder = 1;
    this.group.add(leftFloorHoriz);

    // Left-wall side of the vertical left-back corner (x = -2200, z = -1800)
    const cornerWallMat = this._trackMat(
      new THREE.MeshBasicMaterial({
        map: cornerTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    const leftWallBackCorner = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(D.WALL_H, 200)),
      cornerWallMat
    );
    leftWallBackCorner.name = 'ContactAO_LeftWallCorner';
    leftWallBackCorner.position.set(D.LEFT_WALL_X + 10, floorY + D.WALL_H * 0.5, D.BACK_WALL_Z + 100);
    leftWallBackCorner.rotation.set(0, Math.PI * 0.5, Math.PI * 0.5);
    leftWallBackCorner.renderOrder = 1;
    this.group.add(leftWallBackCorner);

    // Window sill underside contact crease on left wall
    const winYMin = floorY + D.WIN_SILL_H;
    const sillUnderAo = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(D.WIN_W + 60, 72)),
      this._trackMat(
        new THREE.MeshBasicMaterial({
          map: cornerTex,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
        })
      )
    );
    sillUnderAo.name = 'ContactAO_WindowSillUnderside';
    sillUnderAo.position.set(D.LEFT_WALL_X + 4, winYMin - 44, D.WIN_CENTER_Z);
    sillUnderAo.rotation.set(0, Math.PI * 0.5, Math.PI);
    sillUnderAo.renderOrder = 1;
    this._windowGroup.add(sillUnderAo);
  }

  /**
   * STEP 9.4 — Architectural Baseboards (H=9 cm × D=1.6 cm) & Wall Electrical Outlet + Lamp Cord
   */
  _buildBaseboardsAndOutlet() {
    const D = SHELL_DIMS;
    const floorY = D.FLOOR_Y;
    const backXCenter = D.LEFT_WALL_X + D.BACK_WALL_W * 0.5;
    const floorZCenter = D.BACK_WALL_Z + D.LEFT_WALL_D * 0.5;

    const baseMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'ArchitecturalBaseboardMat',
        color: new THREE.Color('#5A5D60'),
        roughness: 0.72,
        metalness: 0.05,
      })
    );
    this._baseboardMat = baseMat;

    // 9 cm architectural baseboard along back wall & left wall
    this._addBox(
      'Baseboard_BackWall',
      D.BACK_WALL_W,
      90,
      16,
      backXCenter,
      floorY + 45,
      D.BACK_WALL_Z + 8,
      baseMat,
      { castShadow: false, receiveShadow: true, parent: this._baseboardGroup }
    );
    this._addBox(
      'Baseboard_LeftWall',
      16,
      90,
      D.LEFT_WALL_D,
      D.LEFT_WALL_X + 8,
      floorY + 45,
      floorZCenter,
      baseMat,
      { castShadow: false, receiveShadow: true, parent: this._baseboardGroup }
    );

    // Minimalist dual wall electrical outlet on back wall near FloorLamp (30 cm above floor)
    const ox = 940;
    const oy = floorY + 300;
    const oz = D.BACK_WALL_Z + 4;
    const plateMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'WallOutletPlateMat',
        color: new THREE.Color('#D5D2CA'),
        roughness: 0.52,
        metalness: 0.0,
      })
    );
    const slotMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'WallOutletSlotMat',
        color: new THREE.Color('#1B1D1F'),
        roughness: 0.85,
        metalness: 0.0,
      })
    );
    const plate = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(118, 72, 8)), plateMat);
    plate.name = 'WallOutlet_Faceplate';
    plate.position.set(ox, oy, oz);
    plate.castShadow = true;
    plate.receiveShadow = true;
    this._baseboardGroup.add(plate);

    for (const sx of [-26, 26]) {
      for (const px of [-6, 6]) {
        const slot = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.2, 13, 2)), slotMat);
        slot.position.set(ox + sx + px, oy + 4, oz + 4);
        this._baseboardGroup.add(slot);
      }
      const gnd = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(4, 4, 2)), slotMat);
      gnd.position.set(ox + sx, oy - 12, oz + 4);
      this._baseboardGroup.add(gnd);
    }

    // Subtle dark braided power cord connecting FloorLamp base (760, -714, -800) cleanly to the wall outlet!
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(760, floorY + 6, -800),
      new THREE.Vector3(820, floorY + 6, -1250),
      new THREE.Vector3(890, floorY + 6, -1720),
      new THREE.Vector3(925, floorY + 55, D.BACK_WALL_Z + 18),
      new THREE.Vector3(ox + 26, oy, oz + 8),
    ]);
    const cord = new THREE.Mesh(
      this._trackGeo(new THREE.TubeGeometry(cordCurve, 28, 3.2, 8, false)),
      slotMat
    );
    cord.name = 'FloorLamp_PowerCord';
    cord.castShadow = false;
    cord.receiveShadow = true;
    this._baseboardGroup.add(cord);
  }

  /**
   * STEP 9.4 — Dark Museum Gallery Overhead Volumetric Spotlight Cone + Reflective Floor Pool
   * Shown ONLY when `sceneId === 'museum'`, making the Bio Mesh column the brightest centerpiece.
   */
  _buildMuseumSpotlightRig() {
    const D = SHELL_DIMS;
    const floorY = D.FLOOR_Y;

    // 1. Minimal matte-black architectural spotlight housing above specimen
    const fixtureMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        name: 'MuseumSpotFixtureMat',
        color: new THREE.Color('#141618'),
        roughness: 0.38,
        metalness: 0.85,
      })
    );
    const housing = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(36, 44, 110, 24, 1, true)),
      fixtureMat
    );
    housing.position.set(25, 1460, 65);
    housing.rotation.x = 0.04;
    this._museumSpotGroup.add(housing);

    // 2. Feathered Additive Volumetric Spotlight Cone streaming straight down over the column & plinth
    const coneH = 1460 - floorY; // 2180 mm from ceiling spotlight to floor
    const coneGeo = this._trackGeo(new THREE.ConeGeometry(370, coneH, 40, 1, true));
    const coneMat = this._trackMat(
      new THREE.ShaderMaterial({
        name: 'MuseumVolumetricConeMat',
        vertexShader: MUSEUM_CONE_VERT,
        fragmentShader: MUSEUM_CONE_FRAG,
        uniforms: {
          uColor: { value: new THREE.Color('#FFF2DC') },
          uOpacity: { value: 0.085 },
        },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
      })
    );
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.name = 'Museum_VolumetricSpotCone';
    cone.position.set(12, floorY + coneH * 0.5, 28);
    cone.renderOrder = 4;
    this._museumSpotGroup.add(cone);

    // 3. Soft-Edged Gallery Floor Light Pool around plinth on the reflective roughness=0.25 floor
    const N = 256;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(N * 0.5, N * 0.5, N * 0.08, N * 0.5, N * 0.5, N * 0.5);
    g.addColorStop(0.0, 'rgba(255, 244, 224, 0.42)');
    g.addColorStop(0.45, 'rgba(240, 234, 222, 0.18)');
    g.addColorStop(0.82, 'rgba(220, 222, 226, 0.04)');
    g.addColorStop(1.0, 'rgba(200, 206, 214, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, N, N);
    const poolTex = this._trackTex(new THREE.CanvasTexture(c));
    poolTex.colorSpace = THREE.SRGBColorSpace;

    const pool = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(1180, 1180).rotateX(-Math.PI / 2)),
      this._trackMat(
        new THREE.MeshBasicMaterial({
          map: poolTex,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      )
    );
    pool.name = 'Museum_FloorLightPool';
    pool.position.set(0, floorY + 1.6, 0);
    pool.renderOrder = 3;
    this._museumSpotGroup.add(pool);

    this._museumSpotGroup.visible = false;
  }

  setPlinthVisible(visible) {
    const v = !!visible;
    if (this.plinthMesh) this.plinthMesh.visible = v;
    if (this.plinthFloorAoInner) this.plinthFloorAoInner.visible = v;
    if (this.plinthFloorAoOuter) this.plinthFloorAoOuter.visible = v;
  }

  applyScenePalette(sceneId = 'concrete', hours = 13.0) {
    const id = SHELL_SCENE_PALETTES[sceneId] ? sceneId : 'concrete';
    const p = SHELL_SCENE_PALETTES[id];

    if (this._activeSceneId !== id) {
      this._activeSceneId = id;
      const sets = this._pbrCache.getSceneSets(id);
      const lms = this._pbrCache.getSceneLightmaps(id);

      const bindSet = (mat, set, lmTex, normScale, envInt) => {
        mat.color.set('#FFFFFF');
        mat.map = set.map;
        mat.roughnessMap = set.roughnessMap;
        mat.normalMap = set.normalMap;
        mat.normalScale.set(normScale, normScale);
        mat.lightMap = lmTex;
        mat.roughness = 1.0;
        mat.envMapIntensity = envInt;
        mat.needsUpdate = true;
      };

      bindSet(this.wallMat, sets.wall, lms.wall, p.wallNormal, p.wallEnv);
      bindSet(this.floorMat, sets.floor, lms.floor, p.floorNormal, p.floorEnv);
      bindSet(this.plinthMat, sets.plinth, lms.desk, p.plinthNormal, p.plinthEnv);
    }

    const isMuseum = id === 'museum';
    const isNight = hours >= 20.0 || hours <= 5.2 || isMuseum;
    const isDusk = !isNight && (hours >= 17.2 || hours <= 7.5);

    // §9.4 Dark Museum Overhaul: seal left window & hide domestic baseboards/outlet, show volumetric spotlight cone!
    this._windowGroup.visible = !isMuseum;
    if (this._museumWindowSeal) this._museumWindowSeal.visible = isMuseum;
    this._baseboardGroup.visible = !isMuseum;
    this._museumSpotGroup.visible = isMuseum;

    // Match baseboard finish softly to active room palette
    if (this._baseboardMat) {
      this._baseboardMat.color.set(
        id === 'oak' ? '#D6CFC4' : id === 'walnut' ? '#363C38' : '#585B5E'
      );
    }

    // §10 Time-modulated Indirect GI Lightmap Intensity (never glows falsely bright at 22:30 night!)
    const giScale =
      id === 'museum'
        ? 0.06
        : isNight
          ? 0.03
          : isDusk
            ? 0.34
            : 0.62;
    this.wallMat.lightMapIntensity = giScale;
    this.floorMat.lightMapIntensity = giScale * 0.92;
    this.plinthMat.lightMapIntensity = giScale * 0.78;

    // §9.3 Fix: Exterior window sky must be genuinely dark night at 22:30 (never grey daytime sky!)
    if (!this._skyTexture) {
      this.skyMat.color.set(isNight ? '#05070C' : isDusk ? '#F2C69C' : p.sky);
    } else {
      this.skyMat.color.set(isNight ? '#080C14' : '#FFFFFF');
    }
    return p;
  }

  dispose() {
    this._geometries.forEach((g) => g.dispose());
    this._geometries = [];
    this._materials.forEach((m) => m.dispose());
    this._materials = [];
    this._textures.forEach((t) => t.dispose());
    this._textures = [];
    this._pbrCache?.dispose();
  }
}
