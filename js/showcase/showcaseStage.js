/*
 * Copyright (c) 2026 Bio Mesh × BumpMesh Rebuild Contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Showcase 3D Tabletop Micro-Ecology Interactive Stage
 * ----------------------------------------------------
 * Lightweight 60fps PBR + Normal/Bump Shader stage featuring:
 *  - Plant-to-Substrate live pairing (4 procedural 3D companion epiphytes)
 *  - 4 architectural tabletop spatial scenes (Oak / Concrete / Walnut / Museum)
 *  - 24h Circadian Shadow Play + Phosphorescent Nightlight Concept Preview
 *  - Watering percolation droplets, sphagnum moss wetting, & tray ripples
 *  - Bottom Lattice Chimney Convection (#48D1CC) airflow streamlines
 *  - Cross-Section Cutaway (Clipping Plane) + 3D Floating Hotspots + Exploded View
 *  - Surface Macro Loupe raycasting + Physical Scale Reference Prop + 45s Attract Mode
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  ENVIRONMENT_OVERRIDES,
  MODELS_MANIFEST,
  SCENES_MANIFEST,
} from '../data/assetsManifest.js';
import {
  getBiomimeticTextureSet,
  getStonewareTrayMaps,
  getContactShadowTexture,
  getCornerAOTexture,
  getLampHaloTexture,
  createDynamicSkyCanvas,
  buildProceduralBioMesh,
  buildScaleReferenceProp,
} from './proceduralAssets.js';
import {
  loadShowcaseModel,
  disposeObject3D,
  exportGroupToBinarySTLFile,
  resolvePublicUrl,
} from './showcaseModelLoader.js';
import { QualityController } from './rendering/QualityController.js';
import { RenderProfiler } from './rendering/RenderProfiler.js';
import { PostProcessingManager } from './rendering/PostProcessingManager.js';
import { EnvironmentManager } from './lighting/EnvironmentManager.js';
import { ShadowController } from './lighting/ShadowController.js';
import { DaylightController } from './lighting/DaylightController.js';
import { MaterialManager } from './materials/MaterialManager.js';
import { InteriorEnhancer } from './environment/InteriorEnhancer.js';
import { RoomShell, SHELL_DIMS } from './environment/RoomShell.js';
import { ScaleProps } from './environment/ScaleProps.js';
import { FloorLamp } from './environment/FloorLamp.js';
import { AtmosphereSystem } from './environment/AtmosphereSystem.js';

const _plantGltfLoader = new GLTFLoader();
const _plantGlbCache = new Map();
const PLANT_GLB_MAP = {
  platycerium: 'models/plants/platycerium.glb',
  orchid: 'models/plants/orchid.glb',
  tillandsia: 'models/plants/tillandsia.glb',
  moss: 'models/plants/moss_turtles.glb',
};

const CAMERA_PRESETS = {
  // STEP 9.1–9.3: Hero default — specimen + plant fills ~57% of viewport height (FOV 40°),
  // framing the desk right edge dropping to the floor AND the right-back standing FloorLamp shade & stem!
  hero: {
    pos: new THREE.Vector3(-135, 165, 622),
    target: new THREE.Vector3(68, 134, -40),
  },
  // STEP 9.1: STEP 02 Surface macro push-in — fissures, tubercles & pores clearly legible
  surface: {
    pos: new THREE.Vector3(118, 134, 278),
    target: new THREE.Vector3(6, 128, 12),
  },
};

function createWaterDropletTexture() {
  const N = 64;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(N * 0.44, N * 0.42, 2, N * 0.5, N * 0.54, N * 0.44);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
  g.addColorStop(0.32, 'rgba(210, 244, 255, 0.92)');
  g.addColorStop(0.72, 'rgba(130, 218, 242, 0.62)');
  g.addColorStop(1.0, 'rgba(130, 218, 242, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createWaterMistTexture() {
  const N = 64;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(N * 0.5, N * 0.5, 2, N * 0.5, N * 0.5, N * 0.48);
  g.addColorStop(0.0, 'rgba(232, 247, 255, 0.55)');
  g.addColorStop(0.45, 'rgba(208, 236, 250, 0.24)');
  g.addColorStop(1.0, 'rgba(200, 232, 248, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * §10 Wet Desk Sheen Puddle Reflection Maps (organic damp splash ring + foreground beads)
 */
