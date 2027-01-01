/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Central Asset & Exhibition Configuration Manifest
 * -------------------------------------------------
 * Replace any placeholder illustration, physical edition photo, or 3D model preset
 * in 10 seconds by editing the `imageUrl` or `url` paths below (relative to `public/`).
 * Leave `imageUrl: ''` to automatically render the built-in procedural SVG/Canvas artwork.
 */

// Optional local scan directory note (browser runs from `public/models/` or Drag & Drop)
export const LOCAL_MODEL_DIR = 'c:\\Users\\USER\\Downloads\\3D模型';

/**
 * Optional 3D Environment Photorealism Overrides (leave '' to use built-in procedural PBR + IBL)
 * Drop a custom .hdr / .exr HDRI or real wood/plaster textures into `public/textures/env/`
 * and paste their relative paths here to swap in 10 seconds.
 */
export const ENVIRONMENT_OVERRIDES = {
  hdriUrl: 'textures/env/nordic_interior_1k.hdr', // Poly Haven CC0 1K Nordic interior HDRI (lebombo)
  oakAlbedoUrl: '',    // e.g. 'textures/env/oak_albedo.jpg'
  limewashUrl: '',     // e.g. 'textures/env/limewash_plaster.jpg'
  skyBackdropUrl: '',  // e.g. 'textures/env/twilight_trees.jpg'
};

/**
 * CMF Filament Material Palette (Eco-Tech Exhibition Visual Language)
 */
export const CMF_MATERIALS = {
  plaWood: {
    id: 'plaWood',
    code: 'PLA-Wood',
    finishName: 'Terracotta Bark',
    hex: '#8B5A2B',
    accentHex: '#A66E38',
    roughness: 0.86,
    metalness: 0.03,
    name: {
      'zh-TW': 'PLA-Wood｜溫潤木褐 Terracotta Bark',
      en: 'PLA-Wood | Terracotta Bark',
      ja: 'PLA-Wood｜テラコッタバーク',
      ko: 'PLA-Wood｜테라코타 바크',
    },
    role: {
      'zh-TW': '下段微孔調濕緩衝區・降低水接觸角提升親水性・居家書桌自然融合',
      en: 'Lower micro-porous moisture buffer · lowers water contact angle · warm domestic integration',
      ja: '下段微細孔調湿バッファ層・水接触角を抑え親水性を向上・デスク空間へ自然に調和',
      ko: '하단 미세다공 조습 완충층 · 물 접촉각을 낮춰 친수성 향상 · 데스크 공간과 자연스러운 조화',
    },
  },
  pa6Cf: {
    id: 'pa6Cf',
    code: 'PA6-CF',
    finishName: 'Matte Carbon',
    hex: '#2D3033',
    accentHex: '#3E4247',
    roughness: 0.78,
    metalness: 0.12,
    name: {
      'zh-TW': 'PA6-CF｜霧黑碳纖 Matte Carbon',
      en: 'PA6-CF | Matte Carbon',
      ja: 'PA6-CF｜マットカーボン',
      ko: 'PA6-CF｜매트 카본',
    },
    role: {
      'zh-TW': '上段高剛性抗懸垂結構・高粗糙度表面提供氣生根初期機械互鎖抓附',
      en: 'Upper high-stiffness overhang structure · micro-roughness for root mechanical interlocking',
      ja: '上段高剛性オーバーハング構造・微細粗面が初期気根の機械的かみ合い固定を支援',
      ko: '상단 고강성 오버행 지지 구조 · 미세 거칠기 표면으로 초기 기근의 기계적 맞물림 고정 지원',
    },
  },
  plaCf: {
    id: 'plaCf',
    code: 'PLA-CF',
    finishName: 'Matcha Moss',
    hex: '#556B2F',
    accentHex: '#7A9A5B',
    roughness: 0.82,
    metalness: 0.06,
    name: {
      'zh-TW': 'PLA-CF｜苔蘚霧綠 Matcha Moss',
      en: 'PLA-CF | Matcha Moss',
      ja: 'PLA-CF｜抹茶モスグリーン',
      ko: 'PLA-CF｜말차 모스 그린',
    },
    role: {
      'zh-TW': '中段 360° 開放晶格與內部 Gyroid 氣水通道・霧面抗潮不反光',
      en: 'Middle 360° open lattice & internal Gyroid air-water network · matte moisture-resistant finish',
      ja: '中段360°開放格子と内部ジャイロイド気水路・マット防湿仕上げで反射を抑制',
      ko: '중단 360° 개방 격자 및 내부 자이로이드 기수 통로 · 무광 방습 마감으로 빛 반사 억제',
    },
  },
};

/**
 * 3D Substrate Models Registry
 * Includes both instant 60fps procedural exhibition editions and real scanned/printed .3mf models
 * discovered from `LOCAL_MODEL_DIR` and copied into `public/models/`.
 */
