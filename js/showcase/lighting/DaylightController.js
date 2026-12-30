/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * STEP 2 — Architectural Window Daylight & Interior Lighting (`DaylightController.js`)
 * ------------------------------------------------------------------------------------
 * - Main Sun (`DirectionalLight`): Streams diagonally through the left cross-mullion window
 *   (x = -2200, z ∈ [-1100, +300], y ∈ [-20, 1980]) projecting long soft-edged window shadows
 *   across BOTH the concrete floor and back wall.
 *   - 06:30 Dawn:  Low elevation, warm peach-amber (#FFCCA0)
 *   - 13:00 Noon:  Higher angle, crisp warm-white (#FFEAD0 / #FFE3C0 family)
 *   - 19:00 Dusk:  Low elevation, rich warm orange (#FF9E58)
 *   - Night:       Dims exterior moonlight; switches to interior warm gallery spotlight (#FFD4A0)
 * - Ambient Fill (`HemisphereLight`): Low-intensity shadow lift preserving dark-area detail
 *   without flattening high-contrast light/shadow modeling.
 * - Front Specimen Fill (`specimenSpotLight`): Weak front SpotLight ensuring plant foliage
 *   always retains clear tonal separation and never silhouettes to pure black in any scene/hour.
 * - Tone Mapping: ACESFilmicToneMapping, exposure strictly calibrated in [1.00, 1.15].
 */

import * as THREE from 'three';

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

  apply({ hours, sceneId = 'concrete', lightId = 'bright', baseShadowRadius = 3.2, forceSky = false }) {
    const h = ((Number(hours) % 24) + 24) % 24;
    this._scheduleSkyUpdate(h, sceneId, forceSky);

    const {
      sunLight,
      hemiLight,
      bounceLight,
      specimenSpotLight,
      interiorNightSpot,
      rimLight,
      growSpotLight,
      growHaloSprite,
    } = this.lights;

    const isMuseum = sceneId === 'museum';
    const isNight = h >= 20.0 || h < 5.2;
    const isDawn = !isNight && h >= 5.2 && h < 8.5;
    const isDusk = !isNight && h >= 17.0 && h < 20.0;
    const isDay = !isNight && !isDawn && !isDusk;

    // Re-enable sun shadow for daylight/dawn/dusk; strictly OFF at night AND museum (museum uses overhead spotlight!)
    sunLight.castShadow = !isNight && !isMuseum;

    // 1. Physically traced diagonal sun position through left cross-mullion window (x=-2200, z∈[-1100,+300])
    // Casts unmistakable cross-mullion shadow across BOTH floor and back wall!
    const sunColor = new THREE.Color('#FFE3C0');
    let sunIntensity = 3.1;
    let hemiIntensity = 0.48;
    let bounceIntensity = 0.18;
    let envIntensity = 0.56;
    let exposure = 1.08;          // Strictly within SOP [1.00, 1.15]
    let specimenSpotIntensity = 175;
    let nightInteriorIntensity = 0;
    let shadowSoftness = 1.0;

    if (isMuseum) {
      // §9.4 Dark Gallery Overhaul: ZERO window sun; deep dark gallery surround + dramatic overhead
      // SpotLight makes Bio Mesh specimen unmistakably the brightest centerpiece!
      sunLight.position.set(-220, 2250, 260);
      sunLight.target.position.set(0, 0, 0);
      sunColor.set('#EAEFF6');
      sunIntensity = 0.0;
      hemiIntensity = 0.04;
      bounceIntensity = 0.02;
      envIntensity = 0.14;
      exposure = 1.06;
      specimenSpotIntensity = 680;
      nightInteriorIntensity = 15200;
      shadowSoftness = 0.72;
    } else if (isDawn) {
      // 05:12 – 08:30 Dawn: low warm peach-amber beam stretching long shadows onto back wall
      const t = (h - 5.2) / 3.3;
      sunLight.position.set(-3800, 1180 + t * 480, 620 + t * 180);
      sunLight.target.position.set(200, -140 - t * 80, -980);
      sunColor.lerpColors(new THREE.Color('#FFB882'), new THREE.Color('#FFE3C0'), t);
      sunIntensity = 2.4 + t * 0.65;
      hemiIntensity = 0.20 + t * 0.06;
      bounceIntensity = 0.12;
      envIntensity = 0.28 + t * 0.08;
      exposure = 1.05;
      specimenSpotIntensity = 240;
      shadowSoftness = 1.1;
    } else if (isDay) {
      // 08:30 – 17:00 Daylight (§9.3 fix: true high-elevation short shadows at 12:30/13:00 noon,
      // longer angled shadows at 09:00 morning & 16:30 afternoon!)
      const t = (h - 8.5) / 8.5; // ~0.53 at 13:00
      const arc = Math.sin(t * Math.PI); // peaks sharply around 12:45 noon
      const highArc = Math.pow(arc, 1.35);
      sunLight.position.set(
        -3800 + highArc * 1150,    // steeper x at noon (-2650) vs low slant (-3800) morning/afternoon
        1680 + highArc * 2650,     // high noon elevation ~58° (y = 4330) -> crisp SHORT noon shadows!
        760 - highArc * 360 + t * 220
      );
      sunLight.target.position.set(-180 - highArc * 140, -340, -680 + highArc * 180);
      // Warm #FFE3C0 base transitioning cleanly toward crisp warm-white #FFF2E0 at 13:00
      sunColor.lerpColors(new THREE.Color('#FFE3C0'), new THREE.Color('#FFF2E0'), arc);
      sunIntensity = 3.1 + arc * 0.45;
      hemiIntensity = 0.20 + arc * 0.05;
      bounceIntensity = 0.12 + arc * 0.04;
      envIntensity = 0.30 + arc * 0.05;
      exposure = 1.05;
      specimenSpotIntensity = 340;
      shadowSoftness = 1.0;
    } else if (isDusk) {
      // 17:00 – 20:00 Golden Hour / 19:00 Dusk: low warm orange slant fading out as FloorLamp turns on
      const t = (h - 17.0) / 3.0; // ~0.67 at 19:00
      sunLight.position.set(-3850, 1480 - t * 520, 1020 + t * 240);
      sunLight.target.position.set(220, -140, -960);
      sunColor.lerpColors(new THREE.Color('#FFD2A2'), new THREE.Color('#FF8C46'), Math.min(1, t * 1.15));
      sunIntensity = Math.max(0.0, 2.75 * (1 - t * 0.96));
      hemiIntensity = 0.22 - t * 0.12;
      bounceIntensity = 0.10 * (1 - t * 0.6);
      envIntensity = 0.30 - t * 0.19;
      exposure = 1.08;
      specimenSpotIntensity = 210 - t * 50;
      nightInteriorIntensity = 0; // Physical standing FloorLamp supplies evening/night warmth!
      shadowSoftness = 1.15;
    } else {
      // 20:00 – 05:12 Night (§9.3 fix: exterior window dark, ZERO window shadows;
      // indoor illumination comes authentically from the physical standing FloorLamp + gentle fill!)
      sunLight.position.set(-3600, 1350, 900);
      sunLight.target.position.set(200, -180, -950);
      sunColor.set('#223048');
      sunIntensity = 0.0;
      hemiIntensity = 0.09;
      bounceIntensity = 0.04;
      envIntensity = 0.09;
      exposure = 1.06;
      specimenSpotIntensity = 205;
      nightInteriorIntensity = 0; // Driven by FloorLamp (not a phantom ceiling spotlight!)
      shadowSoftness = 1.25;
    }

    // Scene tonal adjustments (SOP §4: walnut warm-low light, oak slightly brighter bounce, museum overhead SpotLight)
    if (sceneId === 'walnut') {
      sunColor.lerp(new THREE.Color('#FFC792'), 0.42);
      sunLight.position.y = Math.max(1050, sunLight.position.y * 0.82);
      sunIntensity *= 0.82;
      hemiIntensity *= 0.96;
      envIntensity *= 0.94;
      exposure = Math.min(1.14, exposure + 0.02);
    } else if (sceneId === 'oak') {
      hemiIntensity *= 1.06;
    }

    // 2. Apply user-selected indoor lighting environment (`bright` / `ambient` / `growlight`)
    let growIntensity = 0;
    let growHaloOpacity = 0;
    if (lightId === 'bright') {
      sunIntensity *= 1.08;
      if (rimLight) {
        rimLight.color.set(isNight ? '#FFE0B4' : '#CFE2F2');
        rimLight.intensity = isNight ? 0.12 : 0.28;
      }
    } else if (lightId === 'ambient') {
      sunIntensity *= 0.56;
      hemiIntensity *= 1.32;
      bounceIntensity *= 1.35;
      envIntensity *= 1.08;
      shadowSoftness *= 1.35;
      if (rimLight) {
        rimLight.color.set(isNight ? '#FFD8A4' : '#C8D0D6');
        rimLight.intensity = isNight ? 0.10 : 0.22;
      }
    } else if (lightId === 'growlight') {
      sunIntensity *= 0.58;
      hemiIntensity *= 0.90;
      growIntensity = 880;
      growHaloOpacity = this.prefersReducedMotion ? 0.14 : 0.24;
      if (rimLight) {
        rimLight.color.set('#E6BCEE');
        rimLight.intensity = 0.42;
      }
    }

    // Clamp exposure strictly within SOP §2 [1.00, 1.15]
    exposure = Math.max(1.0, Math.min(1.15, exposure));

    // 3. Commit to Three.js lights, IBL & renderer
    sunLight.target.updateMatrixWorld();
    sunLight.color.copy(sunColor);
    sunLight.intensity = sunIntensity;

    hemiLight.intensity = hemiIntensity;
    if (isNight || isMuseum) {
      hemiLight.color.set('#96B0CC');
      hemiLight.groundColor.set('#3A3836');
    } else {
      hemiLight.color.set(sceneId === 'concrete' ? '#DCE6F0' : '#F4ECE2');
      hemiLight.groundColor.set(sceneId === 'concrete' ? '#4F5255' : '#584B3E');
    }

    if (bounceLight) {
      bounceLight.intensity = bounceIntensity;
      bounceLight.color.set(isNight ? '#B8C4D8' : '#FFF4E4');
    }

    if (specimenSpotLight) {
      specimenSpotLight.intensity = specimenSpotIntensity;
      specimenSpotLight.color.set(isNight || isMuseum ? '#FFF1DC' : '#F8FBF6');
    }

    if (interiorNightSpot) {
      interiorNightSpot.intensity = nightInteriorIntensity;
      if (isMuseum) {
        interiorNightSpot.position.set(25, 1440, 65);
        interiorNightSpot.target.position.set(0, 95, 0);
        interiorNightSpot.angle = Math.PI * 0.19;
        interiorNightSpot.penumbra = 0.65;
        interiorNightSpot.decay = 1.12;
        interiorNightSpot.color.set('#FFF6E8');
      } else {
        interiorNightSpot.position.set(160, 1650, 360);
        interiorNightSpot.target.position.set(0, 40, 0);
        interiorNightSpot.angle = Math.PI * 0.28;
        interiorNightSpot.penumbra = 0.72;
        interiorNightSpot.decay = 1.0;
        interiorNightSpot.color.set('#FFD4A0');
      }
      interiorNightSpot.target.updateMatrixWorld();
    }

    this.envManager?.setIntensity(envIntensity);
    this.shadowController?.setSoftnessScale(shadowSoftness, baseShadowRadius);
    if (this.renderer) {
      this.renderer.toneMappingExposure = exposure;
    }

    if (growSpotLight) growSpotLight.intensity = growIntensity;
    if (growHaloSprite) growHaloSprite.material.opacity = growHaloOpacity;
  }

  dispose() {
    if (this._skySyncRaf) {
      cancelAnimationFrame(this._skySyncRaf);
      this._skySyncRaf = null;
    }
    this._pendingSkyArgs = null;
  }
}
