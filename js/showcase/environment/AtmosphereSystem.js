/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * STEP 6 — Architectural Air & Atmosphere (`AtmosphereSystem.js`)
 * ----------------------------------------------------------------
 * 1. Distance Haze (`THREE.FogExp2`): Calibrated low density (`0.000115` day benchmark)
 *    so the back concrete wall (~430 cm away) recedes subtly in depth while staying legible.
 * 2. Volumetric Left-Window Sunbeam: Single merged multi-slice feathered additive GLSL shader
 *    dynamically aligned to `sunLight`'s physical ray through the 140×200 cm left window,
 *    carving subtle cross-mullion shadow channels, fading smoothly in world space against
 *    floor (`y = -720`) and back wall (`z = -1800`), scaling with `time`, and turning OFF at night/museum.
 * 3. Sunbeam Dust Motes: 320 particles desktop / 160 mobile (strictly within SOP 200–400, half on mobile),
 *    1.3–3.0 px soft circular motes drifting slowly strictly inside the lit sunbeam frustum.
 */

import * as THREE from 'three';
import { SHELL_DIMS } from './RoomShell.js';

export const ATMOSPHERE_DEFAULTS = {
  FOG_DENSITY_DAY: 0.000155,
  FOG_DENSITY_NIGHT: 0.000175,
  FOG_DENSITY_MUSEUM: 0.000160,
  DUST_COUNT_DESKTOP: 320,
  DUST_COUNT_MOBILE: 160,
  BEAM_LENGTH_MM: 3650,
};