export const MODELS_MANIFEST = [
  {
    id: 'multi-ed',
    type: 'procedural',
    proceduralKind: 'multi-material',
    badge: {
      'zh-TW': '三段多材料旗艦版',
      en: 'Multi-Material Flagship',
      ja: '3ゾーン複合素材モデル',
      ko: '3단 복합 소재 플래그십',
    },
    name: {
      'zh-TW': 'Bio Mesh Multi-Material 三段生態柱',
      en: 'Bio Mesh Multi-Material Column',
      ja: 'Bio Mesh マルチマテリアル生態コラム',
      ko: 'Bio Mesh 멀티 머티리얼 생태 기둥',
    },
    specs: 'H 330 × Ø 90 mm · ~350 g (概念估算)',
    specsEn: 'H 330 × Ø 90 mm · ~350 g (est.)',
    materials: ['pa6Cf', 'plaCf', 'plaWood'],
    heightMm: 330,
    diameterMm: 90,
    estWeightG: 350,
    studioPreset: 'Bark',
    description: {
      'zh-TW': '上段 PA6-CF 抗懸垂抓附、中段 PLA-CF + Gyroid 呼吸核心、下段 PLA-Wood 親水調濕與集水盤。',
      en: 'Upper PA6-CF anchor zone, middle PLA-CF + Gyroid breathing core, lower PLA-Wood buffer & tray.',
      ja: '上段PA6-CF固定層、中段PLA-CF＋ジャイロイド通気コア、下段PLA-Wood親水調湿層と受け皿で構成。',
      ko: '상단 PA6-CF 고정층, 중단 PLA-CF + 자이로이드 통기 코어, 하단 PLA-Wood 친수 조습층 및 물받이 구성.',
    },
  },
  {
    id: 'cholla-scan',
    type: 'file',
    format: '3mf',
    url: 'models/cholla-bone-scan.3mf',
    fileSizeMB: 1.07,
    expectedTris: 72598,
    upAxis: 'z',
    preserveEmbeddedColors: false,
    defaultTintHex: '#A67446',
    badge: {
      'zh-TW': '仙人掌骨掃描 3MF',
      en: 'Cholla Scan 3MF (1.1 MB)',
      ja: 'チョヤ骨格スキャン 3MF',
      ko: '초야 골격 스캔 3MF',
    },
    name: {
      'zh-TW': '仙人掌骨原模 (Cholla Bone Scan)',
      en: 'Cholla Skeleton Scan (CactusBoneSlices)',
      ja: 'チョヤサボテン骨格スキャン原形',
      ko: '초야 선인장 골격 3D 스캔 원형',
    },
    specs: 'H 171 × W 124 × D 67 mm · 72.6K tris · 1.07 MB',
    materials: ['plaWood'],
    heightMm: 171,
    diameterMm: 124,
    estWeightG: 145,
    studioPreset: 'Voronoi',
    description: {
      'zh-TW': '仙人掌木質化骨架 3D 掃描模型，呈現天然縱向維管束大孔隙幾何。',
      en: 'Scanned Cholla cactus skeleton (.3mf) showcasing natural vascular macropore geometry.',
      ja: '木質化したサボテン骨格の3Dスキャンデータ。天然の維管束大孔隙ジオメトリを再現。',
      ko: '목질화된 선인장 골격의 3D 스캔 모델로 천연 관다발 대형 공극 기하 구조를 구현.',
    },
  },
  {
    id: 'mono-ed',
    type: 'procedural',
    proceduralKind: 'mono-material',
    badge: {
      'zh-TW': '單材料輕量桌面版',
      en: 'Mono-Material Compact',
      ja: '単一素材デスク標準版',
      ko: '단일 소재 데스크 표준판',
    },
    name: {
      'zh-TW': 'Bio Mesh Mono-Material 單材輕巧版',
      en: 'Bio Mesh Mono-Material Edition',
      ja: 'Bio Mesh 単一素材スタンダードコラム',
      ko: 'Bio Mesh 단일 소재 스탠다드 기둥',
    },
    specs: 'H 220 × Ø 110 mm · ~260 g (概念估算)',
    specsEn: 'H 220 × Ø 110 mm · ~260 g (est.)',
    materials: ['plaCf'],
    heightMm: 220,
    diameterMm: 110,
    estWeightG: 260,
    studioPreset: 'Pebbled Leather',
    description: {
      'zh-TW': '全件採用 PLA-CF 苔蘚霧綠免換料一體列印，低重心寬口徑適合書桌近距離觀賞。',
      en: 'Single-filament PLA-CF Matcha Moss print with wide low-center-of-gravity desktop footprint.',
      ja: 'PLA-CF抹茶モス単一フィラメントで一体造形。低重心かつ広口設計でデスク上の鑑賞に最適。',
      ko: 'PLA-CF 말차 모스 단일 필라멘트 일체형 출력. 저중심 광구경 설계로 데스크 근거리 감상에 적합.',
    },
  },
  {
    id: 'cactus-8slices',
    type: 'file',
    format: '3mf',
    url: 'models/cactus-wood-8slices.3mf',
    fileSizeMB: 6.17,
    expectedTris: 413030,
    upAxis: 'z',
    preserveEmbeddedColors: true,
    defaultTintHex: '#995F11',
    badge: {
      'zh-TW': '8 層切片組裝 3MF',
      en: '8-Slice Assembly 3MF (6.2 MB)',
      ja: '8層分割アセンブリ 3MF',
      ko: '8단 분할 조립 3MF',
    },
    name: {
      'zh-TW': '仙人掌骨 8 段層積組裝版',
      en: '8-Slice Cholla Wood Stack (CactusWood 8slices)',
      ja: 'チョヤ骨格 8層スタック組立て版',
      ko: '초야 골격 8단 적층 조립판',
    },
    specs: 'H 342 × Ø 122 mm · 413K tris · 8 獨立分件（支援爆炸圖）',
    specsEn: 'H 342 × Ø 122 mm · 413K tris · 8 parts (Exploded View)',
    materials: ['plaWood', 'plaCf'],
    heightMm: 342,
    diameterMm: 122,
    estWeightG: 340,
    studioPreset: 'Bark',
    description: {
      'zh-TW': '由 Bambu Studio `<assemble>` 自動重組之 8 段仙人掌骨切片模型，支援分區爆炸展開檢視。',
      en: '8-slice Cholla column reconstructed from Bambu Studio assembly metadata; supports live Exploded View.',
      ja: 'Bambu Studioのアセンブリ情報から再構築した8層チョヤ骨格モデル。分解図表示に対応。',
      ko: 'Bambu Studio 어셈블리 메타데이터로 재구성한 8단 초야 골격 모델로 분해도 보기를 지원합니다.',
    },
  },
  {
    id: 'cholla-amp1',
    type: 'file',
    format: '3mf',
    url: 'models/cholla-displaced-amp1.3mf',
    fileSizeMB: 14.77,
    expectedTris: 1132820,
    upAxis: 'z',
    preserveEmbeddedColors: true,
    defaultTintHex: '#6E3B2B',
    lazyHeavy: true,
    badge: {
      'zh-TW': '位移成品 3MF',
      en: 'BumpMesh Displaced (14.8 MB)',
      ja: 'BumpMesh ディスプレイスメント版',
      ko: 'BumpMesh 변위 적용판',
    },
    name: {
      'zh-TW': '仙人掌骨 × BumpMesh 微結構位移版 (amp 1.0mm)',
      en: 'Displaced Cholla Specimen (amp 1.00 mm · 1.13M tris)',
      ja: 'チョヤ骨格 × BumpMesh 微細構造変位版 (1.0mm)',
      ko: '초야 골격 × BumpMesh 미세구조 변위판 (1.0mm)',
    },
    specs: 'H 172 × W 132 × D 50 mm · 1.13M tris · Bambu PLA Wood',
    materials: ['plaWood'],
    heightMm: 172,
    diameterMm: 132,
    estWeightG: 158,
    studioPreset: 'Pine Bark',
    description: {
      'zh-TW': '經 BumpMesh 套用 1.00 mm 生物紋理位移後匯出之 113 萬面高精度網格檔案。',
      en: '1.13M-triangle Cholla scan displaced at 1.00 mm amplitude in BumpMesh with Bambu PLA Wood profile.',
      ja: 'BumpMeshで1.00 mmの生体テクスチャ変位を適用し書き出した113万ポリゴン高精細メッシュ。',
      ko: 'BumpMesh에서 1.00 mm 생체 텍스처 변위를 적용해 내보낸 113만 폴리곤 고정밀 메시.',
    },
  },
  {
    id: 'stacked-column',
    type: 'file',
    format: '3mf',
    url: 'models/biomesh-stacked-column.3mf',
    fileSizeMB: 21.4,
    expectedTris: 1569260,
    upAxis: 'z',
    preserveEmbeddedColors: true,
    defaultTintHex: '#5C9748',
    lazyHeavy: true,
    badge: {
      'zh-TW': '免支撐雙材柱 3MF',
      en: 'Supportless 3-Stage 3MF (21.4 MB)',
      ja: 'サポートレス3段コラム 3MF',
      ko: '무서포트 3단 적층 기둥 3MF',
    },
    name: {
      'zh-TW': '三段免支撐層積柱 (PETG + PLA-CF)',
      en: 'Supportless 3-Stage Stacked Column (1.57M tris)',
      ja: '3段サポートレス積層コラム (PETG + PLA-CF)',
      ko: '3단 무서포트 적층 기둥 (PETG + PLA-CF)',
    },
    specs: 'H 321 × W 205 × D 197 mm · 1.57M tris · 雙線材內嵌色',
    specsEn: 'H 321 × W 205 × D 197 mm · 1.57M tris · Dual-filament',
    materials: ['pa6Cf', 'plaCf'],
    heightMm: 321,
    diameterMm: 200,
    estWeightG: 385,
    studioPreset: 'Labyrinth',
    description: {
      'zh-TW': '三段式免支撐層積柱與定位銷結構（展示範例，保留雙噴頭配色與三段爆炸展開）。',
      en: '3-stage supportless stacked column with internal alignment pins (exhibition reference).',
      ja: '位置決めピンを備えた3段サポートレス積層コラム（デュアルカラー展示リファレンス）。',
      ko: '정렬 핀 구조를 갖춘 3단 무서포트 적층 기둥(듀얼 노즐 전시 레퍼런스).',
    },
  },
];

