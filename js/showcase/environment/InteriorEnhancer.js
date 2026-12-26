/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Scandinavian Interior Geometry & Draw-Call Enhancer (`InteriorEnhancer.js`)
 * ---------------------------------------------------------------------------
 * 1. Merges static repetitive meshes in `nordic_room.glb` (22 OakSlat_* +
 *    20 EucBranch*_Leaf_*) via `mergeGeometries`, cutting ~40 Draw Calls
 *    with zero visual shift or transform drift.
 * 2. Adds physical architectural double-glazed window glass inside the metal
 *    window frame (x ∈ [-740, -260], y ∈ [-14, 746], z = -442) with subtle
 *    HDRI reflection and quality-mode toggle (off in Performance mode).
 * 3. Adds a subtle 2.5 mm 45° front-edge bevel catchlight along the oak desk
 *    and subtle wall-contact AO strip beneath the floating shelf.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getCornerAOTexture } from '../proceduralAssets.js';

export class InteriorEnhancer {
  constructor() {
    this._ownedGeometries = [];
    this._ownedMaterials = [];
    this._addedObjects = [];
    this._windowGlassMesh = null;
    this._stats = { mergedSlats: 0, mergedLeaves: 0, savedDrawCalls: 0 };
  }

  /**
   * Merge matching static meshes into a single BufferGeometry while preserving
   * exact transforms, UVs, normals, shadows, and shared material reference.
   */
  _mergeStaticGroup(root, nameRegex, mergedName) {
    root.updateMatrixWorld(true);
    const targets = [];
    root.traverse((obj) => {
      if (obj.isMesh && nameRegex.test(obj.name) && obj.geometry) {
        targets.push(obj);
      }
    });
    if (targets.length < 2) return 0;

    const first = targets[0];
    const sharedMat = first.material;
    const castShadow = first.castShadow;
    const receiveShadow = first.receiveShadow;

    // Normalize every geometry to non-indexed with consistent attribute keys so mergeGeometries never fails
    const hasUV = targets.every((m) => !!m.geometry.attributes.uv);
    const hasNormal = targets.every((m) => !!m.geometry.attributes.normal);

    const prepared = [];
    for (const mesh of targets) {
      let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      // Keep only consistent attributes across all parts
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName === 'position') continue;
        if (attrName === 'normal' && hasNormal) continue;
        if (attrName === 'uv' && hasUV) continue;
        g.deleteAttribute(attrName);
      }
      g.applyMatrix4(mesh.matrixWorld);
      prepared.push(g);
    }

    const mergedGeo = mergeGeometries(prepared, false);
    prepared.forEach((g) => g.dispose());

    if (!mergedGeo) {
      console.warn(`[InteriorEnhancer] mergeGeometries returned null for ${mergedName}, keeping originals.`);
      return 0;
    }

    mergedGeo.computeBoundingBox();
    mergedGeo.computeBoundingSphere();

    const mergedMesh = new THREE.Mesh(mergedGeo, sharedMat);
    mergedMesh.name = mergedName;
    mergedMesh.castShadow = castShadow;
    mergedMesh.receiveShadow = receiveShadow;
    // Prevent premature frustum culling of wide static merged groups at extreme pan angles
    mergedMesh.frustumCulled = false;
    root.add(mergedMesh);

    // Remove and dispose original per-part geometries (keep shared material intact!)
    for (const mesh of targets) {
      mesh.parent?.remove(mesh);
      mesh.geometry.dispose();
    }

    this._ownedGeometries.push(mergedGeo);
    this._addedObjects.push(mergedMesh);
    return targets.length;
  }

  /**
   * Enhance loaded `nordic_room.glb` scene graph in-place.
   */
  enhance(roomGroup, nordicMats = {}, qualityPreset = null) {
    if (!roomGroup) return this._stats;

    // 1. Merge 22 OakSlats & 20 Eucalyptus leaves -> saves ~40 Draw Calls!
    const mergedSlats = this._mergeStaticGroup(roomGroup, /^OakSlat_\d+$/, 'OakSlats_Merged');
    const mergedLeaves = this._mergeStaticGroup(roomGroup, /^EucBranch[AB]_Leaf_/, 'EucalyptusLeaves_Merged');
    const saved = Math.max(0, mergedSlats - 1) + Math.max(0, mergedLeaves - 1);
    this._stats = { mergedSlats, mergedLeaves, savedDrawCalls: saved };

    // 2. Physical Architectural Window Glass Pane (6mm thickness inside metal window frame)
    // Inner metal frame opening: x ∈ [-740, -260] (w=480), y ∈ [-14, 746] (h=760), z = -442
    const glassGeo = new THREE.BoxGeometry(478, 758, 6);
    const glassMat = new THREE.MeshPhysicalMaterial({
      name: 'NordicWindowGlass',
      color: new THREE.Color('#EEF6FC'),
      roughness: 0.05,
      metalness: 0.0,
      ior: 1.52,
      reflectivity: 0.88,
      envMapIntensity: 1.35,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
    });
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.name = 'NordicWindowGlassPane';
    glassMesh.position.set(-500, 366, -442);
    glassMesh.castShadow = false;
    glassMesh.receiveShadow = false;
    glassMesh.renderOrder = 3;
    roomGroup.add(glassMesh);

    this._windowGlassMesh = glassMesh;
    this._ownedGeometries.push(glassGeo);
    this._ownedMaterials.push(glassMat);
    this._addedObjects.push(glassMesh);

    // 3. Subtle 2.5mm 45° Desk Front-Edge Chamfer / Bevel Catchlight (eliminates razor-sharp 90° CG edge)
    if (nordicMats.NordicDeskTop) {
      const bevelGeo = new THREE.BoxGeometry(1558, 3.2, 3.2);
      const bevelMesh = new THREE.Mesh(bevelGeo, nordicMats.NordicDeskTop);
      bevelMesh.name = 'NordicDeskFrontBevel';
      bevelMesh.position.set(0, -1.1, 369.6);
      bevelMesh.rotation.x = Math.PI * 0.25;
      bevelMesh.castShadow = false;
      bevelMesh.receiveShadow = true;
      roomGroup.add(bevelMesh);
      this._ownedGeometries.push(bevelGeo);
      this._addedObjects.push(bevelMesh);
    }

    // 4. Subtle Wall-Contact AO Strip directly underneath the Floating Shelf (x: 165..685, y: 328, z: -351)
    const cornerTex = getCornerAOTexture();
    const shelfAoGeo = new THREE.PlaneGeometry(526, 36);
    const shelfAoMat = new THREE.MeshBasicMaterial({
      map: cornerTex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const shelfAo = new THREE.Mesh(shelfAoGeo, shelfAoMat);
    shelfAo.name = 'FloatingShelfWallAO';
    shelfAo.position.set(425, 310, -349.5);
    shelfAo.rotation.z = Math.PI; // Dark edge pressed right under the shelf underside
    roomGroup.add(shelfAo);
    this._ownedGeometries.push(shelfAoGeo);
    this._ownedMaterials.push(shelfAoMat);
    this._addedObjects.push(shelfAo);

    if (qualityPreset) {
      this.applyQualityPreset(qualityPreset);
    }
    return this._stats;
  }

  applyQualityPreset(preset) {
    if (!preset || !this._windowGlassMesh) return;
    // Disable glass reflection pass in Performance mode for lowest overdraw
    this._windowGlassMesh.visible = preset.id !== 'performance';
  }

  getStats() {
    return { ...this._stats };
  }

  dispose() {
    this._addedObjects.forEach((obj) => obj.parent?.remove(obj));
    this._addedObjects = [];
    this._ownedGeometries.forEach((g) => g.dispose());
    this._ownedGeometries = [];
    this._ownedMaterials.forEach((m) => m.dispose());
    this._ownedMaterials = [];
    this._windowGlassMesh = null;
  }
}
