# RENDERING_AUDIT.md — Phase 0 專案盤點與現況診斷

> 盤點日期：2026-12-26  
> 基準環境：`http://localhost:3000/?plant=platycerium&light=bright&water=weekly&model=multi-ed&tex=camphor&scene=oak&time=16.5`（1280×800）  
> 盤點原則：本階段為純唯讀盤點，未修改任何正式程式碼。所有未能從瀏覽器直接讀取的運行時數據均明確標示為「尚未測量（需於 Phase 1 導入 RenderProfiler 量測）」。

---

## 1. 技術架構圖

本專案為 **Vanilla ES Modules + Vite 雙模式單頁應用**（無 React / Next.js / R3F），在同一頁面中隔離了兩套獨立的 Three.js 3D 工作區：

```text
index.html (Dual-Mode SPA: data-app-mode="showcase" | "studio")
├── Top Navbar (#bm-global-nav) — 雙模式切換、音效、待機環繞、中英文
│
├── Mode 1: Bio Mesh 展場模式 (#showcase-app)
│   └── js/showcase/showcaseApp.js (UI Orchestrator + URL Query + PiP)
│       ├── js/data/assetsManifest.js (植物 / 光線 / 澆水 / 4 場景 / 模型清單)
│       ├── js/showcase/showcaseStage.js (★ 展場 3D 單體大檔 1,599 行)
│       │   ├── WebGLRenderer #1 (#showcase-canvas)
│       │   ├── PerspectiveCamera (36° FOV) + OrbitControls (室內邊界夾緊)
│       │   ├── Synthetic 5-Plane PMREM IBL (_buildProceduralIBL)
│       │   ├── Lighting (Hemi + Sun Directional + Rim + Phosphor + 3-Light Lamp Rig + Grow Spot)
│       │   ├── Environment (nordic_room.glb + Contact AO Decals + Dynamic Sky Canvas)
│       │   ├── Substrate (Procedural BioMesh 或 .3mf/.stl) + Plant (.glb / procedural fallback)
│       │   └── Simulations (Watering droplets/ripples + Chimney convection + Cutaway/Explode)
│       ├── js/showcase/proceduralAssets.js (1,209 行程序化貼圖 & 幾何生成)
│       └── js/showcase/showcaseModelLoader.js (STL / 3MF / GLB 載入與歸一化)
│
└── Mode 2: BumpMesh Studio 完整編輯器 (#studio-main)
    └── js/main.js (7,817 行) + js/viewer.js
        ├── WebGLRenderer #2 (#viewport) — Studio 獨立 3D 編輯視圖
        └── Web Workers (previewWorker / exportWorker / outlineWrapWorker / stepWorker)
```

---

## 2. Three.js 版本與依賴清單