/**
 * Biomimetic Surface Micro-Textures
 * Each links cleanly to a real BumpMesh Studio preset name + displacement parameters!
 */
export const BIOMIMETIC_TEXTURES = [
  {
    id: 'frogskin',
    studioPresetName: 'Pebbled Leather',
    fallbackPresetName: 'Bubble',
    studioAmplitude: 0.65,
    studioScaleMm: 18,
    studioMappingMode: 5, // Triplanar
    name: {
      'zh-TW': '蛙皮微節點保水紋',
      en: 'Frog-Skin Capillary Micro-Nodes',
      ja: 'カエル皮膚・毛細保水紋',
      ko: '개구리 피부 모세관 보습紋',
    },
    subtitle: {
      'zh-TW': '微凸多邊形陣列 × 網狀毛細溝槽均勻導水',
      en: 'Polygonal micro-tubercles & capillary channels for even hydration',
      ja: '多角形マイクロ突起 × 毛細管溝で水分を均一拡散',
      ko: '다각형 미세 돌기 × 모세관 홈으로 수분을 균일 확산',
    },
    loupeTitle: {
      'zh-TW': '仿兩棲類表皮毛細導水網（Capillary Micro-Channels）',
      en: 'Amphibian Epidermal Capillary Network',
      ja: '両生類表皮模倣・毛細管導水ネットワーク',
      ko: '양서류 표피 모방 모세관 도수 네트워크',
    },
    loupeNote: {
      'zh-TW': '0.5–0.8 mm 半球微節點之間形成連通毛細溝槽，澆水時藉由表面張力將水膜橫向均勻擴散，避免局部積水並延長微濕緩衝時間。',
      en: '0.5–0.8 mm micro-nodes form interconnected capillary channels that spread water laterally by surface tension, extending humid micro-climate retention.',
      ja: '0.5–0.8 mmの微細突起間に連通する毛細管溝を形成。表面張力で水膜を横方向へ均一に広げ、局所的な水溜まりを防ぎつつ微湿環境を持続させます。',
      ko: '0.5–0.8 mm 반구형 미세 돌기 사이에 연결된 모세관 홈을 형성해 표면장력으로 수분막을 고르게 확산시키며, 국부 고임을 막고 보습 지속 시간을 연장합니다.',
    },
    bonuses: { aeration: 4, moisture: 16, grip: 10 },
  },
  {
    id: 'camphor',
    studioPresetName: 'Bark',
    fallbackPresetName: 'Pine Bark',
    studioAmplitude: 1.1,
    studioScaleMm: 28,
    studioMappingMode: 3, // Cylindrical
    name: {
      'zh-TW': '老樟樹深裂紋互鎖紋',
      en: 'Aged Camphor Deep Fissures',
      ja: '老クスノキ深裂インターロック紋',
      ko: '고목 녹나무 깊은 균열 인터록 텍스처',
    },
    subtitle: {
      'zh-TW': '高起伏縱向裂谷 × 根毛機械互鎖錨定',
      en: 'High-relief vertical ridges for root-hair mechanical interlocking',
      ja: '深い縦裂け目 × 根毛の機械的かみ合い固定',
      ko: '깊은 세로 균열 × 뿌리털의 기계적 맞물림 고정',
    },
    loupeTitle: {
      'zh-TW': '老樟樹皮縱裂微地形（Mechanical Interlocking）',
      en: 'Aged Camphor Bark Fissure Topography',
      ja: '老クスノキ樹皮・縦裂マイクロ地形',
      ko: '고목 녹나무 수피 세로 균열 미세 지형',
    },
    loupeNote: {
      'zh-TW': '逆向工程採集自天然老樟樹皮深裂紋（振幅 ~1.1 mm），提供著生根系與根毛嵌入的物理倒扣空間（Tay et al., 2021）。',
      en: 'Reverse-engineered deep vertical bark fissures (~1.1 mm relief) create undercut pockets for epiphytic root-hair mechanical interlocking.',
      ja: '天然の老クスノキ樹皮からリバースエンジニアリングした深い縦裂け目（振幅約1.1 mm）。着生根と根毛が食い込む物理的アンダーカット空間を形成します（Tay et al., 2021）。',
      ko: '천연 고목 녹나무 수피에서 역설계한 깊은 세로 균열(진폭 약 1.1 mm)이 착생 뿌리와 뿌리털이 파고드는 물리적 언더컷 공간을 제공합니다(Tay et al., 2021).',
    },
    bonuses: { aeration: 8, moisture: 8, grip: 18 },
  },
  {
    id: 'cholla',
    studioPresetName: 'Voronoi',
    fallbackPresetName: 'Coral Stone',
    studioAmplitude: 0.9,
    studioScaleMm: 24,
    studioMappingMode: 3, // Cylindrical
    name: {
      'zh-TW': '仙人掌骨高通風孔隙紋',
      en: 'Cholla Skeleton Macropore Relief',
      ja: 'チョヤ骨格・高通気多孔紋',
      ko: '초야 골격 고통기 다공 텍스처',
    },
    subtitle: {
      'zh-TW': '仿木質化維管束菱形開口 × 極速排濕抗爛根',
      en: 'Vascular diamond apertures maximizing 360° airflow & root respiration',
      ja: '木質化維管束の菱形開口 × 360°高速通気と根腐れ防止',
      ko: '목질화 관다발 마름모 개구부 × 360° 고속 환기·과습 방지',
    },
    loupeTitle: {
      'zh-TW': '仙人掌骨維管束孔洞邊緣（360° Aeration Rim）',
      en: 'Cholla Vascular Aperture Micro-Rim',
      ja: 'チョヤ骨格・維管束開口エッジ（360°通気リム）',
      ko: '초야 골격 관다발 개구부 테두리(360° 통기 림)',
    },
    loupeNote: {
      'zh-TW': '模擬仙人掌木質骨架的梭形孔隙梯度，搭配底部煙囪效應加速濕熱空氣對流，特別適合怕悶濕爛根的銀葉空鳳與佛系澆水環境。',
      en: 'Biomimetic spindle-shaped cellular apertures accelerate convective drying through the internal Gyroid core, preventing root rot.',
      ja: 'サボテン木質骨格の紡錘形孔隙勾配を模倣し、煙突効果による対流乾燥を促進。蒸れに弱いチランジアや低頻度灌水環境に最適です。',
      ko: '선인장 목질 골격의 방추형 공극 구배를 모방해 굴뚝 효과로 습한 공기를 빠르게 배출하며, 과습에 약한 틸란드시아와 저빈도 관수 환경에 적합합니다.',
    },
    bonuses: { aeration: 18, moisture: 2, grip: 11 },
  },
  {
    id: 'treefern',
    studioPresetName: 'Straw',
    fallbackPresetName: 'Wavy Reeds',
    studioAmplitude: 0.85,
    studioScaleMm: 20,
    studioMappingMode: 3, // Cylindrical
    name: {
      'zh-TW': '蛇木纖維導水溝槽紋',
      en: 'Tree-Fern Fibrous Channels',
      ja: 'ヘゴ繊維・導水グルーブ紋',
      ko: '헤고 섬유 배수 그루브 텍스처',
    },
    subtitle: {
      'zh-TW': '永續替代保育類天然蛇木 × 順向排流與纏繞兼具',
      en: 'Sustainable alternative to harvested tree-fern · vertical drainage & root clasping',
      ja: '希少な天然ヘゴの持続可能代替 × 縦排水と気根活着',
      ko: '희귀 천연 헤고의 지속가능한 대안 × 수직 배수와 기근 착생',
    },
    loupeTitle: {
      'zh-TW': '仿蛇木氣生根束纖維（Sustainable Tree-Fern Mimic）',
      en: 'Biomimetic Tree-Fern Fibrous Bundles',
      ja: 'ヘゴ気根束繊維模倣（サステナブル代替構造）',
      ko: '헤고 기근 섬유 다발 모방(지속가능 대체 구조)',
    },
    loupeNote: {
      'zh-TW': '以數位纖維溝槽重現傳統蛇木板的透氣排流與粗糙攀附感，無須砍伐野生桫欏（CITES 保育脈絡）即可供蘭花氣生根自然攀附。',
      en: 'Replicates the vertical fibrous drainage and root-clasping roughness of traditional tree-fern slabs without harvesting wild Cyathea ferns.',
      ja: 'デジタル繊維溝により従来のヘゴ板の通気排水性と粗面活着感を再現。野生ヘゴ（ワシントン条約対象）を伐採せずに着生ランの気根が絡みつきます。',
      ko: '디지털 섬유 홈으로 기존 헤고판의 통기·배수성과 거친 착생감을 재현해 야생 헤고(CITES 보호종) 벌채 없이도 난초 기근이 자연스럽게 감겨 자랍니다.',
    },
    bonuses: { aeration: 13, moisture: 10, grip: 15 },
  },
];

