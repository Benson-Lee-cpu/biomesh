/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * STEP 7 — Cinematic Post-Processing Pipeline (`PostProcessingManager.js`)
 * -------------------------------------------------------------------------
 * Strict SOP §7 EffectComposer chain order:
 *   0. SceneWithDepthPass (RenderPass into HalfFloat HDR + DepthTexture; 0 extra scene renders)
 *   1. SSAO (Depth-reconstructed small-radius Screen-Space AO, conservative strength)
 *   2. Bloom (UnrealBloomPass, high HDR threshold for window light & metal specular only)
 *   3. Depth of Field (Specimen-locked optical focal blur, foreground-protected, OFF on mobile by default)
 *   4. Film Grain (Subtle luminance-weighted monochromatic 35mm grain, OFF on mobile by default)
 *   5. Vignette (Subtle optical lens falloff)
 *   6. OutputPass (ACESFilmicToneMapping + sRGB encoding)
 *
 * Per-effect High / Low / Off controls (Afterlight Display settings):
 *   - Desktop default: ALL ON  (ssao: high, bloom: high, dof: high, grain: high, vignette: high)
 *   - Mobile default:  SSAO + Bloom + Vignette ON (ssao: low, bloom: low, dof: off, grain: off, vignette: low)
 *   - Automatic degradation if mobile FPS < 30: dof -> grain -> bloom (never cuts RoomShell or shadows)
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';

export const POST_FX_KEYS = ['ssao', 'bloom', 'dof', 'grain', 'vignette'];
export const POST_FX_LEVELS = ['high', 'low', 'off'];

export function getDefaultPostFxSettings(isMobile = false) {
  if (isMobile) {
    return {
      ssao: 'low',
      bloom: 'low',
      dof: 'off',
      grain: 'off',
      vignette: 'low',
    };
  }
  return {
    ssao: 'high',
    bloom: 'high',
    dof: 'high',
    grain: 'high',
    vignette: 'high',
  };
}

/**
 * Custom Pass 0: Renders `(scene, camera)` into a dedicated HalfFloat + DepthTexture RenderTarget
 * and blits color to `composer.readBuffer` (whose `depthBuffer` is disabled) so every downstream
 * depth-reading pass (SSAO & DepthOfField) can sample `depthTexture` in ANY on/off combination
 * with ZERO WebGL2 feedback loops and ZERO extra scene geometry renders!
 */
class SceneWithDepthPass extends Pass {
  constructor(scene, camera, sceneTarget) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.sceneTarget = sceneTarget;
    this.needsSwap = false;
    this._copyMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
      vertexShader: CopyShader.vertexShader,
      fragmentShader: CopyShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    this._fsQuad = new FullScreenQuad(this._copyMat);
  }

  render(renderer, writeBuffer, readBuffer) {
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setRenderTarget(this.sceneTarget);
    renderer.render(this.scene, this.camera);

    this._copyMat.uniforms.tDiffuse.value = this.sceneTarget.texture;
    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
    } else {
      renderer.setRenderTarget(readBuffer);
    }
    this._fsQuad.render(renderer);
    renderer.autoClear = prevAutoClear;
  }

  dispose() {
    this._copyMat.dispose();
    this._fsQuad.dispose();
  }
}

