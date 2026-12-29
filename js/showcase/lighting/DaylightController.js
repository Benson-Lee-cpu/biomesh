/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Physically Consistent 24-Hour Nordic Daylight Controller (`DaylightController.js`)
 * ----------------------------------------------------------------------------------
 * Aligns natural daylight direction with the left-rear Nordic window
 * (x ∈ [-760, -240], z = -472) so sunlight streams diagonally forward-right
 * across the oak desk and casts natural shadows away from the window.
 *
 * Also coordinates:
 *  - Interior ceiling/wall bounce fill (prevents crushed darks on PA6-CF & fronds)
 *  - Practical 2750K tungsten table lamp rig (dusk / blue hour / night)
 *  - Dedicated horticultural grow light (`lightId === 'growlight'`)
 *  - Throttled dynamic window sky canvas updates during fast slider scrubbing
 */

import * as THREE from 'three';
import { SCENES_MANIFEST } from '../../data/assetsManifest.js';

export class DaylightController {
  constructor({
    renderer,
    scene,
    environmentManager,
    shadowController,
    lights,
    skyCanvas,
    prefersReducedMotion = false,
  } = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.envManager = environmentManager;
    this.shadowController = shadowController;
    this.lights = lights;
    this.skyCanvas = skyCanvas;
    this.prefersReducedMotion = !!prefersReducedMotion;

    this._lastSkySyncMs = 0;
    this._skySyncRaf = null;
    this._pendingSkyArgs = null;
  }

  _scheduleSkyUpdate(hours, sceneId, forceImmediate = false) {
    if (!this.skyCanvas) return;
    const now = performance.now();
    if (forceImmediate || now - this._lastSkySyncMs >= 45) {
      this._lastSkySyncMs = now;
      this.skyCanvas.update(hours, sceneId);
      return;
    }
    this._pendingSkyArgs = { hours, sceneId };
    if (!this._skySyncRaf) {
      this._skySyncRaf = requestAnimationFrame(() => {
        this._skySyncRaf = null;
        if (this._pendingSkyArgs) {
          this._lastSkySyncMs = performance.now();
          this.skyCanvas.update(this._pendingSkyArgs.hours, this._pendingSkyArgs.sceneId);
          this._pendingSkyArgs = null;
        }
      });
    }
  }