來源：[package.json](file:///Volumes/X%20Space/biomesh-demo/package.json)、[vite.config.js](file:///Volumes/X%20Space/biomesh-demo/vite.config.js)

| 套件 | 版本 | 用途 |
|---|---|---|
| `three` | `0.170.0` | 核心 3D 引擎（含 `OrbitControls`、`GLTFLoader`、`PMREMGenerator`；未引入 `EffectComposer` / `RoomEnvironment` / `RGBELoader` / `KTX2Loader`） |
| `fflate` | `0.8.3` | `.3mf` / `.bumpmesh` ZIP 解壓與串流壓縮 |
| `meshstep` | `0.1.0` | STEP CAD 檔案剖分 |
| `vite` | `^6.3.5`（實裝 `6.4.6`） | 開發伺服器與 ES2022 打包建置 |

- 專案架構：**無前端框架（Pure ES Modules + Vite）**，CSS 由 `style.css`（Studio）與 `showcase.css`（Showcase）分離管理。
- 現有測試：`npm test`（56 項 `node --test` 單元測試全數通過）。

---

## 3. Renderer / Scene / Camera / Lighting / Material / Post-processing 現況

### 3.1 Renderer & Loop
- **Showcase Renderer**（[showcaseStage.js](file:///Volumes/X%20Space/biomesh-demo/js/showcase/showcaseStage.js#L115-L136)）：
  - `THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })`
  - `pixelRatio`: `Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2)`（僅以 `window.innerWidth < 768` 二分，無動態解析度或品質分級）
  - `outputColorSpace = THREE.SRGBColorSpace`
  - `toneMapping = THREE.ACESFilmicToneMapping`，`toneMappingExposure` 動態介於 `1.05 ~ 1.24`（依時間與 `lightId` 調整）
  - `shadowMap.enabled = true`，`shadowMap.type = THREE.PCFSoftShadowMap`
  - `localClippingEnabled = true`（供建築剖面切片使用）
  - 具備 `webglcontextlost` / `webglcontextrestored` 事件處理，以及 `setPaused(bool)` 暫停 `requestAnimationFrame`。
- **Studio Renderer**（[viewer.js](file:///Volumes/X%20Space/biomesh-demo/js/viewer.js#L211)）：獨立實例，切換至 Studio 時 Showcase 會呼叫 `setPaused(true)` 停止渲染迴圈（但未釋放 WebGL Context，兩者共存）。

### 3.2 Scene & Assets
- 主室內模型：`public/models/environments/nordic_room.glb`（**432 KB**，**85 meshes**，**11,254 tris**，**19 materials**，**0 張內嵌貼圖**）。
  - 結構問題：`OakSlat_0..21` 為 22 個獨立 Mesh、`EucBranchA/B_Leaf_*` 為 20 個獨立 Mesh（增加 Draw Calls）。
  - 窗戶結構：`WindowSkyPane` 為發光 2D Canvas 平面（`z = -472`），**無實體窗玻璃（Physical Glass）**。
- 植物模型：`public/models/plants/{platycerium,orchid,tillandsia,moss_turtles}.glb`（586 KB – 952 KB），載入後透過 `_plantGlbCache` 快取並 `.clone(true)`。
- 展品基質：預設為程序化 `BioMesh-Multi.proc`（23,192 tris，5 parts），另含 4 個實測 `.3mf`（1.1 MB – 21.4 MB）。
- 環境 HDRI：`assetsManifest.js` 預留了 `ENVIRONMENT_OVERRIDES` 欄位但全為空字串，目前 `public/` 內**無任何 `.hdr` / `.exr` 檔案**。

### 3.3 Camera & Controls
- `PerspectiveCamera(36, aspect, 4, 4200)`（等效 ~50mm 室內鏡頭，無嚴重廣角畸變）。
- 初始位置 `(215, 258, 695)`，目標 `(-18, 158, -10)`（模型載入後重設目標 `y = sizeMm.y * 0.48`）。
- 已具備方位角限制與 `_clampCameraToRoom()` 防卡牆夾緊，以及 45 秒前向扇形待機擺盪。
- **構圖問題**：於 `1280×800` 開啟右側設定面板時，畫布縮至 `849×748`，右側黃銅噴霧瓶、木格柵與上方層架陶瓷花瓶被裁切，且左上角標題覆蓋在窗戶與窗簾上方。

### 3.4 Lighting & Environment
- **IBL**：`_buildProceduralIBL()` 用 5 片 `MeshBasicMaterial` 平面建立合成 `PMREM` 環境貼圖（無真實動態範圍 HDRI 亮度對比，高光反射偏平淡）。
- **主光（`sunLight`）**：`DirectionalLight`，Shadow Map `2048×2048`（手機 `1024×1024`），frustum `±265 mm`，`bias = -0.00042`、`normalBias = 0.28`、`radius = 2.6`。
  - **關鍵方向錯誤**：白天（`5.2–18.4h`）太陽位置 `sz = cos(azimuth)*cos(elev)*480*0.85 + 90` 位於**書桌正前方（`z > 0`）**，與位於**左後方（`x ∈ [-760, -240], z = -472`）的窗戶**方向完全相反！導致陰影往後牆倒，而非由窗邊自然斜射入室。
- **補光與室內燈**：`HemisphereLight`、`rimLight`、檯燈 3 燈組（`lampUpSpot`、`lampDownSpot`、`nordicLampLight` + `lampHaloSprite`）、`phosphorLight`（夜燈）、`growSpotLight`（植物補光燈）。

### 3.5 Materials
- 全場皆為 `MeshStandardMaterial`（未使用 `MeshPhysicalMaterial`、`clearcoat`、`transmission`、`sheen` 或 `aoMap`）。
- **重大程式錯誤（Critical Bug）**：[proceduralAssets.js](file:///Volumes/X%20Space/biomesh-demo/js/showcase/proceduralAssets.js#L183-L206) 中 `getDeskPBRMaps()` 將快取鍵設為 `const key = `${sceneConfig.id}:${isMobile ? 'm' : 'd'}``（例如 `'oak:d'`），但第 206 行與第 291 行卻比對 `if (key === 'oak' || key === 'walnut')` 與 `else if (key === 'concrete')`！導致**淺橡木、胡桃木、清水模三種桌面全部落入 `else` 分支，錯誤套用了深夜暗展台的深炭黑漸層貼圖（`#2C302E → #171918`）**！
- **色彩空間檢查**：
  - `getDeskPBRMaps()` 與 `getLimewashWallPBRMaps()` 的 `map` 有正確設為 `THREE.SRGBColorSpace`，`roughnessMap` / `bumpMap` 為線性（正確）。
  - `getBiomimeticTextureSet()` 的 `normalMap` / `bumpMap` 為線性（正確），但未設 `anisotropy`。
- **材質表現不足**：
  - 亞麻窗簾無織紋 `normalMap`/`roughnessMap`，且無背光透射/柔和邊緣光（`sheen`），呈現硬質塑膠／黏土感。
  - 牆面灰泥與橡木格柵缺乏微粗糙度層次與接縫 AO。
  - 底部集水盤因桌面錯誤變黑，幾乎融入桌面背景。

### 3.6 Post-processing
- **目前完全未啟用 Three.js `EffectComposer` 或任何 WebGL Post-processing Pass**（無 SSAO/GTAO、無可控 Bloom、無 SMAA、無可選景深）。
- 僅在 CSS `.bm-stage-viewport::before` 以 `mix-blend-mode: soft-light` 疊加靜態暗角與顆粒。

### 3.7 URL State & 時間滑桿資料流
- URL 參數：`?plant=...&light=...&water=...&model=...&tex=...&scene=...&time=...`（與 `?mode=studio`、`?url=...`）。
- 拖動 `#bm-time-slider` 直接同步呼叫 `stage.setTimeOfDay(h)` 並即時重繪 `this._skyCanvas`（2D Canvas）與更新所有燈光，尚無 `rAF` 節流或平滑內插（僅待機模式有 6Hz 節流）。

---

## 4. 主要問題清單（依嚴重程度排序）

| 等級 | 問題 | 根因位置 | 視覺／效能影響 |
|---|---|---|---|
| **P0** | **北歐淺橡木／胡桃木／清水模桌面全部變成死黑炭灰板** | [proceduralAssets.js#L183-L291](file:///Volumes/X%20Space/biomesh-demo/js/showcase/proceduralAssets.js#L183-L291) `key` 含 `:d`/`:m` 後綴卻比對 `'oak'` | 嚴重破壞北歐淺橡木核心風格，桌面完全無木紋、物件像浮在黑洞上 |
| **P0** | **自然日光方向與窗戶位置物理矛盾** | [showcaseStage.js#L1013-L1025](file:///Volumes/X%20Space/biomesh-demo/js/showcase/showcaseStage.js#L1013-L1025) 白天 `sz > 0` 從前方打光 | 陰影往窗戶方向倒、窗外比室內暗、缺乏北歐窗邊自然斜射光感 |
| **P1** | **渲染單體架構過大且缺少品質與效能監控層** | `showcaseStage.js`（1,599 行）集 Renderer/Lighting/Env/Sim 於一身，無 `QualityController` / `RenderProfiler` | 無法實測 Draw Calls / FPS / GPU 資源，無法依裝置分級（Performance / Balanced / Ultra / Showcase） |
| **P1** | **陰影鋸齒明顯、暗部死黑與曝光偏低** | `sunLight` shadow bias/frustum 與 `16:30` 曝光/環境光配比失衡 | 12:30 蕨葉陰影出現明顯階梯鋸齒；16:30 與 22:30 碳纖冠部（PA6-CF）與桌面暗部細節死黑 |
| **P1** | **缺乏真實感 HDRI 與 PBR 材質差異化** | 僅有 5 面平面合成 IBL；`nordic_room.glb` 0 貼圖；窗簾/格柵/花瓶/黃銅/窗玻璃缺少物理材質層次 | 亞麻窗簾像塑膠、橡木格柵無倒角高光、窗戶無玻璃反射、金屬缺乏細微拉絲質感 |
| **P2** | **幾何與 Draw Calls 未最佳化（靜態重複件過多）** | `nordic_room.glb` 內 22 根 `OakSlat` 與 20 片乾燥尤加利葉皆為獨立 Mesh | 增加不必要的 Draw Calls（約 40+ 個靜態小物件） |
| **P2** | **缺乏可控的接觸遮蔽（AO）與高亮光源微光暈（Bloom）** | 無 Post-processing 管線，僅靠 2D 圓盤 Contact AO 貼片 | 桌腳、檯燈底座、書本、黃銅噴霧瓶與層架交界處缺少自然微遮蔽；夜間檯燈缺乏細緻光暈 |
| **P3** | **時間滑桿切換 22:30 後切回 12:30，夜燈未自動連動或提示** | [showcaseApp.js#L1096-L1102](file:///Volumes/X%20Space/biomesh-demo/js/showcase/showcaseApp.js#L1096-L1102) 僅單向開啟 `phosphorGlow` | 白天仍殘留夜燈自發光環 |

---

## 5. 現況效能基準（Phase 0 Baseline）

固定條件：`1280×800`、`http://localhost:3000/`、預設場景 `oak`、植物 `platycerium`、模型 `multi-ed`（程序化）、紋理 `camphor`、時間 `16.5`。

| 指標 | 基準測量值 | 備註 |
|---|---|---|
| **Canvas 尺寸（側欄開啟）** | `849 × 748` CSS px / `849 × 748` Buffer | 有效渲染比例 `1.0` |
| **Canvas 尺寸（側欄收合）** | `1265 × 748` CSS px / `1265 × 748` Buffer | 有效渲染比例 `1.0` |
| **主要載入資產** | `nordic_room.glb`（432.4 KiB，11,254 tris，85 meshes）<br>`platycerium.glb`（682.5 KiB）<br>`crystal.png`（351.6 KiB） | 預設 `BioMesh-Multi.proc` 為程序化 23,192 tris（5 parts） |
| **FPS（平均 / P5）** | **尚未測量** | 現有程式未暴露 `RenderProfiler` 遙測介面，瀏覽器沙盒不開放 `page.evaluate`，將於 Phase 1 內建 `RenderProfiler` 後補齊精確 120-frame 基準 |
| **Frame Time（平均 / P95）** | **尚未測量** | 同上（Phase 1 補測） |
| **Draw Calls (`renderer.info.render.calls`)** | **尚未測量**（靜態盤點推估 ~100–130） | 同上（Phase 1 補測） |
| **Triangles (`renderer.info.render.triangles`)** | **尚未測量**（環境 11.2K + 展品 23.2K + 植物） | 同上（Phase 1 補測） |
| **Geometries / Textures / GPU Time** | **尚未測量** | 同上（Phase 1 補測） |
| **Console 錯誤** | `0` | 首次載入與基礎切換無錯誤 |

---

## 6. 可能的相容性與回歸風險

1. **雙 Renderer 共存與 WebGL Context 上限**：Showcase 與 Studio 各持有一個 `WebGLRenderer`，若在 Showcase 導入過多高解析度 Post-processing Render Targets（如全解析度 GTAO + Bloom + Transmission），在低記憶體或手機瀏覽器上可能觸發 WebGL context loss。**對策**：嚴格受 `QualityController` 控管，Performance 模式零後處理，Balanced 採半解析度 AO，且切換至 Studio 時確保 Showcase 處於 `paused`。
2. **保留現有 UI、URL Query、剖面切片（Clipping Plane）與微距放大鏡**：Showcase 具備 `localClippingEnabled` 剖面切片、`preserveDrawingBuffer` 截圖／配方卡海報生成與 Raycaster 放大鏡。若導入 `EffectComposer`，必須確保 `captureSnapshotDataURL()` 與 `renderer.localClippingEnabled` 正常相容。
3. **`nordic_room.glb` 材質名稱與 Contact AO 座標耦合**：`showcaseStage.js` 依賴 `NordicDeskTop`、`NordicPlasterWall`、`NordicLampShade` 等材質名稱動態切換 4 種情境，重構 `MaterialManager` 時必須完整維持 4 種情境（淺橡木／清水模／胡桃木／深夜展台）與 3 種光線環境（窗邊／漫射／植物燈）的相容性。
4. **Bundle Size 控管**：不引入大型外部框架或未授權 4K 貼圖；後處理優先採用 Three.js `0.170.0` 內建 `three/addons/postprocessing/*`（按需載入，零額外 npm 依賴）。

---

## 7. 建議重構架構（漸進式模組化，不破壞既有路徑）

配合現有 `js/showcase/` 目錄結構，逐步拆出職責清晰的渲染模組，由 `ShowcaseStage` 作為 **Hybrid Rendering Facade** 對外維持原本 API（`showcaseApp.js` 呼叫介面零破壞）：

```text
js/showcase/
├── showcaseApp.js               (既有 UI 協調器，僅新增品質切換與 Profiler 開發開關)
├── showcaseStage.js             (薄化為 Hybrid Rendering Facade)
├── rendering/
│   ├── renderPresets.js         (Performance / Balanced / Ultra / Showcase 集中設定)
│   ├── QualityController.js     (品質切換、DPR 限制與效能自動降級)
│   ├── RenderProfiler.js        (FPS / FrameTime / DrawCalls / Tris / Memory 監測面板)
│   └── PostProcessingManager.js (Phase 5: 可開關 EffectComposer + 半解析度 AO + 受控 Bloom)
├── lighting/
│   ├── EnvironmentManager.js    (Phase 2: 高動態範圍室內窗光 PMREM IBL 與快取/dispose)
│   ├── DaylightController.js    (Phase 2: 窗戶方向物理日光、24H 色溫曲線、rAF 平滑過渡)
│   └── ShadowController.js      (Phase 2: 依品質模式縮放陰影解析度、frustum 與 bias)
├── materials/
│   └── MaterialManager.js       (Phase 3: 橡木/灰泥/亞麻/陶瓷/窗玻璃/拉絲金屬 PBR 預設與共用快取)
└── environment/
    └── InteriorEnhancer.js      (Phase 4: 窗玻璃、格柵/葉片 Instancing 合併、倒角與微細節補強)
```

---

## 8. 六階段修改計畫

- **Phase 1（渲染核心、品質控制與效能基準）**：
  - 建立 Git checkpoint；先不動視覺特效，建立 `renderPresets.js`、`QualityController.js`、`RenderProfiler.js`（可透過 `?debug=1` 或快捷鍵開啟），在 `showcaseStage.js` 統一管理 `pixelRatio`、資源 `dispose` 與品質入口，並量測出完整的 **Phase 1 實測效能基準**（FPS、Frame Time、Draw Calls、Triangles、Geometries、Textures）。
- **Phase 2（自然光照與環境系統）**：
  - 修正日光方向使其由左後窗戶合理斜射入室，升級高動態範圍室內窗光 PMREM IBL（區分背景亮度與反射強度），重構 `DaylightController` 與 `ShadowController` 消除 12:30 陰影鋸齒，修正 `16:30` / `22:30` 曝光與暗部細節，並確保與 3 種 `lightId`（窗邊／漫射／補光燈）及 4 種場景完整整合。
- **Phase 3（PBR 材質系統與桌面修復）**：
  - 修復 `getDeskPBRMaps()` `key` 比對錯誤讓北歐淺橡木／胡桃木／清水模真實回歸；建立 `MaterialManager` 強化木紋尺度與低頻色差、灰泥微顆粒、亞麻窗簾織紋與柔光、陶瓷霧／亮面分化、拉絲黃銅微粗糙度、集水盤石材細節，並確保所有非色彩貼圖正確使用線性空間。
- **Phase 4（空間幾何與 Draw Calls 最佳化）**：
  - 補足窗戶實體玻璃（依品質模式切換 `MeshPhysicalMaterial` / 輕量反射）、桌緣／窗框微倒角與接觸陰影深化，並將 `nordic_room.glb` 中 22 根橡木格柵與 20 片葉片以 Instancing／合併降低 Draw Calls。
- **Phase 5（後處理與攝影構圖）**：
  - 以 Three.js 內建 `EffectComposer` 建立可關閉、可降級的 `PostProcessingManager`（Balanced/Ultra/Showcase 依序啟用保守半解析度 AO、僅限高光檯燈的受控 Bloom、SMAA 抗鋸齒），並微調相機初始構圖與 UI 避讓。
- **Phase 6（動態解析度、自動降級與全時段驗收）**：
  - 串接四種模式（Performance / Balanced / Ultra / Showcase）、Dynamic Resolution、全 6 時段（06:30 / 09:00 / 12:00 / 16:00 / 18:00 / 22:00）A/B 截圖驗收、長時間記憶體穩定性測試與完整文件交付。

---

## 9. 需要使用者決策的事項

1. **是否同意先執行 Phase 1（建立 Git checkpoint + `QualityController` + `RenderProfiler` 實測基準），還是希望在 Phase 1 一併順手修掉 P0 的「淺橡木桌面貼圖鍵名 Bug」？**
2. **HDRI 來源策略**：偏好「零外部大檔下載、升級為高動態範圍程序化窗光 HDRI（Float/HalfFloat PMREM）」快速載入，還是希望導入一張開源授權（CC0，如 Poly Haven 1K `.hdr`，約 1.5–2 MB）的真實北歐室內 HDRI？
3. **Showcase 品質模式入口**：建議在「檢視工具 ▾」選單中加入品質模式切換（Performance / Balanced / Ultra / Showcase），以及 `?debug=1` 顯示 `RenderProfiler` 浮動監測卡，是否符合您的展覽展示需求？