const SSAO_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uResolution: { value: new THREE.Vector2(928, 743) },
    uInvProjectionMatrix: { value: new THREE.Matrix4() },
    uRadiusMm: { value: 95.0 },
    uStrength: { value: 0.48 },
    uBiasMm: { value: 5.5 },
    uMaxRangeMm: { value: 210.0 },
    uSampleCount: { value: 12 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 uResolution;
    uniform mat4 uInvProjectionMatrix;
    uniform float uRadiusMm;
    uniform float uStrength;
    uniform float uBiasMm;
    uniform float uMaxRangeMm;
    uniform int uSampleCount;
    varying vec2 vUv;

    vec3 getViewPos(vec2 uv, float depth) {
      vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
      vec4 view = uInvProjectionMatrix * clip;
      return view.xyz / max(abs(view.w), 1e-5);
    }

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      float centerDepth = texture2D(tDepth, vUv).r;
      if (centerDepth >= 0.9999 || uStrength <= 0.001) {
        gl_FragColor = base;
        return;
      }

      vec3 viewPos = getViewPos(vUv, centerDepth);
      float viewDist = max(100.0, -viewPos.z);

      // Reconstruct geometric normal from screen-space view-position derivatives
      vec3 dpdx = dFdx(viewPos);
      vec3 dpdy = dFdy(viewPos);
      vec3 normal = normalize(cross(dpdx, dpdy));

      // Project physical millimeter radius into UV offset (capped to prevent halo artifacts)
      float pxRadius = clamp((uRadiusMm / viewDist) * (uResolution.y * 0.95), 4.0, 26.0);
      vec2 uvRadius = vec2(pxRadius) / uResolution;

      float randAngle = hash12(gl_FragCoord.xy) * 6.2831853;
      float occ = 0.0;
      float weightSum = 0.0;

      for (int i = 0; i < 12; i++) {
        if (i >= uSampleCount) break;
        float fi = (float(i) + 0.5) / float(uSampleCount);
        float angle = randAngle + float(i) * 2.3999632; // Golden-angle Vogel spiral
        float r = sqrt(fi);
        vec2 sampleUv = vUv + vec2(cos(angle), sin(angle)) * uvRadius * r;
        if (sampleUv.x < 0.001 || sampleUv.x > 0.999 || sampleUv.y < 0.001 || sampleUv.y > 0.999) continue;

        float sDepth = texture2D(tDepth, sampleUv).r;
        if (sDepth >= 0.9999) continue;

        vec3 sPos = getViewPos(sampleUv, sDepth);
        vec3 diff = sPos - viewPos;
        float dist = length(diff);
        if (dist < 1e-3 || dist > uMaxRangeMm) continue;

        vec3 dir = diff / dist;
        float ndotd = max(0.0, dot(normal, dir) - (uBiasMm / max(dist, uBiasMm + 1.0)));
        float rangeFade = 1.0 - smoothstep(uRadiusMm * 0.45, uMaxRangeMm, dist);
        occ += ndotd * rangeFade;
        weightSum += 1.0;
      }

      float aoFactor = weightSum > 0.0 ? clamp(occ / weightSum, 0.0, 1.0) : 0.0;
      float ao = clamp(1.0 - aoFactor * uStrength * 2.1, 0.42, 1.0);
      gl_FragColor = vec4(base.rgb * ao, base.a);
    }
  `,
};

const DOF_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uResolution: { value: new THREE.Vector2(928, 743) },
    uCameraNear: { value: 10.0 },
    uCameraFar: { value: 14000.0 },
    uFocusDistMm: { value: 2670.0 },
    uFocusRangeMm: { value: 520.0 },
    uMaxBlurDistMm: { value: 2350.0 },
    uMaxBlurPx: { value: 3.4 },
    uTapCount: { value: 12 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 uResolution;
    uniform float uCameraNear;
    uniform float uCameraFar;
    uniform float uFocusDistMm;
    uniform float uFocusRangeMm;
    uniform float uMaxBlurDistMm;
    uniform float uMaxBlurPx;
    uniform int uTapCount;
    varying vec2 vUv;

    float linearizeDepth(float d) {
      float z = d * 2.0 - 1.0;
      return (2.0 * uCameraNear * uCameraFar) / (uCameraFar + uCameraNear - z * (uCameraFar - uCameraNear));
    }

    float computeCoC(float distMm) {
      float delta = abs(distMm - uFocusDistMm);
      return smoothstep(uFocusRangeMm, uMaxBlurDistMm, delta);
    }

    void main() {
      vec4 centerCol = texture2D(tDiffuse, vUv);
      float cDepth = texture2D(tDepth, vUv).r;
      float cDist = cDepth >= 0.9999 ? uCameraFar : linearizeDepth(cDepth);
      float coc = computeCoC(cDist);

      if (coc <= 0.015 || uMaxBlurPx <= 0.01) {
        gl_FragColor = centerCol;
        return;
      }

      // 12-tap Poisson-like optical bokeh kernel
      vec2 poisson[12];
      poisson[0]  = vec2(-0.326, -0.406);
      poisson[1]  = vec2(-0.840, -0.074);
      poisson[2]  = vec2(-0.696,  0.457);
      poisson[3]  = vec2(-0.203,  0.621);
      poisson[4]  = vec2( 0.962, -0.195);
      poisson[5]  = vec2( 0.473, -0.480);
      poisson[6]  = vec2( 0.519,  0.767);
      poisson[7]  = vec2( 0.185, -0.893);
      poisson[8]  = vec2( 0.507,  0.064);
      poisson[9]  = vec2( 0.896,  0.412);
      poisson[10] = vec2(-0.322, -0.933);
      poisson[11] = vec2(-0.792, -0.598);

      vec2 texel = (uMaxBlurPx * coc) / uResolution;
      vec3 accum = centerCol.rgb;
      float totalW = 1.0;

      for (int i = 0; i < 12; i++) {
        if (i >= uTapCount) break;
        vec2 sUv = clamp(vUv + poisson[i] * texel, vec2(0.001), vec2(0.999));
        float sDepth = texture2D(tDepth, sUv).r;
        float sDist = sDepth >= 0.9999 ? uCameraFar : linearizeDepth(sDepth);
        float sCoc = computeCoC(sDist);

        // Foreground leakage protection: sharp foreground specimen never bleeds onto blurred back wall
        float bgProtect = sDist >= cDist - 120.0 ? 1.0 : sCoc;
        float w = max(0.05, bgProtect);
        accum += texture2D(tDiffuse, sUv).rgb * w;
        totalW += w;
      }

      gl_FragColor = vec4(accum / totalW, centerCol.a);
    }
  `,
};

