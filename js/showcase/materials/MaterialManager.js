/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Physically Based Material Manager (`MaterialManager.js`)
 * --------------------------------------------------------
 * Centralizes PBR material differentiation for the Scandinavian interior:
 *  - Natural Oak / Walnut / Concrete desk & wood slats (metalness = 0, varied roughness 0.44–0.74)
 *  - Woven Linen Curtain & Book/Mat fabrics (MeshPhysicalMaterial + sheen + warp/weft bump/roughness)
 *  - Matte Limewash Plaster Wall (roughness 0.85–0.96, metalness = 0)
 *  - Glazed Speckled Ceramic Vase (MeshPhysicalMaterial + subtle clearcoat) vs Matte Terracotta
 *  - Directional Brushed Brass & Dark Bronze Metals (metalness 0.80–0.92, anisotropic micro-grain)
 *
 * Strict color-space discipline:
 *  - Albedo / emissive maps -> THREE.SRGBColorSpace
 *  - Roughness / bump / normal maps -> Linear (NoColorSpace)
 */

import * as THREE from 'three';
import {
  getDeskPBRMaps,
  getLimewashWallPBRMaps,
  getLinenShadeMaps,
  getSpeckledCeramicMaps,
} from '../proceduralAssets.js';

function hash2d(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export class MaterialManager {
  constructor({ isMobile = false, maxAnisotropy = 4 } = {}) {
    this.isMobile = !!isMobile;
    this.anisotropy = maxAnisotropy;
    this._ownedTextures = [];
    this._linenWeaveMaps = null;
    this._brushedMetalMaps = null;
    this._woodAccentMaps = null;
    this._managedMats = {};
  }

  _registerTex(tex, isColor = false, repeatX = 1, repeatY = 1) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = this.anisotropy;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    this._ownedTextures.push(tex);
    return tex;
  }

  /**
   * 256×256 woven linen warp/weft slub micro-bump & high-roughness map (0.84–0.98)
   * Eliminates smooth plastic/clay look on curtains, desk mat, and linen book covers.
   */
  _getLinenWeaveMaps() {
    if (this._linenWeaveMaps) return this._linenWeaveMaps;
    const N = 256;
    const bCanvas = document.createElement('canvas');
    bCanvas.width = bCanvas.height = N;
    const bCtx = bCanvas.getContext('2d');
    const rCanvas = document.createElement('canvas');
    rCanvas.width = rCanvas.height = N;
    const rCtx = rCanvas.getContext('2d');

    bCtx.fillStyle = 'rgb(128,128,128)';
    bCtx.fillRect(0, 0, N, N);
    rCtx.fillStyle = 'rgb(232,232,232)'; // ~0.91 base linen roughness
    rCtx.fillRect(0, 0, N, N);

    // Subtle woven warp & weft threads with organic slub thickness variation
    for (let i = 0; i < N; i += 3) {
      const slubH = hash2d(i, 13);
      const bValH = Math.round(108 + slubH * 42);
      const rValH = Math.round(216 + slubH * 34); // 0.85..0.98
      bCtx.fillStyle = `rgba(${bValH},${bValH},${bValH},0.55)`;
      bCtx.fillRect(0, i, N, 1.4);
      rCtx.fillStyle = `rgba(${rValH},${rValH},${rValH},0.55)`;
      rCtx.fillRect(0, i, N, 1.6);

      const slubV = hash2d(29, i);
      const bValV = Math.round(106 + slubV * 44);
      const rValV = Math.round(218 + slubV * 32);
      bCtx.fillStyle = `rgba(${bValV},${bValV},${bValV},0.48)`;
      bCtx.fillRect(i, 0, 1.4, N);
      rCtx.fillStyle = `rgba(${rValV},${rValV},${rValV},0.48)`;
      rCtx.fillRect(i, 0, 1.6, N);
    }

    this._linenWeaveMaps = {
      bumpMap: this._registerTex(new THREE.CanvasTexture(bCanvas), false, 8, 12),
      roughnessMap: this._registerTex(new THREE.CanvasTexture(rCanvas), false, 8, 12),
    };
    return this._linenWeaveMaps;
  }

  /**
   * 256×256 directional brushed metal micro-roughness (0.22–0.40) & micro-bump
   * Gives BrushedBrass mister, lamp collar, and bronze hardware tactile metallic luster.
   */
  _getBrushedMetalMaps() {
    if (this._brushedMetalMaps) return this._brushedMetalMaps;
    const N = 256;
    const rCanvas = document.createElement('canvas');
    rCanvas.width = rCanvas.height = N;
    const rCtx = rCanvas.getContext('2d');
    const bCanvas = document.createElement('canvas');
    bCanvas.width = bCanvas.height = N;
    const bCtx = bCanvas.getContext('2d');

    rCtx.fillStyle = 'rgb(76,76,76)'; // ~0.30 brushed satin metal
    rCtx.fillRect(0, 0, N, N);
    bCtx.fillStyle = 'rgb(128,128,128)';
    bCtx.fillRect(0, 0, N, N);

    for (let y = 0; y < N; y++) {
      const h = hash2d(y, 71);
      const rv = Math.round(56 + h * 46); // 0.22..0.40
      const bv = Math.round(116 + h * 24);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(0, y, N, 1);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(0, y, N, 1);
    }

    this._brushedMetalMaps = {
      roughnessMap: this._registerTex(new THREE.CanvasTexture(rCanvas), false, 3, 3),
      bumpMap: this._registerTex(new THREE.CanvasTexture(bCanvas), false, 3, 3),
    };
    return this._brushedMetalMaps;
  }

  /**
   * 512×512 fine vertical wood-grain roughness & bump for wall oak slats, shelf & lamp base.
   */
  _getWoodAccentMaps() {
    if (this._woodAccentMaps) return this._woodAccentMaps;
    const N = 512;
    const rCanvas = document.createElement('canvas');
    rCanvas.width = rCanvas.height = N;
    const rCtx = rCanvas.getContext('2d');
    const bCanvas = document.createElement('canvas');
    bCanvas.width = bCanvas.height = N;
    const bCtx = bCanvas.getContext('2d');

    rCtx.fillStyle = 'rgb(154,154,154)'; // ~0.60 natural satin wood
    rCtx.fillRect(0, 0, N, N);
    bCtx.fillStyle = 'rgb(128,128,128)';
    bCtx.fillRect(0, 0, N, N);

    for (let i = 0; i < 240; i++) {
      const x = (i / 240) * N;
      const h = hash2d(i, 41);
      const rv = Math.round(122 + h * 68); // 0.48..0.75
      const bv = Math.round(104 + h * 44);
      rCtx.strokeStyle = `rgba(${rv},${rv},${rv},0.55)`;
      rCtx.lineWidth = 1.2 + (i % 3) * 0.6;
      bCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.45)`;
      bCtx.lineWidth = rCtx.lineWidth;

      rCtx.beginPath();
      bCtx.beginPath();
      for (let y = 0; y <= N; y += 32) {
        const wx = x + Math.sin(y * 0.014 + i * 0.7) * 4.5;
        if (y === 0) {
          rCtx.moveTo(wx, y);
          bCtx.moveTo(wx, y);
        } else {
          rCtx.lineTo(wx, y);
          bCtx.lineTo(wx, y);
        }
      }
      rCtx.stroke();
      bCtx.stroke();
    }

    this._woodAccentMaps = {
      roughnessMap: this._registerTex(new THREE.CanvasTexture(rCanvas), false, 2, 2),
      bumpMap: this._registerTex(new THREE.CanvasTexture(bCanvas), false, 2, 2),
    };
    return this._woodAccentMaps;
  }

  /**
   * Upgrade all materials inside `nordic_room.glb` to physically differentiated PBR presets.
   * Returns a map of material name -> material instance for dynamic scene/time updates.
   */
  enhanceNordicRoom(roomGroup, { skyTexture } = {}) {
    const linenShadeMaps = getLinenShadeMaps();
    const ceramicMaps = getSpeckledCeramicMaps();
    const weaveMaps = this._getLinenWeaveMaps();
    const brushedMaps = this._getBrushedMetalMaps();
    const woodAccentMaps = this._getWoodAccentMaps();

    const mats = {};

    roomGroup.traverse((c) => {
      if (!c.isMesh) return;
      c.castShadow = !/NordicBackWall|NordicLeftWall|NordicFloor|WindowSkyPane|WinReveal/i.test(c.name);
      c.receiveShadow = !/WindowSkyPane/i.test(c.name);

      if (!c.material || !c.material.name) return;
      const mName = c.material.name;

      // Reuse already-upgraded material instance if multiple meshes share the same material name
      if (mats[mName]) {
        c.material = mats[mName];
        return;
      }

      if (mName === 'NordicLinenCurtain') {
        // Woven sheer linen curtain with soft cloth sheen & natural translucency (zero plastic!)
        const old = c.material;
        const m = new THREE.MeshPhysicalMaterial({
          name: mName,
          color: new THREE.Color('#F2EEE6'),
          roughness: 1.0,
          roughnessMap: weaveMaps.roughnessMap,
          bumpMap: weaveMaps.bumpMap,
          bumpScale: 0.55,
          metalness: 0.0,
          sheen: 0.48,
          sheenRoughness: 0.86,
          sheenColor: new THREE.Color('#FBF6EC'),
          emissive: new THREE.Color('#F6EFE2'),
          emissiveIntensity: 0.14,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
        });
        old.dispose();
        c.material = m;
      } else if (mName === 'NordicLampShade') {
        c.material.map = linenShadeMaps.map;
        c.material.emissiveMap = linenShadeMaps.emissiveMap;
        c.material.bumpMap = linenShadeMaps.bumpMap;
        c.material.bumpScale = 0.75;
        c.material.roughness = 0.88;
        c.material.metalness = 0.0;
        c.material.side = THREE.DoubleSide;
        c.material.needsUpdate = true;
      } else if (mName === 'CeramicSpeckledVase') {
        // Artisanal lightly glazed speckled ceramic (clearcoat differentiates glaze from matte plaster!)
        const old = c.material;
        const m = new THREE.MeshPhysicalMaterial({
          name: mName,
          color: new THREE.Color('#F4F0E8'),
          map: ceramicMaps.map,
          roughnessMap: ceramicMaps.roughnessMap,
          roughness: 0.42,
          metalness: 0.0,
          clearcoat: 0.28,
          clearcoatRoughness: 0.36,
        });
        old.dispose();
        c.material = m;
      } else if (mName === 'CeramicTerracotta') {
        // Unglazed matte terracotta bowl — distinct from glazed vase!
        c.material.roughness = 0.84;
        c.material.metalness = 0.0;
        c.material.bumpMap = weaveMaps.bumpMap;
        c.material.bumpScale = 0.22;
        c.material.needsUpdate = true;
      } else if (mName === 'BrushedBrass') {
        // Directional brushed satin brass (mister bottle & lamp collar)
        c.material.metalness = 0.92;
        c.material.roughness = 1.0;
        c.material.roughnessMap = brushedMaps.roughnessMap;
        c.material.bumpMap = brushedMaps.bumpMap;
        c.material.bumpScale = 0.22;
        c.material.needsUpdate = true;
      } else if (mName === 'DarkBronzeMetal' || mName === 'WindowMetalFrame') {
        // Architectural anodized dark bronze / matte metal window mullions
        c.material.metalness = 0.78;
        c.material.roughness = 1.0;
        c.material.roughnessMap = brushedMaps.roughnessMap;
        c.material.needsUpdate = true;
      } else if (mName === 'NordicOakWood' || mName === 'LampWalnutBase' || mName === 'NordicFloor') {
        // Natural wood slats, floating shelf, walnut lamp base & oak floor (metalness strictly 0)
        c.material.metalness = 0.0;
        c.material.roughness = 1.0;
        c.material.roughnessMap = woodAccentMaps.roughnessMap;
        c.material.bumpMap = woodAccentMaps.bumpMap;
        c.material.bumpScale = mName === 'LampWalnutBase' ? 0.35 : 0.52;
        c.material.needsUpdate = true;
      } else if (mName === 'LinenDeskMat' || mName === 'BookLinenSage' || mName === 'BookLinenSand') {
        // Woven cloth books & coaster/mat (matte, zero metalness)
        c.material.metalness = 0.0;
        c.material.roughness = 1.0;
        c.material.roughnessMap = weaveMaps.roughnessMap;
        c.material.bumpMap = weaveMaps.bumpMap;
        c.material.bumpScale = 0.32;
        c.material.needsUpdate = true;
      } else if (mName === 'NordicWindowSky' && skyTexture) {
        c.material.map = skyTexture;
        c.material.emissiveMap = skyTexture;
        c.material.emissive.set('#FFFFFF');
        c.material.emissiveIntensity = 1.15;
        c.material.roughness = 1.0;
        c.material.metalness = 0.0;
        c.material.needsUpdate = true;
      } else {
        // Enforce non-metal baseline for remaining organic/architectural mats (acoustic felt, dried foliage)
        if ((c.material.metalness || 0) < 0.5) {
          c.material.metalness = 0.0;
        }
      }

      mats[mName] = c.material;
    });

    this._managedMats = mats;
    return mats;
  }

  /**
   * Enhance Blender-modeled Scandinavian lifestyle props (`nordic_props.glb`):
   * shares upgraded room PBR materials where names match and upgrades SmokedAmberGlass
   * into physical translucent glass with warm reflections.
   */
  enhanceNordicProps(propsGroup) {
    if (!propsGroup) return;
    const brushedMaps = this._getBrushedMetalMaps();
    const weaveMaps = this._getLinenWeaveMaps();
    const ceramicMaps = getSpeckledCeramicMaps();

    propsGroup.traverse((c) => {
      if (!c.isMesh) return;
      const mName = c.material?.name || '';
      const isGlass = mName === 'SmokedAmberGlass';
      c.castShadow = !isGlass;
      c.receiveShadow = true;

      // Reuse already-upgraded room materials when names match (zero duplicate material instances!)
      if (mName && this._managedMats[mName]) {
        c.material = this._managedMats[mName];
        return;
      }

      if (isGlass) {
        const old = c.material;
        c.material = new THREE.MeshPhysicalMaterial({
          name: mName,
          color: new THREE.Color('#B88450'),
          roughness: 0.06,
          metalness: 0.0,
          ior: 1.52,
          reflectivity: 0.9,
          envMapIntensity: 1.4,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        c.renderOrder = 4;
        old?.dispose();
      } else if (mName === 'EspressoLiquid') {
        c.material.roughness = 0.08;
        c.material.metalness = 0.0;
        c.material.needsUpdate = true;
      } else if (mName === 'CeramicSpeckledVase') {
        const old = c.material;
        c.material = new THREE.MeshPhysicalMaterial({
          name: mName,
          color: new THREE.Color('#F4F0E8'),
          map: ceramicMaps.map,
          roughnessMap: ceramicMaps.roughnessMap,
          roughness: 0.40,
          metalness: 0.0,
          clearcoat: 0.30,
          clearcoatRoughness: 0.34,
        });
        old?.dispose();
      } else if (mName === 'BrushedBrass') {
        c.material.metalness = 0.92;
        c.material.roughness = 1.0;
        c.material.roughnessMap = brushedMaps.roughnessMap;
        c.material.bumpMap = brushedMaps.bumpMap;
        c.material.bumpScale = 0.2;
        c.material.needsUpdate = true;
      } else if (mName === 'BookLinenSand' || mName === 'WarmCottonPaper') {
        c.material.metalness = 0.0;
        c.material.roughness = 1.0;
        c.material.roughnessMap = weaveMaps.roughnessMap;
        c.material.bumpMap = weaveMaps.bumpMap;
        c.material.bumpScale = mName === 'WarmCottonPaper' ? 0.14 : 0.30;
        c.material.needsUpdate = true;
      } else if (c.material) {
        if ((c.material.metalness || 0) < 0.5) c.material.metalness = 0.0;
      }
    });
  }

  /**
   * Apply scene-specific desk, wall, oak slat, and curtain PBR settings cleanly.
   */
  applyScenePreset(sceneCfg, { fallbackDeskMat, fallbackWallMat } = {}) {
    const deskMaps = getDeskPBRMaps(sceneCfg, this.isMobile);
    const wallMaps = getLimewashWallPBRMaps(sceneCfg);

    // Sync anisotropy on cached procedural maps
    [deskMaps.map, deskMaps.roughnessMap, deskMaps.bumpMap, wallMaps.map, wallMaps.roughnessMap, wallMaps.bumpMap].forEach((t) => {
      if (t) t.anisotropy = this.anisotropy;
    });

    const applyDesk = (mat) => {
      if (!mat) return;
      mat.color.set('#FFFFFF');
      mat.map = deskMaps.map;
      mat.roughnessMap = deskMaps.roughnessMap;
      mat.bumpMap = deskMaps.bumpMap;
      mat.bumpScale = sceneCfg.id === 'concrete' ? 0.72 : 0.85;
      mat.roughness = 1.0; // Driven physically by roughnessMap
      mat.metalness = 0.0;
      mat.needsUpdate = true;
    };

    const applyWall = (mat) => {
      if (!mat) return;
      mat.color.set('#FFFFFF');
      mat.map = wallMaps.map;
      mat.roughnessMap = wallMaps.roughnessMap;
      mat.bumpMap = wallMaps.bumpMap;
      mat.bumpScale = sceneCfg.id === 'concrete' ? 1.1 : 0.78;
      mat.roughness = 1.0; // Driven physically by limewash roughnessMap (0.85–0.96)
      mat.metalness = 0.0;
      mat.needsUpdate = true;
    };

    applyDesk(fallbackDeskMat);
    applyWall(fallbackWallMat);
    applyDesk(this._managedMats.NordicDeskTop);
    applyWall(this._managedMats.NordicPlasterWall);

    const mOak = this._managedMats.NordicOakWood;
    if (mOak) {
      const oakPalette = { oak: '#C29E76', concrete: '#8E8880', walnut: '#543A28', museum: '#282B2A' };
      mOak.color.set(oakPalette[sceneCfg.id] || '#C29E76');
    }

    const mCurtain = this._managedMats.NordicLinenCurtain;
    if (mCurtain) {
      mCurtain.color.set(
        sceneCfg.id === 'museum' ? '#2B2E2D' : sceneCfg.id === 'walnut' ? '#DDD6CA' : '#F3EFE7'
      );
    }
  }

  /**
   * Update texture anisotropy across all managed textures when QualityController changes mode.
   */
  applyQualityPreset(preset) {
    if (!preset) return;
    this.anisotropy = preset.anisotropy ?? 4;
    this._ownedTextures.forEach((t) => {
      t.anisotropy = this.anisotropy;
      t.needsUpdate = true;
    });
  }

  dispose() {
    this._ownedTextures.forEach((t) => t.dispose());
    this._ownedTextures = [];
    this._linenWeaveMaps = null;
    this._brushedMetalMaps = null;
    this._woodAccentMaps = null;
    this._managedMats = {};
  }
}
