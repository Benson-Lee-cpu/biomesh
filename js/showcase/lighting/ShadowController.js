/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Directional Shadow Controller (`ShadowController.js`)
 * -----------------------------------------------------
 * Manages shadow map resolution, tight frustum framing around the hero desk
 * & plant specimen, bias/normalBias tuning (preventing shadow acne & frond
 * stair-stepping), and quality preset scaling.
 */

export class ShadowController {
  constructor({ renderer, sunLight } = {}) {
    this.renderer = renderer;
    this.sunLight = sunLight;
    this._configureBase();
  }

  _configureBase() {
    if (!this.sunLight) return;
    const s = this.sunLight.shadow;
    this.sunLight.castShadow = true;

    // Tight frustum focused on the BioMesh column, plant fronds, tray, and immediate desk props
    // Maximizes texel density per millimeter so foliage silhouettes cast clean, soft shadows.
    const d = 235;
    s.camera.near = 40;
    s.camera.far = 1280;
    s.camera.left = -d;
    s.camera.right = d;
    s.camera.top = d + 35;
    s.camera.bottom = -d + 20;
    s.camera.updateProjectionMatrix();

    // Calibrated for millimeter scene units & alpha-cutout botanical leaves:
    // eliminates shadow-map stair-stepping and peter-panning.
    s.bias = -0.00022;
    s.normalBias = 0.72;
    s.radius = 3.2;
  }

  applyPreset(preset) {
    if (!this.sunLight || !preset) return;
    const s = this.sunLight.shadow;

    if (this.renderer) {
      this.renderer.shadowMap.enabled = !!preset.shadowsEnabled;
    }
    this.sunLight.castShadow = !!preset.shadowsEnabled;

    const capMaxTex = this.renderer?.capabilities?.maxTextureSize || 2048;
    const targetSize = Math.min(preset.shadowMapSize || 2048, capMaxTex);
    s.radius = preset.shadowRadius ?? 3.0;

    if (s.mapSize.width !== targetSize || s.mapSize.height !== targetSize) {
      s.mapSize.set(targetSize, targetSize);
      if (s.map) {
        s.map.dispose();
        s.map = null;
      }
      s.needsUpdate = true;
    }
  }

  /**
   * Slightly soften shadow penumbra during overcast/ambient or twilight conditions
   * and sharpen gently under direct bright window sun.
   */
  setSoftnessScale(scale = 1.0, baseRadius = 3.0) {
    if (!this.sunLight?.shadow) return;
    this.sunLight.shadow.radius = Math.max(1.2, Math.min(5.0, baseRadius * scale));
  }
}