/**
 * Companion Epiphytic Plants (Highlight A - Step 1)
 */
export const PLANTS_MANIFEST = [
  {
    id: 'platycerium',
    icon: '01',
    name: {
      'zh-TW': '爪哇鹿角蕨',
      en: 'Javan Staghorn Fern',
      ja: 'ビカクシダ・ウィリンキー',
      ko: '자바 박쥐란',
    },
    latin: 'Platycerium willinckii',
    tag: {
      'zh-TW': '營養葉包覆・需立體透氣支撐',
      en: 'Layered Shield Fronds · 3D Aeration',
      ja: '貯水葉の被覆・立体通気サポート',
      ko: '영양엽 피복 · 입체 통기 지지',
    },
    recommendedModel: 'mono-ed',
    recommendedTexture: 'camphor',
    baseMetrics: { aeration: 84, moisture: 82, grip: 92, baseIntervalDays: 5 },
    summary: {
      'zh-TW': '營養葉包覆水苔、孢子葉優雅垂墜，適合深裂紋抓附與立體乾濕循環。',
      en: 'Layered shield fronds clasp moss while fertile fronds cascade; thrives on deep fissures and wet-dry airflow.',
      ja: '貯水葉が水苔を包み、胞子葉が優美に垂れる。深裂活着と立体乾湿循環に最適。',
      ko: '영양엽이 수태를 감싸고 포자엽이 우아하게 늘어지며, 깊은 균열 착생과 입체적인 건습 순환에 적합합니다.',
    },
  },
  {
    id: 'orchid',
    icon: '02',
    name: {
      'zh-TW': '迷你著生蘭花',
      en: 'Miniature Epiphytic Orchid',
      ja: 'ミニ着生ラン',
      ko: '미니 착생란',
    },
    latin: 'Phalaenopsis / Aerangis',
    tag: {
      'zh-TW': '氣生根裸露攀附・忌中心積水',
      en: 'Velamen Aerial-Root Clasping',
      ja: 'ベラメン気根の露出活着・過湿厳禁',
      ko: '벨라멘 기근 노출 착생 · 과습 주의',
    },
    recommendedModel: 'mono-ed',
    recommendedTexture: 'treefern',
    baseMetrics: { aeration: 91, moisture: 76, grip: 90, baseIntervalDays: 4 },
    summary: {
      'zh-TW': '厚實根被氣生根喜愛直接纏繞粗糙纖維溝槽，需要快速排濕避免悶根。',
      en: 'Thick velamen aerial roots clasp fibrous grooves while requiring rapid airflow after watering.',
      ja: '肉厚なベラメン気根が繊維溝に絡みつき、灌水後の素早い通気で根腐れを防ぐ。',
      ko: '두꺼운 벨라멘 기근이 거친 섬유 홈에 직접 감기며, 관수 후 빠른 통기 건조로 과습을 예방합니다.',
    },
  },
  {
    id: 'tillandsia',
    icon: '03',
    name: {
      'zh-TW': '銀葉空氣鳳梨',
      en: 'Silver Air Plant Cluster',
      ja: '銀葉チランジア（エアプランツ）',
      ko: '은엽 틸란드시아',
    },
    latin: 'Tillandsia xerographica',
    tag: {
      'zh-TW': '高通風需求・葉心須快速風乾',
      en: 'Max Aeration · Rapid Drying',
      ja: '高通気重視・成長点の速乾必須',
      ko: '고통기 필수 · 생장점 빠른 건조',
    },
    recommendedModel: 'mono-ed',
    recommendedTexture: 'cholla',
    baseMetrics: { aeration: 96, moisture: 68, grip: 85, baseIntervalDays: 7 },
    summary: {
      'zh-TW': '靠葉面鱗片吸收空氣水氣，澆水後須迅速風乾葉心，適合大孔隙結構。',
      en: 'Absorbs mist via foliar trichomes and requires rapid drying after soaking — ideal for macropores.',
      ja: '葉面トリコームで水分を吸収。灌水後は成長点の速乾が必要で、大孔隙が最適。',
      ko: '잎 표면의 트리콤으로 공기 중 수분을 흡수하며, 관수 후 생장점을 빠르게 말려야 해 대형 공극 구조가 이상적입니다.',
    },
  },
  {
    id: 'moss',
    icon: '04',
    name: {
      'zh-TW': '苔蘚微景觀',
      en: 'Moss & Trailing Epiphyte',
      ja: 'コケ・ミクロ景観',
      ko: '이끼 마이크로 스케이프',
    },
    latin: 'Leucobryum × Peperomia',
    tag: {
      'zh-TW': '親水微濕・穩定毛細導水緩衝',
      en: 'Hydrophilic Micro-Climate',
      ja: '親水微湿・安定した毛細管導水',
      ko: '친수 보습 · 안정적 모세관 도수',
    },
    recommendedModel: 'mono-ed',
    recommendedTexture: 'frogskin',
    baseMetrics: { aeration: 78, moisture: 93, grip: 88, baseIntervalDays: 3 },
    summary: {
      'zh-TW': '絨毛白髮苔與細小蔓性葉需要均勻微濕薄膜，搭配蛙皮毛細微節點最穩定。',
      en: 'Cushion moss tufts and trailing micro-vines pair with frog-skin capillary nodes for steady humidity.',
      ja: 'ホソバオキナゴケと小型つる植物に均一な水膜を供給。カエル皮膚毛細突起と好相性。',
      ko: '벨벳 흰털이끼와 소형 덩굴 식물은 균일한 수분막이 필요하며, 개구리 피부 모세관 돌기와 가장 안정적으로 조화됩니다.',
    },
  },
];