function createWetDeskPuddleMaps() {
  const N = 256;
  const aCan = document.createElement('canvas');
  aCan.width = aCan.height = N;
  const aCtx = aCan.getContext('2d');
  aCtx.fillStyle = '#000000';
  aCtx.fillRect(0, 0, N, N);

  const cx = N * 0.5;
  const cy = N * 0.5;
  for (let k = 0; k < 18; k++) {
    const ang = (k / 18) * Math.PI * 2;
    const dist = 56 + ((k * 37) % 24);
    const rx = cx + Math.cos(ang) * dist;
    const ry = cy + Math.sin(ang) * dist + 8;
    const rad = 22 + ((k * 19) % 18);
    const g = aCtx.createRadialGradient(rx, ry, rad * 0.12, rx, ry, rad);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.85)');
    g.addColorStop(0.6, 'rgba(220, 220, 220, 0.45)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    aCtx.fillStyle = g;
    aCtx.beginPath();
    aCtx.arc(rx, ry, rad, 0, Math.PI * 2);
    aCtx.fill();
  }
  for (let i = 0; i < 42; i++) {
    const h1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    const h2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
    const u1 = h1 - Math.floor(h1);
    const u2 = h2 - Math.floor(h2);
    const ang = u1 * Math.PI * 2;
    const dist = 48 + u2 * 68;
    const bx = cx + Math.cos(ang) * dist;
    const by = cy + Math.sin(ang) * dist + 10;
    const br = 2.5 + ((i * 13) % 6);
    const g = aCtx.createRadialGradient(bx, by, 0.5, bx, by, br);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
    g.addColorStop(0.75, 'rgba(235, 235, 235, 0.65)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    aCtx.fillStyle = g;
    aCtx.beginPath();
    aCtx.arc(bx, by, br, 0, Math.PI * 2);
    aCtx.fill();
  }

  const img = aCtx.getImageData(0, 0, N, N).data;
  const nCan = document.createElement('canvas');
  nCan.width = nCan.height = N;
  const nCtx = nCan.getContext('2d');
  const nImg = nCtx.createImageData(N, N);
  const nd = nImg.data;
  const samp = (x, y) => img[(Math.max(0, Math.min(N - 1, y)) * N + Math.max(0, Math.min(N - 1, x))) * 4] / 255;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const gx = (samp(x + 1, y) - samp(x - 1, y)) * 1.6;
      const gy = (samp(x, y + 1) - samp(x, y - 1)) * 1.6;
      let nx = -gx;
      let ny = -gy;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * N + x) * 4;
      nd[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      nd[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      nd[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      nd[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const alphaMap = new THREE.CanvasTexture(aCan);
  alphaMap.colorSpace = THREE.NoColorSpace;
  const normalMap = new THREE.CanvasTexture(nCan);
  normalMap.colorSpace = THREE.NoColorSpace;
  return { alphaMap, normalMap };
}

export class ShowcaseStage {
  constructor(canvas, callbacks = {}, initialState = {}) {
    this.canvas = canvas;
    this.cb = callbacks; // { onModelStats, onLoadProgress, onHotspotsUpdate, onAttractChange, onWebGLError }

    this.prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    this.isMobile = window.innerWidth < 768;

    this.paused = false;
    this.disposed = false;
    this._rafId = null;
    this._clock = new THREE.Clock();
    this._lastAttractTimeSync = 0;

    // Active state (initialized directly from URL query to avoid double initial model load)
    this.state = {
      modelId: initialState.modelId || 'mono-ed',
      plantId: initialState.plantId || 'platycerium',
      lightId: initialState.lightId || 'bright',
      textureId: initialState.textureId || 'camphor',
      sceneId: initialState.sceneId || 'oak',
      qualityMode: initialState.qualityMode || (this.isMobile ? 'performance' : 'balanced'),
      debugProfiler: !!initialState.debugProfiler,
      atmosphereEnabled: initialState.atmosphereEnabled ?? true,
      postFx: initialState.postFx || null,
      timeHours: Number.isFinite(initialState.timeHours) ? initialState.timeHours : 16.5,
      phosphorGlow: false,
      ventilation: false,
      cutaway: 0,       // 0 = uncut, 0.01..0.95 = active cut
      cutAxis: 'y',     // 'y' (top-down) or 'x' (left-right)
      explode: 0,       // 0..1
      showHotspots: false,
      showScaleProp: false,
      preserve3mfColors: true,
      attractEnabled: true,
      attractActive: false,
      cameraMode: initialState.cameraMode || 'hero',
      breathingEnabled: true,
    };

    // Smooth camera focus transition state (STEP 9.1 hero <-> STEP 02 surface close-up)
    this._camTweenActive = false;
    this._camTweenGoalPos = CAMERA_PRESETS.hero.pos.clone();
    this._camTweenGoalTarget = CAMERA_PRESETS.hero.target.clone();
    this._breathPrevAz = 0;
    this._breathPrevEl = 0;
    this._yAxis = new THREE.Vector3(0, 1, 0);
    this._tmpCamOff = new THREE.Vector3();

    // Dynamic simulation variables
    this._wetness = 0;
    this._prevAppliedWetness = 0;
    this._wateringTimer = 0;
    this._targetExplode = 0;
    this._currentExplode = 0;
    this._lastInteractionTime = performance.now();
    this._attractPhase = 0.35;
    this._loadToken = 0;
    this._plantToken = 0;
    this._customDroppedFile = null;

    // Clipping plane for Architectural Cutaway
    this.clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 500);
    this._activeClipPlanes = [];

    this.substrateGroup = null;
    this.substrateSizeMm = { x: 90, y: 330, z: 90 };
    this.plantGroup = null;
    this.scalePropGroup = null;
    this. standaloneTrayGroup = null;

    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();

    this._initWebGL();
  }

  _initWebGL() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: !this.isMobile,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      console.error('[ShowcaseStage] WebGL init failed:', err);
      this.cb.onWebGLError?.(err);
      return;
    }

    this.qualityController = new QualityController({
      renderer: this.renderer,
      isMobile: this.isMobile,
      initialMode: this.state.qualityMode,
      onChange: (mode, preset) => {
        this.state.qualityMode = mode;
        this.shadowController?.applyPreset(preset);
        this.materialManager?.applyQualityPreset(preset);
        this.interiorEnhancer?.applyQualityPreset(preset);
        this.postProcessing?.applyQualityPreset(preset);
        this.setTimeOfDay(this.state.timeHours);
        this.resize();
      },
    });
    this.state.qualityMode = this.qualityController.getMode();
    this.qualityController.apply();

    this.profiler = new RenderProfiler({
      renderer: this.renderer,
      container: this.canvas.parentElement,
      enabled: this.state.debugProfiler,
      getQualityMode: () => this.qualityController.getMode(),
    });

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.localClippingEnabled = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Manual per-frame info reset so RenderProfiler captures true total Draw Calls & Triangles across EffectComposer passes
    this.renderer.info.autoReset = false;

    // WebGL context lost / restored graceful recovery (stored refs for clean dispose!)
    this._onContextLost = (e) => {
      e.preventDefault();
      this.setPaused(true);
      this.cb.onWebGLError?.(new Error('WebGL context lost'));
    };
    this._onContextRestored = () => {
      this.setPaused(false);
      this.cb.onWebGLError?.(null);
    };
    this.canvas.addEventListener('webglcontextlost', this._onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#232522');

    // STEP 9.1 Spec Camera: FOV 40°, specimen + plant fills 55–65% of viewport height
    this.camera = new THREE.PerspectiveCamera(40, 16 / 10, 10, 14000);
    const startPreset = CAMERA_PRESETS[this.state.cameraMode] || CAMERA_PRESETS.hero;
    this.camera.position.copy(startPreset.pos);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.target.copy(startPreset.target);
    this.controls.minDistance = 220;
    this.controls.maxDistance = 2600;
    // Constrained orbit (§8): horizontal ±60°, vertical ±20° so camera never leaves shell
    this.controls.minPolarAngle = 1.15;
    this.controls.maxPolarAngle = 1.85;
    this.controls.minAzimuthAngle = -1.05;
    this.controls.maxAzimuthAngle = 1.05;

    // Any user camera control immediately exits Attract Mode
    this.controls.addEventListener('start', () => this.noteUserInteraction());

    this.materialManager = new MaterialManager({
      isMobile: this.isMobile,
      maxAnisotropy: Math.min(
        this.qualityController.getPreset().anisotropy ?? 4,
        this.renderer.capabilities.getMaxAnisotropy?.() || 4
      ),
    });
    this.interiorEnhancer = new InteriorEnhancer();

    this.envManager = new EnvironmentManager({
      renderer: this.renderer,
      scene: this.scene,
      hdriUrl: ENVIRONMENT_OVERRIDES.hdriUrl,
    });
    this._buildEnvironment();
    this._buildLighting();
    this.atmosphere = new AtmosphereSystem({
      scene: this.scene,
      isMobile: this.isMobile,
      prefersReducedMotion: this.prefersReducedMotion,
    });
    this.atmosphere.setEnabled(this.state.atmosphereEnabled);
    this.shadowController = new ShadowController({
      renderer: this.renderer,
      sunLight: this.sunLight,
    });
    this.qualityController.attachLights({ sunLight: this.sunLight });
    this.shadowController.applyPreset(this.qualityController.getPreset());
    this.daylightController = new DaylightController({
      renderer: this.renderer,
      scene: this.scene,
      environmentManager: this.envManager,
      shadowController: this.shadowController,
      lights: {
        sunLight: this.sunLight,
        hemiLight: this.hemiLight,
        bounceLight: this.bounceLight,
        specimenSpotLight: this.specimenSpotLight,
        interiorNightSpot: this.interiorNightSpot,
        rimLight: this.rimLight,
        growSpotLight: this.growSpotLight,
        growHaloSprite: this.growHaloSprite,
      },
      skyCanvas: this._skyCanvas,
      prefersReducedMotion: this.prefersReducedMotion,
    });
    this._buildWaterSimulation();
    this._buildConvectionSimulation();
    this._buildBaseLimeParticles();

    this.postProcessing = new PostProcessingManager({
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      isMobile: this.isMobile,
      prefersReducedMotion: this.prefersReducedMotion,
      initialPreset: this.qualityController.getPreset(),
      initialSettings: this.state.postFx || null,
    });
    this._lastMobileDegradeMs = 0;

    // ResizeObserver keeps viewport razor-sharp at any desktop/mobile split
    this._onWindowResize = () => this.resize();
    this._resizeObserver = new ResizeObserver(this._onWindowResize);
    this._resizeObserver.observe(this.canvas);
    if (this.canvas.parentElement) {
      this._resizeObserver.observe(this.canvas.parentElement);
    }
    window.addEventListener('resize', this._onWindowResize);
    this.resize();

    // Initial scene setup
    this.setSceneEnvironment(this.state.sceneId, false);
    this.setTimeOfDay(this.state.timeHours);
    this.setModel(this.state.modelId);

    this._startLoop();
  }

  _buildEnvironment() {
    this.envGroup = new THREE.Group();
    this.nordicRoomGroup = null;
    this.nordicMats = {};
    this._skyCanvas = createDynamicSkyCanvas();

    // STEP 1–4: Architectural Room Shell (600×500×320 cm, cross-mullion window, contact AO, full PBR maps)
    const maxAniso = this.renderer?.capabilities?.getMaxAnisotropy?.() || 4;
    this.roomShell = new RoomShell({
      skyTexture: this._skyCanvas.texture,
      isMobile: this.isMobile,
      maxAnisotropy: maxAniso,
      initialSceneId: this.state.sceneId,
    });
    this.envGroup.add(this.roomShell.group);

    // STEP 5: Calibrated Scale Reference Props (120×60×3 cm desk + legs, 3 books, ceramic mug,
    // 50×70 cm framed botanical line-art print, window-sill silhouette plant, metal watering can)
    this.scaleProps = new ScaleProps({
      roomShell: this.roomShell,
      maxAnisotropy: maxAniso,
    });
    this.envGroup.add(this.scaleProps.group);

    // STEP 9.3: Realistic Standing Floor Lamp (H=152 cm, Ø28 cm metal base, Ø2 cm stem, linen shade + warm night light)
    this.floorLamp = new FloorLamp({
      isMobile: this.isMobile,
      maxAnisotropy: maxAniso,
    });
    this.envGroup.add(this.floorLamp.group);

    this.roomShell.setPlinthVisible(false);
    this.scaleProps.applySceneMode(this.state.sceneId);

    this._heroContactInner = this.roomShell.specimenContactInner;
    this._heroContactOuter = this.roomShell.specimenContactOuter;

    // Keep fallback references pointed to shell materials for backward compatibility
    this.deskMat = this.roomShell.plinthMat;
    this.wallMat = this.roomShell.wallMat;

    // Artisanal Glazed Charcoal Stoneware Drainage Tray (only shown for standalone raw scans)
    this.standaloneTrayGroup = new THREE.Group();
    const trayMaps = getStonewareTrayMaps();
    const trayPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(66, 0),
      new THREE.Vector2(72, 2.2),
      new THREE.Vector2(75.5, 11.5),
      new THREE.Vector2(74.8, 14.5),
      new THREE.Vector2(71.5, 15.2),
      new THREE.Vector2(69.0, 13.8),
      new THREE.Vector2(66.5, 5.2),
      new THREE.Vector2(0, 4.5),
    ];
    const dish = new THREE.Mesh(
      new THREE.LatheGeometry(trayPts, 56),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#FFFFFF'),
        map: trayMaps.map,
        roughnessMap: trayMaps.roughnessMap,
        roughness: 0.62,
        metalness: 0.0,
      })
    );
    dish.castShadow = true;
    dish.receiveShadow = true;
    this.standaloneTrayGroup.add(dish);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(73.2, 1.15, 12, 56).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#3B3E3D'),
        emissive: new THREE.Color('#B4FF39'),
        emissiveIntensity: 0,
        roughness: 0.44,
        metalness: 0.12,
      })
    );
    rim.position.y = 14.8;
    rim.userData.isPhosphorAccent = true;
    this.standaloneTrayGroup.add(rim);
    this.standaloneTrayGroup.visible = false;
    this.envGroup.add(this.standaloneTrayGroup);

    this.scene.add(this.envGroup);
  }

  _buildContactAOAndSeams() {
    const contactTex = getContactShadowTexture();
    const cornerTex = getCornerAOTexture();

    const addContactDisc = (x, z, radius, opacity = 0.72, y = 0.45) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          map: contactTex,
          transparent: true,
          opacity,
          depthWrite: false,
        })
      );
      m.position.set(x, y, z);
      m.renderOrder = 2;
      this.envGroup.add(m);
      return m;
    };

    // Dual-layer contact shadow directly under Bio Mesh / Stoneware Tray (tight dark rim + wide soft bounce)
    this._heroContactInner = addContactDisc(0, 0, 86, 0.82, 0.65);
    this._heroContactOuter = addContactDisc(0, 0, 142, 0.34, 0.50);

    // Contact AO under repositioned Table Lamp (-440, -55)
    addContactDisc(-440, -55, 68, 0.76, 0.58);
    addContactDisc(-440, -55, 112, 0.28, 0.45);

    // Contact AO under Brushed Brass Plant Mister (+268, -92)
    addContactDisc(268, -92, 48, 0.68, 0.56);
    // Contact AO under Cork Coaster (+215, +118) & Design Book (+340, +105)
    addContactDisc(215, 118, 56, 0.56, 0.52);
    const bookAO = addContactDisc(340, 105, 102, 0.42, 0.48);
    bookAO.scale.set(0.95, 1.24, 1);
    bookAO.rotation.y = 0.14;

    // Contact AO under new Blender Scandinavian desktop props (amber carafe, sketchbook, shears, river pebbles)
    addContactDisc(-238, -172, 54, 0.52, 0.50);
    const sketchAO = addContactDisc(-248, 165, 106, 0.36, 0.48);
    sketchAO.scale.set(0.86, 1.15, 1);
    sketchAO.rotation.y = -0.26;
    addContactDisc(-128, 142, 46, 0.32, 0.48);
    addContactDisc(-130, -64, 42, 0.42, 0.48);

    // Subtle architectural Corner AO strips (back wall–desk seam & left–back wall vertical corner)
    const wallSeam = new THREE.Mesh(
      new THREE.PlaneGeometry(1800, 96),
      new THREE.MeshBasicMaterial({ map: cornerTex, transparent: true, opacity: 0.48, depthWrite: false })
    );
    wallSeam.position.set(0, 48, -356);
    this.envGroup.add(wallSeam);

    const deskBackSeam = new THREE.Mesh(
      new THREE.PlaneGeometry(1560, 88).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: cornerTex, transparent: true, opacity: 0.42, depthWrite: false })
    );
    deskBackSeam.position.set(0, 0.72, -316);
    this.envGroup.add(deskBackSeam);

    // Upright vertical corner AO strip running down the left wall / back wall intersection
    const leftCorner = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 1500),
      new THREE.MeshBasicMaterial({ map: cornerTex, transparent: true, opacity: 0.42, depthWrite: false })
    );
    leftCorner.position.set(-860, 220, -355);
    this.envGroup.add(leftCorner);
  }

  _buildLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xdce6f0, 0x4f5255, 0.48);
    this.scene.add(this.hemiLight);

    // 1. Main Window DirectionalLight (casts cross-mullion window shadows onto floor & back wall)
    this.sunLight = new THREE.DirectionalLight(0xffe3c0, 3.1);
    this.sunLight.position.set(-3800, 2150, 920);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // 2. Subtle window-bounce directional fill (very low so high-contrast shadows stay crisp)
    this.bounceLight = new THREE.DirectionalLight(0xfff4e4, 0.18);
    this.bounceLight.position.set(600, 420, 950);
    this.bounceLight.castShadow = false;
    this.scene.add(this.bounceLight);

    // 3. STEP 2 & 9.1 Front Specimen Fill SpotLight (illuminates front plant foliage cleanly in all scenes/hours)
    this.specimenSpotLight = new THREE.SpotLight(0xf8fbf6, 260, 2400, Math.PI * 0.28, 0.82, 1);
    this.specimenSpotLight.position.set(240, 420, 680);
    this.specimenSpotLight.target.position.set(0, 135, 22);
    this.specimenSpotLight.castShadow = false;
    this.scene.add(this.specimenSpotLight);
    this.scene.add(this.specimenSpotLight.target);

    // 4. Interior Warm Gallery SpotLight (takes over smoothly at dusk/night & museum spotlight mode)
    this.interiorNightSpot = new THREE.SpotLight(0xffd4a0, 0, 3400, Math.PI * 0.28, 0.72, 1);
    this.interiorNightSpot.position.set(160, 1650, 360);
    this.interiorNightSpot.target.position.set(0, 40, 0);
    this.interiorNightSpot.castShadow = false;
    this.scene.add(this.interiorNightSpot);
    this.scene.add(this.interiorNightSpot.target);

    // 5. Cool architectural rim counter-light to separate specimen silhouette from concrete wall
    this.rimLight = new THREE.DirectionalLight(0xcfe2f2, 0.28);
    this.rimLight.position.set(700, 620, -680);
    this.scene.add(this.rimLight);

    // 6. Low-LUX Phosphorescent Nightlight Point Light
    this.phosphorLight = new THREE.PointLight(0xb4ff39, 0, 260, 1);
    this.phosphorLight.position.set(0, 44, 24);
    this.scene.add(this.phosphorLight);

    // 7. Dedicated Full-Spectrum Horticultural Grow Light (active when lightId === 'growlight')
    this.growSpotLight = new THREE.SpotLight(0xffe0f2, 0, 1250, Math.PI * 0.28, 0.72, 1);
    this.growSpotLight.position.set(18, 560, 72);
    this.growSpotLight.target.position.set(0, 150, 0);
    this.scene.add(this.growSpotLight);
    this.scene.add(this.growSpotLight.target);

    const growHaloMat = new THREE.SpriteMaterial({
      map: getLampHaloTexture(),
      color: new THREE.Color('#F5B8E4'),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.growHaloSprite = new THREE.Sprite(growHaloMat);
    this.growHaloSprite.position.set(18, 495, 58);
    this.growHaloSprite.scale.set(240, 120, 1);
    this.scene.add(this.growHaloSprite);
  }

  _buildWaterSimulation() {
    this.waterGroup = new THREE.Group();
    this.waterGroup.visible = false;

    const dropletTex = createWaterDropletTexture();
    const mistTex = createWaterMistTexture();
    this._waterSimTextures = [dropletTex, mistTex];

    // 1. Crisp glossy falling & trickling water droplets landing on Platycerium fronds & outer column
    const count = this.isMobile ? 84 : 148;
    this._waterDrops = [];
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const frontBias = i % 5 !== 0;
      const ang = frontBias
        ? (-0.18 + Math.random() * 1.36) * Math.PI
        : Math.random() * Math.PI * 2;
      const rad = frontBias ? 42 + Math.random() * 54 : 54 + Math.random() * 18;
      this._waterDrops.push({
        ang,
        rad,
        y: 245 + Math.random() * 145,
        speed: 125 + Math.random() * 110,
        trickle: i % 3 !== 0,
      });
    }
    const dropGeo = new THREE.BufferGeometry();
    dropGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dropMat = new THREE.PointsMaterial({
      map: dropletTex,
      color: new THREE.Color('#E8F9FF'),
      size: 11.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.94,
      alphaTest: 0.04,
      depthWrite: false,
    });
    this._waterPoints = new THREE.Points(dropGeo, dropMat);
    this._waterPoints.renderOrder = 8;
    this.waterGroup.add(this._waterPoints);

    // 2. Fine atomized overhead water mist plume wrapping the plant crown (§9.5)
    const mistCount = this.isMobile ? 28 : 52;
    this._waterMist = [];
    const mPos = new Float32Array(mistCount * 3);
    for (let i = 0; i < mistCount; i++) {
      const ang = (-0.25 + Math.random() * 1.5) * Math.PI;
      this._waterMist.push({
        ang,
        rad: 24 + Math.random() * 68,
        y: 135 + Math.random() * 195,
        speed: 22 + Math.random() * 30,
        drift: (Math.random() - 0.5) * 14,
      });
    }
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    const mistMat = new THREE.PointsMaterial({
      map: mistTex,
      color: new THREE.Color('#E6F5FF'),
      size: 46,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this._waterMistPoints = new THREE.Points(mistGeo, mistMat);
    this._waterMistPoints.renderOrder = 7;
    this.waterGroup.add(this._waterMistPoints);

    // 3. Concentric ripples inside the bottom Drainage Tray
    this._ripples = [];
    for (let r = 0; r < 4; r++) {
      const ringGeo = new THREE.RingGeometry(8, 10.6, 36).rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#86F4F0'),
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 14.8;
      this._ripples.push({ mesh: ring, phase: r * 0.25 });
      this.waterGroup.add(ring);
    }

    this.scene.add(this.waterGroup);

    // 4. §10 Wet Desk Sheen Reflection Puddle (clear dark-wet glossy water film catching window reflections)
    const puddleMaps = createWetDeskPuddleMaps();
    this._waterSimTextures.push(puddleMaps.alphaMap, puddleMaps.normalMap);
    const puddleMat = new THREE.MeshPhysicalMaterial({
      name: 'WetDeskSheenPuddleMat',
      color: new THREE.Color('#3C464C'),
      roughness: 0.04,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 3.4,
      alphaMap: puddleMaps.alphaMap,
      normalMap: puddleMaps.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this._wetDeskPuddle = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 340).rotateX(-Math.PI / 2),
      puddleMat
    );
    this._wetDeskPuddle.name = 'WetDeskSheenReflection';
    this._wetDeskPuddle.position.set(0, 0.9, 14);
    this._wetDeskPuddle.renderOrder = 3;
    this._wetDeskPuddle.visible = false;
    this.scene.add(this._wetDeskPuddle);
  }

  _buildConvectionSimulation() {
    this.airflowGroup = new THREE.Group();
    this.airflowGroup.visible = false;

    const dropletTex = this._waterSimTextures?.[0] || createWaterDropletTexture();
    this._upAxis = new THREE.Vector3(0, 1, 0);
    this._airTmpTan = new THREE.Vector3();

    // 1. 6 visible external 3D helical streamtubes (radius 1.9 mm, sweeping OUTSIDE the r=55 mm column!)
    this._airCurves = [];
    this._airStreamMeshes = [];
    this._airArrows = [];

    const tubeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#58E8D4'),
      transparent: true,
      opacity: 0.60,
      depthWrite: false,
    });
    const arrowGeo = new THREE.ConeGeometry(5.6, 17, 10);
    const arrowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#A8FFF0'),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });

    for (let s = 0; s < 6; s++) {
      const baseAng = (s / 6) * Math.PI * 2 + 0.25;
      const pts = [];
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        const y = 10 + t * 295;
        let rProfile;
        if (t < 0.18) {
          rProfile = 98 - (t / 0.18) * 28;
        } else if (t < 0.76) {
          rProfile = 69 + Math.sin((t - 0.18) * Math.PI * 2.2) * 5;
        } else {
          const et = (t - 0.76) / 0.24;
          rProfile = 69 - et * 14 + et * et * 52;
        }
        const ang = baseAng + t * Math.PI * 1.65;
        pts.push(new THREE.Vector3(Math.cos(ang) * rProfile, y, Math.sin(ang) * rProfile));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      this._airCurves.push(curve);

      const tubeGeo = new THREE.TubeGeometry(curve, 44, 1.9, 6, false);
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.renderOrder = 9;
      this._airStreamMeshes.push(tube);
      this.airflowGroup.add(tube);

      // 3 animated upward directional arrow cones per streamline (18 total)
      for (let a = 0; a < 3; a++) {
        const arrow = new THREE.Mesh(arrowGeo, arrowMat);
        arrow.renderOrder = 10;
        this.airflowGroup.add(arrow);
        this._airArrows.push({
          mesh: arrow,
          curve,
          t: (a / 3 + s * 0.09) % 1,
          speed: 0.22 + (s % 2) * 0.04,
        });
      }
    }

    // 2. Rising cyan-mint convection micro-particles wrapping outside the column
    const pCount = this.isMobile ? 48 : 84;
    this._airParticles = [];
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      this._airParticles.push({
        t: Math.random(),
        speed: 0.18 + Math.random() * 0.14,
        curveIdx: i % 6,
        radialOffset: (Math.random() - 0.5) * 18,
      });
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      map: dropletTex,
      color: new THREE.Color('#8CFFE8'),
      size: 7.2,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      alphaTest: 0.04,
      depthWrite: false,
    });
    this._airPoints = new THREE.Points(pGeo, pMat);
    this._airPoints.renderOrder = 9;
    this.airflowGroup.add(this._airPoints);

    // 3. §9.5 Razor-Sharp DOM-Projected Lab Callout Labels (zero DoF blur, crisp on desktop & 375px mobile)
    this._airLabelSpecs = [
      { main: 'INLET ↑', sub: 'DRY AIR', pos: new THREE.Vector3(106, 26, 48) },
      { main: 'UPFLOW ↑', sub: 'CHIMNEY', pos: new THREE.Vector3(-106, 148, 34) },
      { main: 'EXHAUST ↑', sub: 'MOIST AIR', pos: new THREE.Vector3(78, 252, 16) },
    ];
    this._airLabelProj = new THREE.Vector3();
    this._airLabelLayer = null;
    this._airLabelEls = [];
    const host = this.canvas?.parentElement;
    if (host) {
      const layer = document.createElement('div');
      layer.className = 'bm-airflow-labels hidden';
      layer.setAttribute('aria-hidden', 'true');
      this._airLabelEls = this._airLabelSpecs.map((spec) => {
        const el = document.createElement('div');
        el.className = 'bm-airflow-tag';
        el.innerHTML = `<strong>${spec.main}</strong><span>${spec.sub}</span>`;
        layer.appendChild(el);
        return el;
      });
      host.appendChild(layer);
      this._airLabelLayer = layer;
    }

    this.scene.add(this.airflowGroup);
  }

  /**
   * Signature Visual-effect detail: low-density acid-lime (#B4FF39) pixel
   * disintegration particles gently drifting upward around the column base.
   */
  _buildBaseLimeParticles() {
    const count = this.isMobile ? 28 : 44;
    this._baseParticles = [];
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const rad = 48 + Math.random() * 44;
      const t = Math.random();
      this._baseParticles.push({
        ang,
        rad,
        t,
        speed: 0.08 + Math.random() * 0.09,
        jitter: (Math.random() - 0.5) * 0.4,
      });
      pos[i * 3] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = 6 + t * 72;
      pos[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: new THREE.Color('#CDDAB8'),
      size: 3.4,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this._baseLimePoints = new THREE.Points(geo, mat);
    this._baseLimePoints.name = 'BaseLimePixelParticles';
    this.scene.add(this._baseLimePoints);
  }

  noteUserInteraction() {
    this._lastInteractionTime = performance.now();
    this._camTweenActive = false;
    this._breathPrevAz = 0;
    this._breathPrevEl = 0;
    if (this.state.attractActive) {
      this.state.attractActive = false;
      this.cb.onAttractChange?.(false);
    }
  }

  /**
   * STEP 9.1 — Switch between hero 58% framing (`hero`) and STEP 02 macro texture close-up (`surface`).
   */
  setCameraFocusMode(mode = 'hero', instant = false) {
    const key = CAMERA_PRESETS[mode] ? mode : 'hero';
    this.state.cameraMode = key;
    const preset = CAMERA_PRESETS[key];
    this._camTweenGoalPos.copy(preset.pos);
    this._camTweenGoalTarget.copy(preset.target);

    if (instant || this.prefersReducedMotion || !this.camera || !this.controls) {
      this._camTweenActive = false;
      this.camera?.position.copy(preset.pos);
      this.controls?.target.copy(preset.target);
      this.controls?.update();
      return;
    }
    this._camTweenActive = true;
  }

  setBreathingEnabled(enabled) {
    this.state.breathingEnabled = !!enabled;
  }

  resize() {
    if (!this.renderer || !this.canvas) return;
    const cRect = this.canvas.getBoundingClientRect();
    const pRect = this.canvas.parentElement?.getBoundingClientRect();
    const w = Math.max(1, Math.floor(cRect.width > 2 ? cRect.width : (pRect?.width || 0)));
    const h = Math.max(1, Math.floor(cRect.height > 2 ? cRect.height : (pRect?.height || 0)));
    if (w <= 2 || h <= 2) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.postProcessing?.resize(w, h, this.renderer.getPixelRatio());
  }

  setQualityMode(mode) {
    if (!this.qualityController) return this.state.qualityMode;
    this.qualityController.setMode(mode);
    return this.qualityController.getMode();
  }

  getQualityMode() {
    return this.qualityController ? this.qualityController.getMode() : this.state.qualityMode;
  }

  getPostFxSettings() {
    return this.postProcessing?.getSettings?.() || {};
  }

  setPostFxLevel(key, level) {
    return this.postProcessing?.setEffectLevel?.(key, level) || {};
  }

  setProfilerEnabled(enabled) {
    this.state.debugProfiler = !!enabled;
    this.profiler?.setEnabled(this.state.debugProfiler);
  }

  getProfilerSnapshot() {
    return this.profiler ? this.profiler.getSnapshot() : null;
  }

  setPaused(paused) {
    const next = !!paused;
    if (this.paused === next) return;
    this.paused = next;
    if (this.paused) {
      if (this._rafId) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
    } else if (!this.disposed) {
      this.resize();
      this._clock.getDelta();
      this._startLoop();
    }
  }

  /**
   * Load either a procedural Bio Mesh edition or a real scanned/printed `.3mf` / `.stl` model,
   * or a user-dropped local `File`!
   */
  async setModel(modelIdOrFile) {
    const token = ++this._loadToken;

    if (modelIdOrFile instanceof File) {
      this._customDroppedFile = modelIdOrFile;
      this.state.modelId = 'custom-drop';
    } else {
      this._customDroppedFile = null;
      this.state.modelId = modelIdOrFile;
    }

    const manifestEntry = MODELS_MANIFEST.find((m) => m.id === this.state.modelId) || MODELS_MANIFEST[0];

    try {
      let newGroup;
      let stats;

      if (this._customDroppedFile) {
        this.cb.onLoadProgress?.({ active: true, pct: 10, label: `讀取本機模型 ${this._customDroppedFile.name}…` });
        const loaded = await loadShowcaseModel(this._customDroppedFile, {
          groundY: 14,
          preserveEmbeddedColors: this.state.preserve3mfColors,
          defaultTintHex: '#8B5A2B',
          onProgress: (p, stage) => {
            if (token !== this._loadToken) return;
            this.cb.onLoadProgress?.({ active: true, pct: Math.round(p * 100), label: stage });
          },
        });
        if (token !== this._loadToken) {
          disposeObject3D(loaded.group);
          return;
        }
        newGroup = loaded.group;
        this.standaloneTrayGroup.visible = true;
        stats = {
          name: loaded.fileName,
          format: loaded.format,
          fileSizeMB: loaded.fileSizeMB,
          triangles: loaded.triangles,
          partCount: loaded.partCount,
          sizeMm: loaded.sizeMm,
          embeddedColors: loaded.embeddedColors,
          unitNote: loaded.detectedUnitNote,
          isRealScan: true,
        };
      } else if (manifestEntry.type === 'file') {
        this.cb.onLoadProgress?.({ active: true, pct: 5, label: manifestEntry.url });
        const loaded = await loadShowcaseModel(manifestEntry.url, {
          expectedMB: manifestEntry.fileSizeMB,
          upAxis: manifestEntry.upAxis || 'z',
          groundY: 14,
          preserveEmbeddedColors: this.state.preserve3mfColors ? manifestEntry.preserveEmbeddedColors : false,
          defaultTintHex: manifestEntry.defaultTintHex || '#8B5A2B',
          onProgress: (p, stage) => {
            if (token !== this._loadToken) return;
            this.cb.onLoadProgress?.({ active: true, pct: Math.round(p * 100), label: stage });
          },
        });
        if (token !== this._loadToken) {
          disposeObject3D(loaded.group);
          return;
        }
        newGroup = loaded.group;
        this.standaloneTrayGroup.visible = true;
        stats = {
          id: manifestEntry.id,
          name: manifestEntry.url.split('/').pop(),
          format: loaded.format,
          fileSizeMB: loaded.fileSizeMB,
          triangles: loaded.triangles,
          partCount: loaded.partCount,
          sizeMm: loaded.sizeMm,
          embeddedColors: loaded.embeddedColors,
          unitNote: loaded.detectedUnitNote,
          isRealScan: true,
        };
      } else {
        // Instant 60fps Procedural Bio Mesh Edition
        const built = buildProceduralBioMesh(manifestEntry.proceduralKind, this.state.textureId);
        newGroup = built.group;
        this.standaloneTrayGroup.visible = false;
        stats = {
          id: manifestEntry.id,
          name: manifestEntry.proceduralKind === 'mono-material' ? 'BioMesh-Mono.proc' : 'BioMesh-Multi.proc',
          format: 'PROCEDURAL PBR',
          fileSizeMB: 0,
          triangles: built.triangles,
          partCount: newGroup.children.length,
          sizeMm: built.sizeMm,
          embeddedColors: ['#2D3033', '#556B2F', '#8B5A2B'],
          unitNote: 'mm (1:1)',
          isRealScan: false,
        };
      }

      // Dispose previous heavy substrate group cleanly (0 VRAM leak!)
      if (this.substrateGroup) {
        this.scene.remove(this.substrateGroup);
        disposeObject3D(this.substrateGroup);
      }

      this.substrateGroup = newGroup;
      this.substrateSizeMm = stats.sizeMm;
      this.scene.add(this.substrateGroup);

      // Apply current biomimetic normal map, clipping plane, wetness & camera framing
      this._applyBiomimeticSurfaceMaps();
      this._syncClippingPlanes();
      this.setPlant(this.state.plantId);
      this._reframeCameraSmooth(stats.sizeMm);

      this.cb.onLoadProgress?.({ active: false, pct: 100 });
      this.cb.onModelStats?.(stats);
    } catch (err) {
      if (token !== this._loadToken) return;
      console.error('[ShowcaseStage] Model load error:', err);
      this.cb.onLoadProgress?.({ active: false, pct: 0, error: err.message });
    }
  }

  _reframeCameraSmooth() {
    // Keep the fixed STEP 1 architectural camera (FOV 40°, ~260cm dist, 150cm height, -5° pitch) intact
    // so back wall, left window, floor, and specimen remain consistently framed across model changes.
  }

  setBiomimeticTexture(textureId) {
    this.state.textureId = textureId;
    this._applyBiomimeticSurfaceMaps();
  }

  setPreserve3mfColors(preserve) {
    this.state.preserve3mfColors = !!preserve;
    if (this._customDroppedFile) {
      this.setModel(this._customDroppedFile);
    } else if (this.state.modelId) {
      const m = MODELS_MANIFEST.find((x) => x.id === this.state.modelId);
      if (m?.type === 'file') this.setModel(this.state.modelId);
    }
  }

  _applyBiomimeticSurfaceMaps() {
    if (!this.substrateGroup) return;
    const texSet = getBiomimeticTextureSet(this.state.textureId);

    this.substrateGroup.traverse((child) => {
      if (!child.isMesh || !child.material || child.userData?.isPhosphorAccent || child.userData?.excludeFromStudioExport) {
        return;
      }
      // Compute planar/cylindrical box UVs if a loaded STL/3MF lacks UVs so normal maps render crisply!
      if (child.geometry && !child.geometry.attributes.uv) {
        const pos = child.geometry.attributes.position;
        const uvs = new Float32Array(pos.count * 2);
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          const u = Math.atan2(z, x) / (Math.PI * 2) + 0.5;
          const v = y / 95;
          uvs[i * 2] = u * 2.5;
          uvs[i * 2 + 1] = v;
        }
        child.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      }
      if (child.geometry && !child.geometry.attributes.uv1 && child.geometry.attributes.uv) {
        child.geometry.setAttribute('uv1', child.geometry.attributes.uv);
      }
      // Upgrade StandardMaterial -> MeshPhysicalMaterial once so column surface supports §10 subtle clearcoat sheen
      if (child.material.isMeshStandardMaterial && !child.material.isMeshPhysicalMaterial) {
        const oldMat = child.material;
        const phys = new THREE.MeshPhysicalMaterial({
          color: oldMat.color.clone(),
          vertexColors: oldMat.vertexColors,
          metalness: oldMat.metalness ?? 0.0,
          roughness: 1.0,
          clearcoat: 0.14,
          clearcoatRoughness: 0.44,
          clippingPlanes: oldMat.clippingPlanes,
          side: oldMat.side,
        });
        phys.userData = { ...oldMat.userData };
        if (oldMat.map && !oldMat.map.userData?.sharedCached) {
          phys.map = oldMat.map;
          phys.userData.hasOwnAlbedoMap = true;
        }
        oldMat.dispose();
        child.material = phys;
      }
      if (child.material.userData.hasOwnAlbedoMap === undefined) {
        child.material.userData.hasOwnAlbedoMap = !!(child.material.map && !child.material.map.userData?.sharedCached);
      }
      child.material.normalMap = texSet.normalMap;
      child.material.normalScale = new THREE.Vector2(1.25, 1.25);
      child.material.bumpMap = texSet.bumpMap;
      child.material.bumpScale = 1.65;
      // STEP 4 + 9.1: Roughness variation (recessed bark/pores rougher 0.90–0.98, ridges 0.56–0.70) + crevice darkening
      child.material.roughnessMap = texSet.roughnessMap;
      child.material.roughness = 1.0;
      child.material.aoMap = texSet.creviceMap;
      child.material.aoMapIntensity = 0.78;
      if (!child.material.userData.hasOwnAlbedoMap) {
        child.material.map = texSet.creviceMap;
      }
      child.material.needsUpdate = true;
    });
  }

  async setPlant(plantId) {
    this.state.plantId = plantId;
    const token = ++this._plantToken;

    if (!plantId || plantId === 'none') {
      if (this.plantGroup) {
        this.scene.remove(this.plantGroup);
        disposeObject3D(this.plantGroup);
        this.plantGroup = null;
      }
      return;
    }

    const mountY = this.substrateSizeMm.y * 0.61;
    const frontZ = Math.min(this.substrateSizeMm.z * 0.46, 62);

    const glbRel = PLANT_GLB_MAP[plantId];
    if (glbRel) {
      try {
        let templateScene = _plantGlbCache.get(plantId);
        if (!templateScene) {
          const url = resolvePublicUrl(glbRel);
          const gltf = await _plantGltfLoader.loadAsync(url);
          templateScene = gltf.scene;
          _plantGlbCache.set(plantId, templateScene);
        }
        if (token !== this._plantToken || this.disposed) return;

        const inst = templateScene.clone(true);
        inst.position.set(0, mountY, frontZ);

        // Configure shadows, alpha-cutout precision, wind sway, and live watering color-shift!
        let swayIdx = 0;
        inst.traverse((c) => {
          if (!c.isMesh) return;
          c.castShadow = true;
          c.receiveShadow = true;
          if (c.material) {
            c.material = c.material.clone();
            const mName = c.material.name || '';
            // Ensure alpha-cutout leaves/petals cast razor-sharp botanical shadows with zero depth-sorting artifacts!
            if (c.material.alphaMap || c.material.transparent || /Frond|Shield|Blossom|TurtleLeaf/i.test(mName)) {
              c.material.alphaTest = 0.42;
              c.material.transparent = false;
              c.material.side = THREE.DoubleSide;
              c.material.depthWrite = true;
            }
            if (/SphagnumMoss/i.test(mName)) {
              c.material.userData.isSphagnumMoss = true;
              c.material.userData.dryColor = c.material.color.clone();
              c.material.userData.wetColor = c.material.color.clone().multiplyScalar(0.52);
              c.material.roughness = 0.94;
              c.material.bumpScale = 2.4;
            } else if (/VelamenRoot/i.test(mName)) {
              c.material.userData.isVelamenRoot = true;
              c.material.userData.dryColor = c.material.color.clone();
              c.material.userData.wetColor = new THREE.Color('#4F8538');
            } else if (/Frond|Shield|TurtleLeaf|Tillandsia|Leaf/i.test(mName)) {
              // Subtle dark-green emissive lift so foliage remains readable in evening/night scenes
              c.material.userData.isBotanicalFoliage = true;
              c.material.emissive = new THREE.Color('#1D3216');
              c.material.emissiveIntensity = 0.06;
              c.material.roughness = Math.min(0.76, c.material.roughness ?? 0.68);
            }
            c.material.needsUpdate = true;
          }
          if (/Frond_|PhalBlossom_|OrchidSpike|VineStem_|TurtleLeaf_|XeroMain/i.test(c.name)) {
            c.userData.swayable = true;
            c.userData.swayPhase = (swayIdx++) * 0.45;
            c.userData.baseRotZ = c.rotation.z;
            c.userData.baseRotX = c.rotation.x;
          }
        });

        // Swap cleanly only after new GLB is ready (prevents flicker!)
        if (this.plantGroup) {
          this.scene.remove(this.plantGroup);
          disposeObject3D(this.plantGroup);
        }
        this.plantGroup = inst;
        this._syncClippingPlanes();
        this.scene.add(this.plantGroup);
        this._syncPlantEveningSheen(this.state.timeHours);
        return;
      } catch (err) {
        console.warn(`[ShowcaseStage] GLB plant load failed for ${plantId}, falling back to procedural:`, err);
      }
    }

    if (token !== this._plantToken || this.disposed) return;
    if (this.plantGroup) {
      this.scene.remove(this.plantGroup);
      disposeObject3D(this.plantGroup);
    }
    const { buildPhotorealisticPlant } = await import('./botanicalPlants.js');
    if (token !== this._plantToken || this.disposed) return;
    this.plantGroup = buildPhotorealisticPlant(plantId, this.substrateSizeMm);
    this._syncClippingPlanes();
    this.scene.add(this.plantGroup);
  }

  setSceneEnvironment(sceneId, syncDefaultTime = false) {
    const cfg = SCENES_MANIFEST.find((s) => s.id === sceneId) || SCENES_MANIFEST[0];
    this.state.sceneId = cfg.id;

    const pal = this.roomShell?.applyScenePalette(cfg.id, this.state.timeHours);
    this.roomShell?.setPlinthVisible(cfg.id === 'museum');
    this.scaleProps?.applySceneMode(cfg.id);
    const bgHex = pal?.bg || cfg.bgHex;
    this.scene.background.set(bgHex);
    this.hemiLight.color.set(cfg.ambientTint);

    if (syncDefaultTime) {
      this.setTimeOfDay(cfg.defaultTime, true);
    } else {
      this.setTimeOfDay(this.state.timeHours, true);
    }
  }

  _syncPlantEveningSheen(hours) {
    if (!this.plantGroup) return;
    const isDim = hours >= 17.5 || hours <= 6.2 || this.state.sceneId === 'museum';
    this.plantGroup.traverse((c) => {
      if (!c.isMesh || !c.material?.userData?.isBotanicalFoliage) return;
      c.material.emissiveIntensity = isDim ? 0.14 : 0.04;
    });
  }

  /**
   * Apply user-selected indoor lighting environment (`bright` / `ambient` / `growlight`)
   * directly to 3D ambient light, directional key, horticultural grow-light spotlight, and exposure.
   */
  setLightProfile(lightId) {
    this.state.lightId = lightId || 'bright';
    this.setTimeOfDay(this.state.timeHours);
  }

  /**
   * 24-Hour Circadian Dual-Color-Temperature Shadow Play
   * (06:30 Dawn -> 12:30 Crisp Daylight -> 17:30 Golden Sunset -> 19:18 Blue Hour -> 22:30 Quiet Night)
   */
  setTimeOfDay(hours, forceSky = false) {
    const h = ((Number(hours) % 24) + 24) % 24;
    this.state.timeHours = h;

    this.daylightController?.apply({
      hours: h,
      sceneId: this.state.sceneId,
      lightId: this.state.lightId,
      nordicMats: this.nordicMats,
      baseShadowRadius: this.qualityController?.getPreset()?.shadowRadius ?? 3.0,
      forceSky,
    });

    this.roomShell?.applyScenePalette(this.state.sceneId, h);
    this.floorLamp?.updateTime(h, this.state.sceneId);
    this.atmosphere?.updateLighting({
      hours: h,
      sceneId: this.state.sceneId,
      lightId: this.state.lightId,
      sunLight: this.sunLight,
      dpr: this.renderer?.getPixelRatio?.() || 1,
    });
    this._syncPlantEveningSheen(h);
  }

  setAtmosphereEnabled(enabled) {
    this.state.atmosphereEnabled = !!enabled;
    this.atmosphere?.setEnabled(this.state.atmosphereEnabled);
    this.atmosphere?.updateLighting({
      hours: this.state.timeHours,
      sceneId: this.state.sceneId,
      lightId: this.state.lightId,
      sunLight: this.sunLight,
      dpr: this.renderer?.getPixelRatio?.() || 1,
    });
  }

  setPhosphorGlow(enabled) {
    this.state.phosphorGlow = !!enabled;
  }

  triggerWatering() {
    this._wateringTimer = 4.2; // 4.2 seconds of active droplet cascade & ripple expansion
    this.waterGroup.visible = true;
  }

  setVentilation(enabled) {
    this.state.ventilation = !!enabled;
    this.airflowGroup.visible = this.state.ventilation;
    if (this._airLabelLayer) {
      this._airLabelLayer.classList.toggle('hidden', !this.state.ventilation);
    }
  }

  /**
   * Cross-Section Cutaway (0 = off, 0.01..0.95 = active cut depth)
   */
  setCutaway(amount, axis = this.state.cutAxis) {
    this.state.cutaway = Math.max(0, Math.min(0.95, Number(amount) || 0));
    this.state.cutAxis = axis === 'x' ? 'x' : 'y';
    this._syncClippingPlanes();
  }

  _syncClippingPlanes() {
    const active = this.state.cutaway > 0.005;
    this._activeClipPlanes = active ? [this.clipPlane] : [];

    if (active) {
      const h = this.substrateSizeMm.y + 30;
      const w = Math.max(this.substrateSizeMm.x, this.substrateSizeMm.z) * 0.7;
      if (this.state.cutAxis === 'y') {
        this.clipPlane.normal.set(0, -1, 0);
        this.clipPlane.constant = h * (1 - this.state.cutaway * 0.88);
      } else {
        this.clipPlane.normal.set(-1, 0, 0);
        this.clipPlane.constant = w * (1 - this.state.cutaway * 1.85);
      }
    }

    const applyPlanes = (root) => {
      if (!root) return;
      root.traverse((c) => {
        if (c.isMesh && c.material) {
          const mats = Array.isArray(c.material) ? c.material : [c.material];
          mats.forEach((m) => {
            if (m.userData && m.userData.origSide === undefined) {
              m.userData.origSide = m.side;
            }
            const wantPlanes =
              active && this.state.cutAxis === 'x' && c.parent?.userData?.zoneId === 'gyroid-core' && this.state.cutaway < 0.55
                ? []
                : this._activeClipPlanes;
            const prevActive = Boolean(m.clippingPlanes && m.clippingPlanes.length > 0);
            const nextActive = wantPlanes.length > 0;
            const nextSide = active ? THREE.DoubleSide : (m.userData?.origSide ?? THREE.FrontSide);
            m.clippingPlanes = wantPlanes;
            m.clipShadows = true;
            m.side = nextSide;
            if (prevActive !== nextActive) m.needsUpdate = true;
          });
        }
      });
    };

    applyPlanes(this.substrateGroup);
  }

  setExplode(amount) {
    this.state.explode = Math.max(0, Math.min(1, Number(amount) || 0));
    this._targetExplode = this.state.explode;
  }

  setHotspotsVisible(visible) {
    this.state.showHotspots = !!visible;
  }

  setScalePropVisible(visible) {
    this.state.showScaleProp = !!visible;
    if (this.state.showScaleProp && !this.scalePropGroup) {
      this.scalePropGroup = buildScaleReferenceProp();
      this.scene.add(this.scalePropGroup);
    }
    if (this.scalePropGroup) {
      this.scalePropGroup.visible = this.state.showScaleProp;
    }
  }

  setAttractEnabled(enabled) {
    this.state.attractEnabled = !!enabled;
    if (!this.state.attractEnabled && this.state.attractActive) {
      this.state.attractActive = false;
      this.cb.onAttractChange?.(false);
    }
    this._lastInteractionTime = performance.now();
  }

  /**
   * Raycast the 3D substrate surface for the Biomimetic Macro Loupe!
   */
  raycastForLoupe(clientX, clientY) {
    if (!this.substrateGroup || !this.renderer) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }

    this._ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hits = this._raycaster.intersectObject(this.substrateGroup, true);
    if (!hits.length) return null;

    const hit = hits.find((h) => {
      if (this._activeClipPlanes.length === 0) return true;
      return this.clipPlane.distanceToPoint(h.point) >= 0;
    });
    if (!hit) return null;

    const relY = Math.max(0, Math.min(1, hit.point.y / Math.max(100, this.substrateSizeMm.y)));
    let zoneKey = 'mid';
    if (relY > 0.7) zoneKey = 'upper';
    else if (relY < 0.34) zoneKey = 'lower';

    return {
      point: hit.point,
      uv: hit.uv || { x: (Math.atan2(hit.point.z, hit.point.x) / (Math.PI * 2) + 0.5), y: relY },
      zoneKey,
      relY,
      localX: clientX - rect.left,
      localY: clientY - rect.top,
    };
  }

  /**
   * Project 3D Architectural Hotspot anchors into 2D viewport coordinates.
   */
  _emitHotspots() {
    if (!this.canvas.parentElement) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const H = this.substrateSizeMm.y;
    const R = Math.max(this.substrateSizeMm.x, this.substrateSizeMm.z) * 0.5;
    const exp = this._currentExplode * 55;

    // Project signature 01 Surface Callout anchor on the column side
    if (this.cb.onSurfaceAnchor) {
      const anchor = new THREE.Vector3(R * 0.88, H * 0.46, R * 0.28).project(this.camera);
      this.cb.onSurfaceAnchor({
        x: (anchor.x * 0.5 + 0.5) * rect.width,
        y: (-anchor.y * 0.5 + 0.5) * rect.height,
        visible: anchor.z < 1 && anchor.z > -1,
      });
    }

    if (!this.state.showHotspots || !this.cb.onHotspotsUpdate) return;

    const anchors = [
      { id: 'pa6', pos: new THREE.Vector3(R * 0.85, H * 0.86 + exp * 1.6, R * 0.25) },
      { id: 'gyroid', pos: new THREE.Vector3(-R * 0.25, H * 0.56 + exp * 0.6, 0) },
      { id: 'mineral', pos: new THREE.Vector3(0, H * 0.42 + exp * 0.3, -R * 0.2) },
      { id: 'plawood', pos: new THREE.Vector3(R * 0.88, H * 0.22 - exp * 0.2, R * 0.2) },
      { id: 'drainage', pos: new THREE.Vector3(-R * 0.9, 14 - exp * 0.6, R * 0.3) },
    ];

    const projected = anchors.map((a) => {
      const v = a.pos.clone().project(this.camera);
      return {
        id: a.id,
        x: (v.x * 0.5 + 0.5) * rect.width,
        y: (-v.y * 0.5 + 0.5) * rect.height,
        visible: v.z < 1 && v.z > -1,
      };
    });
    this.cb.onHotspotsUpdate(projected);
  }

  /**
   * Export the active 3D substrate as a binary STL `File` for seamless BumpMesh Studio handoff!
   */
  exportSubstrateAsSTLFile() {
    if (!this.substrateGroup) return null;
    const baseName = this._customDroppedFile
      ? this._customDroppedFile.name.replace(/\.[^.]+$/, '')
      : `BioMesh-${this.state.modelId}`;
    return exportGroupToBinarySTLFile(this.substrateGroup, baseName);
  }

  /**
   * Capture a crisp PNG DataURL of the current 3D ecosystem view.
   */
  captureSnapshotDataURL() {
    if (!this.renderer) return '';
    if (this.postProcessing) {
      this.postProcessing.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    return this.canvas.toDataURL('image/png');
  }

  /**
   * Keep camera & OrbitControls target strictly inside the 600×500×320 cm RoomShell bounds
   * so camera never clips behind the back wall (z=-1800), left wall (x=-2200), or floor (y=-720).
   */
  _clampCameraToRoom() {
    if (!this.camera || !this.controls) return;
    const t = this.controls.target;
    t.x = Math.max(-900, Math.min(900, t.x));
    t.y = Math.max(-200, Math.min(1100, t.y));
    t.z = Math.max(-900, Math.min(900, t.z));

    const p = this.camera.position;
    p.x = Math.max(SHELL_DIMS.LEFT_WALL_X + 260, Math.min(3400, p.x));
    p.y = Math.max(SHELL_DIMS.FLOOR_Y + 140, Math.min(2200, p.y));
    p.z = Math.max(SHELL_DIMS.BACK_WALL_Z + 260, Math.min(3000, p.z));
  }

  _startLoop() {
    if (this._rafId || this.paused || this.disposed) return;
    const tick = () => {
      this._rafId = null;
      if (this.disposed || this.paused || !this.renderer) return;
      this._rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.05, this._clock.getDelta());
      const elapsed = this._clock.elapsedTime;

      // 1a. Smooth STEP 01 <-> STEP 02 camera focus transition (cancelled immediately by user drag)
      if (this._camTweenActive) {
        const k = Math.min(1, dt * 5.8);
        this.camera.position.lerp(this._camTweenGoalPos, k);
        this.controls.target.lerp(this._camTweenGoalTarget, k);
        if (
          this.camera.position.distanceTo(this._camTweenGoalPos) < 1.2 &&
          this.controls.target.distanceTo(this._camTweenGoalTarget) < 1.2
        ) {
          this.camera.position.copy(this._camTweenGoalPos);
          this.controls.target.copy(this._camTweenGoalTarget);
          this._camTweenActive = false;
        }
      } else if (this.state.breathingEnabled && !this.prefersReducedMotion && !this.state.attractActive) {
        // §10 Subtle camera breathing micro-motion (±0.3° = ±0.0052 rad, zero motion sickness)
        const targetAz = Math.sin(elapsed * 0.42) * 0.0052;
        const targetEl = Math.cos(elapsed * 0.29) * 0.0032;
        const dAz = targetAz - this._breathPrevAz;
        const dEl = targetEl - this._breathPrevEl;
        this._breathPrevAz = targetAz;
        this._breathPrevEl = targetEl;
        this._tmpCamOff.copy(this.camera.position).sub(this.controls.target);
        this._tmpCamOff.applyAxisAngle(this._yAxis, dAz);
        this._tmpCamOff.y += dEl * this._tmpCamOff.length();
        this.camera.position.copy(this.controls.target).add(this._tmpCamOff);
      }

      // 1b. 45s Idle Attract Mode check (front-arc pendulum sweep — never clips into walls!)
      const idleSec = (performance.now() - this._lastInteractionTime) / 1000;
      if (this.state.attractEnabled && !this.prefersReducedMotion && idleSec > 45) {
        if (!this.state.attractActive) {
          this.state.attractActive = true;
          // Initialize pendulum phase from current azimuth so transition is seamless
          const curOff = this.camera.position.clone().sub(this.controls.target);
          const curAz = Math.atan2(curOff.x, Math.max(1, curOff.z));
          this._attractPhase = Math.asin(Math.max(-0.98, Math.min(0.98, curAz / 0.88)));
          this.cb.onAttractChange?.(true);
        }
        // Smooth front-arc sweep (-50° to +50°) staying cleanly inside the Nordic room!
        this._attractPhase += dt * 0.22;
        const targetAz = Math.sin(this._attractPhase) * 0.88;
        const radius = 585 + Math.cos(this._attractPhase * 0.7) * 42;
        const heightOffset = 88 + Math.sin(this._attractPhase * 1.15) * 32;
        const desiredPos = new THREE.Vector3(
          this.controls.target.x + Math.sin(targetAz) * radius,
          this.controls.target.y + heightOffset,
          this.controls.target.z + Math.cos(targetAz) * radius
        );
        this.camera.position.lerp(desiredPos, Math.min(1, dt * 2.2));
        this.state.timeHours = (this.state.timeHours + dt * 0.35) % 24;
        if (elapsed - this._lastAttractTimeSync > 0.16) {
          this._lastAttractTimeSync = elapsed;
          this.setTimeOfDay(this.state.timeHours);
        }
      }

      // 2. Smooth Exploded View interpolation (works on procedural AND multi-slice real .3mf!)
      this._currentExplode += (this._targetExplode - this._currentExplode) * Math.min(1, dt * 8);
      if (this.substrateGroup) {
        this.substrateGroup.children.forEach((part) => {
          const order = part.userData?.explodeOrder;
          const total = part.userData?.explodeTotal || 1;
          if (order != null && total > 1) {
            const norm = order - (total - 1) * 0.35;
            const spreadMm = total >= 6 ? 26 : 52;
            part.position.y = (part.userData.baseY || 0) + norm * spreadMm * this._currentExplode;
          }
        });
      }
      if (this.plantGroup) {
        const mountY = this.substrateSizeMm.y * 0.62;
        const frontZ = Math.min(this.substrateSizeMm.z * 0.48, 66);
        this.plantGroup.position.y = mountY + this._currentExplode * 34;
        this.plantGroup.position.z = frontZ + this._currentExplode * 46;

        // Gentle organic frond sway (preserving GLB part base rotations!)
        if (!this.prefersReducedMotion) {
          this.plantGroup.traverse((ch) => {
            if (ch.userData?.swayable) {
              const wind = this.state.ventilation ? 0.024 : 0.009;
              const baseZ = ch.userData.baseRotZ || 0;
              const baseX = ch.userData.baseRotX || 0;
              ch.rotation.z = baseZ + Math.sin(elapsed * 1.4 + (ch.userData.swayPhase || 0)) * wind;
              ch.rotation.x = baseX + Math.cos(elapsed * 1.1 + (ch.userData.swayPhase || 0)) * wind * 0.6;
            }
          });
        }
      }

      // Tie hero contact AO opacity smoothly to tray elevation during Exploded View
      if (this._heroContactInner && this._heroContactOuter) {
        const aoFade = Math.max(0.18, 1 - this._currentExplode * 0.78);
        this._heroContactInner.material.opacity = 0.54 * aoFade;
        this._heroContactOuter.material.opacity = 0.36 * aoFade;
      }

      // 3. Phosphorescent Nightlight Glow Accent (gentle natural breathing / low-LUX warm amber-aqua)
      const wantGlow = this.state.phosphorGlow;
      const pulse = 0.75 + 0.25 * Math.sin(elapsed * 1.25);
      const glowTarget = wantGlow ? 1.25 * pulse : 0;
      this.phosphorLight.intensity += ( (wantGlow ? 95 * pulse : 0) - this.phosphorLight.intensity ) * Math.min(1, dt * 5);

      const updateGlowRings = (grp) => {
        if (!grp) return;
        grp.traverse((c) => {
          if (c.userData?.isPhosphorAccent && c.material) {
            c.material.emissiveIntensity += (glowTarget - c.material.emissiveIntensity) * Math.min(1, dt * 6);
          }
        });
      };
      updateGlowRings(this.substrateGroup);
      updateGlowRings(this.standaloneTrayGroup);

      // 4. Watering Droplet Cascade, Fine Mist Plume, Leaf Wetness Sheen & §10 Wet Desk Puddle Reflection
      if (this._wateringTimer > 0) {
        this._wateringTimer -= dt;
        this._wetness = Math.min(1, this._wetness + dt * 0.85);

        const topY = this.substrateSizeMm.y + 110;
        const posAttr = this._waterPoints.geometry.attributes.position;
        const maxR = Math.max(46, Math.min(72, this.substrateSizeMm.x * 0.56));

        for (let i = 0; i < this._waterDrops.length; i++) {
          const d = this._waterDrops[i];
          d.y -= d.speed * dt;
          if (d.y < 12) {
            if (this._wateringTimer > 0.55) {
              d.y = topY + Math.random() * 55;
            } else {
              d.y = -500;
            }
          }
          const rNow = d.y < this.substrateSizeMm.y && d.trickle
            ? Math.max(maxR + 4, d.rad * 0.88 + Math.sin(d.y * 0.14) * 5)
            : d.rad;
          posAttr.setXYZ(i, Math.cos(d.ang) * rNow, d.y, Math.sin(d.ang) * rNow);
        }
        posAttr.needsUpdate = true;

        if (this._waterMistPoints && this._waterMist) {
          const mAttr = this._waterMistPoints.geometry.attributes.position;
          for (let i = 0; i < this._waterMist.length; i++) {
            const m = this._waterMist[i];
            m.y -= m.speed * dt;
            m.ang += dt * 0.22;
            if (m.y < 75) {
              m.y = topY - 10 + Math.random() * 45;
            }
            const mr = m.rad + Math.sin(elapsed * 1.4 + i) * 6;
            mAttr.setXYZ(i, Math.cos(m.ang) * mr + m.drift * 0.4, m.y, Math.sin(m.ang) * mr + 16);
          }
          mAttr.needsUpdate = true;
          this._waterMistPoints.material.opacity = 0.28 * Math.min(1, this._wateringTimer * 0.9);
        }

        this._ripples.forEach((rip) => {
          rip.phase = (rip.phase + dt * 0.82) % 1;
          const s = 0.4 + rip.phase * 5.6;
          rip.mesh.scale.set(s, 1, s);
          rip.mesh.material.opacity = (1 - rip.phase) * 0.78 * Math.min(1, this._wateringTimer);
        });

        if (this._wateringTimer <= 0) {
          this.waterGroup.visible = false;
        }
      } else if (this._wetness > 0) {
        const dryRate = this.state.ventilation ? 0.11 : 0.032;
        this._wetness = Math.max(0, this._wetness - dt * dryRate);
      }

      if (this._wetness > 0.001 || this._prevAppliedWetness > 0.001) {
        this._prevAppliedWetness = this._wetness;
        const w = this._wetness;

        if (this.plantGroup) {
          this.plantGroup.traverse((c) => {
            if (!c.isMesh || !c.material) return;
            const mat = c.material;
            const ud = mat.userData || (mat.userData = {});
            if (ud.isSphagnumMoss || ud.isHydrophilicWood || ud.isVelamenRoot) {
              mat.color.lerpColors(ud.dryColor, ud.wetColor, w);
              const baseR = ud.isSphagnumMoss ? 0.94 : ud.isVelamenRoot ? 0.84 : mat.roughnessMap ? 1.0 : 0.86;
              mat.roughness = baseR - w * 0.36;
            } else {
              if (ud._origRoughness === undefined) {
                ud._origRoughness = Number.isFinite(mat.roughness) ? mat.roughness : 0.72;
                ud._origColor = mat.color ? mat.color.clone() : new THREE.Color('#FFFFFF');
                ud._dampColor = ud._origColor.clone().multiplyScalar(0.82);
                ud._origEnvInt = Number.isFinite(mat.envMapIntensity) ? mat.envMapIntensity : 1.0;
              }
              mat.roughness = Math.max(0.14, ud._origRoughness * (1 - 0.74 * w));
              mat.envMapIntensity = ud._origEnvInt + w * 1.45;
              if (mat.color && ud._origColor && ud._dampColor) {
                mat.color.lerpColors(ud._origColor, ud._dampColor, w * 0.65);
              }
            }
          });
        }

        if (this.substrateGroup) {
          this.substrateGroup.traverse((c) => {
            if (!c.isMesh || !c.material) return;
            const mat = c.material;
            const ud = mat.userData || {};
            if (ud.isSphagnumMoss || ud.isHydrophilicWood || ud.isVelamenRoot) {
              mat.color.lerpColors(ud.dryColor, ud.wetColor, w);
              mat.roughness = (mat.roughnessMap ? 1.0 : 0.86) - w * 0.34;
            }
            if (mat.isMeshPhysicalMaterial) {
              mat.clearcoat = 0.14 + w * 0.72;
              mat.clearcoatRoughness = 0.44 - w * 0.34;
            }
          });
        }

        if (this._wetDeskPuddle) {
          this._wetDeskPuddle.visible = w > 0.01;
          this._wetDeskPuddle.material.opacity = Math.min(0.42, w * 0.46);
        }
      }

      // 5. Bottom Chimney Convection (#58E8D4) 3D Streamtubes + Directional Arrow Cones + Rising Particles
      if (this.state.ventilation && this.airflowGroup.visible) {
        if (this._airArrows) {
          for (let i = 0; i < this._airArrows.length; i++) {
            const a = this._airArrows[i];
            if (!this.prefersReducedMotion) {
              a.t = (a.t + a.speed * dt) % 1;
            }
            const tClamped = Math.max(0.02, Math.min(0.97, a.t));
            a.curve.getPointAt(tClamped, a.mesh.position);
            a.curve.getTangentAt(tClamped, this._airTmpTan).normalize();
            a.mesh.quaternion.setFromUnitVectors(this._upAxis, this._airTmpTan);
          }
        }
        if (this._airPoints && this._airCurves?.length) {
          const pAttr = this._airPoints.geometry.attributes.position;
          const pt = this._airTmpTan;
          for (let i = 0; i < this._airParticles.length; i++) {
            const p = this._airParticles[i];
            if (!this.prefersReducedMotion) {
              p.t = (p.t + p.speed * dt) % 1;
            }
            const curve = this._airCurves[p.curveIdx];
            curve.getPointAt(Math.max(0.01, Math.min(0.99, p.t)), pt);
            const rLen = Math.hypot(pt.x, pt.z) || 1;
            const scaleR = (rLen + p.radialOffset) / rLen;
            pAttr.setXYZ(i, pt.x * scaleR, pt.y, pt.z * scaleR);
          }
          pAttr.needsUpdate = true;
        }
        // Project crisp DOM-overlay AIRFLOW callout tags (bypassing 3D DoF blur)
        if (this._airLabelLayer && this._airLabelEls?.length) {
          const w = this.canvas.clientWidth || 1;
          const h = this.canvas.clientHeight || 1;
          for (let i = 0; i < this._airLabelSpecs.length; i++) {
            const sp = this._airLabelSpecs[i];
            const el = this._airLabelEls[i];
            this._airLabelProj.copy(sp.pos).project(this.camera);
            const sx = (this._airLabelProj.x * 0.5 + 0.5) * w;
            const sy = (-this._airLabelProj.y * 0.5 + 0.5) * h;
            const clampedX = Math.max(48, Math.min(w - 58, sx));
            const clampedY = Math.max(58, Math.min(h - 26, sy));
            el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-50%, -50%)`;
          }
        }
      }

      // 5b. Signature Acid-Lime Base Pixel Disintegration Particles (respects prefers-reduced-motion)
      this.atmosphere?.update(elapsed);
      if (this._baseLimePoints && !this.prefersReducedMotion) {
        const bpAttr = this._baseLimePoints.geometry.attributes.position;
        const baseR = Math.max(44, Math.min(68, this.substrateSizeMm.x * 0.54));
        for (let i = 0; i < this._baseParticles.length; i++) {
          const p = this._baseParticles[i];
          p.t = (p.t + p.speed * dt) % 1;
          const y = 6 + p.t * 76;
          const r = baseR + (p.rad - 48) * 0.55 + p.t * 18;
          const ang = p.ang + p.t * p.jitter + elapsed * 0.08;
          bpAttr.setXYZ(i, Math.cos(ang) * r, y, Math.sin(ang) * r);
        }
        bpAttr.needsUpdate = true;
      }

      this.controls.update();
      this._clampCameraToRoom();
      this.renderer.info.reset();
      if (this.postProcessing) {
        this.postProcessing.render(elapsed);
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      const nowMs = performance.now();
      this.profiler?.recordFrame(nowMs);
      if (this.profiler && this.qualityController) {
        const snap = this.profiler.getSnapshot();
        if (snap.samples >= 90 && this.qualityController.updateDynamicResolution(snap.avgFrameMs, nowMs)) {
          this.resize();
        }
        // SOP §0 & §7: If mobile FPS < 30, degrade post-FX in strict order (dof -> grain -> bloom)
        if (
          this.isMobile &&
          snap.samples >= 90 &&
          snap.avgFps < 30 &&
          nowMs - this._lastMobileDegradeMs > 2500
        ) {
          this._lastMobileDegradeMs = nowMs;
          this.postProcessing?.degradeOneStepForFPS?.();
        }
      }
      this._emitHotspots();
    };

    this._rafId = requestAnimationFrame(tick);
  }

  dispose() {
    this.disposed = true;
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    this._resizeObserver?.disconnect();
    if (this._onWindowResize) window.removeEventListener('resize', this._onWindowResize);
    if (this._onContextLost) this.canvas?.removeEventListener('webglcontextlost', this._onContextLost);
    if (this._onContextRestored) this.canvas?.removeEventListener('webglcontextrestored', this._onContextRestored);
    this.controls?.dispose();
    this.qualityController?.dispose();
    this.profiler?.dispose();
    this.postProcessing?.dispose();
    this.daylightController?.dispose();
    this.envManager?.dispose();
    this.atmosphere?.dispose();
    this.floorLamp?.dispose();
    this.scaleProps?.dispose();
    this.roomShell?.dispose();
    this.interiorEnhancer?.dispose();
    this.materialManager?.dispose();
    this._skyCanvas?.texture?.dispose();
    disposeObject3D(this.substrateGroup);
    disposeObject3D(this.plantGroup);
    disposeObject3D(this.scalePropGroup);
    disposeObject3D(this.envGroup);
    disposeObject3D(this.waterGroup);
    disposeObject3D(this.airflowGroup);
    if (this._wetDeskPuddle) {
      this.scene?.remove(this._wetDeskPuddle);
      this._wetDeskPuddle.geometry?.dispose();
      this._wetDeskPuddle.material?.dispose();
      this._wetDeskPuddle = null;
    }
    this._waterSimTextures?.forEach((t) => t?.dispose?.());
    this._waterSimTextures = [];
    if (this._airLabelLayer) {
      this._airLabelLayer.remove();
      this._airLabelLayer = null;
      this._airLabelEls = [];
    }
    if (this._baseLimePoints) {
      this.scene?.remove(this._baseLimePoints);
      this._baseLimePoints.geometry?.dispose();
      this._baseLimePoints.material?.dispose();
      this._baseLimePoints = null;
    }
    this.renderer?.dispose();
  }
}