const FILM_GRAIN_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0.0 },
    uIntensity: { value: 0.036 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uIntensity;
    varying vec2 vUv;

    float randGrain(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      if (uIntensity <= 0.0001) {
        gl_FragColor = col;
        return;
      }
      // Subtle monochromatic 35mm photographic grain weighted toward shadow/midtones
      float n = randGrain(gl_FragCoord.xy + vec2(fract(uTime) * 97.3, fract(uTime * 1.37) * 53.1)) - 0.5;
      float luma = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722));
      float response = (1.0 - smoothstep(0.65, 1.4, luma)) * (0.28 + 0.72 * smoothstep(0.0, 0.25, luma));
      vec3 grained = max(vec3(0.0), col.rgb + vec3(n * uIntensity * response));
      gl_FragColor = vec4(grained, col.a);
    }
  `,
};

const VIGNETTE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uOffset: { value: 0.96 },
    uDarkness: { value: 0.34 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uOffset;
    uniform float uDarkness;
    varying vec2 vUv;

    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      vec2 uv = (vUv - vec2(0.5)) * vec2(uOffset);
      float dist = dot(uv, uv);
      float vig = clamp(1.0 - dist * uDarkness * 1.65, 0.48, 1.0);
      gl_FragColor = vec4(col.rgb * vig, col.a);
    }
  `,
};

export class PostProcessingManager {
  constructor({
    renderer,
    scene,
    camera,
    isMobile = false,
    prefersReducedMotion = false,
    initialPreset = null,
    initialSettings = null,
  } = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.isMobile = !!isMobile;
    this.prefersReducedMotion = !!prefersReducedMotion;

    this.enabled = true;
    this._composer = null;
    this._sceneRT = null;
    this._depthTexture = null;
    this._composerRT = null;

    this._scenePass = null;
    this._ssaoPass = null;
    this._bloomPass = null;
    this._dofPass = null;
    this._grainPass = null;
    this._vignettePass = null;
    this._outputPass = null;

    this._width = 928;
    this._height = 743;
    this._dpr = 1;
    this._focusTarget = new THREE.Vector3(0, 140, 0);

    const defaults = getDefaultPostFxSettings(this.isMobile);
    this.settings = { ...defaults, ...(initialSettings || {}) };
    this._userOverrides = {};
    if (initialSettings) {
      for (const k of POST_FX_KEYS) {
        if (initialSettings[k]) this._userOverrides[k] = initialSettings[k];
      }
    }

    this._ensureComposer();
    if (initialPreset) {
      this.applyQualityPreset(initialPreset);
    } else {
      this._syncPasses();
    }
  }

  _ensureComposer() {
    if (this._composer || !this.renderer || !this.scene || !this.camera) return;

    const rw = Math.max(1, Math.floor(this._width * this._dpr));
    const rh = Math.max(1, Math.floor(this._height * this._dpr));

    // Dedicated scene target with HalfFloat HDR color + native WebGL2 DepthTexture
    this._depthTexture = new THREE.DepthTexture(rw, rh);
    this._depthTexture.type = THREE.UnsignedIntType;
    this._depthTexture.format = THREE.DepthFormat;

    this._sceneRT = new THREE.WebGLRenderTarget(rw, rh, {
      type: THREE.HalfFloatType,
      depthBuffer: true,
      depthTexture: this._depthTexture,
      samples: 0,
    });

    // Ping-pong color targets for EffectComposer (depthBuffer: false -> zero depth feedback loops!)
    this._composerRT = new THREE.WebGLRenderTarget(rw, rh, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      samples: 0,
    });