  /**
   * Update all directional, bounce, IBL, practical lamp, and grow-light parameters
   * for a given `(hours, sceneId, lightId, nordicMats, baseShadowRadius)`.
   */
  apply({ hours, sceneId = 'oak', lightId = 'bright', nordicMats = {}, baseShadowRadius = 3.0, forceSky = false }) {
    const h = ((Number(hours) % 24) + 24) % 24;
    this._scheduleSkyUpdate(h, sceneId, forceSky);

    const {
      sunLight,
      hemiLight,
      bounceLight,
      rimLight,
      lampUpSpot,
      lampDownSpot,
      nordicLampLight,
      lampHaloSprite,
      growSpotLight,
      growHaloSprite,
    } = this.lights;

    const isMuseum = sceneId === 'museum';
    const isBlueHour = !isMuseum && h >= 18.2 && h <= 20.6;
    const isDay = h >= 5.2 && h <= 18.4;

    // 1. Physically consistent window-side solar position!
    // Left-rear window sits at x ∈ [-760, -240], z = -472.
    // Sun streams diagonally forward-right from the window across the specimen onto the desk.
    if (isMuseum) {
      // Gallery overhead key from left-front-high
      sunLight.position.set(-190, 440, 180);
    } else if (isBlueHour) {
      // Cool twilight sky light streaming softly through the left-rear window
      sunLight.position.set(-390, 250, -240);
    } else if (isDay) {
      // Simplified Scandinavian window solar arc (assumed SE/SW window orientation; not astronomical ephemeris):
      // 06:30 low warm morning -> 12:30 high crisp daylight -> 16:30-17:30 golden raking sun
      const dayFrac = Math.max(0, Math.min(1, (h - 5.2) / (18.4 - 5.2)));
      const elev = 0.28 + Math.sin(dayFrac * Math.PI) * 0.72; // ~16° at dawn/dusk, ~57° at midday
      // Keep sun strictly in the left-rear window quadrant (sx < -150, sz < -80)
      const sx = -450 + Math.sin(dayFrac * Math.PI) * 195;     // -450 (low) -> -255 (midday) -> -450 (sunset)
      const sz = -290 + dayFrac * 175;                         // -290 (morning) -> -115 (late afternoon)
      const sy = Math.max(135, Math.sin(elev) * 485);
      sunLight.position.set(sx, sy, sz);
    } else {
      // Quiet night: gentle cool moonlight angle from the window
      sunLight.position.set(-360, 290, -250);
    }
    sunLight.target.position.set(0, 115, 0);
    sunLight.target.updateMatrixWorld();

    // 2. Base circadian lighting curve (calibrated for Scandinavian interior photography —
    // bright window, legible pale oak desk, rich midtones, never crushed darks!)
    const sunColor = new THREE.Color();
    let sunIntensity = 2.4;
    let hemiIntensity = 0.68;
    let bounceIntensity = 0.52;
    let envIntensity = 0.85;
    let exposure = 1.12;
    let lampFactor = 0.0;
    let shadowSoftness = 1.0;

    if (isMuseum) {
      sunColor.set('#EAF1FA');
      sunIntensity = 2.25;
      hemiIntensity = 0.54;
      bounceIntensity = 0.42;
      envIntensity = 0.68;
      exposure = 1.22;
      lampFactor = 0.74;
      shadowSoftness = 0.9;
    } else if (h >= 5.2 && h < 8.4) {
      // 06:30 Dawn: low warm rose-gold window sun
      const t = (h - 5.2) / 3.2;
      sunColor.lerpColors(new THREE.Color('#FFB27A'), new THREE.Color('#FFF5E2'), t);
      sunIntensity = 1.75 + t * 0.85;
      hemiIntensity = 0.56 + t * 0.22;
      bounceIntensity = 0.42 + t * 0.16;
      envIntensity = 0.68 + t * 0.24;
      exposure = 1.12;
      lampFactor = Math.max(0, 0.85 - t * 1.2);
      shadowSoftness = 1.15;
    } else if (h >= 8.4 && h <= 15.6) {
      // 09:00 – 15:30 Scandinavian Daylight: crisp neutral-warm window light + airy ceiling bounce
      sunColor.set('#FFFBF4');
      sunIntensity = 2.75;
      hemiIntensity = 0.78;
      bounceIntensity = 0.58;
      envIntensity = 0.96;
      exposure = 1.12;
      lampFactor = 0.0;
      shadowSoftness = 1.0;
    } else if (h > 15.6 && h < 18.2) {
      // 16:00 – 18:00 Golden Afternoon (incl. default 16:30): warm honey sunlight + balanced interior fill
      const t = (h - 15.6) / 2.6;
      sunColor.lerpColors(new THREE.Color('#FFF0D4'), new THREE.Color('#FF9F5A'), t);
      sunIntensity = 2.65 * (1 - t * 0.22);
      hemiIntensity = 0.72 * (1 - t * 0.20);
      bounceIntensity = 0.54 * (1 - t * 0.18);
      envIntensity = 0.88 - t * 0.18;
      exposure = 1.16;
      lampFactor = 0.15 + t * 0.65;
      shadowSoftness = 1.15;
    } else if (isBlueHour) {
      // 18:12 – 20:36 Dual-Color-Temperature Blue Hour (cool 6800K window vs warm 2750K table lamp)
      sunColor.set('#84B2EE');
      sunIntensity = 1.45;
      hemiIntensity = 0.48;
      bounceIntensity = 0.36;
      envIntensity = 0.58;
      exposure = 1.20;
      lampFactor = 1.0;
      shadowSoftness = 1.3;
    } else {
      // 20:36 – 05:12 Quiet Nordic Night (incl. 22:30): cozy warm table lamp + lifted ambient detail
      sunColor.set('#6A8AC0');
      sunIntensity = 0.78;
      hemiIntensity = 0.36;
      bounceIntensity = 0.28;
      envIntensity = 0.44;
      exposure = 1.20;
      lampFactor = 1.08;
      shadowSoftness = 1.35;
    }

    // 3. Apply user-selected indoor lighting environment (`bright` / `ambient` / `growlight`)
    let growIntensity = 0;
    let growHaloOpacity = 0;
    if (lightId === 'bright') {
      sunIntensity *= 1.14;
      hemiIntensity *= 1.05;
      envIntensity *= 1.06;
      exposure += 0.03;
      if (rimLight) {
        rimLight.color.set('#B4D4F0');
        rimLight.intensity = 0.42;
      }
    } else if (lightId === 'ambient') {
      // Soft overcast / diffused indoor daylight: gentler direct shadow contrast, fuller room bounce
      sunIntensity *= 0.55;
      hemiIntensity *= 1.26;
      bounceIntensity *= 1.28;
      envIntensity *= 0.96;
      exposure -= 0.02;
      shadowSoftness *= 1.35;
      if (rimLight) {
        rimLight.color.set('#C2CCD4');
        rimLight.intensity = 0.34;
      }
    } else if (lightId === 'growlight') {
      // Focused overhead full-spectrum horticultural spotlight + subtle rose-white rim
      sunIntensity *= 0.52;
      hemiIntensity *= 0.86;
      bounceIntensity *= 0.85;
      envIntensity *= 0.88;
      exposure += 0.04;
      growIntensity = isMuseum ? 980 : 880;
      growHaloOpacity = this.prefersReducedMotion ? 0.16 : 0.28;
      if (rimLight) {
        rimLight.color.set('#E6BCEE');
        rimLight.intensity = 0.52;
      }
    }

    // 4. Commit lighting values to Three.js lights, IBL & renderer
    sunLight.color.copy(sunColor);
    sunLight.intensity = sunIntensity;

    hemiLight.intensity = hemiIntensity;
    if (isBlueHour || (!isDay && !isMuseum)) {
      hemiLight.color.set('#96B8E2');
      hemiLight.groundColor.set('#463426');
    } else {
      const cfg = SCENES_MANIFEST.find((s) => s.id === sceneId) || SCENES_MANIFEST[0];
      hemiLight.color.set(cfg.ambientTint);
      hemiLight.groundColor.set('#5A4B3C'); // Warm oak floor/desk upward bounce
    }

    if (bounceLight) {
      bounceLight.intensity = bounceIntensity;
      bounceLight.color.set(isBlueHour || (!isDay && !isMuseum) ? '#B8C4D8' : '#FFF7EB');
    }
    // Guarantee specimen & plant stay well-lit in every scene/hour (especially dark spotlight & night)
    if (this.lights.specimenKeyLight) {
      const darkBoost = isMuseum || isBlueHour || !isDay ? 0.96 : 0.62;
      this.lights.specimenKeyLight.intensity = darkBoost;
    }

    this.envManager?.setIntensity(envIntensity);
    this.shadowController?.setSoftnessScale(shadowSoftness, baseShadowRadius);
    if (this.renderer) {
      this.renderer.toneMappingExposure = exposure;
    }

    if (growSpotLight) growSpotLight.intensity = growIntensity;
    if (growHaloSprite) growHaloSprite.material.opacity = growHaloOpacity;

    // 5. Practical 2750K Warm Tungsten Table Lamp Rig
    if (lampUpSpot) lampUpSpot.intensity = lampFactor * 520;
    if (lampDownSpot) lampDownSpot.intensity = lampFactor * 440;
    if (nordicLampLight) nordicLampLight.intensity = lampFactor * 300;
    if (lampHaloSprite) {
      lampHaloSprite.material.opacity = this.prefersReducedMotion ? lampFactor * 0.22 : lampFactor * 0.40;
    }

    if (nordicMats?.NordicLampShade) {
      nordicMats.NordicLampShade.emissive.set('#FFC680');
      nordicMats.NordicLampShade.emissiveIntensity = 0.10 + lampFactor * 1.65;
    }
    if (nordicMats?.NordicWindowSky) {
      // Keep exterior daylight window authentically brighter than interior walls (natural window lift)
      const skyBoost = isMuseum ? 0.35 : (isDay ? (lightId === 'bright' ? 1.55 : 1.25) : isBlueHour ? 0.95 : 0.45);
      nordicMats.NordicWindowSky.emissiveIntensity = skyBoost;
    }
  }

  dispose() {
    if (this._skySyncRaf) {
      cancelAnimationFrame(this._skySyncRaf);
      this._skySyncRaf = null;
    }
    this._pendingSkyArgs = null;
  }
}