/**
 * Daily Light & Watering Habit Options (Highlight A - Step 2)
 */
export const LIGHT_OPTIONS = [
  {
    id: 'bright',
    name: {
      'zh-TW': '強散光窗邊',
      en: 'Bright Filtered Window',
      ja: '明るい窓辺のレース光',
      ko: '밝은 창가 간접광',
    },
    evapFactor: 0.82,
    aerationBonus: 4,
    moistureBonus: -3,
  },
  {
    id: 'ambient',
    name: {
      'zh-TW': '一般室內漫射',
      en: 'Indoor Ambient Daylight',
      ja: '一般的な室内拡散光',
      ko: '일반 실내 확산광',
    },
    evapFactor: 1.0,
    aerationBonus: 2,
    moistureBonus: 3,
  },
  {
    id: 'growlight',
    name: {
      'zh-TW': '補光植物燈下',
      en: 'Dedicated Grow Light',
      ja: '植物育成ライト直下',
      ko: '식물 생장등 아래',
    },
    evapFactor: 0.88,
    aerationBonus: 5,
    moistureBonus: 2,
  },
];

export const WATER_HABIT_OPTIONS = [
  {
    id: 'low',
    name: {
      'zh-TW': '佛系低頻（偏乾通風優先）',
      en: 'Low-Frequency (Dry & Airy)',
      ja: '低頻度（乾燥・通気優先）',
      ko: '저빈도 (건조·통풍 우선)',
    },
    intervalOffset: 2,
    preferTexture: 'cholla',
  },
  {
    id: 'weekly',
    name: {
      'zh-TW': '規律每週照護',
      en: 'Regular Weekly Routine',
      ja: '週1回の定期ケア',
      ko: '주간 정기 관리',
    },
    intervalOffset: 0,
    preferTexture: null,
  },
  {
    id: 'humid',
    name: {
      'zh-TW': '高濕細緻噴霧照護',
      en: 'Frequent Mist & High Humidity',
      ja: '高湿度・こまめな葉水ケア',
      ko: '고습도 미세 분무 관리',
    },
    intervalOffset: -1,
    preferTexture: 'frogskin',
  },
];

