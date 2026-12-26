# PERFORMANCE_REPORT.md — Phase 0 至 Phase 6 實測效能報告

> 測試條件：`http://localhost:3000/?debug=1`、`1280×800` 視窗、預設場景 `oak`、`platycerium`、`multi-ed`、`camphor`、`time=16.5`、120-frame 滾動樣本。  
> 所有數字皆為瀏覽器 `#bm-render-profiler` 實測值，未暴露 GPU Timing 的項目一律標記「尚未測量」。

## 1. 各階段演進對照（Balanced 模式，`849×748`，`1x` DPR）

| 階段 | 變更摘要 | FPS（平均 / P5） | Frame Time（平均 / P95） | Draw Calls / Triangles | Geometries / Textures |
|---|---|---|---|---|---|
| **Phase 0** | 盤點基準（無 Profiler） | 尚未測量 | 尚未測量 | 尚未測量 | 尚未測量 |
| **Phase 1** | QualityController + Profiler + P0 桌面修復 | `120.1` (`P5 105.3`) | `8.32 ms` (`P95 9.5 ms`) | `86 / 45,018` *(僅主 pass)* | `95 / 24` |
| **Phase 2** | CC0 1K HDRI + 窗光日光 + ShadowController | `120.0` (`P5 116.3`) | `8.33 ms` (`P95 8.6 ms`) | `86 / 45,018` | `107 / 25` |
| **Phase 3** | MaterialManager PBR 材質系統 | `118.4` (`P5 100.0`) | `8.45 ms` (`P95 10.0 ms`) | `86 / 45,018` | `101 / 31` |
| **Phase 4** | InteriorEnhancer（合併 42 靜態件 + 窗玻璃） | `119.9` (`P5 109.9`) | `8.34 ms` (`P95 9.1 ms`) | **`68 / 45,044`** (-18 Calls) | **`83 / 31`** (-18 Geo) |
| **Phase 5** | PostProcessingManager + Blender 6 組道具 | `88.8` (`P5 69.9`) | `11.26 ms` (`P95 14.3 ms`) | `1 / 1` *(最後 Pass，已於 P6 修正)* | `110 / 44` |
| **Phase 6** | Dynamic Resolution + 全幀累計 Profiler 修正 | `68.0–75.7` (`P5 57.5–61.7`) | `13.21–14.71 ms` (`P95 16.2–17.4 ms`) | **`171 / 95,505`** *(含陰影+後處理總計)* | `116 / 44–48` |

> 註：Phase 6 關閉 `renderer.info.autoReset` 並改為每幀單次 `reset()` 後，`Calls / Tris` 呈現的是 **Shadow Pass + Main Scene Pass + HDR Bloom Pass + Output/SMAA Pass 的完整總和**（因此約為單一主場景 Pass 的 2 倍），不再出現 `1 / 1` 失真。

## 2. Phase 6 四種品質模式實測（`oak`，`16:30`，`849×748`）

| 品質模式 | FPS（平均 / P5） | Frame Time（平均 / P95） | 總 Draw Calls / Triangles | Geometries / Textures |
|---|---|---|---|---|
| **Performance**（直出無 Composer） | `75.4` (`P5 62.1`) | `13.27 ms` (`P95 16.1 ms`) | `156 / 95,479` | `116 / 44` |
| **Balanced**（HDR Bloom + Output） | `75.7` (`P5 61.7`) | `13.21 ms` (`P95 16.2 ms`) | `171 / 95,505` | `116 / 48` |
| **Ultra**（HDR Bloom + Output + SMAA） | `67.7` (`P5 54.9`) | `14.78 ms` (`P95 18.2 ms`) | `174 / 95,508` | `116 / 48` |
| **Showcase**（4K Shadow + Bloom + SMAA） | `74.6` (`P5 61.3`) | `13.40 ms` (`P95 16.3 ms`) | `174 / 95,508` | `116 / 48` |

## 3. 長時間切換穩定性（四場景雙循環）

依序切換 `oak → concrete → walnut → museum → oak → concrete → oak`：
- 首輪載入 4 種場景程序化快取後，`Geo / Tex` 收斂於 **`116 / 64`**。
- 第二輪重複切換 `oak → concrete → oak` 時，`Geo / Tex` 穩定維持 **`116 / 64`**，**零貼圖與幾何洩漏**。
