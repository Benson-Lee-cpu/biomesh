/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Bio Mesh 3-Step Lab-HUD Showcase Orchestrator (`showcaseApp.js`)
 * ----------------------------------------------------------------
 * Direction 2: 3-Step Wizard (PLANT -> SURFACE -> SCENE -> RECIPE)
 * Aesthetic: Warm Atelier Dark (#151412/#1A1917) + Botanical Sage (#8FA97E) + Warm Ivory CTA (#EFEAE0)
 * Preserves full URL state sync, Studio handoff, and zero-emoji academic honesty.
 */

import {
  MODELS_MANIFEST,
  BIOMIMETIC_TEXTURES,
  PLANTS_MANIFEST,
  LIGHT_OPTIONS,
  WATER_HABIT_OPTIONS,
  SCENES_MANIFEST,
  IDEATION_SLOTS,
  computeEcologicalRecommendation,
} from '../data/assetsManifest.js';
import { getLang, setLang, onLangChange } from '../i18n.js';
import { forceViewerResize, setViewerPaused } from '../viewer.js';
import { soundEngine } from './soundEngine.js';
import { getBiomimeticTextureSet } from './proceduralAssets.js';
import { ShowcaseStage } from './showcaseStage.js';

const SUPPORTED_LANGS = ['zh-TW', 'en', 'ja', 'ko'];

const LANG_BADGE_SHORT = {
  'zh-TW': '繁中',
  en: 'EN',
  ja: '日本語',
  ko: '한국어',
};

const UI_COPY = {
  'zh-TW': {
    pageTitle: 'BIO MESH × BUMPMESH — 桌上附生微生態互動展示',
    heroTitle: '附生微生態立體植柱',
    heroSubtitle: '三步驟配置植物、單一仿生表面與光影情境，即時檢視 3D 結構並帶走實驗室配方。',
    gestureHint: 'DRAG TO ROTATE',
    waterBtn: 'WATER',
    ventBtn: 'AIRFLOW',
    snapshotBtn: 'EXPORT PNG',
    advBtn: 'ADV',
    hotspotsBtn: '內部結構標註',
    scalePropBtn: '比例尺參考物',
    cutawayLabel: 'CUTAWAY',
    explodeLabel: 'EXPLODE',
    webglFallback: '瀏覽器目前無法啟用 WebGL 3D 渲染，下方研究資料仍可完整檢視。',
    step1Heading: '選擇附生植物',
    step2Heading: '選擇表面材質',
    step3Heading: '選擇場景與光線',
    step4Heading: '實驗室配方卡',
    singleMatNote: '整根柱體使用單一材質表面。',
    nextBtn: 'NEXT',
    backBtn: 'BACK',
    finishBtn: 'RECIPE',
    resetBtn: '重新配置',
    handoffBtn: '帶入 STUDIO 匯出可列印 3D 檔',
    copyUrlBtn: '複製分享連結',
    copiedBtn: '已複製分享連結',
    estLabel: '概念估算',
    careDaysTpl: '約每 {min}–{max} 天澆透一次',
    ecoProfileTitle: '生態適配參考',
    metricAeration: '通氣排濕',
    metricMoisture: '親水鎖水',
    metricGrip: '根毛抓附',
    levelHigh: '高',
    levelMed: '中',
    levelLow: '低',
    singleSpecimenBadge: '單一材質標本',
    handoffSource: '來源：',
    handoffSurface: '表面材質：',
    handoffHeight: '位移高度：',
    handoffBack: '← 返回展場',
    studioSecModel: '模型與尺寸',
    studioSecTexture: '表面紋理',
    studioSecRelief: '浮雕深度與尺寸',
    studioSecExport: '匯出可列印 3D 檔',
    studioScaleLabel: '紋理尺寸 (mm)',
    studioQualityLabel: '列印精細度',
    studioQualityDraft: '快速草稿',
    studioQualityStd: '標準推薦',
    studioQualityFine: '精細高模',
    recBadge: '推薦搭配',
    applyRecTpl: '套用推薦：{name}',
    simWaterInline: '預覽澆水導流',
    simVentInline: '預覽煙囪排濕',
    scrollLedgerBtn: '研究與設計脈絡 01–04',
    editRowBadge: '變更',
    handoffResyncBtn: '展場配方已變更 → 同步最新設定',
    studioBakeNote: '匯出時自動細分並烘焙真實 3D 浮雕網格',
  },
  en: {
    pageTitle: 'BIO MESH × BUMPMESH — Biomimetic Epiphyte Showcase',
    heroTitle: 'Biomimetic Epiphyte Column',
    heroSubtitle: 'Configure plant, single-material surface relief, and lighting in 3 steps, then hand off to Studio.',
    gestureHint: 'DRAG TO ROTATE',
    waterBtn: 'WATER',
    ventBtn: 'AIRFLOW',
    snapshotBtn: 'EXPORT PNG',
    advBtn: 'ADV',
    hotspotsBtn: 'Internal Hotspots',
    scalePropBtn: 'Scale Reference',
    cutawayLabel: 'CUTAWAY',
    explodeLabel: 'EXPLODE',
    webglFallback: 'WebGL 3D rendering is unavailable in this browser; the research ledger below remains fully readable.',
    step1Heading: 'Select Epiphytic Plant',
    step2Heading: 'Select Surface Material',
    step3Heading: 'Select Scene & Light',
    step4Heading: 'Specimen Recipe',
    singleMatNote: 'Single-material surface applied across the entire column.',
    nextBtn: 'NEXT',
    backBtn: 'BACK',
    finishBtn: 'RECIPE',
    resetBtn: 'START OVER',
    handoffBtn: 'OPEN IN STUDIO & EXPORT 3D',
    copyUrlBtn: 'COPY SHARE LINK',
    copiedBtn: 'LINK COPIED',
    estLabel: 'CONCEPT EST.',
    careDaysTpl: 'Soak every ~{min}–{max} days',
    ecoProfileTitle: 'ECOLOGICAL PROFILE',
    metricAeration: 'AERATION',
    metricMoisture: 'MOISTURE',
    metricGrip: 'ROOT GRIP',
    levelHigh: 'HIGH',
    levelMed: 'MEDIUM',
    levelLow: 'LOW',
    singleSpecimenBadge: 'SINGLE-MATERIAL SPECIMEN',
    handoffSource: 'SOURCE: ',
    handoffSurface: 'SURFACE: ',
    handoffHeight: 'HEIGHT: ',
    handoffBack: '← BACK TO SHOWCASE',
    studioSecModel: 'Model & Size',
    studioSecTexture: 'Surface Texture',
    studioSecRelief: 'Relief & Scale',
    studioSecExport: 'Export Printable 3D',
    studioScaleLabel: 'Pattern Size (mm)',
    studioQualityLabel: 'Print Detail',
    studioQualityDraft: 'Draft',
    studioQualityStd: 'Standard',
    studioQualityFine: 'Fine',
    recBadge: 'RECOMMENDED',
    applyRecTpl: 'Apply recommended: {name}',
    simWaterInline: 'Simulate Watering',
    simVentInline: 'Simulate Airflow',
    scrollLedgerBtn: 'RESEARCH ARCHIVE 01–04',
    editRowBadge: 'EDIT',
    handoffResyncBtn: 'Showcase changed → Sync latest',
    studioBakeNote: 'Auto-subdivides & bakes real 3D relief on export',
  },
  ja: {
    pageTitle: 'BIO MESH × BUMPMESH — 着生植物バイオミメティック展示',
    heroTitle: '着生微生態・立体植生コラム',
    heroSubtitle: '植物・単一素材の生体表面・光環境を3ステップで構成し、3D確認から造形出力までシームレスに連携。',
    gestureHint: 'DRAG TO ROTATE',
    waterBtn: 'WATER',
    ventBtn: 'AIRFLOW',
    snapshotBtn: 'EXPORT PNG',
    advBtn: 'ADV',
    hotspotsBtn: '内部構造アノテーション',
    scalePropBtn: 'スケール比較オブジェクト',
    cutawayLabel: 'CUTAWAY',
    explodeLabel: 'EXPLODE',
    webglFallback: 'このブラウザではWebGL 3D描画を利用できませんが、下部の研究アーカイブは引き続き閲覧できます。',
    step1Heading: '着生植物を選択',
    step2Heading: '表面テクスチャを選択',
    step3Heading: '空間シーンと光環境',
    step4Heading: 'ラボ仕様レシピカード',
    singleMatNote: 'コラム全体には単一素材の生体表面が適用されます。',
    nextBtn: 'NEXT',
    backBtn: 'BACK',
    finishBtn: 'RECIPE',
    resetBtn: '最初からやり直す',
    handoffBtn: 'STUDIO へ送り 3D データを書き出す',
    copyUrlBtn: '共有リンクをコピー',
    copiedBtn: 'リンクをコピーしました',
    estLabel: '概念推定',
    careDaysTpl: '約 {min}–{max} 日ごとにたっぷり灌水',
    ecoProfileTitle: '生態適合リファレンス',
    metricAeration: '通気・排水性',
    metricMoisture: '親水・保水性',
    metricGrip: '根毛活着性',
    levelHigh: '高',
    levelMed: '中',
    levelLow: '低',
    singleSpecimenBadge: '単一素材スペック',
    handoffSource: '出典：',
    handoffSurface: '表面素材：',
    handoffHeight: '凹凸高さ：',
    handoffBack: '← 展示へ戻る',
    studioSecModel: 'モデルと寸法',
    studioSecTexture: '表面テクスチャ',
    studioSecRelief: '凹凸深度とサイズ',
    studioSecExport: '3Dプリント用出力',
    studioScaleLabel: 'パターン寸法 (mm)',
    studioQualityLabel: '造形精細度',
    studioQualityDraft: 'ドラフト',
    studioQualityStd: '標準推奨',
    studioQualityFine: '高精細',
    recBadge: '推奨ペア',
    applyRecTpl: '推奨を適用：{name}',
    simWaterInline: '灌水導流プレビュー',
    simVentInline: '煙突通気プレビュー',
    scrollLedgerBtn: '研究・設計アーカイブ 01–04',
    editRowBadge: '変更',
    handoffResyncBtn: '展示構成が変更 → 最新を同期',
    studioBakeNote: '出力時に自動で細分化・実体3D凹凸を焼き込み',
  },
  ko: {
    pageTitle: 'BIO MESH × BUMPMESH — 생체모방 착생식물 인터랙티브 전시',
    heroTitle: '생체모방 착생 입체 식생 기둥',
    heroSubtitle: '식물, 단일 소재 생체 표면, 조명 환경을 3단계로 구성해 3D로 실시간 확인하고 출력용 파일로 전달합니다.',
    gestureHint: 'DRAG TO ROTATE',
    waterBtn: 'WATER',
    ventBtn: 'AIRFLOW',
    snapshotBtn: 'EXPORT PNG',
    advBtn: 'ADV',
    hotspotsBtn: '내부 구조 주석',
    scalePropBtn: '크기 비교 오브젝트',
    cutawayLabel: 'CUTAWAY',
    explodeLabel: 'EXPLODE',
    webglFallback: '현재 브라우저에서 WebGL 3D 렌더링을 사용할 수 없으나, 아래 연구 기록은 정상적으로 열람할 수 있습니다.',
    step1Heading: '착생식물 선택',
    step2Heading: '표면 텍스처 선택',
    step3Heading: '공간 씬 및 조명',
    step4Heading: '랩 사양 레시피 카드',
    singleMatNote: '기둥 전체에 단일 소재의 생체 표면이 적용됩니다.',
    nextBtn: 'NEXT',
    backBtn: 'BACK',
    finishBtn: 'RECIPE',
    resetBtn: '다시 구성하기',
    handoffBtn: 'STUDIO로 보내 3D 파일 내보내기',
    copyUrlBtn: '공유 링크 복사',
    copiedBtn: '공유 링크 복사됨',
    estLabel: '개념 추정',
    careDaysTpl: '약 {min}–{max}일마다 흠뻑 관수',
    ecoProfileTitle: '생태 적합성 참고',
    metricAeration: '통기·배수성',
    metricMoisture: '친수·보습성',
    metricGrip: '뿌리털 착생성',
    levelHigh: '높음',
    levelMed: '보통',
    levelLow: '낮음',
    singleSpecimenBadge: '단일 소재 시편',
    handoffSource: '출처: ',
    handoffSurface: '표면 텍스처: ',
    handoffHeight: '변위 높이: ',
    handoffBack: '← 전시로 돌아가기',
    studioSecModel: '모델 및 치수',
    studioSecTexture: '표면 텍스처',
    studioSecRelief: '부조 깊이 및 크기',
    studioSecExport: '출력용 3D 내보내기',
    studioScaleLabel: '패턴 크기 (mm)',
    studioQualityLabel: '출력 정밀도',
    studioQualityDraft: '빠른 초안',
    studioQualityStd: '표준 권장',
    studioQualityFine: '고정밀',
    recBadge: '추천 조합',
    applyRecTpl: '추천 적용: {name}',
    simWaterInline: '관수 흐름 미리보기',
    simVentInline: '굴뚝 통기 미리보기',
    scrollLedgerBtn: '연구·설계 아카이브 01–04',
    editRowBadge: '변경',
    handoffResyncBtn: '전시 구성 변경됨 → 최신 동기화',
    studioBakeNote: '내보내기 시 자동 세분화 및 실제 3D 부조 베이킹',
  },
};

const TEX_CODES = {
  frogskin: 'FROGSKIN',
  camphor: 'CAMPHOR',
  cholla: 'CHOLLA',
  treefern: 'TREEFERN',
};

const SCENE_CODES = {
  oak: 'OAK DESK',
  concrete: 'CONCRETE',
  walnut: 'WALNUT',
  museum: 'SPOTLIGHT',
};

const LIGHT_SHORT = {
  bright: { 'zh-TW': '強散光', en: 'BRIGHT', ja: '強めレース光', ko: '밝은 간접광' },
  ambient: { 'zh-TW': '室內漫射', en: 'AMBIENT', ja: '室内拡散光', ko: '실내 확산광' },
  growlight: { 'zh-TW': '補光燈', en: 'GROW LIGHT', ja: '育成ライト', ko: '식물 생장등' },
};

const WATER_SHORT = {
  low: { 'zh-TW': '低頻', en: 'LOW', ja: '低頻度', ko: '저빈도' },
  weekly: { 'zh-TW': '每週', en: 'WEEKLY', ja: '週1回', ko: '매주' },
  humid: { 'zh-TW': '高濕噴霧', en: 'MIST', ja: '高湿葉水', ko: '고습 분무' },
};

const HOTSPOT_DEFS = {
  pa6: {
    'zh-TW': ['01 · 冠部錨定區', '抵抗附生植物懸垂力矩，粗糙微裂紋供初期氣生根機械互鎖'],
    en: ['01 · Upper Anchor Zone', 'Resists overhanging frond torque with micro-roughness for root interlocking'],
    ja: ['01 · 上部アンカー層', '着生植物の垂れ下がり荷重を支え、微細凹凸で初期気根の機械的固定を促進'],
    ko: ['01 · 상단 앵커 구역', '착생식물의 드리움 하중을 견디며 미세 거칠기로 초기 기근의 기계적 맞물림을 유도'],
  },
  gyroid: {
    'zh-TW': ['02 · TPMS Gyroid 通道', '三維連續免支撐氣水通道，引導底部冷空氣上升排濕'],
    en: ['02 · TPMS Gyroid Channels', 'Self-supporting 3D continuous airflow network preventing root rot'],
    ja: ['02 · TPMSジャイロイド流路', 'サポートレス3次元連続気水路が底部から外気を吸い上げ蒸れを防止'],
    ko: ['02 · TPMS 자이로이드 통로', '무서포트 3차원 연속 기수 네트워크가 하부 공기를 끌어올려 과습·부패를 방지'],
  },
  mineral: {
    'zh-TW': ['03 · 礦物排水核心', '中央填裝輕石顆粒以降低重心並加速垂直排流'],
    en: ['03 · Mineral Drainage Core', 'Central pumice ballast lowers center of gravity and speeds drainage'],
    ja: ['03 · 鉱物排水コア', '中央に軽石粒子を充填し、低重心化と垂直排水を同時に実現'],
    ko: ['03 · 광물 배수 코어', '중앙에 경석 입자를 충진해 무게중심을 낮추고 수직 배수를 가속'],
  },
  plawood: {
    'zh-TW': ['04 · 親水微孔緩衝', '木質纖維降低水接觸角（Kariž 2018），延長根區微濕緩衝'],
    en: ['04 · Hydrophilic Micro-Buffer', 'Wood fibers lower water contact angle (Kariž 2018) for humidity buffering'],
    ja: ['04 · 親水微細孔バッファ', '木質繊維が水接触角を低下させ（Kariž 2018）、根域の微湿環境を持続'],
    ko: ['04 · 친수 미세공극 완충층', '목재 섬유가 물 접촉각을 낮춰(Kariž 2018) 뿌리 영역의 적정 습도를 오래 유지'],
  },
  drainage: {
    'zh-TW': ['05 · 微孔濾水與集水盤', '多餘水分滴入底部集水盤，保持室內桌面潔淨'],
    en: ['05 · Micro-Outlet & Catch Tray', 'Excess water collects inside the detachable desktop tray'],
    ja: ['05 · 微細排水口と受け皿', '余剰水は着脱式ボトムトレイへ回収され、デスク上を清潔に保持'],
    ko: ['05 · 미세 배수구 및 물받이', '잉여 수분이 하단 탈착식 트레이로 모여 데스크 위를 깔끔하게 유지'],
  },
};

const LEDGER_COPY = {
  'zh-TW': {
    sec1Title: '靈感起源：從自然骨架到單一材質立體植柱',
    thProto: '自然原型',
    thMech: '結構與微氣候機制',
    p01Title: '仙人掌木質化多孔骨架',
    p01Desc: '中空網狀維管束圓筒晶格兼具輕量抗彎剛性與 360° 全向透氣孔洞，降低附生根系悶濕風險。',
    p02Title: '兩棲類蛙皮毛細微溝槽',
    p02Desc: '微凸多邊形節點被連通毛細溝槽包圍，藉由表面張力橫向導流水分並維持均勻微濕薄膜。',
    p03Title: '鹿角蕨群聚堆疊演化（Burns 2021/2025）',
    p03Desc: '粗糙縱裂表面提供初期根毛物理抓附空間，配合立體乾濕循環維持根區透氣。',
    sec2Title: '六步驟設計演進紀錄',
    thStage: '階段',
    thFocus: '設計收斂重點',
    sec3Title: '國科會研究文獻與拉拔驗證狀態',
    statusNote: '生物力學拉拔實驗目前驗證進行中，尚未完成實測數據前絕不編造或顯示假拉拔數值。',
    thTopic: '研究依據',
    thRel: '對本設計之意義',
    c1Title: '木質填充 PLA 親水性',
    c1Desc: '添加木質纖維可降低水接觸角，提升表面親水性與吸放濕緩衝能力。',
    c2Title: '氣生根機械互鎖機制',
    c2Desc: '根毛先順應毫米與微米級溝槽形成物理互鎖，再分泌生物膠完成穩固附著。',
    c3Title: '多尺度層級表面效應',
    c3Desc: '宏觀孔隙結合微觀粗糙度可同時調控毛細輸水與生物附著表現。',
    sec4Title: '單一材質標準規格與展示範例對照',
    thRole: '定位',
    thDim: '尺寸與材質說明',
    monoTitle: 'Bio Mesh 單一材質標準柱體（產品本體）',
    monoDesc: '全柱單一材質一體無支撐列印 · H 220 × Ø 110 mm · 整根柱體套用單一仿生表面微結構。',
    refTitle: '三段多材料展示範例（概念展示）',
    refDesc: '僅作為展覽機能分區概念展示範例（PA6-CF / PLA-CF / PLA-Wood · H 330 × Ø 90 mm）。',
  },
  en: {
    sec1Title: 'Why Single-Material 3D Porous Columns',
    thProto: 'BIOLOGICAL PROTOTYPE',
    thMech: 'STRUCTURAL MECHANISM',
    p01Title: 'Cholla Cactus Skeleton',
    p01Desc: 'Hollow tubular vascular lattice provides high bending stiffness and 360° root aeration.',
    p02Title: 'Amphibian Capillary Skin',
    p02Desc: 'Polygonal micro-tubercles separated by capillary channels distribute moisture evenly.',
    p03Title: 'Epiphytic Colony Architecture (Burns 2021/2025)',
    p03Desc: 'Vertical fissured bark anchoring paired with sponge-like shield fronds.',
    sec2Title: '6-Step Design Evolution',
    thStage: 'STAGE',
    thFocus: 'DESIGN FOCUS',
    sec3Title: 'Literature Basis & Pull-Off Protocol',
    statusNote: 'Biomechanical pull-off testing is currently in execution. No unmeasured pull-off force numbers are fabricated or displayed.',
    thTopic: 'TOPIC',
    thRel: 'RELEVANCE TO BIO MESH',
    c1Title: 'Wood-PLA Hydrophilicity',
    c1Desc: 'Wood fibers reduce water contact angle and improve moisture buffering over neat polymers.',
    c2Title: 'Root Mechanical Interlocking',
    c2Desc: 'Root hairs conform into micro-undercuts before secreting polysaccharide bio-adhesives.',
    c3Title: 'Hierarchical Surfaces',
    c3Desc: 'Macro pores + micro roughness jointly regulate capillary transport and biological attachment.',
    sec4Title: 'Product Standard & Exhibition Reference',
    thRole: 'ROLE',
    thDim: 'DIMENSIONS & MATERIAL',
    monoTitle: 'Bio Mesh Standard Column (Product)',
    monoDesc: 'Single-material supportless print · H 220 × Ø 110 mm · Full-column biomimetic surface relief.',
    refTitle: 'Tri-Zone Exhibition Example',
    refDesc: 'Exhibition reference demonstrating multi-filament zoning (PA6-CF / PLA-CF / PLA-Wood · H 330 × Ø 90 mm).',
  },
  ja: {
    sec1Title: 'バイオミメティック起源：自然骨格から単一素材立体コラムへ',
    thProto: '自然プロトタイプ',
    thMech: '構造・微気候メカニズム',
    p01Title: 'チョヤサボテン木質多孔骨格',
    p01Desc: '中空網状の維管束円筒格子が軽量な曲げ剛性と360°全周通気を両立し、着生根の蒸れを防ぎます。',
    p02Title: '両生類カエル皮膚の毛細管微細溝',
    p02Desc: '多角形の微細突起を囲む連通毛細溝が表面張力で水を横方向へ広げ、均一な微湿膜を維持します。',
    p03Title: 'ビカクシダ群生コロニー構造（Burns 2021/2025）',
    p03Desc: '粗い縦裂け目表面が初期根毛の物理的活着空間となり、立体的な乾湿サイクルで根域を健やかに保ちます。',
    sec2Title: '6ステップ設計進化ログ',
    thStage: 'ステップ',
    thFocus: '設計収束ポイント',
    sec3Title: '研究文献ベースと引抜試験ステータス',
    statusNote: '生体力学引抜試験は現在実施中です。実測データが完了するまで、推測や仮の引抜数値は一切捏造・表示しません。',
    thTopic: '研究トピック',
    thRel: 'Bio Mesh 設計への意義',
    c1Title: '木質フィラー配合 PLA の親水性',
    c1Desc: '木質繊維の添加により水接触角が低下し、純ポリマーより優れた表面親水性と吸放湿バッファ機能が得られます。',
    c2Title: '気根の機械的インターロック機構',
    c2Desc: '根毛がミリ〜マイクロスケールの凹みに順応して物理的にかみ合った後、多糖類生体接着物質を分泌し強固に定着します。',
    c3Title: 'マルチスケール階層表面効果',
    c3Desc: 'マクロ孔隙とミクロ粗面の組み合わせにより、毛細管輸送と生物付着特性を同時に制御できます。',
    sec4Title: '単一素材標準仕様と展示リファレンス対照',
    thRole: '位置づけ',
    thDim: '寸法・素材仕様',
    monoTitle: 'Bio Mesh 単一素材標準コラム（製品本体）',
    monoDesc: '全高単一素材・サポートレス一体造形 · H 220 × Ø 110 mm · コラム全面に単一生体表面微細構造を適用。',
    refTitle: '3ゾーン複合素材展示モデル（コンセプト展示）',
    refDesc: '展示用の機能ゾーニング概念リファレンス（PA6-CF / PLA-CF / PLA-Wood · H 330 × Ø 90 mm）。',
  },
  ko: {
    sec1Title: '생체모방 기원: 자연 골격에서 단일 소재 입체 식생 기둥으로',
    thProto: '자연 원형',
    thMech: '구조 및 미기후 메커니즘',
    p01Title: '초야 선인장 목질 다공 골격',
    p01Desc: '중공 망상 관다발 원통 격자가 경량 굽힘 강성과 360° 전방위 통기를 동시에 제공해 착생 뿌리의 과습을 방지합니다.',
    p02Title: '양서류 개구리 피부 모세관 미세 홈',
    p02Desc: '다각형 미세 돌기를 둘러싼 연결 모세관 홈이 표면장력으로 수분을 가로 방향 확산시켜 균일한 보습막을 유지합니다.',
    p03Title: '박쥐란 군락 적층 진화 (Burns 2021/2025)',
    p03Desc: '거친 세로 균열 표면이 초기 뿌리털의 물리적 착생 공간을 제공하고, 입체 건습 순환으로 뿌리 통기를 유지합니다.',
    sec2Title: '6단계 디자인 진화 기록',
    thStage: '단계',
    thFocus: '설계 수렴 핵심',
    sec3Title: '연구 문헌 근거 및 인발 검증 현황',
    statusNote: '생체역학 인발 시험이 현재 진행 중입니다. 실측 데이터가 완료되기 전까지 임의의 추정 인발 수치를 절대 생성하거나 표시하지 않습니다.',
    thTopic: '연구 주제',
    thRel: 'Bio Mesh 설계 적용 의의',
    c1Title: '목재 충전 PLA의 친수성',
    c1Desc: '목재 섬유를 첨가하면 물 접촉각이 낮아져 일반 폴리머 대비 표면 친수성과 흡·방습 완충 성능이 향상됩니다.',
    c2Title: '기근의 기계적 맞물림 메커니즘',
    c2Desc: '뿌리털이 밀리·마이크로 단위 언더컷 홈에 순응해 물리적으로 맞물린 뒤, 다당류 생체 접착제를 분비해 견고히 고착됩니다.',
    c3Title: '다중 스케일 계층 표면 효과',
    c3Desc: '거시 공극과 미시 거칠기를 결합하면 모세관 수분 수송과 생물 부착 특성을 동시에 정밀 제어할 수 있습니다.',
    sec4Title: '단일 소재 표준 사양 및 전시 레퍼런스 비교',
    thRole: '포지션',
    thDim: '치수 및 소재 설명',
    monoTitle: 'Bio Mesh 단일 소재 표준 기둥 (제품 본체)',
    monoDesc: '전체 단일 소재 무서포트 일체 출력 · H 220 × Ø 110 mm · 기둥 전체에 단일 생체모방 표면 미세구조 적용.',
    refTitle: '3단 복합 소재 전시 예시 (콘셉트 레퍼런스)',
    refDesc: '전시용 기능 구획 콘셉트 레퍼런스(PA6-CF / PLA-CF / PLA-Wood · H 330 × Ø 90 mm).',
  },
};

function formatTimeClock(hours) {
  const h = Math.floor(((hours % 24) + 24) % 24);
  const m = Math.round((hours - Math.floor(hours)) * 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function qualitativeLevel(score, copy) {
  if (score >= 88) return copy.levelHigh;
  if (score >= 76) return copy.levelMed;
  return copy.levelLow;
}

function generateSpecimenId(plantId, texId, sceneId) {
  const p = (PLANTS_MANIFEST.findIndex((x) => x.id === plantId) + 1) || 1;
  const t = (BIOMIMETIC_TEXTURES.findIndex((x) => x.id === texId) + 1) || 1;
  const s = (SCENES_MANIFEST.findIndex((x) => x.id === sceneId) + 1) || 1;
  const num = String(p * 100 + t * 10 + s).padStart(3, '0');
  return `BM-2026-${num}`;
}

function renderSvgBarcode(seedText) {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars = [];
  let x = 0;
  for (let i = 0; i < 36; i++) {
    const bit = ((hash >>> (i % 24)) + i * 7) & 3;
    const w = bit === 0 ? 1.5 : bit === 1 ? 3 : 2;
    if (i % 2 === 0) {
      bars.push(`<rect x="${x}" y="0" width="${w}" height="24" fill="currentColor" />`);
    }
    x += w + 1.5;
  }
  return `<svg class="bm-barcode" viewBox="0 0 ${Math.ceil(x)} 24" preserveAspectRatio="none" aria-hidden="true">${bars.join('')}</svg>`;
}

export function initShowcaseApp(studioBridge) {
  const showcaseRoot = document.getElementById('showcase-app');
  const canvas = document.getElementById('showcase-canvas');
  if (!showcaseRoot || !canvas) return null;

  const params = new URLSearchParams(window.location.search);
  const initialMode =
    params.get('mode') === 'studio' || params.has('url') ? 'studio' : 'showcase';

  const parsePostFxParams = () => {
    const fxAll = params.get('fx_all');
    const out = {};
    const valid = ['high', 'low', 'off'];
    for (const k of ['ssao', 'bloom', 'dof', 'grain', 'vignette']) {
      if (fxAll && valid.includes(fxAll)) out[k] = fxAll;
      const v = params.get(`fx_${k}`);
      if (v && valid.includes(v)) out[k] = v;
    }
    return Object.keys(out).length ? out : null;
  };

  const parsedStep = Number(params.get('step'));
  const initialStep = Number.isInteger(parsedStep) && parsedStep >= 1 && parsedStep <= 4 ? parsedStep : 1;

  // Single-material column (`mono-ed`) is the default product unless URL explicitly overrides `model`
  const appState = {
    mode: initialMode,
    step: initialStep, // 1=PLANT, 2=SURFACE, 3=SCENE, 4=RECIPE
    plantId: params.get('plant') || 'platycerium',
    lightId: params.get('light') || 'bright',
    waterId: params.get('water') || 'weekly',
    sceneId: params.get('scene') || 'oak',
    modelId: params.get('model') || 'mono-ed',
    textureId: params.get('tex') || 'camphor',
    qualityMode: params.get('quality') || (window.innerWidth < 768 ? 'performance' : 'balanced'),
    debugProfiler: params.get('debug') === '1' || params.get('debug') === 'true',
    atmosphereEnabled: params.get('atmosphere') !== '0',
    postFx: parsePostFxParams(),
    timeHours: params.has('time') ? Math.max(0, Math.min(24, Number(params.get('time')) || 16.5)) : 16.5,
  };

  if (!PLANTS_MANIFEST.some((p) => p.id === appState.plantId)) appState.plantId = 'platycerium';
  if (!LIGHT_OPTIONS.some((l) => l.id === appState.lightId)) appState.lightId = 'bright';
  if (!WATER_HABIT_OPTIONS.some((w) => w.id === appState.waterId)) appState.waterId = 'weekly';
  if (!SCENES_MANIFEST.some((s) => s.id === appState.sceneId)) appState.sceneId = 'oak';
  if (!MODELS_MANIFEST.some((m) => m.id === appState.modelId)) appState.modelId = 'mono-ed';
  if (!BIOMIMETIC_TEXTURES.some((t) => t.id === appState.textureId)) appState.textureId = 'camphor';

  // UX #1: Align initial texture with active plant's ecological recommendation unless URL explicitly chose `tex`
  let userLockedTexture = params.has('tex');
  if (!userLockedTexture) {
    const initPlant = PLANTS_MANIFEST.find((p) => p.id === appState.plantId);
    if (initPlant?.recommendedTexture) {
      appState.textureId = initPlant.recommendedTexture;
    }
  }

  const curLangKey = () => {
    const g = getLang();
    return SUPPORTED_LANGS.includes(g) ? g : 'zh-TW';
  };
  const L = (obj) => (typeof obj === 'string' ? obj : obj?.[curLangKey()] || obj?.en || obj?.['zh-TW'] || '');
  const C = (key) => UI_COPY[curLangKey()]?.[key] || UI_COPY['zh-TW'][key] || key;

  function buildShareUrl() {
    const u = new URL(window.location.href.split('?')[0]);
    u.searchParams.set('lang', curLangKey());
    u.searchParams.set('plant', appState.plantId);
    u.searchParams.set('light', appState.lightId);
    u.searchParams.set('water', appState.waterId);
    u.searchParams.set('scene', appState.sceneId);
    u.searchParams.set('model', appState.modelId);
    u.searchParams.set('tex', appState.textureId);
    u.searchParams.set('time', appState.timeHours.toFixed(1));
    return u.toString();
  }

  function syncUrlSilently() {
    if (appState.mode !== 'showcase') return;
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete('mode');
      u.searchParams.set('plant', appState.plantId);
      u.searchParams.set('light', appState.lightId);
      u.searchParams.set('water', appState.waterId);
      u.searchParams.set('model', appState.modelId);
      u.searchParams.set('tex', appState.textureId);
      u.searchParams.set('scene', appState.sceneId);
      u.searchParams.set('time', appState.timeHours.toFixed(1));
      window.history.replaceState(null, '', `${u.pathname}?${u.searchParams.toString()}${u.hash}`);
    } catch { /* ignore file:// */ }
  }

  const calloutEl = document.getElementById('bm-surface-callout');
  let _lastCalloutX = -9999;
  let _lastCalloutY = -9999;
  let _lastCalloutVisible = null;
  let _lastHandoffRec = null;
  let _prevCameraStep = appState.step;
  let _urlSyncTimer = null;

  function syncUrlDebounced() {
    if (_urlSyncTimer) clearTimeout(_urlSyncTimer);
    _urlSyncTimer = setTimeout(() => {
      _urlSyncTimer = null;
      syncUrlSilently();
    }, 250);
  }

  const stage = new ShowcaseStage(canvas, {
    onLoadProgress: ({ active, pct, error }) => {
      const overlay = document.getElementById('bm-load-overlay');
      const bar = document.getElementById('bm-load-bar');
      const txt = document.getElementById('bm-load-label');
      if (!overlay) return;
      if (error) {
        overlay.classList.remove('hidden');
        if (txt) txt.textContent = `LOAD ERROR: ${error}`;
        setTimeout(() => overlay.classList.add('hidden'), 3600);
        return;
      }
      overlay.classList.toggle('hidden', !active);
      if (bar) bar.style.width = `${pct || 0}%`;
      if (txt) txt.textContent = `LOADING MESH ${pct || 0}%`;
    },
    onHotspotsUpdate: (pts) => {
      const layer = document.getElementById('bm-hotspots-layer');
      if (!layer) return;
      pts.forEach((pt) => {
        const el = layer.querySelector(`[data-hotspot-id="${pt.id}"]`);
        if (!el) return;
        el.style.display = pt.visible ? 'block' : 'none';
        el.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0)`;
      });
    },
    onSurfaceAnchor: (pt) => {
      if (!calloutEl || !pt || window.innerWidth < 1024) return;
      if (!pt.visible) {
        if (_lastCalloutVisible !== false) {
          calloutEl.style.opacity = '0';
          _lastCalloutVisible = false;
        }
        return;
      }
      if (_lastCalloutVisible !== true) {
        calloutEl.style.opacity = '1';
        _lastCalloutVisible = true;
      }
      // Keep callout cleanly clamped inside cached stage dimensions (zero per-frame DOM reads)
      const maxX = Math.max(80, (pt.stageW || 600) - 210);
      const maxY = Math.max(60, (pt.stageH || 400) - 64);
      const cx = Math.max(16, Math.min(maxX, pt.x));
      const cy = Math.max(56, Math.min(maxY, pt.y - 14));
      if (Math.abs(cx - _lastCalloutX) < 0.25 && Math.abs(cy - _lastCalloutY) < 0.25) return;
      _lastCalloutX = cx;
      _lastCalloutY = cy;
      calloutEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    },
    onWebGLError: (err) => {
      const fb = document.getElementById('bm-webgl-fallback');
      if (fb) fb.classList.toggle('hidden', !err);
    },
  }, {
    modelId: appState.modelId,
    plantId: appState.plantId,
    lightId: appState.lightId,
    textureId: appState.textureId,
    sceneId: appState.sceneId,
    qualityMode: appState.qualityMode,
    debugProfiler: appState.debugProfiler,
    atmosphereEnabled: appState.atmosphereEnabled,
    postFx: appState.postFx,
    cameraMode: appState.step === 2 ? 'surface' : 'hero',
    timeHours: appState.timeHours,
  });

  // Pause 3D loop immediately once the 3D stage canvas itself scrolls out of view or in Studio mode
  const stageViewportEl = document.getElementById('bm-stage-viewport') || document.getElementById('bm-hero-stage');
  let heroInViewport = true;
  if (stageViewportEl && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        heroInViewport = entries[0]?.isIntersecting ?? true;
        stage.setPaused(appState.mode !== 'showcase' || !heroInViewport);
      },
      { threshold: 0.02 }
    );
    io.observe(stageViewportEl);
  }

  // ── Mode Switching & Smart Showcase <-> Studio Sync ──────────────────────
  let studioDrawerUserToggled = false;
  let studioAutoSyncedOnce = false;
  let lastSyncedSignature = null;
  let studioUserModified = false;
  let studioPendingResync = false;
  const getShowcaseSig = () => `${appState.plantId}|${appState.modelId}|${appState.textureId}`;

  function syncResyncButtonUI() {
    const resyncBtn = document.getElementById('studio-handoff-resync');
    if (!resyncBtn) return;
    resyncBtn.textContent = C('handoffResyncBtn');
    resyncBtn.classList.toggle('hidden', !studioPendingResync);
  }
  function setAppMode(mode) {
    appState.mode = mode === 'studio' ? 'studio' : 'showcase';
    document.body.dataset.appMode = appState.mode;

    const showcaseTab = document.getElementById('nav-mode-showcase');
    const studioTab = document.getElementById('nav-mode-studio');
    const isShowcase = appState.mode === 'showcase';

    if (showcaseTab) {
      showcaseTab.classList.toggle('active', isShowcase);
      showcaseTab.setAttribute('aria-selected', String(isShowcase));
      showcaseTab.tabIndex = isShowcase ? 0 : -1;
    }
    if (studioTab) {
      studioTab.classList.toggle('active', !isShowcase);
      studioTab.setAttribute('aria-selected', String(!isShowcase));
      studioTab.tabIndex = !isShowcase ? 0 : -1;
    }

    stage.setPaused(!isShowcase || !heroInViewport);
    setViewerPaused(isShowcase);

    if (!isShowcase) {
      const studioMain = document.getElementById('studio-main');
      const sidebarToggle = document.getElementById('sidebar-toggle');
      if (studioMain && !studioDrawerUserToggled && window.innerWidth <= 860 && window.innerWidth >= 700) {
        studioMain.classList.add('sidebar-collapsed');
        sidebarToggle?.setAttribute('aria-expanded', 'false');
      }
      requestAnimationFrame(() => {
        forceViewerResize();
        window.dispatchEvent(new Event('resize'));
      });
    } else {
      requestAnimationFrame(() => stage.resize());
    }
  }

  // ── Signature 01 Surface Callout Sync ────────────────────────────────────
  function syncSurfaceCallout() {
    const tex = BIOMIMETIC_TEXTURES.find((t) => t.id === appState.textureId) || BIOMIMETIC_TEXTURES[0];
    const codeEl = document.getElementById('bm-callout-code');
    const nameEl = document.getElementById('bm-callout-name');
    if (codeEl) codeEl.textContent = TEX_CODES[tex.id] || tex.id.toUpperCase();
    if (nameEl) nameEl.textContent = L(tex.name);

    const idEl = document.getElementById('bm-hud-id');
    if (idEl) idEl.textContent = generateSpecimenId(appState.plantId, appState.textureId, appState.sceneId);
  }

  // ── Draw real magnified microstructure thumbnails onto Step 2 canvases ───
  function paintTextureThumbnails() {
    document.querySelectorAll('canvas[data-tex-thumb]').forEach((c) => {
      const texId = c.dataset.texThumb;
      const texSet = getBiomimeticTextureSet(texId);
      const ctx = c.getContext('2d');
      if (!ctx || !texSet?.heightCanvas) return;
      const W = c.width;
      const H = c.height;
      // Draw magnified center crop of real procedural heightmap with lab olive-lime contrast
      ctx.drawImage(texSet.heightCanvas, 96, 96, 192, 192, 0, 0, W, H);
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#C8DFB4';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    });
  }

  // ── Render Active Wizard Step (1: PLANT, 2: SURFACE, 3: SCENE, 4: RECIPE) ─
  function renderWizardStep() {
    const body = document.getElementById('bm-wizard-body');
    const counter = document.getElementById('bm-step-counter');
    const titleEl = document.getElementById('bm-step-title');
    const backBtn = document.getElementById('bm-btn-back');
    const nextBtn = document.getElementById('bm-btn-next');
    if (!body) return;

    const langKey = curLangKey();
    const copy = UI_COPY[langKey] || UI_COPY['zh-TW'];
    const stepStr = appState.step <= 3 ? `STEP 0${appState.step} / 03` : 'RECIPE // READY';
    if (counter) counter.textContent = stepStr;

    const headings = {
      1: C('step1Heading'),
      2: C('step2Heading'),
      3: C('step3Heading'),
      4: C('step4Heading'),
    };
    if (titleEl) titleEl.textContent = headings[appState.step];

    // Sync 3-segment progress bar
    document.querySelectorAll('[data-goto-step]').forEach((btn) => {
      const s = Number(btn.dataset.gotoStep);
      btn.classList.toggle('active', s === appState.step);
      btn.classList.toggle('completed', s < appState.step);
      btn.setAttribute('aria-selected', String(s === appState.step));
    });

    // Footer buttons
    if (backBtn) {
      backBtn.disabled = appState.step <= 1;
      backBtn.textContent = C('backBtn');
    }
    if (nextBtn) {
      if (appState.step === 1 || appState.step === 2) {
        nextBtn.textContent = C('nextBtn');
        nextBtn.className = 'bm-btn-primary';
      } else if (appState.step === 3) {
        nextBtn.textContent = C('finishBtn');
        nextBtn.className = 'bm-btn-primary';
      } else {
        nextBtn.textContent = C('resetBtn');
        nextBtn.className = 'bm-btn-outline';
      }
    }

    if (appState.step === 1) {
      body.innerHTML = `
        <div class="bm-plant-list" role="radiogroup" aria-label="${C('step1Heading')}">
          ${PLANTS_MANIFEST.map((p) => {
            const active = p.id === appState.plantId;
            return `
              <button type="button" class="bm-plant-card ${active ? 'active' : ''}" data-plant-id="${p.id}" role="radio" aria-checked="${active}">
                <div class="bm-card-top">
                  <span class="bm-mono-tag">${p.icon}</span>
                  <span class="bm-check-sq" aria-hidden="true"></span>
                </div>
                <strong class="bm-plant-name">${L(p.name)}</strong>
                <span class="bm-plant-latin">${p.latin}</span>
                <p class="bm-plant-trait">${L(p.summary)}</p>
              </button>
            `;
          }).join('')}
        </div>
      `;
    } else if (appState.step === 2) {
      const curPlant = PLANTS_MANIFEST.find((p) => p.id === appState.plantId) || PLANTS_MANIFEST[0];
      const recTexId = curPlant.recommendedTexture;
      const recTex = BIOMIMETIC_TEXTURES.find((t) => t.id === recTexId);
      const showApplyRec = recTex && appState.textureId !== recTexId;
      body.innerHTML = `
        <div class="bm-step-note-wrap">
          <p class="bm-step-note">${C('singleMatNote')}</p>
          ${
            showApplyRec
              ? `<button type="button" class="bm-apply-rec-btn" data-apply-rec-tex="${recTexId}">${C('applyRecTpl').replace('{name}', L(recTex.name))}</button>`
              : ''
          }
        </div>
        <div class="bm-surface-grid" role="radiogroup" aria-label="${C('step2Heading')}">
          ${BIOMIMETIC_TEXTURES.map((t) => {
            const active = t.id === appState.textureId;
            const isRec = t.id === recTexId;
            return `
              <button type="button" class="bm-surface-card ${active ? 'active' : ''}" data-tex-id="${t.id}" role="radio" aria-checked="${active}">
                <div class="bm-tex-thumb-wrap">
                  <canvas data-tex-thumb="${t.id}" width="160" height="100"></canvas>
                  ${isRec ? `<span class="bm-rec-badge">${C('recBadge')}</span>` : ''}
                  <span class="bm-check-sq" aria-hidden="true"></span>
                </div>
                <div class="bm-surface-meta">
                  <span class="bm-mono-tag">${TEX_CODES[t.id] || t.id.toUpperCase()}</span>
                  <strong>${L(t.name)}</strong>
                  <p>${L(t.subtitle)}</p>
                </div>
              </button>
            `;
          }).join('')}
        </div>
      `;
      paintTextureThumbnails();
    } else if (appState.step === 3) {
      const timePct = ((appState.timeHours / 24) * 100).toFixed(1);
      const liveRec = computeEcologicalRecommendation({
        plantId: appState.plantId,
        lightId: appState.lightId,
        waterId: appState.waterId,
        modelId: appState.modelId,
        textureId: appState.textureId,
      });
      const liveCareStr = C('careDaysTpl')
        .replace('{min}', liveRec.metrics.estDaysMin)
        .replace('{max}', liveRec.metrics.estDaysMax);
      const ventActive = !!stage.state.ventilation;
      body.innerHTML = `
        <div class="bm-scene-grid" role="radiogroup" aria-label="${C('step3Heading')}">
          ${SCENES_MANIFEST.map((s) => {
            const active = s.id === appState.sceneId;
            return `
              <button type="button" class="bm-scene-card ${active ? 'active' : ''}" data-scene-id="${s.id}" role="radio" aria-checked="${active}">
                <div class="bm-scene-top">
                  <span class="bm-mono-tag">${SCENE_CODES[s.id] || s.id.toUpperCase()}</span>
                  <span class="bm-check-sq" aria-hidden="true"></span>
                </div>
                <strong>${L(s.name)}</strong>
              </button>
            `;
          }).join('')}
        </div>

        <div class="bm-control-block">
          <div class="bm-control-head">
            <label for="bm-time-slider" class="bm-mono-tag">TIME // 00–24H</label>
            <span id="bm-time-display" class="bm-mono-val">${formatTimeClock(appState.timeHours)}</span>
          </div>
          <input type="range" id="bm-time-slider" class="bm-lime-slider" min="0" max="24" step="0.1" value="${appState.timeHours}" style="--pct:${timePct}%" aria-label="24-hour time of day" />
          <div class="bm-time-ticks">
            <button type="button" data-time-preset="6.5">06:30</button>
            <button type="button" data-time-preset="12.5">12:30</button>
            <button type="button" data-time-preset="17.5">17:30</button>
            <button type="button" data-time-preset="22.5">22:30</button>
          </div>
        </div>

        <div class="bm-control-block">
          <span class="bm-mono-tag">LIGHT</span>
          <div class="bm-seg-row" role="radiogroup" aria-label="Light environment">
            ${LIGHT_OPTIONS.map((l) => {
              const active = l.id === appState.lightId;
              return `<button type="button" class="bm-seg-btn ${active ? 'active' : ''}" data-light-id="${l.id}" role="radio" aria-checked="${active}">${L(LIGHT_SHORT[l.id] || l.name)}</button>`;
            }).join('')}
          </div>
        </div>

        <div class="bm-control-block">
          <div class="bm-control-head">
            <span class="bm-mono-tag">WATER</span>
            <span class="bm-water-live-note">${liveCareStr}</span>
          </div>
          <div class="bm-seg-row" role="radiogroup" aria-label="Watering rhythm">
            ${WATER_HABIT_OPTIONS.map((w) => {
              const active = w.id === appState.waterId;
              return `<button type="button" class="bm-seg-btn ${active ? 'active' : ''}" data-water-id="${w.id}" role="radio" aria-checked="${active}">${L(WATER_SHORT[w.id] || w.name)}</button>`;
            }).join('')}
          </div>
          <div class="bm-inline-sim-row">
            <button type="button" class="bm-inline-sim-btn" data-step-sim="water">
              <svg class="bm-hud-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>
              <span>${C('simWaterInline')}</span>
            </button>
            <button type="button" class="bm-inline-sim-btn ${ventActive ? 'active' : ''}" data-step-sim="airflow" aria-pressed="${ventActive}">
              <svg class="bm-hud-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/></svg>
              <span>${C('simVentInline')}</span>
            </button>
          </div>
        </div>
      `;
    } else {
      // Step 4: RECIPE — Laboratory Specimen Label Card (with 1-click row editing)
      const rec = computeEcologicalRecommendation({
        plantId: appState.plantId,
        lightId: appState.lightId,
        waterId: appState.waterId,
        modelId: appState.modelId,
        textureId: appState.textureId,
      });
      const specId = generateSpecimenId(appState.plantId, appState.textureId, appState.sceneId);
      const today = new Date().toISOString().slice(0, 10);
      const careStr = C('careDaysTpl')
        .replace('{min}', rec.metrics.estDaysMin)
        .replace('{max}', rec.metrics.estDaysMax);
      const editLabel = C('editRowBadge');

      body.innerHTML = `
        <div class="bm-recipe-card">
          <div class="bm-recipe-head">
            <span class="bm-mono-tag accent">${specId}</span>
            <span class="bm-mono-tag muted">${today}</span>
          </div>
          <div class="bm-recipe-table" role="list">
            <button type="button" class="bm-recipe-row bm-recipe-edit-row" data-edit-step="1" role="listitem">
              <span class="bm-mono-tag">PLANT</span>
              <span class="bm-recipe-val"><strong>${L(rec.plant.name)}</strong><span class="bm-latin-inline">${rec.plant.latin}</span></span>
              <span class="bm-recipe-edit-tag">${editLabel}</span>
            </button>
            <button type="button" class="bm-recipe-row bm-recipe-edit-row" data-edit-step="2" role="listitem">
              <span class="bm-mono-tag">SURFACE</span>
              <span class="bm-recipe-val"><strong>${L(rec.texture.name)}</strong><span class="bm-mono-tag muted">${TEX_CODES[rec.texture.id]}</span></span>
              <span class="bm-recipe-edit-tag">${editLabel}</span>
            </button>
            <button type="button" class="bm-recipe-row bm-recipe-edit-row" data-edit-step="3" role="listitem">
              <span class="bm-mono-tag">SCENE</span>
              <span class="bm-recipe-val">${L((SCENES_MANIFEST.find((s) => s.id === appState.sceneId) || SCENES_MANIFEST[0]).name)} · ${formatTimeClock(appState.timeHours)}</span>
              <span class="bm-recipe-edit-tag">${editLabel}</span>
            </button>
            <button type="button" class="bm-recipe-row bm-recipe-edit-row" data-edit-step="3" role="listitem">
              <span class="bm-mono-tag">CARE</span>
              <span class="bm-recipe-val">${careStr}</span>
              <span class="bm-recipe-edit-tag">${editLabel}</span>
            </button>
          </div>
          <div class="bm-recipe-barcode-row">
            ${renderSvgBarcode(specId + appState.plantId + appState.textureId)}
            <span class="bm-mono-tag muted">${copy.singleSpecimenBadge}</span>
          </div>
        </div>

        <div class="bm-recipe-actions">
          <button type="button" id="bm-handoff-studio-btn" class="bm-btn-primary bm-btn-full">${C('handoffBtn')}</button>
          <button type="button" id="bm-copy-share-url" class="bm-btn-outline bm-btn-full">${C('copyUrlBtn')}</button>
        </div>

        <div class="bm-honest-metrics">
          <div class="bm-metrics-head">
            <span>${copy.ecoProfileTitle}</span>
            <span class="bm-est-equal">${C('estLabel')}</span>
          </div>
          <div class="bm-metric-grid">
            <div class="bm-metric-cell">
              <span class="bm-mono-tag muted">${copy.metricAeration}</span>
              <strong>${qualitativeLevel(rec.metrics.aeration, copy)}</strong>
            </div>
            <div class="bm-metric-cell">
              <span class="bm-mono-tag muted">${copy.metricMoisture}</span>
              <strong>${qualitativeLevel(rec.metrics.moisture, copy)}</strong>
            </div>
            <div class="bm-metric-cell">
              <span class="bm-mono-tag muted">${copy.metricGrip}</span>
              <strong>${qualitativeLevel(rec.metrics.grip, copy)}</strong>
            </div>
          </div>
        </div>

        <button type="button" class="bm-inline-ledger-jump" data-scroll-ledger="1">
          <span>${C('scrollLedgerBtn')}</span>
          <svg class="bm-hud-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>
        </button>
      `;
    }

    syncSurfaceCallout();
    syncUrlSilently();
    if (_prevCameraStep !== appState.step) {
      _prevCameraStep = appState.step;
      stage.setCameraFocusMode(appState.step === 2 ? 'surface' : 'hero');
    }
  }

  // ── Below-the-Fold Research Ledger (Monospace + 1px Hairline Tables) ─────
  function renderResearchLedger() {
    const ld = LEDGER_COPY[curLangKey()] || LEDGER_COPY['zh-TW'];
    const container = document.getElementById('bm-scrolly-chapters');
    if (!container) return;

    const ideationRows = IDEATION_SLOTS.map(
      (slot) => `
      <tr>
        <td class="bm-td-code">${slot.step}</td>
        <td class="bm-td-title">${L(slot.title)}</td>
        <td class="bm-td-desc">${L(slot.desc)}</td>
      </tr>`
    ).join('');

    container.innerHTML = `
      <section class="bm-ledger-section" id="bm-sec-origin">
        <div class="bm-ledger-head">
          <span class="bm-mono-tag accent">01 // BIOMIMETIC ORIGINS</span>
          <h2>${ld.sec1Title}</h2>
        </div>
        <table class="bm-ledger-table">
          <thead>
            <tr>
              <th>REF</th>
              <th>${ld.thProto}</th>
              <th>${ld.thMech}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="bm-td-code">P-01</td>
              <td class="bm-td-title">${ld.p01Title}</td>
              <td class="bm-td-desc">${ld.p01Desc}</td>
            </tr>
            <tr>
              <td class="bm-td-code">P-02</td>
              <td class="bm-td-title">${ld.p02Title}</td>
              <td class="bm-td-desc">${ld.p02Desc}</td>
            </tr>
            <tr>
              <td class="bm-td-code">P-03</td>
              <td class="bm-td-title">${ld.p03Title}</td>
              <td class="bm-td-desc">${ld.p03Desc}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="bm-ledger-section" id="bm-sec-ideation">
        <div class="bm-ledger-head">
          <span class="bm-mono-tag accent">02 // IDEATION LOG</span>
          <h2>${ld.sec2Title}</h2>
        </div>
        <table class="bm-ledger-table">
          <thead>
            <tr>
              <th>STEP</th>
              <th>${ld.thStage}</th>
              <th>${ld.thFocus}</th>
            </tr>
          </thead>
          <tbody>${ideationRows}</tbody>
        </table>
      </section>

      <section class="bm-ledger-section" id="bm-sec-research">
        <div class="bm-ledger-head">
          <span class="bm-mono-tag accent">03 // NSTC RESEARCH & VALIDATION</span>
          <h2>${ld.sec3Title}</h2>
        </div>
        <div class="bm-notice-bar">
          <span class="bm-mono-tag accent">STATUS // IN PROGRESS</span>
          <p>${ld.statusNote}</p>
        </div>
        <table class="bm-ledger-table">
          <thead>
            <tr>
              <th>CITE</th>
              <th>${ld.thTopic}</th>
              <th>${ld.thRel}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="bm-td-code">Kariž 2018</td>
              <td class="bm-td-title">${ld.c1Title}</td>
              <td class="bm-td-desc">${ld.c1Desc}</td>
            </tr>
            <tr>
              <td class="bm-td-code">Tay 2021</td>
              <td class="bm-td-title">${ld.c2Title}</td>
              <td class="bm-td-desc">${ld.c2Desc}</td>
            </tr>
            <tr>
              <td class="bm-td-code">Barthlott 2017</td>
              <td class="bm-td-title">${ld.c3Title}</td>
              <td class="bm-td-desc">${ld.c3Desc}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="bm-ledger-section" id="bm-sec-editions">
        <div class="bm-ledger-head">
          <span class="bm-mono-tag accent">04 // SPECIMEN SPECIFICATIONS</span>
          <h2>${ld.sec4Title}</h2>
        </div>
        <table class="bm-ledger-table">
          <thead>
            <tr>
              <th>EDITION</th>
              <th>${ld.thRole}</th>
              <th>${ld.thDim}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="bm-td-code">MONO</td>
              <td class="bm-td-title">${ld.monoTitle}</td>
              <td class="bm-td-desc">${ld.monoDesc}</td>
            </tr>
            <tr>
              <td class="bm-td-code">REF</td>
              <td class="bm-td-title">${ld.refTitle}</td>
              <td class="bm-td-desc">${ld.refDesc}</td>
            </tr>
          </tbody>
        </table>
      </section>
    `;
  }

  // ── Seamless Studio Handoff ──────────────────────────────────────────────
  function renderStudioHandoffBanner(rec) {
    const banner = document.getElementById('studio-handoff-banner');
    const items = document.getElementById('studio-handoff-items');
    const backBtn = document.getElementById('studio-handoff-back');
    if (!banner || !items) return;
    const copy = UI_COPY[curLangKey()] || UI_COPY['zh-TW'];
    const ampStr = `${(rec.texture.studioAmplitude ?? 0.85).toFixed(2)} mm`;
    items.innerHTML = `
      <span class="sh-chip"><strong>${copy.handoffSource}</strong>Bio Mesh / ${L(rec.plant.name)}</span>
      <span class="sh-chip"><strong>${copy.handoffSurface}</strong>${L(rec.texture.name)}</span>
      <span class="sh-chip"><strong>${copy.handoffHeight}</strong>${ampStr}</span>
    `;
    if (backBtn) backBtn.textContent = copy.handoffBack;
    _lastHandoffRec = rec;
    banner.classList.remove('hidden');
  }

  async function triggerStudioHandoff() {
    const rec = computeEcologicalRecommendation({
      plantId: appState.plantId,
      lightId: appState.lightId,
      waterId: appState.waterId,
      modelId: appState.modelId,
      textureId: appState.textureId,
    });

    let stlFile = null;
    try {
      stlFile = stage.exportSubstrateAsSTLFile();
    } catch (e) {
      console.warn('Could not serialize substrate for Studio handoff:', e);
    }

    studioAutoSyncedOnce = true;
    lastSyncedSignature = getShowcaseSig();
    studioPendingResync = false;
    renderStudioHandoffBanner(rec);
    syncResyncButtonUI();
    setAppMode('studio');
    if (studioBridge?.handoff) {
      await studioBridge.handoff({
        file: stlFile,
        presetName: rec.texture.studioPresetName,
        fallbackPresetName: rec.texture.fallbackPresetName,
        amplitude: rec.texture.studioAmplitude,
        scaleMm: rec.texture.studioScaleMm,
        mappingMode: 5, // Option 2 Minimal: seamless Triplanar (avoids cylindrical seam gizmo)
      });
    }
    // Reset user-modified flag AFTER programmatic handoff events settle
    studioUserModified = false;
  }

  function renderStaticCopy() {
    document.querySelectorAll('[data-bm-copy]').forEach((el) => {
      const k = el.dataset.bmCopy;
      if (k) el.textContent = C(k);
    });
    const cur = curLangKey();
    document.title = C('pageTitle');
    const curBadge = document.getElementById('bm-lang-current');
    if (curBadge) curBadge.textContent = LANG_BADGE_SHORT[cur] || '繁中';
    document.querySelectorAll('[data-bm-lang]').forEach((btn) => {
      const active = btn.dataset.bmLang === cur;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const hotspotsLayer = document.getElementById('bm-hotspots-layer');
    if (hotspotsLayer) {
      hotspotsLayer.innerHTML = Object.entries(HOTSPOT_DEFS)
        .map(([id, copy]) => {
          const [title, desc] = copy[curLangKey()] || copy['zh-TW'];
          return `
            <div class="bm-hotspot" data-hotspot-id="${id}">
              <span class="bm-hotspot-dot"></span>
              <div class="bm-hotspot-card">
                <strong>${title}</strong>
                <p>${desc}</p>
              </div>
            </div>`;
        })
        .join('');
    }
    renderWizardStep();
    renderResearchLedger();
    const banner = document.getElementById('studio-handoff-banner');
    if (_lastHandoffRec && banner && !banner.classList.contains('hidden')) {
      renderStudioHandoffBanner(_lastHandoffRec);
    }
    syncResyncButtonUI();
  }

  function wireEvents() {
    ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach((evt) => {
      window.addEventListener(evt, () => stage.noteUserInteraction(), { passive: true });
    });

    // Mode tabs + keyboard ARIA tablist navigation
    const modeTabs = [
      document.getElementById('nav-mode-showcase'),
      document.getElementById('nav-mode-studio'),
    ].filter(Boolean);
    const openStudioMode = () => {
      const sigChanged = lastSyncedSignature && getShowcaseSig() !== lastSyncedSignature;
      if (!studioAutoSyncedOnce && !params.has('url')) {
        triggerStudioHandoff();
      } else if (sigChanged && !studioUserModified) {
        // UX #3: Showcase config changed and user has no unsaved Studio edits -> auto-sync!
        triggerStudioHandoff();
      } else {
        if (sigChanged && studioUserModified) {
          studioPendingResync = true;
          document.getElementById('studio-handoff-banner')?.classList.remove('hidden');
          syncResyncButtonUI();
        }
        setAppMode('studio');
      }
    };
    document.getElementById('nav-mode-showcase')?.addEventListener('click', () => setAppMode('showcase'));
    document.getElementById('nav-mode-studio')?.addEventListener('click', openStudioMode);
    document.getElementById('studio-handoff-resync')?.addEventListener('click', () => {
      triggerStudioHandoff();
    });
    const markStudioEdited = (e) => {
      if (e.isTrusted && appState.mode === 'studio') {
        studioUserModified = true;
      }
    };
    document.getElementById('stl-file-input')?.addEventListener('change', () => {
      studioAutoSyncedOnce = true;
      studioUserModified = true;
    });
    document.getElementById('texture-file-input')?.addEventListener('change', () => {
      studioUserModified = true;
    });
    document.getElementById('preset-grid')?.addEventListener('click', markStudioEdited);
    document.getElementById('gallery-grid')?.addEventListener('click', markStudioEdited);
    document.getElementById('amplitude')?.addEventListener('input', markStudioEdited);
    document.getElementById('scale-u')?.addEventListener('input', markStudioEdited);

    // Studio Option 2 Minimal: 3-level Print Export Quality presets mapped onto refine-length + max-triangles
    const PRINT_QUALITY_PRESETS = {
      draft: { refine: 1.4, maxTris: 350000 },
      standard: { refine: 0.75, maxTris: 850000 },
      fine: { refine: 0.4, maxTris: 2000000 },
    };
    const qualitySeg = document.getElementById('studio-quality-seg');
    qualitySeg?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-print-quality]');
      if (!btn) return;
      const key = btn.dataset.printQuality;
      const p = PRINT_QUALITY_PRESETS[key];
      if (!p) return;
      qualitySeg.querySelectorAll('[data-print-quality]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      const refSlider = document.getElementById('refine-length');
      const refVal = document.getElementById('refine-length-val');
      const triSlider = document.getElementById('max-triangles');
      if (refSlider) {
        refSlider.value = String(p.refine);
        refSlider.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (refVal) refVal.value = String(p.refine);
      if (triSlider) {
        triSlider.value = String(p.maxTris);
        triSlider.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    modeTabs.forEach((tab, idx) => {
      tab.addEventListener('keydown', (e) => {
        if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) {
          e.preventDefault();
          const nextIdx =
            e.key === 'Home' ? 0 :
            e.key === 'End' ? modeTabs.length - 1 :
            (idx + (e.key === 'ArrowRight' ? 1 : -1) + modeTabs.length) % modeTabs.length;
          modeTabs[nextIdx].focus();
          if (modeTabs[nextIdx].id === 'nav-mode-studio') {
            openStudioMode();
          } else {
            setAppMode('showcase');
          }
        }
      });
    });

    // Adaptive 4-Language Switcher (ZH-TW / EN / JA / KO) — inline on Desktop/Tablet, dropdown on Mobile
    const langSwitcher = document.getElementById('bm-lang-switcher');
    const langTrigger = document.getElementById('bm-lang-trigger');
    const closeLangMenu = () => {
      langSwitcher?.classList.remove('open');
      langTrigger?.setAttribute('aria-expanded', 'false');
    };
    langTrigger?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !langSwitcher?.classList.contains('open');
      langSwitcher?.classList.toggle('open', !!willOpen);
      langTrigger.setAttribute('aria-expanded', String(!!willOpen));
    });
    document.querySelectorAll('[data-bm-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLang = btn.dataset.bmLang;
        closeLangMenu();
        if (nextLang) setLang(nextLang);
      });
    });
    document.addEventListener('click', (e) => {
      if (langSwitcher?.classList.contains('open') && !e.target.closest('#bm-lang-switcher')) {
        closeLangMenu();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && langSwitcher?.classList.contains('open')) {
        closeLangMenu();
        langTrigger?.focus();
      }
    });

    // Studio banner & Studio collapsible Masking section
    document.getElementById('studio-handoff-back')?.addEventListener('click', () => setAppMode('showcase'));
    document.getElementById('studio-handoff-dismiss')?.addEventListener('click', () => {
      document.getElementById('studio-handoff-banner')?.classList.add('hidden');
      requestAnimationFrame(() => forceViewerResize());
    });
    document.getElementById('sidebar-toggle')?.addEventListener('click', () => {
      studioDrawerUserToggled = true;
    });
    const maskingToggle = document.getElementById('masking-toggle');
    const maskingSection = document.getElementById('masking-section');
    const toggleMasking = () => {
      if (!maskingSection || !maskingToggle) return;
      const collapsed = maskingSection.classList.toggle('collapsed');
      maskingToggle.setAttribute('aria-expanded', String(!collapsed));
    };
    maskingToggle?.addEventListener('click', toggleMasking);
    maskingToggle?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleMasking();
      }
    });

    // Wizard step navigation (BACK / NEXT / progress bar) — scroll hero cleanly back into view on mobile/tablet
    const scrollHeroTopOnNarrow = () => {
      if (window.innerWidth < 1024 && window.scrollY > 40) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    document.getElementById('bm-btn-back')?.addEventListener('click', () => {
      if (appState.step > 1) {
        appState.step--;
        renderWizardStep();
        scrollHeroTopOnNarrow();
      }
    });
    document.getElementById('bm-btn-next')?.addEventListener('click', () => {
      if (appState.step < 4) {
        appState.step++;
      } else {
        appState.step = 1;
      }
      renderWizardStep();
      scrollHeroTopOnNarrow();
    });
    document.querySelectorAll('[data-goto-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.step = Number(btn.dataset.gotoStep) || 1;
        renderWizardStep();
        scrollHeroTopOnNarrow();
      });
    });

    // UX #4: Smooth-scroll anchor to below-the-fold Research Ledger
    const scrollToResearchLedger = () => {
      document.getElementById('bm-scrolly-chapters')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    document.getElementById('bm-scroll-ledger-btn')?.addEventListener('click', scrollToResearchLedger);

    // Corner 3D Simulation & Utility buttons
    const runWaterSim = () => {
      stage.triggerWatering();
      soundEngine.playWaterSequence();
    };
    const ventBtn = document.getElementById('bm-vent-sim-btn');
    const toggleVentSim = () => {
      const next = !stage.state.ventilation;
      stage.setVentilation(next);
      ventBtn?.classList.toggle('active', next);
      ventBtn?.setAttribute('aria-pressed', String(next));
      const inlineVent = document.querySelector('[data-step-sim="airflow"]');
      if (inlineVent) {
        inlineVent.classList.toggle('active', next);
        inlineVent.setAttribute('aria-pressed', String(next));
      }
    };
    document.getElementById('bm-water-sim-btn')?.addEventListener('click', runWaterSim);
    ventBtn?.addEventListener('click', toggleVentSim);
    document.getElementById('bm-snapshot-btn')?.addEventListener('click', () => {
      const url = stage.captureSnapshotDataURL();
      if (!url) return;
      const a = document.createElement('a');
      a.href = url;
      a.download = `BioMesh-${appState.plantId}-${appState.textureId}.png`;
      a.click();
    });

    // Collapsible ADV menu (Hotspots, Scale Prop, Cutaway, Explode, Quality)
    const advToggle = document.getElementById('bm-adv-toggle');
    const advMenu = document.getElementById('bm-adv-menu');
    const closeAdv = () => {
      advMenu?.classList.add('hidden');
      advToggle?.setAttribute('aria-expanded', 'false');
    };
    advToggle?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = advMenu?.classList.contains('hidden');
      advMenu?.classList.toggle('hidden', !willOpen);
      advToggle.setAttribute('aria-expanded', String(!!willOpen));
    });
    document.addEventListener('click', (e) => {
      if (
        advMenu &&
        !advMenu.classList.contains('hidden') &&
        !e.target.closest('#bm-adv-menu') &&
        !e.target.closest('#bm-adv-toggle')
      ) {
        closeAdv();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && advMenu && !advMenu.classList.contains('hidden')) {
        closeAdv();
        advToggle?.focus();
      }
    });

    const hotspotsBtn = document.getElementById('bm-hotspots-btn');
    hotspotsBtn?.addEventListener('click', () => {
      const next = !stage.state.showHotspots;
      stage.setHotspotsVisible(next);
      hotspotsBtn.classList.toggle('active', next);
      hotspotsBtn.setAttribute('aria-checked', String(next));
      document.getElementById('bm-hotspots-layer')?.classList.toggle('hidden', !next);
    });

    const scaleBtn = document.getElementById('bm-scale-prop-btn');
    scaleBtn?.addEventListener('click', () => {
      const next = !stage.state.showScaleProp;
      stage.setScalePropVisible(next);
      scaleBtn.classList.toggle('active', next);
      scaleBtn.setAttribute('aria-checked', String(next));
    });

    document.getElementById('bm-cutaway-slider')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      const max = Number(e.target.max) || 92;
      e.target.style.setProperty('--pct', `${(val / max) * 100}%`);
      stage.setCutaway(val / 100, 'y');
    });
    document.getElementById('bm-explode-slider')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      const max = Number(e.target.max) || 100;
      e.target.style.setProperty('--pct', `${(val / max) * 100}%`);
      stage.setExplode(val / 100);
    });

    const syncFxButtons = () => {
      const fx = stage.getPostFxSettings();
      document.querySelectorAll('[data-fx-key][data-fx-level]').forEach((btn) => {
        const active = fx[btn.dataset.fxKey] === btn.dataset.fxLevel;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    };

    const syncQualityButtons = () => {
      const cur = stage.getQualityMode();
      document.querySelectorAll('[data-quality-mode]').forEach((btn) => {
        const isActive = btn.dataset.qualityMode === cur;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });
      syncFxButtons();
    };
    document.querySelectorAll('[data-quality-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.qualityMode = stage.setQualityMode(btn.dataset.qualityMode);
        syncQualityButtons();
      });
    });
    document.querySelectorAll('[data-fx-key][data-fx-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stage.setPostFxLevel(btn.dataset.fxKey, btn.dataset.fxLevel);
        syncFxButtons();
      });
    });
    syncQualityButtons();

    // Delegated wizard clicks & inputs (preserves keyboard focus across re-renders)
    const wizardBody = document.getElementById('bm-wizard-body');
    const restoreFocus = (selector) => {
      if (!selector) return;
      const el = wizardBody?.querySelector(selector);
      el?.focus({ preventScroll: true });
    };
    wizardBody?.addEventListener('click', async (e) => {
      const plantBtn = e.target.closest('[data-plant-id]');
      if (plantBtn) {
        appState.plantId = plantBtn.dataset.plantId;
        stage.setPlant(appState.plantId);
        // UX #1: Auto-align texture to plant's ecological recommendation until user manually locks a texture
        if (!userLockedTexture) {
          const pickedPlant = PLANTS_MANIFEST.find((p) => p.id === appState.plantId);
          if (pickedPlant?.recommendedTexture && pickedPlant.recommendedTexture !== appState.textureId) {
            appState.textureId = pickedPlant.recommendedTexture;
            stage.setBiomimeticTexture(appState.textureId);
          }
        }
        renderWizardStep();
        restoreFocus(`[data-plant-id="${appState.plantId}"]`);
        return;
      }

      const applyRecBtn = e.target.closest('[data-apply-rec-tex]');
      if (applyRecBtn) {
        appState.textureId = applyRecBtn.dataset.applyRecTex;
        userLockedTexture = false;
        stage.setBiomimeticTexture(appState.textureId);
        renderWizardStep();
        restoreFocus(`[data-tex-id="${appState.textureId}"]`);
        return;
      }

      const texBtn = e.target.closest('[data-tex-id]');
      if (texBtn) {
        appState.textureId = texBtn.dataset.texId;
        userLockedTexture = true;
        stage.setBiomimeticTexture(appState.textureId);
        renderWizardStep();
        restoreFocus(`[data-tex-id="${appState.textureId}"]`);
        return;
      }

      const stepSimBtn = e.target.closest('[data-step-sim]');
      if (stepSimBtn) {
        if (stepSimBtn.dataset.stepSim === 'water') {
          runWaterSim();
        } else if (stepSimBtn.dataset.stepSim === 'airflow') {
          toggleVentSim();
        }
        return;
      }

      const editStepBtn = e.target.closest('[data-edit-step]');
      if (editStepBtn) {
        appState.step = Number(editStepBtn.dataset.editStep) || 1;
        renderWizardStep();
        scrollHeroTopOnNarrow();
        return;
      }

      if (e.target.closest('[data-scroll-ledger]')) {
        scrollToResearchLedger();
        return;
      }

      const sceneBtn = e.target.closest('[data-scene-id]');
      if (sceneBtn) {
        appState.sceneId = sceneBtn.dataset.sceneId;
        // STEP 9.3 bug fix: never overwrite user's chosen timeHours when switching scenes!
        stage.setSceneEnvironment(appState.sceneId, false);
        renderWizardStep();
        restoreFocus(`[data-scene-id="${appState.sceneId}"]`);
        return;
      }

      const lightBtn = e.target.closest('[data-light-id]');
      if (lightBtn) {
        appState.lightId = lightBtn.dataset.lightId;
        stage.setLightProfile(appState.lightId);
        renderWizardStep();
        restoreFocus(`[data-light-id="${appState.lightId}"]`);
        return;
      }

      const waterBtn = e.target.closest('[data-water-id]');
      if (waterBtn) {
        appState.waterId = waterBtn.dataset.waterId;
        renderWizardStep();
        restoreFocus(`[data-water-id="${appState.waterId}"]`);
        return;
      }

      const timePreset = e.target.closest('[data-time-preset]');
      if (timePreset) {
        const presetVal = timePreset.dataset.timePreset;
        appState.timeHours = Number(presetVal);
        stage.setTimeOfDay(appState.timeHours, true);
        renderWizardStep();
        restoreFocus(`[data-time-preset="${presetVal}"]`);
        return;
      }

      if (e.target.closest('#bm-handoff-studio-btn')) {
        triggerStudioHandoff();
        return;
      }

      const copyBtn = e.target.closest('#bm-copy-share-url');
      if (copyBtn) {
        const url = buildShareUrl();
        try {
          await navigator.clipboard.writeText(url);
          copyBtn.textContent = C('copiedBtn');
          setTimeout(() => { copyBtn.textContent = C('copyUrlBtn'); }, 1800);
        } catch {
          window.prompt('Copy URL:', url);
        }
      }
    });

    wizardBody?.addEventListener('input', (e) => {
      if (e.target.id === 'bm-time-slider') {
        const val = Number(e.target.value);
        appState.timeHours = val;
        e.target.style.setProperty('--pct', `${((val / 24) * 100).toFixed(1)}%`);
        const disp = document.getElementById('bm-time-display');
        if (disp) disp.textContent = formatTimeClock(val);
        stage.setTimeOfDay(val);
        syncUrlDebounced();
      }
    });

    onLangChange(() => renderStaticCopy());
  }

  renderStaticCopy();
  wireEvents();
  setAppMode(appState.mode);

  return { stage, setAppMode };
}