/**
 * Tabletop Spatial Environments (Highlight A - Step 3)
 */
export const SCENES_MANIFEST = [
  {
    id: 'oak',
    name: {
      'zh-TW': '北歐淺橡木書桌',
      en: 'Nordic Pale Oak Desk',
      ja: '北欧ライトオークデスク',
      ko: '북유럽 라이트 오크 데스크',
    },
    sub: {
      'zh-TW': '暖白牆面 × 溫潤晨間木紋',
      en: 'Warm plaster wall & natural oak grain',
      ja: '温かみのある漆喰壁 × 朝のオーク木目',
      ko: '따뜻한 미장 벽면 × 자연 오크 나뭇결',
    },
    deskColor: '#C9AD88',
    deskGrainColor: '#B3936B',
    deskRoughness: 0.62,
    wallColor: '#EAE6DF',
    bgHex: '#232522',
    ambientTint: '#FFF8EE',
    defaultTime: 9.5,
  },
  {
    id: 'concrete',
    name: {
      'zh-TW': '清水模極簡工作台',
      en: 'Architectural Concrete Bench',
      ja: '打ち放しコンクリート作業台',
      ko: '노출 콘크리트 워크벤치',
    },
    sub: {
      'zh-TW': '冷灰建築光影 × 工業設計展台',
      en: 'Fair-faced concrete & crisp gallery light',
      ja: 'クールグレーの建築光影 × ギャラリー展示台',
      ko: '쿨그레이 건축 광영 × 갤러리 전시대',
    },
    deskColor: '#7D8082',
    deskGrainColor: '#686B6E',
    deskRoughness: 0.84,
    wallColor: '#9DA1A4',
    bgHex: '#1D2022',
    ambientTint: '#EBF2F7',
    defaultTime: 13.0,
  },
  {
    id: 'walnut',
    name: {
      'zh-TW': '深胡桃木靜謐書房',
      en: 'Dark Walnut Study',
      ja: 'ダークウォルナット書斎',
      ko: '다크 월넛 서재',
    },
    sub: {
      'zh-TW': '沉穩胡桃木 × 黃昏低角度斜射暖光',
      en: 'Rich walnut timber & golden-hour slant',
      ja: '重厚なウォルナット材 × 夕暮れの斜光',
      ko: '깊은 월넛 원목 × 노을빛 사선 채광',
    },
    deskColor: '#4A3425',
    deskGrainColor: '#352317',
    deskRoughness: 0.52,
    wallColor: '#322E2B',
    bgHex: '#191716',
    ambientTint: '#FFE8CC',
    defaultTime: 17.5,
  },
  {
    id: 'museum',
    name: {
      'zh-TW': '深夜暗展台 Spotlight',
      en: 'Museum Spotlight Plinth',
      ja: 'ダークステージ・スポットライト',
      ko: '다크 스테이지 스포트라이트',
    },
    sub: {
      'zh-TW': '戲劇性聚光 × 孔隙光影與微光夜燈',
      en: 'Dramatic gallery spotlight & pore shadows',
      ja: '劇的なスポット光 × 孔隙の陰影とナイトライト',
      ko: '극적인 스포트라이트 × 공극 음영과 은은한 야간등',
    },
    deskColor: '#202322',
    deskGrainColor: '#171918',
    deskRoughness: 0.44,
    wallColor: '#181B1A',
    bgHex: '#121413',
    ambientTint: '#D2E2EE',
    defaultTime: 22.5,
  },
];

