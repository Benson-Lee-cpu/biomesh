/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Non-Intrusive Real-Time Render Profiler (`RenderProfiler.js`)
 * -------------------------------------------------------------
 * Zero-overhead when disabled. Activated via `?debug=1` (or `setEnabled(true)`).
 * Records rolling 120-frame FPS (avg / P5), Frame Time (avg / P95 ms),
 * Draw Calls, Triangles, Geometries, Textures, DPR, and Buffer Resolution.
 */

export class RenderProfiler {
  constructor({ renderer, container, enabled = false, getQualityMode = null } = {}) {
    this.renderer = renderer;
    this.container = container;
    this.enabled = !!enabled;
    this.getQualityMode = getQualityMode;

    this._windowSize = 120;
    this._frameTimes = new Float32Array(this._windowSize);
    this._frameCount = 0;
    this._cursor = 0;
    this._lastFrameTs = 0;
    this._lastDomSyncTs = 0;

    this._snapshot = {
      samples: 0,
      avgFps: 0,
      p5Fps: 0,
      avgFrameMs: 0,
      p95FrameMs: 0,
      drawCalls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0,
      dpr: 1,
      bufferW: 0,
      bufferH: 0,
      qualityMode: 'balanced',
    };

    this._el = null;
    if (this.enabled) {
      this._ensureHud();
    }
  }

  setEnabled(enabled) {
    this.enabled = !!enabled;
    if (this.enabled) {
      this._ensureHud();
      if (this._el) this._el.classList.remove('hidden');
    } else if (this._el) {
      this._el.classList.add('hidden');
    }
  }

  _ensureHud() {
    if (this._el || !this.container) return;
    const el = document.createElement('div');
    el.id = 'bm-render-profiler';
    el.className = 'bm-render-profiler';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-label', 'WebGL Render Profiler');
    this.container.appendChild(el);
    this._el = el;
  }

  recordFrame(nowMs = performance.now()) {
    if (!this.renderer) return;

    if (this._lastFrameTs > 0) {
      const dtMs = Math.max(0.1, Math.min(250, nowMs - this._lastFrameTs));
      this._frameTimes[this._cursor] = dtMs;
      this._cursor = (this._cursor + 1) % this._windowSize;
      if (this._frameCount < this._windowSize) this._frameCount++;
    }
    this._lastFrameTs = nowMs;

    // Throttle summary & DOM update to ~4Hz; skip DOM entirely when HUD is disabled
    if (nowMs - this._lastDomSyncTs < 250 || this._frameCount < 4) return;
    this._lastDomSyncTs = nowMs;

    const n = this._frameCount;
    const sorted = Array.from(this._frameTimes.subarray(0, n)).sort((a, b) => a - b);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += sorted[i];
    const avgMs = sum / n;
    const p95Ms = sorted[Math.min(n - 1, Math.floor(n * 0.95))];

    if (!this.enabled) {
      this._snapshot.samples = n;
      this._snapshot.avgFrameMs = Number(avgMs.toFixed(2));
      return;
    }

    const info = this.renderer.info;
    const canvas = this.renderer.domElement;

    this._snapshot = {
      samples: n,
      avgFps: Number((1000 / Math.max(0.1, avgMs)).toFixed(1)),
      p5Fps: Number((1000 / Math.max(0.1, p95Ms)).toFixed(1)),
      avgFrameMs: Number(avgMs.toFixed(2)),
      p95FrameMs: Number(p95Ms.toFixed(2)),
      drawCalls: info?.render?.calls ?? 0,
      triangles: info?.render?.triangles ?? 0,
      geometries: info?.memory?.geometries ?? 0,
      textures: info?.memory?.textures ?? 0,
      dpr: Number((this.renderer.getPixelRatio?.() || 1).toFixed(2)),
      bufferW: canvas?.width || 0,
      bufferH: canvas?.height || 0,
      qualityMode: this.getQualityMode ? this.getQualityMode() : 'balanced',
    };

    if (this._el) {
      const s = this._snapshot;
      this._el.innerHTML = `
        <div class="bm-prof-head">RENDER PROFILER · <strong>${s.qualityMode.toUpperCase()}</strong> (${s.samples}f)</div>
        <div class="bm-prof-grid">
          <span>FPS</span><strong>${s.avgFps} (P5 ${s.p5Fps})</strong>
          <span>Frame</span><strong>${s.avgFrameMs} ms (P95 ${s.p95FrameMs})</strong>
          <span>Calls / Tris</span><strong>${s.drawCalls} / ${s.triangles.toLocaleString()}</strong>
          <span>Geo / Tex</span><strong>${s.geometries} / ${s.textures}</strong>
          <span>DPR / Buf</span><strong>${s.dpr}x · ${s.bufferW}×${s.bufferH}</strong>
        </div>
      `;
    }
  }

  getSnapshot() {
    return { ...this._snapshot };
  }

  dispose() {
    if (this._el && this._el.parentElement) {
      this._el.parentElement.removeChild(this._el);
    }
    this._el = null;
  }
}
