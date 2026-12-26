import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUALITY_MODE_ORDER,
  RENDER_PRESETS,
  normalizeQualityMode,
  getRenderPreset,
} from '../js/showcase/rendering/renderPresets.js';

test('Hybrid rendering presets cover all 4 modes with valid monotonic scaling', () => {
  assert.deepEqual(QUALITY_MODE_ORDER, ['performance', 'balanced', 'ultra', 'showcase']);
  for (const id of QUALITY_MODE_ORDER) {
    const p = RENDER_PRESETS[id];
    assert.ok(p, `preset ${id} exists`);
    assert.equal(p.id, id);
    assert.ok(p.maxPixelRatio >= 1 && p.maxPixelRatio <= 2);
    assert.ok(p.shadowMapSize >= 1024 && p.shadowMapSize <= 4096);
  }
  assert.ok(RENDER_PRESETS.performance.maxPixelRatio <= RENDER_PRESETS.balanced.maxPixelRatio);
  assert.ok(RENDER_PRESETS.balanced.maxPixelRatio <= RENDER_PRESETS.ultra.maxPixelRatio);
  assert.ok(RENDER_PRESETS.ultra.shadowMapSize <= RENDER_PRESETS.showcase.shadowMapSize);
  assert.equal(normalizeQualityMode('invalid', false), 'balanced');
  assert.equal(normalizeQualityMode('invalid', true), 'performance');
  assert.equal(getRenderPreset('showcase', true).id, 'showcase');
});