/**
 * 6-Step Ideation Process Timeline Slots (Section 五.2)
 * Drop hand-drawn sketch image paths (e.g. 'images/ideation-01.jpg') into `imageUrl`
 * to immediately replace the procedural vector architectural blueprint!
 */
export const IDEATION_SLOTS = [
  {
    step: '01',
    id: 'cholla-analysis',
    imageUrl: '', // Replace with e.g. 'images/sketch-01-cholla.jpg'
    title: {
      'zh-TW': 'Cholla Cactus Skeleton 孔隙結構解析',
      en: 'Cholla Cactus Skeleton Analysis',
      ja: 'チョヤサボテン骨格の多孔構造解析',
      ko: '초야 선인장 골격 공극 구조 분석',
    },
    desc: {
      'zh-TW': '剖析仙人掌木質化維管束骨架（Cylindropuntia）如何在沙漠極端溫差下兼具輕量化高抗彎剛性與 360° 縱向大孔隙通風。',
      en: 'Analyzing how lignified Cylindropuntia vascular skeletons achieve lightweight bending stiffness alongside 360° macropore ventilation.',
      ja: '木質化したウチワサボテン属（Cylindropuntia）の維管束骨格が、軽量・高曲げ剛性と360°縦方向大孔隙の通気性を両立する構造原理を解析。',
      ko: '목질화된 초야 선인장(Cylindropuntia) 관다발 골격이 경량·고굽힘 강성과 360° 세로 대형 공극 통기를 동시에 달성하는 원리를 분석.',
    },
  },
  {
    step: '02',
    id: 'biomimetic-forms',
    imageUrl: '', // Replace with e.g. 'images/sketch-02-forms.jpg'
    title: {
      'zh-TW': 'Exploring Biomimetic Forms 桌上量體探索',
      en: 'Exploring Biomimetic Forms',
      ja: 'バイオミメティック造形とデスクプロポーション検討',
      ko: '생체모방 형태 및 데스크 볼륨 탐색',
    },
    desc: {
      'zh-TW': '由傳統「壁掛扁平木板」轉向「立體自站立桌上生態柱」，探索 H220–H330mm 黃金視覺比例、抗傾倒低重心底座與鹿角蕨懸垂空間。',
      en: 'Transitioning from flat wall-hung boards to self-standing desktop columns (H220–330 mm) with anti-tip center of gravity and frond clearance.',
      ja: '従来の壁掛け板付けから自立型デスクコラム（高さ220–330 mm）へ転換。転倒を防ぐ低重心ベースと胞子葉の垂れ下がり空間を検証。',
      ko: '기존 벽걸이 평판에서 자립형 데스크 생태 기둥(높이 220–330 mm)으로 전환하며, 전도 방지 저중심 베이스와 포자엽 드리움 공간을 설계.',
    },
  },
  {
    step: '03',
    id: 'cmf-zoning',
    imageUrl: '', // Replace with e.g. 'images/sketch-03-cmf.jpg'
    title: {
      'zh-TW': 'Material & Functioning 三段式 CMF 機能分區',
      en: 'Material & Functioning (CMF Zoning)',
      ja: '素材と機能の3ゾーンCMFゾーニング',
      ko: '소재 및 기능 3단 CMF 구획 설계',
    },
    desc: {
      'zh-TW': '依據植物根區微氣候需求分配線材：上段 PA6-CF 抗懸垂高粗糙抓附、中段 PLA-CF 霧面抗潮透氣、下段 PLA-Wood 親水調濕。',
      en: 'Mapping filament physics to root micro-zones: PA6-CF structural anchor top, PLA-CF breathable core, PLA-Wood hydrophilic buffer base.',
      ja: '根域の微気候に応じてフィラメント物性を配置：上段PA6-CFで高剛性固定、中段PLA-CFで防湿通気、下段PLA-Woodで親水調湿。',
      ko: '뿌리 영역 미기후에 따라 필라멘트 물성을 배치: 상단 PA6-CF 고강성 고정, 중단 PLA-CF 방습 통기, 하단 PLA-Wood 친수 조습.',
    },
  },
  {
    step: '04',
    id: 'gyroid-network',
    imageUrl: '', // Replace with e.g. 'images/sketch-04-gyroid.jpg'
    title: {
      'zh-TW': 'Gyroid Network Integration 晶格氣水通道',
      en: 'Gyroid Network Integration',
      ja: 'ジャイロイド格子による3次元気水路統合',
      ko: '자이로이드 격자 3차원 기수 통로 통합',
    },
    desc: {
      'zh-TW': '導入三週期極小曲面（TPMS Gyroid）作為免支撐內部骨架，創造互不閉塞的三維連續煙囪對流與毛細導水路徑。',
      en: 'Integrating self-supporting TPMS Gyroid minimal surfaces to form continuous 3D convective air chimneys and capillary percolation paths.',
      ja: 'サポートレスで造形できる三重周期極小曲面（TPMS Gyroid）を内部骨格に導入し、閉塞しない3次元煙突対流路と毛細浸透路を構築。',
      ko: '무서포트 출력이 가능한 삼중주기 극소곡면(TPMS Gyroid)을 내부 골격에 적용해 막힘 없는 3차원 굴뚝 대류와 모세관 침투 경로를 구현.',
    },
  },
  {
    step: '05',
    id: 'drainage-refinement',
    imageUrl: '', // Replace with e.g. 'images/sketch-05-drainage.jpg'
    title: {
      'zh-TW': 'Drainage & Pore Refinement 錨定孔與微排水細化',
      en: 'Drainage & Pore Refinement',
      ja: '活着アンカー孔と微細排水構造の精緻化',
      ko: '착생 앵커 공극 및 미세 배수 구조 고도화',
    },
    desc: {
      'zh-TW': '區分外層「大尺度氣生根錨定／上板穿線孔」與底部「微孔濾水出水結構 + 可拆洗集水盤」，讓書桌澆水零外溢髒污。',
      en: 'Differentiating macro root-anchoring/tie-down apertures from micro-perforated bottom drainage outlets and a detachable catch tray.',
      ja: '外周の気根固定・結束用マクロ孔と底部の微細濾過排水口・着脱式受け皿を分離設計し、デスク上でも水漏れなく清潔に灌水可能。',
      ko: '외벽의 기근 고정·결속용 대형 공극과 하단의 미세 여과 배수구 및 탈착식 물받이를 분리 설계해 데스크 위에서도 넘침 없이 깔끔한 관수가 가능.',
    },
  },
  {
    step: '06',
    id: 'final-design',
    imageUrl: '', // Replace with e.g. 'images/sketch-06-final.jpg'
    title: {
      'zh-TW': 'Finalizing the Design 雙版本定型與數位製程',
      en: 'Finalizing the Design',
      ja: '最終デザイン確定とブラウザ完結デジタル製造',
      ko: '최종 디자인 확정 및 브라우저 디지털 제조 파이프라인',
    },
    desc: {
      'zh-TW': '完成 Multi-Material 旗艦版與 Mono-Material 輕量版定型，並建構 BumpMesh 瀏覽器端微結構位移管線以直接輸出可列印網格。',
      en: 'Finalizing Multi-Material & Mono-Material physical editions alongside the local BumpMesh browser displacement pipeline for direct 3D printing.',
      ja: '単一素材標準版と3ゾーン展示モデルを確立し、BumpMeshのローカル微細変位パイプラインにより3Dプリント用メッシュを直接出力可能に。',
      ko: '단일 소재 표준판과 복합 소재 전시 모델을 확정하고, BumpMesh 로컬 브라우저 변위 파이프라인을 구축해 3D 프린팅용 메시를 즉시 내보낼 수 있도록 완성.',
    },
  },
];