    this._composer = new EffectComposer(this.renderer, this._composerRT);
    this._composer.setPixelRatio(this._dpr);
    this._composer.setSize(this._width, this._height);

    // 0. RenderPass (+ DepthTexture capture)
    this._scenePass = new SceneWithDepthPass(this.scene, this.camera, this._sceneRT);

    // 1. SSAO (small radius, restrained strength)
    this._ssaoPass = new ShaderPass(SSAO_SHADER);
    this._ssaoPass.uniforms.tDepth.value = this._depthTexture;
    this._ssaoPass.uniforms.uResolution.value.set(rw, rh);

    // 2. Bloom (high threshold -> window highlights & metal specular only)
    this._bloomPass = new UnrealBloomPass(new THREE.Vector2(this._width, this._height), 0.22, 0.42, 0.92);

    // 3. Depth of Field (focus locked on specimen column, background softly blurred)
    this._dofPass = new ShaderPass(DOF_SHADER);
    this._dofPass.uniforms.tDepth.value = this._depthTexture;
    this._dofPass.uniforms.uResolution.value.set(rw, rh);

    // 4. Film Grain (subtle monochromatic photographic texture)
    this._grainPass = new ShaderPass(FILM_GRAIN_SHADER);

    // 5. Vignette (subtle optical lens falloff)
    this._vignettePass = new ShaderPass(VIGNETTE_SHADER);

    // 6. OutputPass (ACESFilmicToneMapping + sRGB)
    this._outputPass = new OutputPass();

