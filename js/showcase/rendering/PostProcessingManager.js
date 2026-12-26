/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Hybrid Post-Processing Manager (`PostProcessingManager.js`)
 * -----------------------------------------------------------
 * Uses Three.js built-in EffectComposer + HalfFloat HDR RenderTarget:
 *  - Performance: Bypassed completely (direct `renderer.render`, zero extra pass cost)
 *  - Balanced:    RenderPass -> High-Threshold Controlled Bloom (emissives only) -> OutputPass (ACES + sRGB)
 *  - Ultra:       RenderPass -> Controlled Bloom -> OutputPass -> SMAAPass
 *  - Showcase:    RenderPass -> Controlled Bloom -> OutputPass -> SMAAPass
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

export class PostProcessingManager {
  constructor({ renderer, scene, camera, initialPreset = null } = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    this.enabled = false;
    this._composer = null;
    this._renderTarget = null;
    this._renderPass = null;
    this._bloomPass = null;
    this._outputPass = null;
    this._smaaPass = null;
    this._width = 800;
    this._height = 600;
    this._dpr = 1;

    if (initialPreset) {
      this.applyQualityPreset(initialPreset);
    }
  }

  _ensureComposer() {
    if (this._composer || !this.renderer || !this.scene || !this.camera) return;

    // HalfFloat HDR render target preserves >1.0 emissive luminance so Bloom only catches real light sources
    this._renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(this._width * this._dpr)),
      Math.max(1, Math.floor(this._height * this._dpr)),
      {
        type: THREE.HalfFloatType,
        samples: 0,
      }
    );

    this._composer = new EffectComposer(this.renderer, this._renderTarget);
    this._composer.setPixelRatio(this._dpr);
    this._composer.setSize(this._width, this._height);

    this._renderPass = new RenderPass(this.scene, this.camera);
    this._bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this._width, this._height),
      0.14, // conservative strength
      0.32, // tight radius
      1.15  // high HDR threshold: bright lamp shade & nightlight only, never daylight desk/walls
    );
    this._outputPass = new OutputPass();
    this._smaaPass = new SMAAPass(
      Math.max(1, Math.floor(this._width * this._dpr)),
      Math.max(1, Math.floor(this._height * this._dpr))
    );
    this._smaaPass.enabled = false;

    this._composer.addPass(this._renderPass);
    this._composer.addPass(this._bloomPass);
    this._composer.addPass(this._outputPass);
    this._composer.addPass(this._smaaPass);
  }

  applyQualityPreset(preset) {
    if (!preset) return;
    const mode = preset.id || 'balanced';

    // Performance mode bypasses EffectComposer completely for minimum frame time
    if (mode === 'performance' || preset.bloom === 'off') {
      this.enabled = false;
      return;
    }

    this._ensureComposer();
    if (!this._composer) return;
    this.enabled = true;

    if (mode === 'balanced') {
      this._bloomPass.enabled = true;
      this._bloomPass.threshold = 1.15;
      this._bloomPass.strength = 0.14;
      this._bloomPass.radius = 0.32;
      this._smaaPass.enabled = false;
    } else if (mode === 'ultra') {
      this._bloomPass.enabled = true;
      this._bloomPass.threshold = 1.12;
      this._bloomPass.strength = 0.18;
      this._bloomPass.radius = 0.36;
      this._smaaPass.enabled = true;
    } else {
      // Showcase
      this._bloomPass.enabled = true;
      this._bloomPass.threshold = 1.08;
      this._bloomPass.strength = 0.22;
      this._bloomPass.radius = 0.40;
      this._smaaPass.enabled = true;
    }
  }

  resize(width, height, dpr = 1) {
    this._width = Math.max(1, Math.floor(width));
    this._height = Math.max(1, Math.floor(height));
    this._dpr = Math.max(0.75, Number(dpr) || 1);

    if (this._composer) {
      this._composer.setPixelRatio(this._dpr);
      this._composer.setSize(this._width, this._height);
      if (this._bloomPass) {
        this._bloomPass.setSize(this._width, this._height);
      }
      if (this._smaaPass) {
        this._smaaPass.setSize(
          Math.max(1, Math.floor(this._width * this._dpr)),
          Math.max(1, Math.floor(this._height * this._dpr))
        );
      }
    }
  }

  render() {
    if (!this.renderer || !this.scene || !this.camera) return;
    if (this.enabled && this._composer) {
      this._composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    this._bloomPass?.dispose();
    this._outputPass?.dispose?.();
    this._smaaPass?.dispose?.();
    this._composer?.dispose();
    this._renderTarget?.dispose();
    this._composer = null;
    this._renderTarget = null;
    this._renderPass = null;
    this._bloomPass = null;
    this._outputPass = null;
    this._smaaPass = null;
  }
}