function hash1(i, salt = 17.3) {
  const n = Math.sin((i + 1) * 127.1 + salt * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

const BEAM_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aBeamCoord; // (u in [-1,1], v in [-1,1], t in [0,1])
  varying vec3 vBeamCoord;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vBeamCoord = aBeamCoord;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BEAM_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;

  varying vec3 vBeamCoord;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    float u = vBeamCoord.x;
    float v = vBeamCoord.y;
    float t = vBeamCoord.z;

    // Smooth cross-section feathering (zero hard silhouette edges)
    float edgeU = smoothstep(1.0, 0.36, abs(u));
    float edgeV = smoothstep(1.0, 0.36, abs(v));
    float crossMask = edgeU * edgeV;

    // Cross-mullion (十字分格) shadow channels dividing the shaft into 4 distinct panes
    float mullionU = smoothstep(0.025, 0.14, abs(u));
    float mullionV = smoothstep(0.02, 0.12, abs(v));
    float mullions = mix(0.14, 1.0, mullionU * mullionV);

    // Longitudinal window-entry ramp & soft inverse atmospheric attenuation
    float entryFade = smoothstep(0.0, 0.075, t);
    float tailFade = pow(clamp(1.0 - t, 0.0, 1.0), 1.25);

    // World-space room containment fade so shaft kisses floor & back wall smoothly without clipping
    float floorFade = smoothstep(-720.0, -470.0, vWorldPos.y);
    float backFade = smoothstep(-1800.0, -1500.0, vWorldPos.z);
    float leftFade = smoothstep(-2200.0, -2060.0, vWorldPos.x);
    float roomMask = floorFade * backFade * leftFade;

    // View-angle grazing softness prevents sharp additive streaks when planes align edge-on
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndotv = abs(dot(normalize(vWorldNormal), viewDir));
    float angleSoft = pow(clamp(ndotv, 0.0, 1.0), 0.72);

    // Very subtle slow air-density shimmer inside the beam
    float shimmer = 0.90 + 0.10 * sin(t * 7.5 - uTime * 0.28 + u * 3.1 + v * 2.4);

    float alpha = uOpacity * crossMask * mullions * entryFade * tailFade * roomMask * angleSoft * shimmer;
    if (alpha <= 0.0008) discard;

    // AdditiveBlending uses (SRC_ALPHA, ONE), so output un-premultiplied uColor with alpha
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const DUST_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aSeed;   // (u0 in [-0.88,0.88], v0 in [-0.88,0.88], t0 in [0.05,0.88])
  attribute vec3 aMotion; // (phase, speed, pxSize in [1.3, 3.0])

  uniform vec3 uOrigin;
  uniform vec3 uDir;
  uniform vec3 uRight;
  uniform vec3 uUp;
  uniform float uBeamLen;
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uTime;
  uniform float uDpr;
  uniform float uOpacity;

  varying float vAlpha;

  void main() {
    float ph = aMotion.x;
    float spd = aMotion.y;
    float pxSize = aMotion.z;

    // Slow laminar thermal drift strictly bounded inside beam coordinates
    float du = sin(uTime * 0.22 * spd + ph) * 0.075 + cos(uTime * 0.13 * spd + ph * 1.7) * 0.04;
    float dv = cos(uTime * 0.19 * spd + ph * 1.3) * 0.07 + sin(uTime * 0.09 * spd + ph * 0.8) * 0.045;
    float dt = sin(uTime * 0.11 * spd + ph * 2.1) * 0.035;

    float u = clamp(aSeed.x + du, -0.92, 0.92);
    float v = clamp(aSeed.y + dv, -0.92, 0.92);
    float t = clamp(aSeed.z + dt, 0.04, 0.92);

    float spread = 1.0 + t * 0.22;
    vec3 worldPos = uOrigin
      + uDir * (t * uBeamLen)
      + uRight * (u * uHalfW * spread)
      + uUp * (v * uHalfH * spread);

    // Keep motes strictly inside room bounds and fade smoothly near beam edges & mullion shadows
    float inRoom = smoothstep(-710.0, -560.0, worldPos.y)
                 * smoothstep(-1780.0, -1620.0, worldPos.z)
                 * smoothstep(-2190.0, -2060.0, worldPos.x);
    float edgeMask = smoothstep(0.95, 0.45, abs(u)) * smoothstep(0.95, 0.45, abs(v));
    float mullionMask = mix(0.20, 1.0, smoothstep(0.02, 0.10, abs(u)) * smoothstep(0.02, 0.09, abs(v)));
    float tailFade = smoothstep(0.03, 0.12, t) * pow(1.0 - t, 0.9);
    float twinkle = 0.65 + 0.35 * sin(uTime * 0.85 * spd + ph * 3.7);

    vAlpha = uOpacity * inRoom * edgeMask * mullionMask * tailFade * twinkle;

    vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    // Strict 1.3–3.0 CSS pixel range (scaled cleanly by DPR)
    gl_PointSize = clamp(pxSize, 1.2, 3.0) * uDpr;
  }
`;

const DUST_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float d = length(p);
    if (d > 0.5) discard;
    float soft = smoothstep(0.5, 0.08, d);
    float a = vAlpha * soft * soft;
    if (a <= 0.002) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

const FOG_PALETTES = {
  concrete: { day: '#1E2226', dusk: '#221B18', night: '#101316' },
  oak:      { day: '#2A2722', dusk: '#29201B', night: '#121312' },
  walnut:   { day: '#191B19', dusk: '#1D1713', night: '#0E100F' },
  museum:   { day: '#0A0C0D', dusk: '#0A0C0D', night: '#080A08' },
};

export class AtmosphereSystem {
  constructor({ scene, isMobile = false, prefersReducedMotion = false } = {}) {
    this.scene = scene;
    this.isMobile = !!isMobile;
    this.prefersReducedMotion = !!prefersReducedMotion;
    this.enabled = true;
    this.fogDensity = ATMOSPHERE_DEFAULTS.FOG_DENSITY_DAY;
    this.dustCount = this.isMobile
      ? ATMOSPHERE_DEFAULTS.DUST_COUNT_MOBILE
      : ATMOSPHERE_DEFAULTS.DUST_COUNT_DESKTOP;

    this.group = new THREE.Group();
    this.group.name = 'AtmosphereSystem';

    // Reusable math vectors (zero per-frame allocations)
    this._origin = new THREE.Vector3(
      SHELL_DIMS.LEFT_WALL_X + 18,
      SHELL_DIMS.FLOOR_Y + SHELL_DIMS.WIN_SILL_H + SHELL_DIMS.WIN_H * 0.5,
      SHELL_DIMS.WIN_CENTER_Z
    );
    this._dir = new THREE.Vector3(0.79, -0.48, -0.37).normalize();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3();
    this._basisMat = new THREE.Matrix4();
    this._worldUp = new THREE.Vector3(0, 1, 0);

    this._halfW = (SHELL_DIMS.WIN_W - 110) * 0.5; // 645 mm inside frame
    this._halfH = (SHELL_DIMS.WIN_H - 110) * 0.5; // 945 mm inside frame
    this._beamLen = ATMOSPHERE_DEFAULTS.BEAM_LENGTH_MM;

    this._buildBeamMesh();
    this._buildDustPoints();

    if (this.scene) {
      this.scene.fog = new THREE.FogExp2(FOG_PALETTES.concrete.day, this.fogDensity);
      this.scene.add(this.group);
    }
  }

  /**
   * Build a single merged multi-slice tapered volumetric frustum along local +Z (t in [0, 1]):
   * 6 vertical slices across X + 6 horizontal slices across Y -> 1 draw call, rich 3D volume from any orbit angle!
   */
  _buildBeamMesh() {
    const positions = [];
    const normals = [];
    const beamCoords = [];
    const indices = [];

    const hw = this._halfW;
    const hh = this._halfH;
    const len = this._beamLen;
    const spreadEnd = 1.22;
    let vertOffset = 0;

    const pushQuad = (p0, p1, p2, p3, bc0, bc1, bc2, bc3, n) => {
      positions.push(...p0, ...p1, ...p2, ...p3);
      normals.push(...n, ...n, ...n, ...n);
      beamCoords.push(...bc0, ...bc1, ...bc2, ...bc3);
      indices.push(
        vertOffset, vertOffset + 1, vertOffset + 2,
        vertOffset, vertOffset + 2, vertOffset + 3
      );
      vertOffset += 4;
    };

    const slicesU = 7;
    for (let i = 0; i < slicesU; i++) {
      const u = -0.82 + (i / (slicesU - 1)) * 1.64;
      const x0 = u * hw;
      const x1 = u * hw * spreadEnd;
      const y0Bot = -hh;
      const y0Top = hh;
      const y1Bot = -hh * spreadEnd;
      const y1Top = hh * spreadEnd;

      pushQuad(
        [x0, y0Bot, 0],
        [x0, y0Top, 0],
        [x1, y1Top, len],
        [x1, y1Bot, len],
        [u, -1, 0],
        [u, 1, 0],
        [u, 1, 1],
        [u, -1, 1],
        [1, 0, 0]
      );
    }

    const slicesV = 7;
    for (let j = 0; j < slicesV; j++) {
      const v = -0.82 + (j / (slicesV - 1)) * 1.64;
      const y0 = v * hh;
      const y1 = v * hh * spreadEnd;
      const x0L = -hw;
      const x0R = hw;
      const x1L = -hw * spreadEnd;
      const x1R = hw * spreadEnd;

      pushQuad(
        [x0L, y0, 0],
        [x0R, y0, 0],
        [x1R, y1, len],
        [x1L, y1, len],
        [-1, v, 0],
        [1, v, 0],
        [1, v, 1],
        [-1, v, 1],
        [0, 1, 0]
      );
    }

    this._beamGeo = new THREE.BufferGeometry();
    this._beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this._beamGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    this._beamGeo.setAttribute('aBeamCoord', new THREE.Float32BufferAttribute(beamCoords, 3));
    this._beamGeo.setIndex(indices);

    this._beamMat = new THREE.ShaderMaterial({
      name: 'VolumetricSunbeamMat',
      vertexShader: BEAM_VERTEX_SHADER,
      fragmentShader: BEAM_FRAGMENT_SHADER,
      uniforms: {
        uColor: { value: new THREE.Color('#FFE8C8') },
        uOpacity: { value: 0.036 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    });

    this._beamMesh = new THREE.Mesh(this._beamGeo, this._beamMat);
    this._beamMesh.name = 'Atmosphere_VolumetricSunbeam';
    this._beamMesh.renderOrder = 4;
    this._beamMesh.frustumCulled = false;
    this.group.add(this._beamMesh);
  }

  /**
   * Build 320 (desktop) / 160 (mobile) slow-drifting dust motes strictly inside the beam frustum.
   */
  _buildDustPoints() {
    const count = this.dustCount;
    const dummyPos = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);
    const motion = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      // Spread uniformly inside the 4 glass panes of the beam frustum
      const u0 = (hash1(i, 11.3) * 2 - 1) * 0.86;
      const v0 = (hash1(i, 29.7) * 2 - 1) * 0.86;
      // Bias slightly toward mid-room where camera sees dust best against darker back wall
      const t0 = 0.08 + Math.pow(hash1(i, 47.1), 0.88) * 0.78;
      seeds[i * 3] = u0;
      seeds[i * 3 + 1] = v0;
      seeds[i * 3 + 2] = t0;

      motion[i * 3] = hash1(i, 61.9) * Math.PI * 2;
      motion[i * 3 + 1] = 0.55 + hash1(i, 83.2) * 0.9;
      motion[i * 3 + 2] = 1.4 + hash1(i, 97.5) * 1.6; // strict 1.4–3.0 px range
    }

    this._dustGeo = new THREE.BufferGeometry();
    this._dustGeo.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));
    this._dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
    this._dustGeo.setAttribute('aMotion', new THREE.BufferAttribute(motion, 3));

    this._dustMat = new THREE.ShaderMaterial({
      name: 'SunbeamDustMotesMat',
      vertexShader: DUST_VERTEX_SHADER,
      fragmentShader: DUST_FRAGMENT_SHADER,
      uniforms: {
        uOrigin: { value: this._origin.clone() },
        uDir: { value: this._dir.clone() },
        uRight: { value: new THREE.Vector3(0, 0, -1) },
        uUp: { value: new THREE.Vector3(0, 1, 0) },
        uBeamLen: { value: this._beamLen },
        uHalfW: { value: this._halfW },
        uHalfH: { value: this._halfH },
        uTime: { value: 0 },
        uDpr: { value: 1.0 },
        uColor: { value: new THREE.Color('#FFF1DC') },
        uOpacity: { value: 0.44 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      fog: false,
    });

    this._dustPoints = new THREE.Points(this._dustGeo, this._dustMat);
    this._dustPoints.name = 'Atmosphere_SunbeamDust';
    this._dustPoints.renderOrder = 5;
    this._dustPoints.frustumCulled = false;
    this.group.add(this._dustPoints);
  }

  setEnabled(enabled) {
    this.enabled = !!enabled;
    this.group.visible = this.enabled;
    if (this.scene?.fog) {
      this.scene.fog.density = this.enabled ? this.fogDensity : 0;
    }
  }

  /**
   * Align sunbeam + dust frustum directly to `sunLight` ray and calibrate FogExp2 & beam opacity
   * across time-of-day (`hours`), scene (`concrete`/`oak`/`walnut`/`museum`), and indoor light mode.
   */
  updateLighting({ hours = 13.0, sceneId = 'concrete', lightId = 'bright', sunLight = null, dpr = 1.0 }) {
    const h = ((Number(hours) % 24) + 24) % 24;
    const isMuseum = sceneId === 'museum';
    const isNight = h >= 20.5 || h < 5.2;
    const isDawn = !isNight && h >= 5.2 && h < 8.5;
    const isDusk = !isNight && h >= 17.0 && h < 20.5;

    // 1. Calibrate FogExp2 density & atmospheric air tint (back wall stays legible while gently receding)
    const pal = FOG_PALETTES[sceneId] || FOG_PALETTES.concrete;
    const fogHex = isMuseum
      ? pal.night
      : isNight
        ? pal.night
        : isDawn || isDusk
          ? pal.dusk
          : pal.day;

    this.fogDensity = isMuseum
      ? ATMOSPHERE_DEFAULTS.FOG_DENSITY_MUSEUM
      : isNight
        ? ATMOSPHERE_DEFAULTS.FOG_DENSITY_NIGHT
        : ATMOSPHERE_DEFAULTS.FOG_DENSITY_DAY;

    if (this.scene?.fog) {
      this.scene.fog.color.set(fogHex);
      this.scene.fog.density = this.enabled ? this.fogDensity : 0;
    }

    // 2. Turn volumetric sunbeam + dust motes completely OFF at night or museum mode
    if (isNight || isMuseum) {
      this._beamMesh.visible = false;
      this._dustPoints.visible = false;
      return;
    }

    // 3. Orient beam frustum to match exact sunLight diagonal direction through left window
    if (sunLight) {
      this._dir.subVectors(sunLight.target.position, sunLight.position).normalize();
    } else {
      this._dir.set(0.79, -0.48, -0.37).normalize();
    }
    this._right.crossVectors(this._worldUp, this._dir).normalize();
    this._up.crossVectors(this._dir, this._right).normalize();

    this._basisMat.makeBasis(this._right, this._up, this._dir);
    this._beamMesh.position.copy(this._origin);
    this._beamMesh.quaternion.setFromRotationMatrix(this._basisMat);

    // 4. Time-of-day color & restrained scatter opacity (visible atmospheric shaft, never milky haze)
    const beamColor = new THREE.Color('#FFECD0');
    let timeFactor = 1.0;
    if (isDawn) {
      const t = (h - 5.2) / 3.3;
      beamColor.lerpColors(new THREE.Color('#FFC08A'), new THREE.Color('#FFE4C2'), t);
      timeFactor = 0.52 + t * 0.45;
    } else if (isDusk) {
      const t = (h - 17.0) / 3.5;
      beamColor.lerpColors(new THREE.Color('#FFD29E'), new THREE.Color('#FF8C46'), Math.min(1, t * 1.15));
      timeFactor = Math.max(0, (1 - t) * 1.05);
    } else {
      const t = (h - 8.5) / 8.5;
      const arc = Math.sin(t * Math.PI);
      beamColor.lerpColors(new THREE.Color('#FFE4C4'), new THREE.Color('#FFF2DF'), arc);
      timeFactor = 0.85 + arc * 0.18;
    }

    if (sceneId === 'walnut') {
      beamColor.lerp(new THREE.Color('#FFD09E'), 0.32);
      timeFactor *= 0.84;
    }

    const lightFactor = lightId === 'bright' ? 1.0 : lightId === 'ambient' ? 0.46 : 0.50;
    const finalStrength = timeFactor * lightFactor;

    const showShaft = this.enabled && finalStrength > 0.04;
    this._beamMesh.visible = showShaft;
    this._dustPoints.visible = showShaft;

    // 14 overlapping additive slices -> per-slice alpha ~0.032 yields visible diagonal volumetric shafts without washing out scene
    this._beamMat.uniforms.uColor.value.copy(beamColor);
    this._beamMat.uniforms.uOpacity.value = 0.032 * finalStrength;

    this._dustMat.uniforms.uOrigin.value.copy(this._origin);
    this._dustMat.uniforms.uDir.value.copy(this._dir);
    this._dustMat.uniforms.uRight.value.copy(this._right);
    this._dustMat.uniforms.uUp.value.copy(this._up);
    this._dustMat.uniforms.uColor.value.copy(beamColor).lerp(new THREE.Color('#FFFFFF'), 0.36);
    this._dustMat.uniforms.uOpacity.value = 0.56 * finalStrength;
    this._dustMat.uniforms.uDpr.value = Math.min(2, Math.max(1, dpr));
  }

  update(elapsedSec) {
    if (!this.enabled || !this._beamMesh.visible) return;
    const t = this.prefersReducedMotion ? 0 : elapsedSec;
    this._beamMat.uniforms.uTime.value = t;
    this._dustMat.uniforms.uTime.value = t;
  }

  dispose() {
    if (this.scene) this.scene.remove(this.group);
    this._beamGeo?.dispose();
    this._beamMat?.dispose();
    this._dustGeo?.dispose();
    this._dustMat?.dispose();
  }
}
