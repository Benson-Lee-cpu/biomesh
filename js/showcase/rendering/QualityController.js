/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Hybrid Rendering Quality Controller (`QualityController.js`)
 * ------------------------------------------------------------
 * Applies Performance / Balanced / Ultra / Showcase presets consistently
 * across WebGLRenderer pixel ratio, directional shadow map resolution,
 * and subscribed downstream managers (Material / PostProcessing / DynamicRes).
 */

import { getRenderPreset, normalizeQualityMode } from './renderPresets.js';

export class QualityController {
  constructor({ renderer, sunLight = null, isMobile = false, initialMode = null, onChange = null } = {}) {
    this.renderer = renderer;
    this.sunLight = sunLight;
    this.isMobile = !!isMobile;
    this.mode = normalizeQualityMode(initialMode, this.isMobile);
    this.preset = getRenderPreset(this.mode, this.isMobile);
    this._listeners = new Set();
    if (typeof onChange === 'function') this._listeners.add(onChange);
    this._appliedDpr = 1;
  }

  attachLights({ sunLight }) {
    this.sunLight = sunLight || this.sunLight;
    this.apply();
  }

  subscribe(fn) {
    if (typeof fn === 'function') this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  getMode() {
    return this.mode;
  }

  getPreset() {
    return this.preset;
  }

  getAppliedPixelRatio() {
    return this._appliedDpr;
  }

  setMode(nextMode) {
    const normalized = normalizeQualityMode(nextMode, this.isMobile);
    const changed = normalized !== this.mode;
    this.mode = normalized;
    this.preset = getRenderPreset(normalized, this.isMobile);
    this.apply();
    if (changed) {
      this._listeners.forEach((fn) => {
        try { fn(this.mode, this.preset); } catch (e) { console.warn('[QualityController]', e); }
      });
    }
    return this.preset;
  }

  apply() {
    const p = this.preset;
    const deviceDpr = window.devicePixelRatio || 1;
    const targetDpr = Math.max(0.75, Math.min(deviceDpr, p.maxPixelRatio));
    this._appliedDpr = targetDpr;

    if (this.renderer) {
      this.renderer.setPixelRatio(targetDpr);
      this.renderer.shadowMap.enabled = !!p.shadowsEnabled;
    }

    if (this.sunLight && this.sunLight.shadow) {
      const capMaxTex = this.renderer?.capabilities?.maxTextureSize || 2048;
      const targetSize = Math.min(p.shadowMapSize, capMaxTex);
      const curW = this.sunLight.shadow.mapSize.width;
      const curH = this.sunLight.shadow.mapSize.height;
      this.sunLight.shadow.radius = p.shadowRadius;

      if (curW !== targetSize || curH !== targetSize) {
        this.sunLight.shadow.mapSize.set(targetSize, targetSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
        this.sunLight.shadow.needsUpdate = true;
      }
    }
  }

  dispose() {
    this._listeners.clear();
  }
}
