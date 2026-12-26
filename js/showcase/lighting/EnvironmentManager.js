/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * HDRI & PMREM Environment Manager (`EnvironmentManager.js`)
 * ----------------------------------------------------------
 * Loads a CC0 1K Nordic interior `.hdr` via RGBELoader + PMREMGenerator,
 * separates `scene.environment` (IBL reflection) from `scene.background`,
 * provides an instant procedural fallback while loading, and disposes
 * all intermediate textures and render targets cleanly.
 */

import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { resolvePublicUrl } from '../showcaseModelLoader.js';

export class EnvironmentManager {
  constructor({ renderer, scene, hdriUrl = '' } = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.hdriUrl = hdriUrl;
    this.disposed = false;
    this.hdriLoaded = false;

    this._pmrem = null;
    this._fallbackRT = null;
    this._hdriRT = null;
    this._loadToken = 0;

    this._init();
  }

  _init() {
    if (!this.renderer || !this.scene) return;
    try {
      this._pmrem = new THREE.PMREMGenerator(this.renderer);
      this._pmrem.compileEquirectangularShader();
      this._buildProceduralFallback();
      if (this.hdriUrl) {
        this.loadHDRI(this.hdriUrl);
      }
    } catch (err) {
      console.warn('[EnvironmentManager] PMREM init skipped:', err);
    }
  }

  /**
   * Instant warm-window procedural IBL fallback so frame 1 renders cleanly
   * before the 1.4 MB CC0 `.hdr` finishes downloading.
   */
  _buildProceduralFallback() {
    if (!this._pmrem || this.disposed) return;
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#2A2D30');

    const addPanel = (w, h, color, pos, lookAt = [0, 0, 0]) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color), side: THREE.DoubleSide })
      );
      m.position.set(...pos);
      m.lookAt(...lookAt);
      envScene.add(m);
    };

    // Bright Nordic window panel (left-rear)
    addPanel(16, 18, '#E4F0FF', [-12, 6, -11]);
    // Warm tungsten table lamp accent (left-front)
    addPanel(9, 10, '#FFBA70', [-11, 3, 5]);
    // Soft off-white limewash ceiling bounce
    addPanel(26, 26, '#F2EEE6', [0, 14, 0]);
    // Natural pale oak desk bounce underneath
    addPanel(26, 26, '#B89B78', [0, -10, 0]);
    // Neutral plaster right wall fill
    addPanel(18, 16, '#88837C', [14, 4, 2]);

    this._fallbackRT = this._pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this._fallbackRT.texture;
    this.scene.environmentIntensity = 0.78;

    // Dispose temporary fallback scene geometry/materials immediately
    envScene.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        obj.material?.dispose();
      }
    });
  }

  /**
   * Load CC0 1K Nordic Interior `.hdr` and bake into PMREM environment map.
   * Aligns window highlight azimuth to the left-rear Nordic window.
   */
  async loadHDRI(relativeUrl) {
    if (!relativeUrl || !this._pmrem || this.disposed) return;
    const token = ++this._loadToken;
    const url = resolvePublicUrl(relativeUrl);

    try {
      const loader = new RGBELoader();
      loader.setDataType(THREE.HalfFloatType);
      const equirectTex = await loader.loadAsync(url);

      if (this.disposed || token !== this._loadToken) {
        equirectTex.dispose();
        return;
      }

      const rt = this._pmrem.fromEquirectangular(equirectTex);
      equirectTex.dispose(); // Free raw equirectangular texture immediately after PMREM bake

      if (this._hdriRT) {
        this._hdriRT.dispose();
      }
      this._hdriRT = rt;
      this.hdriLoaded = true;
      this.scene.environment = this._hdriRT.texture;

      // Align the bright window lobe of the Nordic interior HDRI toward the left-rear window
      if (this.scene.environmentRotation) {
        this.scene.environmentRotation.set(0, Math.PI * 0.62, 0);
      }

      // Free temporary procedural fallback now that real HDRI PMREM is active
      if (this._fallbackRT) {
        this._fallbackRT.dispose();
        this._fallbackRT = null;
      }
    } catch (err) {
      console.warn('[EnvironmentManager] HDRI load failed, keeping procedural fallback:', err);
    }
  }

  setIntensity(intensity) {
    if (!this.scene) return;
    this.scene.environmentIntensity = Math.max(0.08, Math.min(2.0, Number(intensity) || 0.75));
  }

  dispose() {
    this.disposed = true;
    this._loadToken++;
    if (this.scene) {
      this.scene.environment = null;
    }
    this._hdriRT?.dispose();
    this._hdriRT = null;
    this._fallbackRT?.dispose();
    this._fallbackRT = null;
    this._pmrem?.dispose();
    this._pmrem = null;
  }
}