    this._composer.addPass(this._scenePass);
    this._composer.addPass(this._ssaoPass);
    this._composer.addPass(this._bloomPass);
    this._composer.addPass(this._dofPass);
    this._composer.addPass(this._grainPass);
    this._composer.addPass(this._vignettePass);
    this._composer.addPass(this._outputPass);
  }

  getSettings() {
    return { ...this.settings };
  }

  setEffectLevel(key, level) {
    if (!POST_FX_KEYS.includes(key)) return this.getSettings();
    const norm = POST_FX_LEVELS.includes(level) ? level : 'off';
    this.settings[key] = norm;
    this._userOverrides[key] = norm;
    this._syncPasses();
    return this.getSettings();
  }

  /**
   * Mobile <30 FPS automatic degradation order per SOP §0:
   * dof -> grain -> bloom (never cuts RoomShell or shadows).
   */
  degradeOneStepForFPS() {
    for (const key of ['dof', 'grain', 'bloom']) {
      if (this.settings[key] === 'high') {
        this.settings[key] = 'low';
        this._syncPasses();
        return `${key}:low`;
      }
      if (this.settings[key] === 'low') {
        this.settings[key] = 'off';
        this._syncPasses();
        return `${key}:off`;
      }
    }
    return null;
  }

  applyQualityPreset(preset) {
    if (!preset) return;
    const mode = preset.id || 'balanced';
    this._ensureComposer();
    if (!this._composer) return;

    const base =
      mode === 'performance'
        ? getDefaultPostFxSettings(true) // SSAO(low) + Bloom(low) + Vignette(low), DoF & Grain off
        : getDefaultPostFxSettings(false); // Desktop full chain

    for (const k of POST_FX_KEYS) {
      this.settings[k] = this._userOverrides[k] ?? base[k];
    }
    this._syncPasses();
  }

  _syncPasses() {
    if (!this._composer) return;

    const { ssao, bloom, dof, grain, vignette } = this.settings;
    const anyOn = ssao !== 'off' || bloom !== 'off' || dof !== 'off' || grain !== 'off' || vignette !== 'off';
    this.enabled = anyOn;

    // 1. SSAO
    this._ssaoPass.enabled = ssao !== 'off';
    if (ssao === 'high') {
      this._ssaoPass.uniforms.uSampleCount.value = 12;
      this._ssaoPass.uniforms.uRadiusMm.value = 95.0;
      this._ssaoPass.uniforms.uStrength.value = 0.48;
      this._ssaoPass.uniforms.uMaxRangeMm.value = 210.0;
    } else if (ssao === 'low') {
      this._ssaoPass.uniforms.uSampleCount.value = 6;
      this._ssaoPass.uniforms.uRadiusMm.value = 72.0;
      this._ssaoPass.uniforms.uStrength.value = 0.36;
      this._ssaoPass.uniforms.uMaxRangeMm.value = 165.0;
    }

    // 2. Bloom (high threshold: highlights & metal specular only)
    this._bloomPass.enabled = bloom !== 'off';
    if (bloom === 'high') {
      this._bloomPass.threshold = 0.90;
      this._bloomPass.strength = 0.24;
      this._bloomPass.radius = 0.44;
    } else if (bloom === 'low') {
      this._bloomPass.threshold = 0.96;
      this._bloomPass.strength = 0.14;
      this._bloomPass.radius = 0.30;
    }

    // 3. Depth of Field (specimen-locked focal blur)
    this._dofPass.enabled = dof !== 'off';
    if (dof === 'high') {
      this._dofPass.uniforms.uTapCount.value = 12;
      this._dofPass.uniforms.uFocusRangeMm.value = 520.0;
      this._dofPass.uniforms.uMaxBlurDistMm.value = 2350.0;
      this._dofPass.uniforms.uMaxBlurPx.value = 3.4;
    } else if (dof === 'low') {
      this._dofPass.uniforms.uTapCount.value = 8;
      this._dofPass.uniforms.uFocusRangeMm.value = 640.0;
      this._dofPass.uniforms.uMaxBlurDistMm.value = 2600.0;
      this._dofPass.uniforms.uMaxBlurPx.value = 1.9;
    }

    // 4. Film Grain (low photographic grain)
    this._grainPass.enabled = grain !== 'off';
    this._grainPass.uniforms.uIntensity.value = grain === 'high' ? 0.038 : 0.020;

    // 5. Vignette (subtle optical lens falloff)
    this._vignettePass.enabled = vignette !== 'off';
    if (vignette === 'high') {
      this._vignettePass.uniforms.uOffset.value = 0.98;
      this._vignettePass.uniforms.uDarkness.value = 0.36;
    } else if (vignette === 'low') {
      this._vignettePass.uniforms.uOffset.value = 1.04;
      this._vignettePass.uniforms.uDarkness.value = 0.22;
    }
  }

  resize(width, height, dpr = 1) {
    this._width = Math.max(1, Math.floor(width));
    this._height = Math.max(1, Math.floor(height));
    this._dpr = Math.max(0.75, Number(dpr) || 1);

    const rw = Math.max(1, Math.floor(this._width * this._dpr));
    const rh = Math.max(1, Math.floor(this._height * this._dpr));

    if (this._sceneRT) {
      this._sceneRT.setSize(rw, rh);
    }
    if (this._composer) {
      this._composer.setPixelRatio(this._dpr);
      this._composer.setSize(this._width, this._height);
      this._ssaoPass?.uniforms.uResolution.value.set(rw, rh);
      this._dofPass?.uniforms.uResolution.value.set(rw, rh);
      this._bloomPass?.setSize(this._width, this._height);
    }
  }

  render(elapsedSec = 0) {
    if (!this.renderer || !this.scene || !this.camera) return;
    if (this.enabled && this._composer) {
      if (this._ssaoPass?.enabled) {
        this._ssaoPass.uniforms.uInvProjectionMatrix.value.copy(this.camera.projectionMatrixInverse);
      }
      if (this._dofPass?.enabled) {
        const focusDist = this.camera.position.distanceTo(this._focusTarget);
        this._dofPass.uniforms.uCameraNear.value = this.camera.near;
        this._dofPass.uniforms.uCameraFar.value = this.camera.far;
        this._dofPass.uniforms.uFocusDistMm.value = focusDist;
      }
      if (this._grainPass?.enabled) {
        this._grainPass.uniforms.uTime.value = this.prefersReducedMotion ? 0.0 : elapsedSec;
      }
      this._composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    this._scenePass?.dispose?.();
    this._ssaoPass?.dispose?.();
    this._bloomPass?.dispose?.();
    this._dofPass?.dispose?.();
    this._grainPass?.dispose?.();
    this._vignettePass?.dispose?.();
    this._outputPass?.dispose?.();
    this._composer?.dispose?.();
    this._sceneRT?.dispose?.();
    this._depthTexture?.dispose?.();
    this._composerRT?.dispose?.();
    this._composer = null;
    this._sceneRT = null;
    this._depthTexture = null;
    this._composerRT = null;
  }
}
