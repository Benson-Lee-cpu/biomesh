# RENDERING_ARCHITECTURE.md — Hybrid Photorealistic Interior Architecture

> 完成日期：2026-12-26 · Three.js `0.170.0` (`WebGLRenderer`) · 分支 `feat/hybrid-photorealistic-rendering`

## 1. 模組架構總覽

`ShowcaseStage`（[showcaseStage.js](file:///Volumes/X%20Space/biomesh-demo/js/showcase/showcaseStage.js)）作為 **Hybrid Rendering Facade**，保留對 `showcaseApp.js` 的所有既有公開 API，並將渲染責任拆分為 8 個低耦合子模組：

```text
showcaseApp.js (UI / URL State / PiP / Studio Handoff)
  └── ShowcaseStage (Hybrid Rendering Facade)
        ├── rendering/
        │     ├── renderPresets.js         — 4 品質預設集中設定檔
        │     ├── QualityController.js     — DPR 上限、Shadow 縮放、遲滯動態解析度
        │     ├── RenderProfiler.js        — 120f 滾動 FPS / FrameTime / Calls / Tris / Memory (?debug=1)
        │     └── PostProcessingManager.js — EffectComposer (HalfFloat HDR Bloom + OutputPass + SMAA)
        ├── lighting/
        │     ├── EnvironmentManager.js    — CC0 1K Nordic HDRI (RGBELoader + PMREM) 與快速 Fallback
        │     ├── DaylightController.js    — 左後窗光方向日光、24H 色溫曲線、室內反彈補光、燈具與植物燈
        │     └── ShadowController.js      — 緊密正交陰影視錐、bias/normalBias 與品質柔邊控制
        ├── materials/
        │     └── MaterialManager.js       — 木材／亞麻／灰泥／陶瓷／琥珀玻璃／拉絲金屬 PBR 與色彩空間管理
        └── environment/
              └── InteriorEnhancer.js      — 靜態重複網格合併、實體窗玻璃、桌緣倒角與層架接觸 AO
```

## 2. 品質預設（`renderPresets.js`）

| 參數 | Performance | Balanced（預設） | Ultra | Showcase |
|---|---|---|---|---|
| `maxPixelRatio` | `1.25` | `1.75` | `2.0` | `2.0` |
| `shadowMapSize` | `1024` | `2048` | `2048` | `4096` |
| `shadowRadius` | `1.5` | `2.5` | `3.0` | `3.5` |
| `anisotropy` | `2` | `4` | `8` | `8` |
| `PostProcessing` | 停用（直出） | HDR Bloom + Output | HDR Bloom + Output + SMAA | HDR Bloom + Output + SMAA |
| `Window Glass` | 停用 | 啟用 | 啟用 | 啟用 |
| `Dynamic Resolution` | 啟用（遲滯縮放） | 啟用（遲滯縮放） | 停用 | 停用 |

## 3. 光照與環境指南（Lighting Guide）
- **HDRI 資產**：`public/textures/env/nordic_interior_1k.hdr`（Poly Haven `lebombo_1k.hdr`，CC0 1.0 Public Domain，1.41 MiB），經 `RGBELoader`（`HalfFloatType`）與 `PMREMGenerator` 烘焙為 `scene.environment`（與 `scene.background` 嚴格分離），烘焙後即釋放原始等距貼圖。
- **窗光方向**：主光 `sunLight` 嚴格位於左後方窗戶象限（`sx ∈ [-450, -255]`, `sz ∈ [-290, -115]`），讓日光由窗邊斜射入室、陰影自然投向右前方橡木桌面；搭配無陰影 `bounceLight` 與 `HemisphereLight` 保留暗部細節。
- **時間與光線模式**：支援 0–24h 滑桿（含天空畫布節流更新）、3 種室內光線模式（`bright` / `ambient` / `growlight`）與 2750K 檯燈、微光夜燈自動連動。

## 4. 材質與資產指南（Material & Asset Guide）
- **色彩空間紀律**：Albedo / Emissive 貼圖統一設為 `THREE.SRGBColorSpace`；Roughness / Bump / Normal 貼圖統一設為線性 `THREE.NoColorSpace`。
- **物理分化**：所有非金屬（木頭、灰泥、亞麻、陶瓷、玻璃、石材）嚴格維持 `metalness = 0`；拉絲黃銅與古銅金屬為 `metalness = 0.78–0.92` 並搭方向性拉絲粗糙度貼圖。
- **Blender 新增生活道具**：`public/models/environments/nordic_props.glb`（72.1 KiB，Blender 5.3.0 建置，1 unit = 1 mm），含手拉坯斑點咖啡杯、煙燻琥珀玻璃水培瓶、亞麻素描本與黃銅鋼筆、植物修枝剪、斜靠橡木框植物版畫與三顆溪石，均與 `MaterialManager` 共用材質並附桌面 Contact AO。
