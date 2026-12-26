/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Centralized Hybrid Rendering Quality Presets (`renderPresets.js`)
 * -----------------------------------------------------------------
 * Single source of truth for Performance / Balanced / Ultra / Showcase modes.
 * All rendering subsystems (Renderer, Shadows, Textures, Post-processing)
 * read from these presets rather than scattering magic numbers.
 */

export const QUALITY_MODE_ORDER = ['performance', 'balanced', 'ultra', 'showcase'];

export const RENDER_PRESETS = {
  performance: {
    id: 'performance',
    label: { 'zh-TW': 'Performance 省電流暢', en: 'Performance' },
    maxPixelRatio: 1.25,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowRadius: 1.5,
    textureQuality: 'low',
    anisotropy: 2,
    ambientOcclusion: 'off',
    bloom: 'off',
    depthOfField: 'off',
    dynamicResolution: true,
  },
  balanced: {
    id: 'balanced',
    label: { 'zh-TW': 'Balanced 預設均衡', en: 'Balanced (Default)' },
    maxPixelRatio: 1.75,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    shadowRadius: 2.5,
    textureQuality: 'medium',
    anisotropy: 4,
    ambientOcclusion: 'medium',
    bloom: 'subtle',
    depthOfField: 'off',
    dynamicResolution: true,
  },
  ultra: {
    id: 'ultra',
    label: { 'zh-TW': 'Ultra 高畫質互動', en: 'Ultra' },
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    shadowRadius: 3.0,
    textureQuality: 'high',
    anisotropy: 8,
    ambientOcclusion: 'high',
    bloom: 'subtle',
    depthOfField: 'optional',
    dynamicResolution: false,
  },
  showcase: {
    id: 'showcase',
    label: { 'zh-TW': 'Showcase 靜態展示', en: 'Showcase' },
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 4096,
    shadowRadius: 3.5,
    textureQuality: 'highest',
    anisotropy: 8,
    ambientOcclusion: 'high',
    bloom: 'controlled',
    depthOfField: 'optional',
    dynamicResolution: false,
  },
};

export function normalizeQualityMode(mode, isMobile = false) {
  if (mode && RENDER_PRESETS[mode]) return mode;
  return isMobile ? 'performance' : 'balanced';
}

export function getRenderPreset(mode, isMobile = false) {
  return RENDER_PRESETS[normalizeQualityMode(mode, isMobile)];
}