/**
 * Replaceable Photography Slots for Physical Editions & Research Lab (Section 五.3 & 五.5)
 */
export const PHOTO_SLOTS = {
  multiEditionPhoto: {
    imageUrl: '',
    caption: {
      'zh-TW': '三段多材料展示範例（結構示意）',
      en: 'Multi-Material Reference Example (Structural Illustration)',
      ja: '3ゾーン複合素材展示モデル（構造イメージ）',
      ko: '3단 복합 소재 전시 레퍼런스(구조 예시)',
    },
  },
  monoEditionPhoto: {
    imageUrl: '',
    caption: {
      'zh-TW': 'Bio Mesh 單一材質柱體標準版（結構示意）',
      en: 'Bio Mesh Single-Material Standard Column (Structural Illustration)',
      ja: 'Bio Mesh 単一素材スタンダードコラム（構造イメージ）',
      ko: 'Bio Mesh 단일 소재 스탠다드 기둥(구조 예시)',
    },
  },
  scanLabPhoto: {
    imageUrl: '',
    caption: {
      'zh-TW': '樹皮／仙人掌骨 3D 光學掃描與拉拔治具記錄（驗證進行中）',
      en: 'Optical 3D Bark Scanning & Pull-Off Rig Documentation (Validation in progress)',
      ja: '樹皮・チョヤ骨格の3D光学スキャンおよび引抜試験治具記録（検証中）',
      ko: '수피·초야 골격 3D 광학 스캔 및 인발 시험 지그 기록(검증 진행 중)',
    },
  },
};

/**
 * Pure helper: Compute recommended ecological metrics & edition pairing
 * Always honestly marked as Design Concept Estimation / Simulation (`設計概念估算／示意模擬`).
 */
export function computeEcologicalRecommendation({
  plantId = 'platycerium',
  lightId = 'bright',
  waterId = 'weekly',
  modelId = null,
  textureId = null,
} = {}) {
  const plant = PLANTS_MANIFEST.find((p) => p.id === plantId) || PLANTS_MANIFEST[0];
  const light = LIGHT_OPTIONS.find((l) => l.id === lightId) || LIGHT_OPTIONS[0];
  const water = WATER_HABIT_OPTIONS.find((w) => w.id === waterId) || WATER_HABIT_OPTIONS[1];

  const resolvedModelId = modelId || plant.recommendedModel;
  const resolvedTexId = textureId || water.preferTexture || plant.recommendedTexture;

  const model = MODELS_MANIFEST.find((m) => m.id === resolvedModelId) || MODELS_MANIFEST[0];
  const texture = BIOMIMETIC_TEXTURES.find((t) => t.id === resolvedTexId) || BIOMIMETIC_TEXTURES[0];

  const clampScore = (v) => Math.max(62, Math.min(99, Math.round(v)));
  const aeration = clampScore(plant.baseMetrics.aeration + texture.bonuses.aeration * 0.55 + light.aerationBonus);
  const moisture = clampScore(plant.baseMetrics.moisture + texture.bonuses.moisture * 0.55 + light.moistureBonus + (model.materials.includes('plaWood') ? 4 : 0));
  const grip = clampScore(plant.baseMetrics.grip + texture.bonuses.grip * 0.45 + (model.materials.includes('pa6Cf') ? 3 : 0));

  const estDaysMin = Math.max(2, Math.round((plant.baseMetrics.baseIntervalDays + water.intervalOffset) * light.evapFactor));
  const estDaysMax = estDaysMin + 2;

  return {
    plant,
    light,
    water,
    model,
    texture,
    metrics: {
      aeration,
      moisture,
      grip,
      estDaysMin,
      estDaysMax,
      isConceptEstimate: true,
    },
  };
}
