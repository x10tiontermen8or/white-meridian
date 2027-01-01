import * as THREE from 'three';
import {
  WORLD_CONSTANTS,
  type CoopMode,
  type DailyMutatorId,
  type GhostSample,
  type LoadoutSelection,
  type ObstacleBox,
  type RoomDef,
  type RunMode,
  type RunStats,
  type SectorLayout,
  type SessionMode,
} from './types';
import { decodeSeedFromCode, getDailyChallenge, parseChallengeParams } from '../gameplay/DailyChallenge';
import { computePactScoreMultiplier, getAscensionDef } from '../gameplay/CustomRun';
import {
  buildEndlessWaveSpawns,
  clampOverclockTimer,
  computeEndlessBossHp,
  getEndlessThemeSectorIndex,
  isEndlessBossWave,
  isEndlessUpgradeWave,
} from '../gameplay/EndlessMode';
import { createShrineForSector, stepSignalShrine, type SignalShrineState } from '../gameplay/RoomEvents';
import { DestructibleSystem } from '../procedural/DestructibleSystem';
import { EnvironmentalSignage } from '../procedural/EnvironmentalSignage';
import { DioramaPropsEnhancer } from '../procedural/DioramaPropsEnhancer';
import { FootprintSystem } from '../procedural/FootprintSystem';
import { DynamicSnowCanvas } from '../procedural/DynamicSnowCanvas';
import { WeaponSlashFX } from '../procedural/WeaponSlashFX';
import { ChainBoltFX } from '../procedural/ChainBoltFX';
import { ProjectileTrailSystem } from '../procedural/ProjectileTrailSystem';
import { animateBossRig } from '../procedural/BossAnimator';
import { createSignalSurgeState, stepSignalSurge } from '../gameplay/SignalSurge';
import { CompassRing, type CompassBlip } from '../ui/CompassRing';
import { HitDirectionRing } from '../ui/HitDirectionRing';
import { DossierModal } from '../ui/DossierModal';
import { AchievementToast } from '../ui/AchievementToast';
import { MiniMapOverlay } from '../ui/MiniMapOverlay';
import { EnemyHpOverlay, type EnemyBarEntry } from '../ui/EnemyHpOverlay';
import { CommsOverlay } from '../ui/CommsOverlay';
import {
  applyNarrativeDelta,
  createInitialNarrativeState,
  getBossIntroBeat,
  getBossLastStandBeat,
  getBossMidBeat,
  getBossVictoryBeat,
  getChoiceAfterSector,
  getClutchBleedPurgeBeat,
  getCoopReviveBeat,
  getDefeatLine,
  getDeflectStreakBeat,
  getEventCommsBeat,
  getFieldLogBeat,
  getKestrelStatusBeat,
  getPrologueBeats,
  getRoomClearBeat,
  getSectorEntryBanter,
  getSessionIntroBeat,
  getStoryArcSummary,
  getSynergyEvolutionBeat,
  getTacticalPingBeat,
  resolveEnding,
  type CommsBeat,
  type NarrativeState,
} from '../gameplay/StoryEngine';
import { evaluateAchievements, type AchievementContext } from '../gameplay/Achievements';
import { evaluateDailyBounties, getDailyBounties } from '../gameplay/Bounties';
import {
  computeMasteryRank,
  FIELD_LOGS,
  getBossDossier,
  getComboStyleRank,
  getSuitSkin,
  pickCharacterBark,
  type SuitSkinId,
} from '../gameplay/CharacterLore';
import {
  animateEnemyBody,
  createSweeperAnimState,
  updateSweeperAnimation,
  type SweeperAnimState,
} from '../procedural/CharacterAnimator';
import { encodeSeedCode, randomRunSeed, SeededRng } from './Prng';
import { StateMachine } from './StateMachine';
import { InputManager } from './InputManager';
import { CameraRig } from './CameraRig';
import { getSectorTheme, type SectorTheme } from '../procedural/SectorThemes';
import { generateSectorLayout } from '../procedural/SectorGenerator';
import { TextureFactory } from '../procedural/TextureFactory';
import { EnvironmentFactory } from '../procedural/EnvironmentFactory';
import { AtmosphereSystem } from '../procedural/AtmosphereSystem';
import { PostPipeline } from '../shaders/PostPipeline';
import { createAimReticleMaterial } from '../shaders/SurfaceFXShaders';
import { createHazardRingMaterial } from '../shaders/CinemaShaders';
import { createShockConeMaterial } from '../shaders/ReflectionAndFxShaders';
import { MotionGraphics } from '../ui/MotionGraphics';
import {
  MeshFactory,
  type BossRig,
  type BotRig,
  type EnemyRig,
  type PlayerRig,
} from '../procedural/MeshFactory';
import type {
  BarrelEntity,
  BossEntity,
  BotEntity,
  EmpConsoleEntity,
  EnemyEntity,
  HazardRingEntity,
  LoreTerminalEntity,
  PickupEntity,
  PlayerEntity,
  ProjectileEntity,
  ThermalVentEntity,
} from '../gameplay/Entities';
import {
  angleDiff,
  applyBleedHit,
  applyCleanKillSiphon,
  applyPerfectDeflectRecovery,
  evaluateParrySynergyWindow,
  applyThermalVentPurge,
  clamp,
  computeBleedDrainPerSec,
  computeTargetTimeScale,
  evaluateDeflect,
  isBackstab,
  isInsideRoom,
  isPointInCone,
  lerp,
  lerpAngle,
  resolveCircleVsAABB,
  stepWorldTimeScale,
} from '../gameplay/Combat';
import {
  computeBossSlowMoScale,
  computeVentOverloadKnockback,
  getComboMilestone,
} from '../gameplay/ResonanceHelpers';
import {
  computeUpgradeModifiers,
  getActiveSynergies,
  getNearSynergies,
  rollUpgradeChoices,
  UPGRADE_POOL,
  type UpgradeDef,
  type UpgradeId,
  type UpgradeModifiers,
} from '../gameplay/Upgrades';
import {
  computeNextUnlockHint,
  evaluateNewUnlocks,
  getBotBehavior,
  getVaneVariant,
} from '../gameplay/Unlocks';
import { Persistence } from '../gameplay/Persistence';
import { createEnemyFromSpawn, updateEnemy } from '../ai/EnemyAI';
import { updateKestrelBot } from '../ai/KestrelBotAI';
import { createBossEntity, updateBoss } from '../ai/BossAI';
import { AudioEngine } from '../audio/AudioEngine';
import { TitleOverlay } from '../ui/TitleOverlay';
import { HudController } from '../ui/HudController';
import { TouchControls } from '../ui/TouchControls';
import { TutorialCues, type TutorialCueStatus } from '../ui/TutorialCues';

interface ActiveParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  scale0: number;
  colorHex: number;
  kind: 'spark' | 'smoke' | 'shard' | 'ghost' | 'ambient';
}

interface ActiveShockwave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxRadius: number;
  active: boolean;
}

interface ActiveDecal {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

interface PooledGhost {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  active: boolean;
}

interface DoorRuntime {
  def: SectorLayout['doors'][number];
  open: boolean;
  openAnim: number;
  leftLeaf: THREE.Mesh;
  rightLeaf: THREE.Mesh;
  stripMat: THREE.MeshBasicMaterial;
  beaconMat: THREE.ShaderMaterial;
}

interface ActiveFloatingLabel {
  el: HTMLDivElement;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
}

const MAX_DECALS = 36;
const MAX_PARTICLES = 180;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private uiLayer: HTMLElement;
  private vignetteEl: HTMLElement;
  private bleedEl: HTMLElement;
  private flashEl: HTMLElement;
  private tickLayer: HTMLDivElement;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private cameraRig: CameraRig;
  private texFactory: TextureFactory;
  private meshFactory: MeshFactory;
  private envFactory: EnvironmentFactory;
  private atmosphere: AtmosphereSystem;
  private postPipeline: PostPipeline;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private flareLight: THREE.PointLight;
  private muzzleLight: THREE.PointLight;
  private bossAuraLight: THREE.PointLight;
  private sectorGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private decalGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private projGroup = new THREE.Group();

  private sm = new StateMachine();
  private input: InputManager;
  private persistence = new Persistence();
  private audio: AudioEngine;
  private titleOverlay: TitleOverlay;
  private hud: HudController;
  private touchControls: TouchControls;
  private tutorialCues: TutorialCues;
  private motionGraphics: MotionGraphics;
  private compassRing: CompassRing;
  private hitDirRing: HitDirectionRing;
  private dossierModal: DossierModal;
  private achToast: AchievementToast;
  private miniMap: MiniMapOverlay;
  private enemyHpOverlay: EnemyHpOverlay;
  private commsOverlay: CommsOverlay;
  private narrative: NarrativeState = createInitialNarrativeState();
  private pendingChoiceReply: CommsBeat | null = null;
  private destructibles: DestructibleSystem;
  private signage: EnvironmentalSignage;
  private dioramaProps: DioramaPropsEnhancer;
  private footprints: FootprintSystem;
  private snowTrails: DynamicSnowCanvas;
  private slashFx: WeaponSlashFX;
  private chainBolts: ChainBoltFX;
  private projTrails: ProjectileTrailSystem;
  private signalSurge = createSignalSurgeState();
  private parryGlintCooldown = 0;
  private botPingTimer = 0;
  private lastPingCommsAt = -20;
  private floorSonar = { active: false, x: 0, z: 0, progress: 0, color: 0x38bdf8 };
  private practicalLights: THREE.PointLight[] = [];
  private ghostMesh: THREE.Mesh;
  private dashGhosts: PooledGhost[] = [];
  private dashGhostCursor = 0;
  private dashGhostGeo = new THREE.CapsuleGeometry(0.28, 0.72, 4, 8);
  private poolCircleGeo = new THREE.CircleGeometry(1, 24);
  private bossCloneGeo = new THREE.BoxGeometry(0.95, 1.85, 0.95);
  private bossCloneMatTele = new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.35 });
  private bossCloneMatLive = new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.85 });
  private hazardGeo = new THREE.PlaneGeometry(2.05, 2.05).rotateX(-Math.PI / 2);
  private poolGroup = new THREE.Group();
  private decalCursor = 0;
  private projMatCache = new Map<number, THREE.MeshBasicMaterial>();
  private loreTerminals: LoreTerminalEntity[] = [];
  private loreMeshes = new Map<string, { group: THREE.Group; beacon: THREE.Mesh }>();
  private pickups: PickupEntity[] = [];
  private pickupMeshes = new Map<string, THREE.Mesh>();
  private empConsoles: EmpConsoleEntity[] = [];
  private empMeshes = new Map<string, { group: THREE.Group; orb: THREE.Mesh; orbMat: THREE.MeshBasicMaterial }>();
  private signalShrine: SignalShrineState | null = null;
  private shrineVisual: { group: THREE.Group; fill: THREE.Mesh; crystal: THREE.Mesh; ringMat: THREE.MeshBasicMaterial } | null = null;
  private coopTetherLine: THREE.Line | null = null;
  private lowStamWarnCooldown = [0, 0];
  private overclockTimers = [0, 0];
  private lastParryTimeByPlayer: [number, number] = [-10, -10];
  private shrineTickTimer = 0;
  private pendingBarrelBlasts: Array<{ barrel: BarrelEntity; timer: number }> = [];
  private flashTint = 'rgba(255, 255, 255, 0.85)';
  private fpsEma = 60;
  private fpsUiTimer = 0;
  private devMetricsVisible = false;
  private tetherLinePool: Array<{ line: THREE.Line; mat: THREE.LineBasicMaterial; active: boolean }> = [];
  private surfacePoolSlots: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; active: boolean }> = [];
  private surfacePoolTex: THREE.CanvasTexture | null = null;
  private elitesSlain = 0;
  private empOverrides = 0;
  private peakCombo = 1;
  private sectorSplits: number[] = [];
  private splitBadges: Array<{ sector: number; timeLabel: string; deltaLabel: string; tone: 'faster' | 'slower' | 'new' }> = [];
  private animStates: SweeperAnimState[] = [createSweeperAnimState(), createSweeperAnimState()];
  private cratesBroken = 0;
  private lastBossPhase = 1;
  private lastBarkTime = -10;
  private sessionMode: SessionMode = 'CAMPAIGN';
  private activeMutator: DailyMutatorId | undefined;
  private activeMutators = new Set<DailyMutatorId>();
  private ghostSamples: GhostSample[] = [];
  private ghostRecordTimer = 0;
  private killCamTimer = 0;
  private pendingAfterKillCam: (() => void) | null = null;
  private trainingRespawnTimer = 0;
  private endlessWave = 1;
  private endlessWaveDelay = 0;
  private endlessWaitingClear = false;
  private endlessBaseBossHp = 640;
  private endlessVisualSector = 3;
  private reviveWarnTimer = 0;
  private footprintTimers: number[] = [0, 0];

  // Run state
  private runSeed = randomRunSeed();
  private seedCode = '';
  private rng = new SeededRng(1);
  private sectorIndex = 0;
  private theme: SectorTheme = getSectorTheme(0);
  private layout!: SectorLayout;
  private currentRoomIndex = 0;
  private clearedRooms = new Set<number>();
  private score = 0;
  private combo = 1;
  private comboTimer = 0;
  private elapsedSeconds = 0;
  private sectorElapsed = 0;
  private totalKills = 0;
  private totalPerfectDeflects = 0;
  private maxDeflectChain = 0;
  private totalDamageTaken = 0;
  private totalBleedPurged = 0;

  private upgradeStacks: Record<string, number> = {};
  private mods: UpgradeModifiers = computeUpgradeModifiers({});
  private upgradeChoices: UpgradeDef[] = [];

  private worldTimeScale = 1.0;
  private hitstopTimer = 0;
  private endLockoutTimer = 0;
  private flashAlpha = 0;
  private aberrationPulse = 0;
  private flareWash = 0;
  private shieldPulseTimers: number[] = [0, 0];
  private footstepTimers: number[] = [0, 0];
  private roomShaderMats: THREE.ShaderMaterial[] = [];
  private aimReticle: THREE.Mesh;
  private aimReticleMat: THREE.ShaderMaterial;
  private titleTime = 0;
  private projCounter = 0;
  private lastRafTime = 0;
  private rafId = 0;
  private disposed = false;

  // Entities & visuals
  private players: PlayerEntity[] = [];
  private playerRigs: PlayerRig[] = [];
  private bot: BotEntity | null = null;
  private botRig: BotRig | null = null;
  private enemies: EnemyEntity[] = [];
  private enemyRigs = new Map<string, EnemyRig>();
  private boss: BossEntity | null = null;
  private bossRig: BossRig | null = null;
  private bossCloneMeshes = new Map<string, THREE.Mesh>();
  private fallingTileMeshes = new Map<string, THREE.Mesh>();
  private projectiles: ProjectileEntity[] = [];
  private projMeshes = new Map<string, THREE.Mesh>();
  private projShockMeshes = new Map<string, THREE.Mesh>();
  private projLinePool: Array<{ line: THREE.Line; mat: THREE.LineBasicMaterial; active: boolean }> = [];
  private projLines = new Map<string, { line: THREE.Line; mat: THREE.LineBasicMaterial; active: boolean }>();
  private hazards: HazardRingEntity[] = [];
  private hazardMeshes = new Map<string, { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }>();
  private mortarShells = new Map<string, THREE.Mesh>();
  private surfacePools: Array<{ x: number; z: number; radius: number; kind: 'burn' | 'frost'; life: number; slot: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; active: boolean } }> = [];
  private crateRecoils: Array<{ obs: ObstacleBox; mesh: THREE.Object3D; timer: number }> = [];
  private vents: ThermalVentEntity[] = [];
  private ventMeshes = new Map<string, { glow: THREE.Mesh; mat: THREE.ShaderMaterial; fill: THREE.Mesh }>();
  private barrels: BarrelEntity[] = [];
  private barrelMeshes = new Map<string, THREE.Group>();
  private obstacleMeshes = new Map<string, THREE.Object3D>();
  private doors: DoorRuntime[] = [];
  private radarDishes: THREE.Object3D[] = [];
  private beaconChevron: THREE.Mesh | null = null;
  private calloutChevron: THREE.Mesh | null = null;
  private botAimLine: THREE.Line | null = null;

  private particles: ActiveParticle[] = [];
  private particleMesh: THREE.InstancedMesh;
  private particleMat: THREE.MeshBasicMaterial;
  private tmpMat4 = new THREE.Matrix4();
  private tmpQuat = new THREE.Quaternion();
  private tmpScale = new THREE.Vector3();
  private tmpColor = new THREE.Color();
  private tmpUnitX = new THREE.Vector3(1, 0, 0);
  private tmpVelDir = new THREE.Vector3();
  private impactFramePulse = 0;
  private shockwaves: ActiveShockwave[] = [];
  private decals: ActiveDecal[] = [];
  private floatingLabels: ActiveFloatingLabel[] = [];

  private tutorialStatus: TutorialCueStatus = {
    moved: false,
    dashed: false,
    struck: false,
    deflected: false,
  };

  // Shared lightweight FX geometries
  private sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private projSphereGeo = new THREE.SphereGeometry(0.22, 10, 10);
  private projRailGeo = new THREE.BoxGeometry(0.95, 0.12, 0.16);
  private projWaveGeo = new THREE.BoxGeometry(0.45, 0.2, 0.95);
  private projShockGeo = new THREE.ConeGeometry(0.42, 2.2, 12, 1, true);
  private decalGeo = new THREE.CircleGeometry(1, 16);
  private shockGeo = new THREE.RingGeometry(0.75, 1.0, 28);
  private tmpVec = new THREE.Vector3();
  private tmpVec2 = new THREE.Vector3();

  constructor(
    canvas: HTMLCanvasElement,
    uiLayer: HTMLElement,
    vignetteEl: HTMLElement,
    bleedEl: HTMLElement,
    flashEl: HTMLElement
  ) {
    this.canvas = canvas;
    this.uiLayer = uiLayer;
    this.vignetteEl = vignetteEl;
    this.bleedEl = bleedEl;
    this.flashEl = flashEl;

    this.decalGeo.rotateX(-Math.PI / 2);
    this.shockGeo.rotateX(-Math.PI / 2);
    this.poolCircleGeo.rotateX(-Math.PI / 2);
    this.projShockGeo.rotateZ(-Math.PI / 2);
    this.projShockGeo.translate(-1.1, 0, 0);

    this.tickLayer = document.createElement('div');
    this.tickLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;';
    this.uiLayer.appendChild(this.tickLayer);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;

    this.scene = new THREE.Scene();
    this.scene.add(this.sectorGroup, this.decalGroup, this.entityGroup, this.projGroup, this.fxGroup, this.poolGroup);

    this.cameraRig = new CameraRig(window.innerWidth, window.innerHeight);

    this.texFactory = new TextureFactory();
    this.meshFactory = new MeshFactory(this.texFactory);
    this.envFactory = new EnvironmentFactory(this.renderer);
    this.atmosphere = new AtmosphereSystem();
    this.scene.add(this.atmosphere.group);
    this.destructibles = new DestructibleSystem();
    this.scene.add(this.destructibles.group);
    this.signage = new EnvironmentalSignage();
    this.scene.add(this.signage.group);
    this.dioramaProps = new DioramaPropsEnhancer();
    this.scene.add(this.dioramaProps.group);
    this.footprints = new FootprintSystem();
    this.scene.add(this.footprints.group);
    this.snowTrails = new DynamicSnowCanvas();
    this.scene.add(this.snowTrails.mesh);
    this.slashFx = new WeaponSlashFX();
    this.scene.add(this.slashFx.group);
    this.chainBolts = new ChainBoltFX();
    this.scene.add(this.chainBolts.group);
    this.projTrails = new ProjectileTrailSystem();
    this.scene.add(this.projTrails.group);

    this.particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(this.sparkGeo, this.particleMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    this.particleMesh.setColorAt(0, this.tmpColor.setHex(0xffffff));
    this.scene.add(this.particleMesh);

    // Translucent cyan ghost replay silhouette racing along your best run's path!
    this.ghostMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 0.72, 4, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.24, wireframe: true })
    );
    this.ghostMesh.visible = false;
    this.scene.add(this.ghostMesh);

    this.postPipeline = new PostPipeline(
      this.renderer,
      this.scene,
      this.cameraRig.camera,
      window.innerWidth,
      window.innerHeight
    );

    const retGeo = new THREE.PlaneGeometry(1.1, 1.1);
    retGeo.rotateX(-Math.PI / 2);
    this.aimReticleMat = createAimReticleMaterial();
    this.aimReticle = new THREE.Mesh(retGeo, this.aimReticleMat);
    this.aimReticle.position.y = 0.08;
    this.aimReticle.visible = false;
    this.scene.add(this.aimReticle);

    this.hemiLight = new THREE.HemisphereLight(0xbdd6f2, 0x5b6d82, 0.92);
    this.sunLight = new THREE.DirectionalLight(0xffdcb8, 1.9);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 68;
    const sc = 17;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0008;
    this.sunLight.shadow.normalBias = 0.03;
    this.fillLight = new THREE.DirectionalLight(0x9bc0e8, 0.42);
    this.fillLight.position.set(-18, 11, -18);
    this.flareLight = new THREE.PointLight(0xfbbf24, 0, 34, 1.4);
    this.flareLight.position.set(0, 5, 0);
    this.muzzleLight = new THREE.PointLight(0xffc970, 0, 14, 1.8);
    this.muzzleLight.position.set(0, 2, 0);
    this.bossAuraLight = new THREE.PointLight(0xf59e0b, 0, 22, 1.6);
    this.bossAuraLight.position.set(0, 2.2, 0);

    this.scene.add(
      this.hemiLight,
      this.sunLight,
      this.sunLight.target,
      this.fillLight,
      this.flareLight,
      this.muzzleLight,
      this.bossAuraLight
    );

    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);

    this.audio = new AudioEngine(this.persistence.state.muted);
    this.audio.setVolumes(this.persistence.state.musicVol, this.persistence.state.sfxVol);
    this.input = new InputManager(this.canvas);
    this.input.onFirstGesture = () => this.audio.unlock();
    this.input.onBlurPause = () => {
      if (this.sm.state === 'PLAYING') {
        this.togglePause();
      }
    };

    this.dossierModal = new DossierModal(this.uiLayer, {
      onSelectSkin: (skin: SuitSkinId) => {
        this.persistence.setSuitSkin(skin);
        this.audio.playUiClick();
        if (this.sm.state === 'TITLE') {
          this.loadSector(0, this.runSeed, true);
        }
      },
      onSelectLead: (lead) => {
        this.persistence.setLeadSweeper(lead);
        this.audio.playUiClick();
        if (this.sm.state === 'TITLE') {
          this.loadSector(0, this.runSeed, true);
        }
      },
      onReplaySeed: (seedCode, mode) => {
        this.audio.unlock();
        this.audio.playUiClick();
        this.persistence.setRunMode(mode);
        this.startNewRun('CAMPAIGN', seedCode);
      },
      onExportSave: () => {
        const blob = new Blob([this.persistence.exportSaveJson()], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'white-meridian-save.json';
        a.click();
        URL.revokeObjectURL(url);
      },
      onImportSave: (raw) => {
        const ok = this.persistence.importSaveJson(raw);
        if (ok) {
          this.audio.setVolumes(this.persistence.state.musicVol, this.persistence.state.sfxVol);
          this.postPipeline.setQuality(this.persistence.state.settings.graphicsQuality ?? 'high');
        }
        return ok;
      },
      onResetSave: () => {
        this.persistence.resetAll();
        this.audio.setVolumes(this.persistence.state.musicVol, this.persistence.state.sfxVol);
        this.hud.setMuteIcon(false);
        this.titleOverlay.updateMuteIcon();
      },
      onClose: () => {
        this.audio.playUiClick();
        if (this.sm.state === 'TITLE') this.titleOverlay.setVisible(true);
      },
    });

    this.titleOverlay = new TitleOverlay(this.uiLayer, this.persistence, {
      onDeploy: (session: SessionMode) => {
        this.audio.unlock();
        this.audio.playUiClick();
        this.flareWash = 0.72;
        this.startNewRun(session);
      },
      onCoopChange: (mode: CoopMode) => {
        this.persistence.setCoopMode(mode);
        this.audio.playUiClick();
      },
      onRunModeChange: (mode: RunMode) => {
        this.persistence.setRunMode(mode);
        this.audio.playUiClick();
      },
      onLoadoutChange: (loadout: LoadoutSelection) => {
        this.persistence.setLoadout(loadout);
        this.audio.playUiClick();
      },
      onPreviewSector: (idx: number) => {
        this.audio.unlock();
        this.audio.playUiClick();
        this.loadSector(idx, this.runSeed, true);
      },
      onOpenDossier: () => {
        this.audio.unlock();
        this.audio.playUiClick();
        this.openDossier();
      },
      onToggleMute: () => this.toggleMute(),
    });

    this.hud = new HudController(this.uiLayer, {
      onPauseToggle: () => this.togglePause(),
      onMuteToggle: () => this.toggleMute(),
      onVolumeChange: (m, s) => {
        this.persistence.setAudioVolumes(m, s);
        this.audio.setVolumes(m, s);
      },
      onSettingsChange: (next) => {
        this.persistence.setSettings(next);
        if (next.graphicsQuality) {
          this.postPipeline.setQuality(next.graphicsQuality);
        }
        this.hud.setFpsReadout(
          this.devMetricsVisible || Boolean(this.persistence.state.settings.showFps),
          this.fpsEma,
          this.postPipeline.lastDrawCalls
        );
        this.audio.playUiClick();
      },
      onOpenDossier: () => {
        this.audio.playUiClick();
        this.openDossier();
      },
      onRestart: () => {
        this.audio.unlock();
        this.startNewRun();
      },
      onReturnTitle: () => this.returnToTitle(),
      onSelectUpgrade: (id: UpgradeId) => this.pickUpgrade(id),
      onNextSector: () => this.advanceToNextSector(),
      onStoryChoice: (optionId: string) => this.applyStoryChoice(optionId),
    });
    this.hud.setMuteIcon(this.persistence.state.muted);

    this.touchControls = new TouchControls(this.uiLayer, this.input.touch, () => this.audio.unlock());
    this.tutorialCues = new TutorialCues(this.uiLayer);
    this.motionGraphics = new MotionGraphics(this.uiLayer);
    this.compassRing = new CompassRing(this.uiLayer);
    this.hitDirRing = new HitDirectionRing(this.uiLayer);
    this.achToast = new AchievementToast(this.uiLayer);
    this.miniMap = new MiniMapOverlay(this.uiLayer);
    this.miniMap.setVisible(false);
    this.enemyHpOverlay = new EnemyHpOverlay(this.uiLayer);
    this.commsOverlay = new CommsOverlay(this.uiLayer, (freqHz, corrupted, speaker) => {
      this.audio.playRadioChirp(freqHz, corrupted, speaker);
      this.persistence.archiveCommsBeats(this.commsOverlay.getHistory());
    });

    // Pre-allocate zero-alloc pools for shockwaves (18), floor decals (36), and dash ghosts (10)
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
      const mesh = new THREE.Mesh(this.shockGeo, mat);
      mesh.visible = false;
      this.poolGroup.add(mesh);
      this.shockwaves.push({ mesh, mat, life: 0, maxLife: 0.3, maxRadius: 2, active: false });
    }
    for (let i = 0; i < MAX_DECALS; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x1e1b18, transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(this.decalGeo, mat);
      mesh.visible = false;
      this.poolGroup.add(mesh);
      this.decals.push({ mesh, mat });
    }
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(this.dashGhostGeo, mat);
      mesh.visible = false;
      this.poolGroup.add(mesh);
      this.dashGhosts.push({ mesh, mat, life: 0, active: false });
    }
    for (let i = 0; i < 64; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(1, 0, 0),
      ]);
      const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
      const line = new THREE.Line(geo, mat);
      line.position.y = 0.76;
      line.visible = false;
      this.poolGroup.add(line);
      this.projLinePool.push({ line, mat, active: false });
    }
    for (let i = 0; i < 8; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]);
      const mat = new THREE.LineBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.78 });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      this.poolGroup.add(line);
      this.tetherLinePool.push({ line, mat, active: false });
    }
    const spCanvas = document.createElement('canvas');
    spCanvas.width = 128;
    spCanvas.height = 128;
    const spCtx = spCanvas.getContext('2d')!;
    const spGrad = spCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
    spGrad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
    spGrad.addColorStop(0.48, 'rgba(255,255,255,0.68)');
    spGrad.addColorStop(0.78, 'rgba(255,255,255,0.22)');
    spGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    spCtx.fillStyle = spGrad;
    spCtx.fillRect(0, 0, 128, 128);
    this.surfacePoolTex = new THREE.CanvasTexture(spCanvas);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.surfacePoolTex,
        color: 0xf97316,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.poolCircleGeo, mat);
      mesh.visible = false;
      this.poolGroup.add(mesh);
      this.surfacePoolSlots.push({ mesh, mat, active: false });
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleMuteHotkey);

    // Load live animated Sector 1 Alpine Radio Village diorama behind Title Screen!
    // Load live animated Sector 1 Alpine Radio Village diorama (or DEV query sector preview!)
    // Parse shared challenge URL (?seed=XXXXXX&mode=pure) automatically on load
    const challenge = parseChallengeParams();
    if (challenge?.runMode) {
      this.persistence.setRunMode(challenge.runMode);
    }
    if (import.meta.env.DEV) {
      const params = new URLSearchParams(window.location.search);
      const qSector = params.get('sector');
      if (qSector !== null) {
        const sIdx = Math.max(0, Math.min(4, parseInt(qSector, 10) || 0));
        const toBoss = params.get('boss') === '1';
        this.runSeed = randomRunSeed();
        this.seedCode = encodeSeedCode(this.runSeed);
        this.loadSector(sIdx, this.runSeed, false);
        this.sm.force('PLAYING');
        this.titleOverlay.setVisible(false);
        if (toBoss) {
          const br = this.layout.rooms[this.layout.bossArenaIndex];
          this.currentRoomIndex = this.layout.bossArenaIndex;
          if (this.players[0]) {
            this.players[0].x = br.centerX;
            this.players[0].z = br.centerZ + 6.2;
          }
          if (this.bot) {
            this.bot.x = br.centerX + 2.2;
            this.bot.z = br.centerZ + 6.5;
          }
          this.cameraRig.snap(br.centerX, br.centerZ - 0.5, br.shape === 'circle' ? 14.2 : 12.8);
        }
      } else {
        this.cameraRig.setVictoryOrbit(false);
    this.motionGraphics.triggerWipe();
    this.loadSector(0, randomRunSeed(), true);
        this.sm.force('TITLE');
        this.titleOverlay.setVisible(true);
      }
    } else {
      this.cameraRig.setVictoryOrbit(false);
    this.motionGraphics.triggerWipe();
    this.loadSector(0, randomRunSeed(), true);
      this.sm.force('TITLE');
      this.titleOverlay.setVisible(true);
    }

    // Development-only QA hook for visually inspecting all 5 sectors & bosses directly
    if (import.meta.env.DEV) {
      const dbg = {
        jumpSector: (idx: number, toBoss = false) => {
          this.audio.unlock();
          this.hud.hideModal();
          this.titleOverlay.setVisible(false);
          const clamped = Math.max(0, Math.min(4, idx));
          this.loadSector(clamped, this.runSeed, false);
          this.sm.force('PLAYING');
          if (toBoss) {
            const br = this.layout.rooms[this.layout.bossArenaIndex];
            this.currentRoomIndex = this.layout.bossArenaIndex;
            if (this.players[0]) {
              this.players[0].x = br.centerX;
              this.players[0].z = br.centerZ + 6.2;
            }
            if (this.bot) {
              this.bot.x = br.centerX + 2.2;
              this.bot.z = br.centerZ + 6.5;
            }
            this.cameraRig.snap(br.centerX, br.centerZ - 0.5, br.shape === 'circle' ? 14.2 : 12.8);
          }
        },
        getState: () => ({
          state: this.sm.state,
          sectorIndex: this.sectorIndex,
          timeScale: this.worldTimeScale,
          room: this.currentRoomIndex,
        }),
      };
      (window as unknown as { __WM_DEBUG__?: typeof dbg }).__WM_DEBUG__ = dbg;
    }

    this.lastRafTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h, false);
    this.cameraRig.resize(w, h);
    this.postPipeline.resize(w, h);
  };

  private handleMuteHotkey = (e: KeyboardEvent): void => {
    const tgt = e.target as HTMLElement | null;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA')) return;
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'KeyM' && (this.sm.state === 'TITLE' || this.persistence.state.coopMode !== '2P_COOP')) {
      this.toggleMute();
    } else if (e.code === 'KeyH' && this.sm.state === 'PAUSED') {
      this.hud.togglePhotoMode();
    } else if (e.code === 'KeyN' && this.sm.state === 'PLAYING') {
      this.commsOverlay.skipCurrent();
    } else if (e.code === 'F3') {
      e.preventDefault();
      this.devMetricsVisible = !this.devMetricsVisible;
      this.hud.setFpsReadout(
        this.devMetricsVisible || Boolean(this.persistence.state.settings.showFps),
        this.fpsEma,
        this.postPipeline.lastDrawCalls
      );
    }
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleMuteHotkey);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.input.dispose();
    this.titleOverlay.dispose();
    this.hud.dispose();
    this.touchControls.dispose();
    this.tutorialCues.dispose();
    this.motionGraphics.dispose();
    this.compassRing.dispose();
    this.hitDirRing.dispose();
    this.achToast.dispose();
    this.miniMap.dispose();
    this.enemyHpOverlay.dispose();
    this.commsOverlay.dispose();
    this.dossierModal.dispose();
    this.destructibles.dispose();
    this.signage.clear();
    this.dioramaProps.clear();
    this.footprints.dispose();
    this.snowTrails.dispose();
    this.slashFx.dispose();
    this.chainBolts.dispose();
    this.projTrails.dispose();
    this.ghostMesh.geometry.dispose();
    (this.ghostMesh.material as THREE.Material).dispose();
    this.dashGhostGeo.dispose();
    this.poolCircleGeo.dispose();
    this.bossCloneGeo.dispose();
    this.bossCloneMatTele.dispose();
    this.bossCloneMatLive.dispose();
    this.hazardGeo.dispose();
    for (const pl of this.projLinePool) {
      pl.line.geometry.dispose();
      pl.mat.dispose();
    }
    this.projLinePool.length = 0;
    for (const tl of this.tetherLinePool) {
      tl.line.geometry.dispose();
      tl.mat.dispose();
    }
    this.tetherLinePool.length = 0;
    for (const sl of this.surfacePoolSlots) sl.mat.dispose();
    this.surfacePoolSlots.length = 0;
    this.surfacePoolTex?.dispose();
    this.surfacePoolTex = null;
    for (const sw of this.shockwaves) sw.mat.dispose();
    this.shockwaves.length = 0;
    for (const dc of this.decals) dc.mat.dispose();
    this.decals.length = 0;
    for (const dg of this.dashGhosts) dg.mat.dispose();
    this.dashGhosts.length = 0;
    for (const [, pm] of this.projMatCache) pm.dispose();
    this.projMatCache.clear();
    this.clearDynamicScene();
    this.atmosphere.clear();
    this.envFactory.dispose();
    this.postPipeline.dispose();
    if (this.coopTetherLine) {
      this.coopTetherLine.geometry.dispose();
      (this.coopTetherLine.material as THREE.Material).dispose();
      this.coopTetherLine = null;
    }
    this.aimReticle.geometry.dispose();
    this.aimReticleMat.dispose();
    this.meshFactory.dispose();
    this.texFactory.dispose();
    this.particleMesh.dispose();
    this.particleMat.dispose();
    this.sparkGeo.dispose();
    this.projSphereGeo.dispose();
    this.projRailGeo.dispose();
    this.projWaveGeo.dispose();
    this.projShockGeo.dispose();
    this.decalGeo.dispose();
    this.shockGeo.dispose();
    this.renderer.dispose();
  }

  private toggleMute(): void {
    const next = !this.persistence.state.muted;
    this.persistence.setMuted(next);
    this.audio.setMuted(next);
    this.hud.setMuteIcon(next);
    this.titleOverlay.updateMuteIcon();
  }

  private checkAchievements(extra: Partial<AchievementContext> = {}): void {
    const newly = evaluateAchievements(
      {
        career: this.persistence.state.career,
        logsCount: this.persistence.state.collectedLogs.length,
        bossRushBest: this.persistence.state.bossRushBest,
        endlessBestWave: this.persistence.state.endlessBestWave,
        ...extra,
      },
      new Set(this.persistence.state.achievements)
    );
    if (newly.length > 0) {
      this.persistence.unlockAchievements(newly.map((a) => a.id));
      for (const a of newly) {
        this.achToast.enqueue(a);
      }
      this.audio.playRankUp();
    }
  }

  private openDossier(): void {
    const mergedTxs = new Map<string, CommsBeat>();
    for (const b of this.persistence.state.radioArchive ?? []) mergedTxs.set(b.id, b);
    for (const b of this.commsOverlay.getHistory()) mergedTxs.set(b.id, b);
    const activeChoices =
      this.narrative.choicesMade.length > 0
        ? this.narrative.choicesMade
        : this.persistence.state.lastChoices ?? [];
    this.dossierModal.show({
      stats: this.persistence.state.career,
      collectedLogs: this.persistence.state.collectedLogs,
      achievements: this.persistence.state.achievements,
      claimedBounties: this.persistence.state.claimedBounties ?? [],
      currentSkin: this.persistence.state.suitSkin,
      leadSweeper: this.persistence.state.leadSweeper,
      unlockedSkins: this.persistence.getUnlockedSkins(),
      bossRushBest: this.persistence.state.bossRushBest,
      endlessBestWave: this.persistence.state.endlessBestWave ?? 0,
      runHistory: this.persistence.state.runHistory ?? [],
      endingsSeen: this.persistence.state.endingsSeen ?? [],
      transcripts: Array.from(mergedTxs.values()),
      arcSummary: getStoryArcSummary(this.narrative),
      choicesMade: activeChoices,
      bestBond: this.persistence.state.bestBond ?? 0,
      bestResolve: this.persistence.state.bestResolve ?? 0,
      maxDrift: this.persistence.state.maxDrift ?? 0,
    });
  }

  private togglePause(): void {
    if (this.sm.state === 'PLAYING') {
      this.input.clearAll();
      this.sm.transition('PAUSED');
      this.audio.setPaused(true);
      const buildItems = Object.entries(this.upgradeStacks)
        .filter(([, n]) => n > 0)
        .map(([id, stacks]) => {
          const def = UPGRADE_POOL.find((u) => u.id === id);
          return { label: def?.name ?? id, stacks, accent: def?.accent ?? '#38bdf8' };
        });
      this.hud.showPauseModal(
        this.seedCode,
        this.persistence.state.runMode,
        this.persistence.state.musicVol,
        this.persistence.state.sfxVol,
        buildItems,
        getActiveSynergies(this.upgradeStacks),
        { ...this.persistence.state.settings },
        getNearSynergies(this.upgradeStacks),
        this.narrative
      );
      this.touchControls.setVisible(false);
    } else if (this.sm.state === 'PAUSED') {
      const target = this.sm.resumeState;
      this.dossierModal.hide();
      this.hud.hideModal();
      this.sm.transition(target);
      this.audio.setPaused(false);
      this.touchControls.setVisible(target === 'PLAYING');
    }
  }

  private returnToTitle(): void {
    this.audio.setPaused(false);
    this.input.clearAll();
    this.hud.hideModal();
    this.sm.force('TITLE');
    this.cameraRig.setVictoryOrbit(false);
    this.motionGraphics.triggerWipe();
    this.loadSector(0, randomRunSeed(), true);
    this.titleOverlay.setVisible(true);
    this.touchControls.setVisible(false);
    this.audio.setMusicIntensity(0.18);
  }

  public startNewRun(sessionMode: SessionMode = 'CAMPAIGN', overrideSeedCode?: string): void {
    this.input.clearAll();
    this.hud.hideModal();
    this.titleOverlay.setVisible(false);

    this.sessionMode = sessionMode;
    this.activeMutator = undefined;
    this.activeMutators.clear();
    const challenge = parseChallengeParams();

    if (overrideSeedCode) {
      this.seedCode = overrideSeedCode.toUpperCase().slice(0, 6);
      this.runSeed = decodeSeedFromCode(this.seedCode);
    } else if (sessionMode === 'DAILY') {
      const daily = getDailyChallenge();
      this.runSeed = daily.seedNumber;
      this.seedCode = daily.seedCode;
      this.activeMutator = daily.mutator.id;
      this.activeMutators.add(daily.mutator.id);
    } else if (sessionMode === 'CAMPAIGN' && challenge) {
      this.runSeed = challenge.seedNumber;
      this.seedCode = challenge.seedCode;
    } else {
      this.runSeed = randomRunSeed();
      this.seedCode = encodeSeedCode(this.runSeed);
    }
    if (sessionMode === 'CAMPAIGN' || sessionMode === 'ENDLESS') {
      for (const m of this.persistence.state.customMutators ?? []) {
        this.activeMutators.add(m);
      }
      if (!this.activeMutator && this.activeMutators.size > 0) {
        this.activeMutator = Array.from(this.activeMutators)[0];
      }
    }

    this.rng = new SeededRng(this.runSeed);
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.elapsedSeconds = 0;
    this.totalKills = 0;
    this.totalPerfectDeflects = 0;
    this.maxDeflectChain = 0;
    this.totalDamageTaken = 0;
    this.totalBleedPurged = 0;
    this.upgradeStacks = {};
    this.mods = computeUpgradeModifiers({});
    this.worldTimeScale = 1.0;
    this.hitstopTimer = 0;
    this.endLockoutTimer = 0;
    this.killCamTimer = 0;
    this.pendingAfterKillCam = null;
    this.trainingRespawnTimer = 0;
    this.cratesBroken = 0;
    this.elitesSlain = 0;
    this.empOverrides = 0;
    this.peakCombo = 1;
    this.sectorSplits = [];
    this.splitBadges = [];
    this.lowStamWarnCooldown = [0, 0];
    this.overclockTimers = [0, 0];
    this.lastParryTimeByPlayer = [-10, -10];
    this.lastBossPhase = 1;
    this.lastBarkTime = -10;
    this.lastPingCommsAt = -20;
    this.narrative = createInitialNarrativeState();
    this.pendingChoiceReply = null;
    this.commsOverlay.clear();
    this.commsOverlay.clearHistory();
    this.animStates = [createSweeperAnimState(), createSweeperAnimState()];
    this.audio.setBossPhaseTempo(1);
    this.ghostSamples = [];
    this.ghostRecordTimer = 0;
    this.flashAlpha = 0;
    this.aberrationPulse = 0;
    this.flareWash = 0;
    this.shieldPulseTimers = [0, 0];
    this.footstepTimers = [0, 0];
    this.footprintTimers = [0, 0];
    this.cameraRig.clearCinematics();
    this.tutorialStatus = { moved: false, dashed: false, struck: false, deflected: false };

    this.cameraRig.setVictoryOrbit(false);
    this.motionGraphics.triggerWipe();
    this.loadSector(sessionMode === 'ENDLESS' ? 3 : 0, this.runSeed, false);
    this.endlessWave = 1;
    this.endlessWaveDelay = 0;
    this.endlessWaitingClear = false;
    this.endlessVisualSector = 3;
    this.reviveWarnTimer = 0;

    // Boss Rush jumps directly into Sector 1 Boss Arena; Endless uses Sector 4 circular arena!
    if (sessionMode === 'BOSS_RUSH') {
      const br = this.layout.rooms[this.layout.bossArenaIndex];
      this.currentRoomIndex = this.layout.bossArenaIndex;
      this.placeSquadInArena(br, 6.2);
      this.cameraRig.snap(br.centerX, br.centerZ - 0.5, 12.8);
      this.commsOverlay.enqueue(
        getSessionIntroBeat('BOSS_RUSH', this.persistence.state.leadSweeper ?? 'vera', this.persistence.state.coopMode === '1P_BOT')
      );
    } else if (sessionMode === 'ENDLESS') {
      const br = this.layout.rooms[this.layout.bossArenaIndex];
      this.currentRoomIndex = this.layout.bossArenaIndex;
      // Purge off-arena hallway enemies cleanly for focused framing & FPS!
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const en = this.enemies[i];
        if (en.roomIndex !== this.layout.bossArenaIndex) {
          const rig = this.enemyRigs.get(en.id);
          if (rig) this.entityGroup.remove(rig.root);
          this.enemyRigs.delete(en.id);
          this.enemies.splice(i, 1);
        }
      }
      this.placeSquadInArena(br, 3.2);
      if (this.boss) {
        this.boss.defeated = true;
        this.boss.active = false;
      }
      if (this.bossRig) this.bossRig.root.visible = false;
      this.spawnEndlessWave(1);
      this.cameraRig.snap(br.centerX, br.centerZ, 14.2);
      this.commsOverlay.enqueue(
        getSessionIntroBeat('ENDLESS', this.persistence.state.leadSweeper ?? 'vera', this.persistence.state.coopMode === '1P_BOT')
      );
      this.hud.showRadioLog('ENDLESS', 'BORE-SHAFT ARENA', 'Survive escalating waves. Upgrades every 2 waves; Boss every 5.');
    } else if (sessionMode === 'TRAINING') {
      for (const v of this.vents) v.maxCooldown = 3.0;
      this.commsOverlay.enqueue(
        getSessionIntroBeat('TRAINING', this.persistence.state.leadSweeper ?? 'vera', this.persistence.state.coopMode === '1P_BOT')
      );
      this.hud.showRadioLog('RANGE 00', 'DEFLECT CHAMBER', 'Practice Perfect Deflects [RMB/K], Strikes [LMB/J], and Meridian Pulse [Q/E].');
    } else {
      this.cameraRig.triggerSectorIntro();
      this.commsOverlay.enqueue(
        getPrologueBeats(
          this.persistence.state.leadSweeper ?? 'vera',
          this.persistence.state.coopMode === '1P_BOT'
        )
      );
      this.hud.showRadioLog(
        this.theme.code,
        this.activeMutators.size > 1
          ? `${this.theme.name} · ${this.activeMutators.size} PACTS`
          : this.activeMutator
            ? `${this.theme.name} · ${this.activeMutator.toUpperCase().replace('_', ' ')}`
            : this.theme.name,
        this.theme.radioLog
      );
    }
    this.sm.force('PLAYING');
    this.touchControls.setVisible(true);
    this.motionGraphics.triggerSectorStinger(
      this.sectorIndex,
      sessionMode === 'BOSS_RUSH'
        ? 'BOSS RUSH'
        : sessionMode === 'ENDLESS'
          ? 'ENDLESS'
          : sessionMode === 'TRAINING'
            ? 'RANGE 00'
            : this.theme.code,
      sessionMode === 'TRAINING'
        ? 'DEFLECT CHAMBER'
        : sessionMode === 'BOSS_RUSH'
          ? 'GAUNTLET 01–05'
          : sessionMode === 'ENDLESS'
            ? 'WAVE 01'
            : this.theme.name,
      this.theme.accentHex
    );
    this.audio.setMusicIntensity(sessionMode === 'BOSS_RUSH' ? 0.92 : sessionMode === 'ENDLESS' ? 0.72 : 0.45);
  }

  private getActiveLoadout(): LoadoutSelection {
    if (this.persistence.state.runMode === 'PURE_SKILL') {
      return { vane: 'standard', bot: 'spotter', perk: 'none' };
    }
    return this.persistence.state.loadout;
  }

  private clearGroup(grp: THREE.Group): void {
    while (grp.children.length > 0) {
      grp.remove(grp.children[0]);
    }
  }

  private clearDynamicScene(): void {
    this.clearGroup(this.sectorGroup);
    this.clearGroup(this.decalGroup);
    this.clearGroup(this.entityGroup);
    this.clearGroup(this.projGroup);
    this.clearGroup(this.fxGroup);

    this.particles.length = 0;
    this.particleMesh.count = 0;
    for (const sw of this.shockwaves) {
      sw.active = false;
      sw.life = 0;
      sw.mesh.visible = false;
    }
    for (const d of this.decals) {
      d.mesh.visible = false;
    }
    this.decalCursor = 0;
    for (const g of this.dashGhosts) {
      g.active = false;
      g.life = 0;
      g.mesh.visible = false;
    }
    for (const fl of this.floatingLabels) {
      fl.el.remove();
    }
    this.floatingLabels.length = 0;

    this.enemyRigs.clear();
    for (const [, sm] of this.projShockMeshes) {
      (sm.material as THREE.Material).dispose();
    }
    this.projShockMeshes.clear();
    this.projMeshes.clear();
    for (const [, ln] of this.projLines) {
      ln.active = false;
      ln.line.visible = false;
      ln.mat.opacity = 0;
    }
    this.projLines.clear();
    for (const [, hm] of this.hazardMeshes) {
      hm.mat.dispose();
    }
    this.hazardMeshes.clear();
    for (const [, ms] of this.mortarShells) {
      this.fxGroup.remove(ms);
    }
    this.mortarShells.clear();
    for (const sp of this.surfacePools) {
      sp.slot.active = false;
      sp.slot.mesh.visible = false;
    }
    this.surfacePools.length = 0;
    this.killCamTimer = 0;
    this.pendingAfterKillCam = null;
    this.impactFramePulse = 0;
    this.flareWash = 0;
    this.aberrationPulse = 0;
    this.crateRecoils.length = 0;
    this.pendingBarrelBlasts.length = 0;
    for (const pl of this.practicalLights) {
      this.sectorGroup.remove(pl);
    }
    this.practicalLights.length = 0;
    for (const [, m] of this.bossCloneMeshes) {
      this.fxGroup.remove(m);
    }
    this.bossCloneMeshes.clear();
    this.loreMeshes.clear();
    this.loreTerminals.length = 0;
    this.pickupMeshes.clear();
    this.pickups.length = 0;
    this.empMeshes.clear();
    this.empConsoles.length = 0;
    if (this.shrineVisual) {
      this.fxGroup.remove(this.shrineVisual.group);
      this.shrineVisual.group.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) (m.material as THREE.Material).dispose();
      });
      this.shrineVisual = null;
    }
    this.signalShrine = null;
    for (const tl of this.tetherLinePool) {
      tl.line.visible = false;
      tl.active = false;
    }
    for (const [, m] of this.fallingTileMeshes) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.fallingTileMeshes.clear();
    if (this.beaconChevron) {
      this.beaconChevron.geometry.dispose();
      (this.beaconChevron.material as THREE.Material).dispose();
      this.beaconChevron = null;
    }
    if (this.calloutChevron) {
      this.calloutChevron.geometry.dispose();
      (this.calloutChevron.material as THREE.Material).dispose();
      this.calloutChevron = null;
    }
    if (this.botAimLine) {
      this.botAimLine.geometry.dispose();
      (this.botAimLine.material as THREE.Material).dispose();
      this.botAimLine = null;
    }
    this.ventMeshes.clear();
    this.barrelMeshes.clear();
    this.obstacleMeshes.clear();
    this.doors.length = 0;
    this.radarDishes.length = 0;
    this.projectiles.length = 0;
    this.hazards.length = 0;
    this.enemies.length = 0;
    this.vents.length = 0;
    this.barrels.length = 0;
    for (const pr of this.playerRigs) {
      pr.scarf.dispose();
    }
    this.playerRigs.length = 0;
    this.boss = null;
    this.bossRig = null;
    this.botRig = null;
    this.beaconChevron = null;
    this.calloutChevron = null;
    this.botAimLine = null;
    this.roomShaderMats.length = 0;

    this.atmosphere.clear();
    this.destructibles.clear();
    this.signage.clear();
    this.dioramaProps.clear();
    this.footprints.clear();
    this.slashFx.clear();
    this.chainBolts.clear();
    this.projTrails.clear();
    this.meshFactory.dispose();
    this.texFactory.dispose();
  }

  private applyThemeLighting(theme: SectorTheme): void {
    this.scene.background = new THREE.Color(theme.background);
    this.scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear, theme.fogFar);
    this.scene.environment = this.envFactory.buildSectorEnvironment(theme);
    this.scene.environmentIntensity = theme.index >= 3 ? 0.78 : theme.index === 2 ? 0.56 : 0.28;
    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity * (theme.index <= 1 ? 0.76 : 0.92);
    this.sunLight.color.setHex(theme.sunColor);
    this.sunLight.intensity = theme.sunIntensity * (theme.index <= 1 ? 1.0 : 1.08);
    this.fillLight.color.setHex(theme.fillColor);
    this.fillLight.intensity = theme.fillIntensity * (theme.index >= 2 ? 1.08 : 0.9);
    this.flareLight.intensity = 0;
    this.muzzleLight.intensity = 0;
    this.bossAuraLight.intensity = 0;
    this.postPipeline.setBloomIntensity(theme.index >= 3 ? 0.34 : 0.16, theme.index >= 3 ? 0.86 : 1.08);
    this.postPipeline.setQuality(this.persistence.state.settings.graphicsQuality ?? 'high');
    this.audio.setSector(theme);
  }

  private loadSector(index: number, seed: number, isTitleDemo: boolean): void {
    this.clearDynamicScene();
    this.sectorIndex = index;
    this.theme = getSectorTheme(index);
    this.layout = generateSectorLayout(seed, index);
    this.currentRoomIndex = 0;
    this.clearedRooms.clear();
    this.sectorElapsed = 0;
    this.applyThemeLighting(this.theme);

    // Build all sector rooms, doors, vents, barrels, and exterior props
    for (const room of this.layout.rooms) {
      const built = this.meshFactory.buildRoomMesh(room, this.theme);
      this.sectorGroup.add(built.group);
      built.obstacleMeshes.forEach((v, k) => this.obstacleMeshes.set(k, v));
      built.ventMeshes.forEach((v, k) => this.ventMeshes.set(k, v));
      built.barrelMeshes.forEach((v, k) => this.barrelMeshes.set(k, v));
      this.radarDishes.push(...built.radarDishes);
      this.roomShaderMats.push(...built.shaderMaterials);

      for (const ventDef of room.vents) {
        this.vents.push({
          ...ventDef,
          cooldown: 0,
          maxCooldown: 14.0,
          activeGlow: 1.0,
        });
      }
      for (const bDef of room.barrels) {
        this.barrels.push({
          ...bDef,
          hp: 15,
          exploded: false,
        });
      }
      if (!isTitleDemo) {
        for (const sp of room.spawns) {
          const enemy = createEnemyFromSpawn(sp, index);
          const ascHp = getAscensionDef(this.persistence.state.ascension).enemyHpMult;
          if (ascHp > 1) {
            enemy.maxHp = Math.round(enemy.maxHp * ascHp);
            enemy.hp = enemy.maxHp;
          }
          this.enemies.push(enemy);
          const rig = this.meshFactory.buildEnemyRig(enemy.archetype, enemy.elite);
          rig.root.position.set(enemy.x, enemy.y, enemy.z);
          this.entityGroup.add(rig.root);
          this.enemyRigs.set(enemy.id, rig);
        }
      }
    }

    // Scatter 2 collectible Field Log terminals once per sector (Rooms 0 & 2)!
    if (!isTitleDemo) {
      const sectorLogs = FIELD_LOGS.filter((l) => l.sectorIndex === index);
      sectorLogs.forEach((log, li) => {
        if (this.persistence.state.collectedLogs.includes(log.id)) return;
        const rTarget = this.layout.rooms[Math.min(this.layout.rooms.length - 2, li === 0 ? 0 : 2)];
        const lx = rTarget.centerX + (li === 0 ? 6.4 : -6.6);
        const lz = rTarget.centerZ + (li === 0 ? -4.2 : 3.2);
        const lt: LoreTerminalEntity = {
          id: `lt_${log.id}`,
          logId: log.id,
          roomIndex: rTarget.index,
          x: lx,
          z: lz,
          collected: false,
        };
        this.loreTerminals.push(lt);
        const vis = this.meshFactory.buildLoreTerminalMesh(this.theme.doorGlow);
        vis.group.position.set(lx, 0, lz);
        this.sectorGroup.add(vis.group);
        this.loreMeshes.set(lt.id, vis);
      });

      // Interactive EMP Override Console inside Room 1 (rewarding flanking tactics!)
      const empRoom = this.layout.rooms[1];
      if (empRoom) {
        const ec: EmpConsoleEntity = {
          id: `emp_${index}`,
          roomIndex: empRoom.index,
          x: empRoom.centerX + 7.2,
          z: empRoom.centerZ + 3.6,
          used: false,
        };
        this.empConsoles.push(ec);
        const vis = this.meshFactory.buildEmpConsoleMesh();
        vis.group.position.set(ec.x, 0, ec.z);
        this.sectorGroup.add(vis.group);
        this.empMeshes.set(ec.id, vis);
      }
    }

    for (const doorDef of this.layout.doors) {
      const dm = this.meshFactory.buildDoorMesh(doorDef, this.theme);
      this.sectorGroup.add(dm.group);
      this.doors.push({
        def: doorDef,
        open: false,
        openAnim: 0,
        leftLeaf: dm.leftLeaf,
        rightLeaf: dm.rightLeaf,
        stripMat: dm.stripMat,
        beaconMat: dm.beaconMat,
      });
    }

    for (const prop of this.layout.props) {
      this.sectorGroup.add(this.meshFactory.buildPropMesh(prop, this.theme, this.radarDishes));
    }

    // Batch ALL static geometry across all rooms + exterior spruce groves, boulders, dishes & decals in one pass!
    const staticExclude = new Set<THREE.Object3D>(this.radarDishes);
    for (const v of this.ventMeshes.values()) {
      staticExclude.add(v.glow);
      staticExclude.add(v.fill);
    }
    for (const dm of this.loreMeshes.values()) staticExclude.add(dm.group);
    for (const em of this.empMeshes.values()) staticExclude.add(em.group);
    for (const d of this.doors) {
      staticExclude.add(d.leftLeaf);
      staticExclude.add(d.rightLeaf);
      if (d.leftLeaf.parent) staticExclude.add(d.leftLeaf.parent);
    }
    const staticKeepSeparate = new Set<THREE.Object3D>(this.barrelMeshes.values());
    for (const room of this.layout.rooms) {
      for (const obs of room.obstacles) {
        if (obs.destructible || obs.dynamicY !== undefined) {
          const og = this.obstacleMeshes.get(obs.id);
          if (og) staticKeepSeparate.add(og);
        }
      }
    }
    this.meshFactory.batchSectorStatic(this.sectorGroup, staticExclude, staticKeepSeparate);

    // Wayfinding meridian beacon chevron (points north when room is cleared!)
    const chevGeo = new THREE.ConeGeometry(0.55, 1.15, 3);
    chevGeo.rotateX(-Math.PI / 2);
    const chevMat = new THREE.MeshBasicMaterial({
      color: this.theme.doorGlow,
      transparent: true,
      opacity: 0.88,
    });
    this.beaconChevron = new THREE.Mesh(chevGeo, chevMat);
    this.beaconChevron.visible = false;
    this.fxGroup.add(this.beaconChevron);

    // KESTREL incoming deflectable shot callout chevron
    const callGeo = new THREE.OctahedronGeometry(0.24, 0);
    const callMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    this.calloutChevron = new THREE.Mesh(callGeo, callMat);
    this.calloutChevron.visible = false;
    this.fxGroup.add(this.calloutChevron);

    // Spawn players (preserve partial HP progression if transitioning between sectors)
    const loadout = this.getActiveLoadout();
    const vaneDef = getVaneVariant(loadout.vane);
    const coop = this.persistence.state.coopMode;
    const playerCount = coop === '2P_COOP' && !isTitleDemo ? 2 : 1;

    const oldPlayers = this.players;
    this.players = [];
    for (let i = 0; i < playerCount; i++) {
      const sp = this.layout.playerSpawns[i] ?? this.layout.playerSpawns[0];
      const maxHp = 100 + this.mods.maxHpBonus;
      const carryHp =
        !isTitleDemo && index > 0 && oldPlayers[i]
          ? Math.min(maxHp, Math.max(Math.round(maxHp * 0.55), oldPlayers[i].hp + 25))
          : maxHp;
      const maxDash = 2 + this.mods.extraDashCharges;
      const p: PlayerEntity = {
        id: i,
        label: i === 0 ? 'P1' : 'P2',
        x: sp.x,
        z: sp.z,
        vx: 0,
        vz: 0,
        aimAngle: -Math.PI / 2,
        hp: carryHp,
        maxHp,
        stamina: 100,
        maxStamina: 100,
        bleedStacks: 0,
        bleedTimer: 0,
        dashCharges: maxDash,
        maxDashCharges: maxDash,
        dashRechargeTimer: 0,
        dashActiveTimer: 0,
        dashDirX: 0,
        dashDirZ: -1,
        dashIframeTimer: 0,
        strikeTimer: 0,
        strikeCooldown: 0,
        strikeSwingDir: 1,
        strikeComboStep: 0,
        strikeFollowupTimer: 0,
        strikeHitIds: new Set(),
        guarding: false,
        guardTimer: 0,
        perfectWindowTimer: 0,
        guardBreakTimer: 0,
        deflectChain: 0,
        deflectChainTimer: 0,
        invulnTimer: 0,
        flashTimer: 0,
        activity: 0,
        actionImpulse: 0,
        squash: 1,
        downed: false,
        reviveProgress: 0,
        ventProgress: 0,
        onVentId: null,
        lastMoveDirX: 0,
        lastMoveDirZ: -1,
        resonanceCharge: 0,
        stealthShieldTimer: 0,
        thermalFootTimer: 0,
      };
      this.players.push(p);
      const isKovaLead = i === 0 && coop !== '2P_COOP' && this.persistence.state.leadSweeper === 'kova';
      const activeSkin = getSuitSkin(this.persistence.state.suitSkin);
      const rig = this.meshFactory.buildPlayerRig(
        (isKovaLead ? 1 : i) as 0 | 1,
        vaneDef.bladeColor,
        loadout.vane,
        isKovaLead ? { ...activeSkin, trimHex: 0xf4685b, scarfHex: 0xf4685b, visorHex: 0xfda4af } : activeSkin,
        this.theme.index >= 3
      );
      rig.root.position.set(p.x, 0, p.z);
      rig.scarf.reset(p.x, 1.0, p.z);
      this.entityGroup.add(rig.root);
      this.entityGroup.add(rig.scarf.mesh);
      this.playerRigs.push(rig);
    }

    // Spawn KESTREL-4 tactical cube drone in 1P+Bot (and live title demo!)
    if (coop === '1P_BOT' || isTitleDemo) {
      const botDef = getBotBehavior(loadout.bot);
      this.bot = {
        x: this.players[0].x + 1.8,
        z: this.players[0].z + 0.8,
        vx: 0,
        vz: 0,
        aimAngle: -Math.PI / 2,
        hp: 60,
        maxHp: 60,
        state: 'follow',
        stateTimer: 0,
        fireCooldown: 0.4,
        interceptCooldown: 0,
        disabledTimer: 0,
        targetEnemyId: null,
        calloutProjId: null,
        hoverPhase: 0,
        flashTimer: 0,
      };
      this.botRig = this.meshFactory.buildBotRig(botDef.lensColor);
      this.botRig.root.position.set(this.bot.x, 0, this.bot.z);
      this.entityGroup.add(this.botRig.root);

      const aimGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(0, 0, 1),
      ]);
      const aimMat = new THREE.LineBasicMaterial({
        color: botDef.lensColor,
        transparent: true,
        opacity: 0.35,
      });
      this.botAimLine = new THREE.Line(aimGeo, aimMat);
      this.botAimLine.visible = false;
      this.fxGroup.add(this.botAimLine);
    } else {
      this.bot = null;
      this.botRig = null;
    }

    // Spawn Sector Boss inside Room 3
    if (!isTitleDemo) {
      const bossRoom = this.layout.rooms[this.layout.bossArenaIndex];
      this.boss = createBossEntity(
        this.layout.bossId,
        this.layout.bossSpawn.x,
        this.layout.bossSpawn.z,
        bossRoom
      );
      const ascBossHp = getAscensionDef(this.persistence.state.ascension).enemyHpMult;
      if (ascBossHp > 1) {
        this.boss.maxHp = Math.round(this.boss.maxHp * ascBossHp);
        this.boss.hp = this.boss.maxHp;
      }
      this.endlessBaseBossHp = this.boss.maxHp;
      this.bossRig = this.meshFactory.buildBossRig(this.layout.bossId);
      this.bossRig.root.position.set(this.boss.x, 0, this.boss.z);
      this.entityGroup.add(this.bossRig.root);

      if (this.boss.partner && this.bossRig.partnerGroup) {
        this.bossRig.partnerGroup.position.set(
          this.boss.partner.x,
          this.boss.partner.y,
          this.boss.partner.z
        );
        this.entityGroup.add(this.bossRig.partnerGroup);
      }

      // Collapsing edge tiles for Sector 4 Cryo-Shaft Leviathan
      for (const tile of this.boss.fallingTiles) {
        const geo = new THREE.BoxGeometry(tile.w - 0.16, 0.7, tile.d - 0.16);
        const mat = new THREE.MeshStandardMaterial({
          color: 0x3a465c,
          roughness: 0.75,
          metalness: 0.25,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(tile.x, -0.35, tile.z);
        mesh.receiveShadow = true;
        this.sectorGroup.add(mesh);
        this.fallingTileMeshes.set(tile.id, mesh);
      }
    }

    // Warm focal light pools are baked into emissive windows & additive ground decals (0 extra forward PointLights!).

    // Build surrounding horizon mountain ridges / monoliths, stencils, cables & GPU bokeh weather!
    const sp0 = this.layout.playerSpawns[0];
    this.atmosphere.build(this.theme, this.texFactory, sp0.x, sp0.z);
    this.signage.build(this.layout.rooms, this.theme);
    this.dioramaProps.build(this.layout.rooms, this.theme);
    this.footprints.setSector(this.theme.index);
    const r0Snow = this.layout.rooms[0];
    if (r0Snow) {
      this.snowTrails.configureRoom(
        r0Snow.centerX,
        r0Snow.centerZ,
        r0Snow.width,
        r0Snow.depth,
        this.theme.index === 0
      );
    }
    this.slashFx.setDarkSector(this.theme.index >= 2);
    this.projTrails.setDarkSector(this.theme.index >= 2);
    if (!isTitleDemo && this.sessionMode !== 'BOSS_RUSH' && this.sessionMode !== 'TRAINING') {
      this.signalShrine = createShrineForSector(this.layout.rooms, seed + index * 31);
      if (this.signalShrine) {
        const g = new THREE.Group();
        g.position.set(this.signalShrine.x, 0.06, this.signalShrine.z);
        const outerGeo = new THREE.RingGeometry(this.signalShrine.radius - 0.14, this.signalShrine.radius, 36);
        outerGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
        const outer = new THREE.Mesh(outerGeo, ringMat);
        const fillGeo = new THREE.CircleGeometry(this.signalShrine.radius - 0.16, 36);
        fillGeo.rotateX(-Math.PI / 2);
        const fill = new THREE.Mesh(
          fillGeo,
          new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
        );
        fill.scale.setScalar(0.01);
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.42, 0),
          new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.4 })
        );
        crystal.position.y = 1.15;
        g.add(outer, fill, crystal);
        this.fxGroup.add(g);
        this.shrineVisual = { group: g, fill, crystal, ringMat };
      }
    }
    this.signalSurge = createSignalSurgeState();

    // Apply Daily / Challenge Pact Mutator effects (stackable!)
    if (this.activeMutators.has('zero_vents')) {
      for (const v of this.vents) v.cooldown = 99999;
    }
    if (this.activeMutators.has('perma_dusk')) {
      this.scene.fog = new THREE.Fog(0x3b4963, 30, 72);
      this.hemiLight.intensity *= 0.68;
      this.sunLight.color.setHex(0xffb37d);
    }
    if (this.activeMutators.has('heavy_fog')) {
      this.scene.fog = new THREE.Fog(this.theme.fogColor, 18, 44);
    }
    if (this.activeMutators.has('double_snipers') && !isTitleDemo) {
      for (let r = 0; r < 3; r++) {
        const room = this.layout.rooms[r];
        const sn = createEnemyFromSpawn(
          {
            id: `mut_sn_${r}`,
            archetype: 'sniper',
            x: room.centerX + (r % 2 === 0 ? 7.2 : -7.2),
            z: room.centerZ - 4.4,
            facing: Math.PI * 0.5,
            roomIndex: r,
          },
          index
        );
        this.enemies.push(sn);
        const rig = this.meshFactory.buildEnemyRig('sniper');
        this.entityGroup.add(rig.root);
        this.enemyRigs.set(sn.id, rig);
      }
    }

    // Snap camera immediately on sector load
    this.cameraRig.snap(sp0.x, sp0.z - 2.5, 10.6);
    this.updateSunTarget();
  }

  private updateSunTarget(): void {
    const f = this.cameraRig.focus;
    // Subtle sun azimuth rotation across rooms (0 -> 3) for dynamic golden-hour progression!
    const azShift = this.currentRoomIndex * 0.14;
    const baseOx = this.theme.sunOffset[0];
    const baseOz = this.theme.sunOffset[2];
    const ox = baseOx * Math.cos(azShift) - baseOz * Math.sin(azShift);
    const oz = baseOx * Math.sin(azShift) + baseOz * Math.cos(azShift);
    this.sunLight.position.set(f.x + ox, this.theme.sunOffset[1], f.z + oz);
    this.sunLight.target.position.set(f.x, 0, f.z);
    this.sunLight.target.updateMatrixWorld();
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = (now - this.lastRafTime) / 1000;
    this.lastRafTime = now;
    const realDt = Math.min(WORLD_CONSTANTS.FIXED_DT_CAP, Math.max(0.001, rawDt));

    // Preserve buffered dash/parry/strike inputs during juicy hitstop freeze frames!
    if (this.hitstopTimer <= 0) {
      this.input.tickBuffers(realDt, this.persistence.state.coopMode === '2P_COOP');
    }
    this.endLockoutTimer = Math.max(0, this.endLockoutTimer - realDt);
    this.hitDirRing.update(realDt);
    this.achToast.update(realDt);
    this.handleGlobalKeys();

    if (this.sm.state === 'TITLE') {
      this.updateTitleDemo(realDt);
    } else if (this.sm.state === 'PLAYING') {
      this.updatePlaying(realDt);
    } else if (this.sm.state === 'PAUSED' || this.sm.state === 'UPGRADE' || this.sm.state === 'SECTOR_CLEAR') {
      this.audio.update(realDt, 0.12, 0, false);
    } else {
      this.atmosphere.update(realDt * 0.35, realDt, this.cameraRig.focus.x, this.cameraRig.focus.z);
      this.updateParticlesAndFx(realDt * 0.45);
      this.audio.update(realDt, 0.1, 0, false);
    }

    this.cameraRig.update(realDt);
    this.updateSunTarget();

    // Animate room GLSL shaders (molten lava sea, swirling vent cores, reactive 3D floor sonar sweep!)
    const uTimeVal = this.sm.state === 'TITLE' ? this.titleTime : this.elapsedSeconds;
    if (this.floorSonar.active) {
      this.floorSonar.progress += realDt * 1.45;
      if (this.floorSonar.progress >= 1.0) {
        this.floorSonar.active = false;
        this.floorSonar.progress = 0;
      }
    }
    const pTrack = this.players[0];
    const trackerCycle = this.sm.state === 'PLAYING' ? (this.elapsedSeconds * 0.42) % 1.0 : -1;
    const trackerPulse = this.floorSonar.active
      ? this.floorSonar.progress
      : trackerCycle >= 0 && trackerCycle < 0.72
        ? trackerCycle / 0.72
        : -1;
    for (const sm of this.roomShaderMats) {
      sm.uniforms.uTime.value = uTimeVal;
      if (sm.uniforms.uTrackerPulse && sm.uniforms.uTrackerPos && pTrack) {
        if (this.floorSonar.active) {
          (sm.uniforms.uTrackerPos.value as THREE.Vector2).set(this.floorSonar.x, this.floorSonar.z);
          if (sm.uniforms.uTrackerColor) {
            (sm.uniforms.uTrackerColor.value as THREE.Color).setHex(this.floorSonar.color);
          }
        } else {
          (sm.uniforms.uTrackerPos.value as THREE.Vector2).set(pTrack.x, pTrack.z);
          if (sm.uniforms.uTrackerColor) {
            (sm.uniforms.uTrackerColor.value as THREE.Color).setHex(
              this.theme.index >= 3 ? 0x38bdf8 : 0x0284c7
            );
          }
        }
        sm.uniforms.uTrackerPulse.value = trackerPulse;
      }
    }
    // Update dynamic snow trails + keep tight 1024x1024 shadow frustum centered on active yard!
    this.snowTrails.update(realDt * this.worldTimeScale);
    const fx = this.cameraRig.focus.x;
    const fz = this.cameraRig.focus.z;
    const [sox, soy, soz] = this.theme.sunOffset;
    this.sunLight.target.position.set(fx, 0, fz);
    this.sunLight.position.set(fx + sox, soy, fz + soz);
    this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity - realDt * 24);
    this.aberrationPulse = Math.max(0, this.aberrationPulse - realDt * 3.8);
    this.flareWash = Math.max(0, this.flareWash - realDt * 3.2);
    this.impactFramePulse = Math.max(0, this.impactFramePulse - realDt * 18.0);
    this.shieldPulseTimers[0] = Math.max(0, this.shieldPulseTimers[0] - realDt * 2.8);
    this.shieldPulseTimers[1] = Math.max(0, this.shieldPulseTimers[1] - realDt * 2.8);

    const slowFactor =
      this.sm.state === 'PLAYING'
        ? 1 - clamp((this.worldTimeScale - 0.05) / 0.95, 0, 1)
        : 0;
    const maxBleed =
      this.sm.state === 'PLAYING'
        ? Math.max(0, ...this.players.map((pl) => pl.bleedStacks))
        : 0;
    const minHpRatio =
      this.sm.state === 'PLAYING' && this.players.length > 0
        ? Math.min(...this.players.filter((pl) => !pl.downed).map((pl) => pl.hp / Math.max(1, pl.maxHp)), 1)
        : 1;
    const lowHpPulse =
      minHpRatio < 0.28
        ? clamp(0.18 + Math.sin(this.elapsedSeconds * 6.4) * 0.1, 0, 0.34)
        : 0;
    const bleedPulse =
      maxBleed > 0
        ? clamp(
            0.35 + maxBleed * 0.2 + Math.sin(this.elapsedSeconds * (4.8 + maxBleed * 1.4)) * 0.16,
            0,
            1
          )
        : lowHpPulse;

    // Render through full GLSL Post-Processing Composer (respects Reduced Motion accessibility!)
    const rm = this.persistence.state.settings.reducedMotion;
    const mb = this.cameraRig.getMotionBlurVector();
    const dashActive = this.players.some((pl) => pl.dashActiveTimer > 0);
    const motionStrength = rm ? 0 : dashActive ? Math.min(0.72, mb.mag * 0.68) : mb.mag * 0.42;
    this.postPipeline.render(this.scene, this.cameraRig.camera, {
      time: uTimeVal,
      slowFactor,
      bleedIntensity: bleedPulse,
      aberration: rm ? 0 : this.aberrationPulse,
      flare: rm ? this.flareWash * 0.25 : this.flareWash,
      impactFrame: rm ? 0 : this.impactFramePulse,
      isDark: this.theme.index >= 3,
      motionBlurX: mb.x,
      motionBlurY: mb.y,
      motionBlurStrength: this.sm.state === 'PLAYING' ? motionStrength : 0,
      letterbox:
        rm || this.sm.state === 'TITLE' || this.sm.state === 'PAUSED'
          ? 0
          : this.cameraRig.letterboxAmount,
    });
    const activeContacts =
      this.enemies.filter((en) => en.roomIndex === this.currentRoomIndex && en.hp > 0).length +
      (this.boss?.active && !this.boss.defeated && this.currentRoomIndex === this.layout.bossArenaIndex ? 1 : 0);
    this.motionGraphics.update(
      realDt,
      this.worldTimeScale,
      this.sm.state === 'PLAYING',
      this.theme.index >= 3,
      this.players[0]?.aimAngle ?? 0,
      activeContacts
    );
    this.commsOverlay.update(realDt, this.sm.state === 'PLAYING');

    this.hud.updateHud({
      state: this.sm.state,
      sectorIndex: this.sectorIndex,
      roomIndex: this.currentRoomIndex,
      score: this.score,
      combo: this.combo,
      bestScore: this.persistence.getBestScore(this.persistence.state.runMode),
      isDarkSector: this.theme.index >= 2,
      sessionMode: this.sessionMode,
      endlessWave: this.endlessWave,
      endlessBestWave: this.persistence.state.endlessBestWave ?? 0,
      rushElapsedSeconds: this.elapsedSeconds,
      perfectDeflects: this.totalPerfectDeflects,
      pactMultiplier: Number(
        (
          computePactScoreMultiplier(Array.from(this.activeMutators)) *
          getAscensionDef(this.persistence.state.ascension).scoreMult
        ).toFixed(2)
      ),
      botStatus: !this.bot
        ? 'offline'
        : this.bot.state === 'disabled'
          ? 'disabled'
          : this.bot.state === 'intercept'
            ? 'intercept'
            : 'active',
      realDt,
      players: this.players.map((p) => ({
        label: p.label,
        hpRatio: p.hp / Math.max(1, p.maxHp),
        bleedStacks: p.bleedStacks,
        dashCharges: p.dashCharges,
        maxDashCharges: p.maxDashCharges,
        dashRechargeFrac:
          p.dashCharges < p.maxDashCharges
            ? clamp(p.dashRechargeTimer / Math.max(0.25, 1.15 * this.mods.dashCooldownMult), 0, 1)
            : 1,
        resonanceCharge: p.resonanceCharge,
        isP2: p.id === 1,
      })),
      boss: this.boss
        ? {
            active: this.boss.active && !this.boss.defeated,
            name: this.boss.name,
            subtitle: this.boss.subtitle,
            hpRatio: this.boss.hp / this.boss.maxHp,
            phase: this.boss.phase,
            isVolkov: this.boss.id === 'director_volkov',
          }
        : undefined,
    });
    if (this.touchControls.isTouchActive) {
      this.touchControls.setPulseReady((this.players[0]?.resonanceCharge ?? 0) >= 100);
    }
    // Motion Tracker radar box retired for pure diorama sightlines (no per-frame 2D canvas redraws).
    this.miniMap.render(null, false);
    this.audio.setCombo(this.combo);
    if (this.sm.state === 'PLAYING') {
      const w = this.renderer.domElement.clientWidth || window.innerWidth;
      const h = this.renderer.domElement.clientHeight || window.innerHeight;
      const bars: EnemyBarEntry[] = [];
      for (const en of this.enemies) {
        if (en.roomIndex !== this.currentRoomIndex || en.hp <= 0) continue;
        const damaged = en.hp < en.maxHp - 0.1;
        const showBar =
          damaged ||
          en.shieldHp > 0 ||
          Boolean(en.elite) ||
          en.staggerTimer > 0 ||
          en.paintedTimer > 0 ||
          Boolean(en.chilledTimer && en.chilledTimer > 0);
        if (!showBar) continue;
        this.tmpVec.set(en.x, en.y + (en.elevated ? 1.85 : 2.15), en.z).project(this.cameraRig.camera);
        if (this.tmpVec.z > 1 || this.tmpVec.z < -1) continue;
        bars.push({
          x: (this.tmpVec.x * 0.5 + 0.5) * w,
          y: (-this.tmpVec.y * 0.5 + 0.5) * h,
          hpRatio: en.hp / Math.max(1, en.maxHp),
          shieldRatio: en.maxShieldHp && en.maxShieldHp > 0 ? en.shieldHp / en.maxShieldHp : 0,
          elite: Boolean(en.elite),
          chilled: Boolean(en.chilledTimer && en.chilledTimer > 0),
          staggered: en.staggerTimer > 0,
          painted: en.paintedTimer > 0,
        });
      }
      this.enemyHpOverlay.render(bars, true);
    } else {
      this.enemyHpOverlay.render([], false);
    }
    if (realDt > 0.001) {
      this.fpsEma = this.fpsEma * 0.92 + Math.min(240, 1 / realDt) * 0.08;
      this.fpsUiTimer += realDt;
      if (this.fpsUiTimer >= 0.35) {
        this.fpsUiTimer = 0;
        this.hud.setFpsReadout(
          this.devMetricsVisible || Boolean(this.persistence.state.settings.showFps),
          this.fpsEma,
          this.postPipeline.lastDrawCalls
        );
      }
    }
    // 2P Co-op translucent tether beam (emerald pulse when either teammate is downed!)
    if (this.sm.state === 'PLAYING' && this.players.length >= 2) {
      const a = this.players[0];
      const b = this.players[1];
      if (!this.coopTetherLine) {
        const geo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(a.x, 0.3, a.z),
          new THREE.Vector3(b.x, 0.3, b.z),
        ]);
        const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32 });
        this.coopTetherLine = new THREE.Line(geo, mat);
        this.scene.add(this.coopTetherLine);
      }
      const pos = this.coopTetherLine.geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, a.x, 0.3, a.z);
      pos.setXYZ(1, b.x, 0.3, b.z);
      pos.needsUpdate = true;
      const anyDown = a.downed || b.downed;
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      this.coopTetherLine.visible = anyDown || dist > 6.0;
      const lm = this.coopTetherLine.material as THREE.LineBasicMaterial;
      lm.color.setHex(anyDown ? 0x34d399 : 0x38bdf8);
      lm.opacity = anyDown ? 0.45 + Math.abs(Math.sin(this.elapsedSeconds * 6)) * 0.45 : Math.min(0.45, (dist - 6.0) * 0.08);
    } else if (this.coopTetherLine) {
      this.coopTetherLine.visible = false;
    }
    this.tutorialCues.update(
      this.tutorialStatus,
      this.sectorIndex,
      this.sectorElapsed,
      this.sm.state === 'PLAYING' && !(this.boss?.active && !this.boss.defeated),
      this.touchControls.isTouchActive,
      this.persistence.state.coopMode === '2P_COOP'
    );
  };

  private handleGlobalKeys(): void {
    if (this.input.consumeMapToggle() && this.sm.state === 'PLAYING') {
      // Radar retired in minimal diorama HUD; Tab intentionally no-ops.
    }
    if (this.input.consumePause()) {
      if (this.sm.state === 'PLAYING' || this.sm.state === 'PAUSED') {
        this.togglePause();
      }
    }
    if (this.input.consumeRestart()) {
      if ((this.sm.state === 'GAMEOVER' || this.sm.state === 'VICTORY') && this.endLockoutTimer <= 0) {
        this.startNewRun();
      }
    }
  }

  private updateTitleDemo(realDt: number): void {
    this.titleTime += realDt;
    // Gentle panoramic crane-dolly figure-8 showcase + subtle cursor parallax on Title!
    const ndc = this.input.getPointerNdc();
    const driftX = Math.sin(this.titleTime * 0.24) * 3.4 + ndc.x * 0.72;
    const driftZ = -0.8 + Math.cos(this.titleTime * 0.18) * 1.4 - ndc.y * 0.45;
    this.cameraRig.setTarget(driftX, driftZ, 9.6 + Math.sin(this.titleTime * 0.2) * 0.45);
    this.cameraRig.setYawAndRoll(Math.sin(this.titleTime * 0.16) * 0.14 + ndc.x * 0.03, 0);

    for (const d of this.radarDishes) {
      d.rotation.y += realDt * 0.45;
    }

    if (this.players[0] && this.playerRigs[0]) {
      const p = this.players[0];
      p.aimAngle = -Math.PI * 0.5 + Math.sin(this.titleTime * 0.7) * 0.45;
      this.syncPlayerVisual(p, this.playerRigs[0], realDt);
    }

    if (this.bot && this.botRig) {
      this.bot.hoverPhase += realDt * 3.2;
      this.bot.x = this.players[0].x + 2.05 + Math.cos(this.titleTime * 0.7) * 0.38;
      this.bot.z = this.players[0].z - 0.55 + Math.sin(this.titleTime * 0.85) * 0.42;
      this.botRig.root.position.set(this.bot.x, 0, this.bot.z);
      this.botRig.cube.position.y = 1.45 + Math.sin(this.bot.hoverPhase) * 0.16;
      this.botRig.cube.rotation.y = this.titleTime * 0.8;
      if (this.botRig.thrusterRing) {
        this.botRig.thrusterRing.scale.setScalar(0.92 + Math.sin(this.titleTime * 10) * 0.1);
      }
    }

    // Subtle title/gameplay drifting snow/spore ambient particles + gentle chimney smoke from cabins
    if (this.theme.index === 0 && Math.random() < realDt * 2.5) {
      for (const r of this.layout.rooms) {
        if (r.index !== this.currentRoomIndex) continue;
        for (const obs of r.obstacles) {
          if (obs.kind === 'cabin' && Math.random() < 0.45) {
            this.spawnParticles(obs.x - obs.w * 0.25, obs.h + 0.95, obs.z - obs.d * 0.15, 0xf8fafc, 1, 'smoke');
          }
        }
      }
    }
    this.atmosphere.update(realDt * 0.65, realDt, this.cameraRig.focus.x, this.cameraRig.focus.z);
    this.dioramaProps.update(realDt, 0.25);
    this.aimReticle.visible = false;
    this.updateParticlesAndFx(realDt);
    this.vignetteEl.style.opacity = '0';
    this.bleedEl.style.opacity = '0';
    this.canvas.style.filter = 'none';
    this.audio.update(realDt, 0.72, 0, false);
  }

  private updatePlaying(realDt: number): void {
    this.elapsedSeconds += realDt;
    this.sectorElapsed += realDt;

    // Kill-Cam Slow-Mo orbit after defeating a boss!
    if (this.killCamTimer > 0) {
      this.killCamTimer -= realDt;
      const slowDt = realDt * computeBossSlowMoScale(this.killCamTimer, 1.15);
      this.destructibles.update(slowDt);
      this.updateParticlesAndFx(slowDt * 1.4);
      this.signage.update(slowDt, 0.8);
      this.cameraRig.setYawAndRoll(Math.sin(this.killCamTimer * 3.0) * 0.25, 0);
      this.cameraRig.addZoomPunch(0.6);
      if (this.killCamTimer <= 0 && this.pendingAfterKillCam) {
        const cb = this.pendingAfterKillCam;
        this.pendingAfterKillCam = null;
        this.cameraRig.setYawAndRoll(0, 0);
        cb();
      }
      return;
    }

    // Hitstop freeze frame for juicy deflects & heavy impacts!
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= realDt;
      this.flashAlpha = Math.max(0, this.flashAlpha - realDt * 4.5);
      this.flashEl.style.opacity = this.flashAlpha.toFixed(2);
      return;
    }

    const coop = this.persistence.state.coopMode === '2P_COOP';
    const mouse = this.input.mouseNdc;
    const mouseWorld = mouse.active ? this.cameraRig.raycastGround(mouse.x, mouse.y) : null;

    // Step player inputs & Kinematic Static activity calculation
    const activities: number[] = [];
    let maxBleed = 0;
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.downed) {
        const snap = this.input.samplePlayer(i as 0 | 1, coop, mouseWorld);
        this.updatePlayer(p, snap, realDt);
        activities.push(p.activity);
        if (p.bleedStacks > maxBleed) maxBleed = p.bleedStacks;
      } else {
        p.activity = 0;
        activities.push(0);
      }
    }

    // 2P Co-op Revive Ring logic
    if (coop && this.players.length === 2) {
      this.updateCoopRevive(realDt);
    }

    // KINEMATIC STATIC — global world time smoothly eases 0.05x .. 1.0x!
    const targetScale = computeTargetTimeScale(activities);
    this.worldTimeScale = stepWorldTimeScale(this.worldTimeScale, targetScale, realDt);
    const dt = realDt * this.worldTimeScale;

    // PostPipeline handles vignette, desaturation, grain & bleed edge pulse on the GPU!
    this.vignetteEl.style.opacity = '0';
    if (maxBleed > 0) {
      const hz = maxBleed >= 3 ? 11.2 : maxBleed === 2 ? 8.0 : 5.9;
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedSeconds * hz);
      this.bleedEl.style.opacity = (0.1 + maxBleed * 0.08 + pulse * 0.14).toFixed(2);
    } else {
      this.bleedEl.style.opacity = '0';
    }
    this.canvas.style.filter = 'none';
    this.flashAlpha = Math.max(0, this.flashAlpha - realDt * 4.2);
    this.flashEl.style.background = this.flashTint;
    this.flashEl.style.opacity = (this.flashAlpha * 0.45).toFixed(2);

    // Update GPU aim reticle at mouse world point (or in front of P1 when keyboard-only)
    if (this.players[0] && !this.players[0].downed && !this.touchControls.isTouchActive) {
      this.aimReticle.visible = true;
      const rx = mouseWorld ? mouseWorld.x : this.players[0].x + Math.cos(this.players[0].aimAngle) * 3.8;
      const rz = mouseWorld ? mouseWorld.z : this.players[0].z + Math.sin(this.players[0].aimAngle) * 3.8;
      this.aimReticle.position.set(rx, 0.09, rz);
      this.aimReticleMat.uniforms.uTime.value = this.elapsedSeconds;
      this.aimReticleMat.uniforms.uActive.value = 1;
      const rStyle = this.persistence.state.settings.reticleStyle;
      this.aimReticleMat.uniforms.uStyle.value = rStyle === 'dot' ? 2 : rStyle === 'cross' ? 1 : 0;
      this.aimReticleMat.uniforms.uGuard.value = this.players[0].guarding ? 1 : 0;
      this.aimReticleMat.uniforms.uStatic.value =
        this.worldTimeScale < 0.35 ? clamp((0.35 - this.worldTimeScale) / 0.3, 0, 1) : 0;
    } else {
      this.aimReticle.visible = false;
    }

    // Subtle breathing cloud-gobo sun intensity modulation (never overrides Volkov Blackout Phase 3!)
    if (!(this.boss?.id === 'director_volkov' && this.boss.blackoutActive)) {
      const gobo = 0.94 + Math.sin(this.elapsedSeconds * 0.32) * 0.06;
      this.sunLight.intensity = this.theme.sunIntensity * (this.theme.index <= 1 ? 0.85 : 1.05) * gobo;
    }

    // Velocity-based camera micro-banking roll on dashes & yaw neutrality during combat
    const p0 = this.players[0];
    if (p0 && p0.dashActiveTimer > 0 && !this.persistence.state.settings.reducedMotion) {
      this.cameraRig.cancelCinematics(true);
      const rollDir = p0.dashDirX * 0.022;
      this.cameraRig.setYawAndRoll(0, -rollDir);
    } else if (p0 && p0.strikeTimer > 0 && this.cameraRig.letterboxAmount > 0.1) {
      this.cameraRig.cancelCinematics(true);
    } else if (this.sm.state === 'PLAYING') {
      this.cameraRig.setYawAndRoll(0, 0);
    }

    this.atmosphere.update(dt, realDt, this.cameraRig.focus.x, this.cameraRig.focus.z);
    this.dioramaProps.update(realDt, this.boss?.active ? 0.55 + this.boss.phase * 0.25 : 0.35);
    // Live gameplay ambient chimney smoke (S01 cabins) & thermal vent embers (S04/S05)
    if (this.theme.index === 0 && Math.random() < dt * 2.2) {
      const rm = this.layout.rooms[this.currentRoomIndex];
      if (rm) {
        for (const obs of rm.obstacles) {
          if (obs.kind === 'cabin' && Math.random() < 0.45) {
            this.spawnParticles(obs.x - obs.w * 0.25, obs.h + 0.95, obs.z - obs.d * 0.15, 0xf8fafc, 1, 'smoke');
          }
        }
      }
    } else if (this.theme.index >= 3 && Math.random() < dt * 3.0) {
      const v = this.vents.find((vv) => vv.roomIndex === this.currentRoomIndex && vv.cooldown <= 0);
      if (v) {
        this.spawnParticles(
          v.x + (Math.random() - 0.5) * 1.1,
          0.18,
          v.z + (Math.random() - 0.5) * 1.1,
          this.theme.index === 4 ? 0xfb923c : 0x38bdf8,
          1,
          'spark'
        );
      }
    }
    this.footprints.update(dt);
    this.slashFx.update(realDt);
    this.chainBolts.update(realDt);
    for (const pl of this.players) {
      if (!pl.downed && pl.hp > 0) {
        this.footprints.trackEntity(`p_${pl.id}`, pl.x, pl.z, pl.vx, pl.vz, 1.0, 0.72);
      }
    }
    if (this.boss?.active && !this.boss.defeated && this.boss.id !== 'cryo_leviathan') {
      this.footprints.trackEntity('boss', this.boss.x, this.boss.z, this.boss.vx, this.boss.vz, 1.85, 1.35);
    }
    this.parryGlintCooldown = Math.max(0, this.parryGlintCooldown - realDt);
    const surge = stepSignalSurge(this.signalSurge, dt, this.sectorIndex);
    if (surge.enteredWarning) {
      this.audio.playSignalSurge();
      this.hud.showRadioLog('SURGE', 'SIGNAL INTERFERENCE', 'Harmonic crest incoming — parry window widened!');
    } else if (surge.enteredActive) {
      this.flareWash = Math.max(this.flareWash, 0.38);
      this.spawnShockwave(this.cameraRig.focus.x, this.cameraRig.focus.z, 18, 0xfbbf24, 0.65);
    }

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    // Track current active room & check door unlocks
    this.updateRoomProgression(realDt);
    const activeRoom = this.layout.rooms[this.currentRoomIndex];
    const activeObstacles = this.getActiveObstacles();

    // Resonance Overdrive (Q / E): MERIDIAN PULSE reflects all nearby projectiles at once!
    if (this.input.consumeOverdrive() && this.players[0] && this.players[0].resonanceCharge >= 100) {
      this.triggerMeridianPulse(this.players[0]);
    }
    // Contextual Tactical Signal Ping / Emote (C / V)
    if (this.input.consumeEmote() && this.players[0] && !this.players[0].downed) {
      const p0 = this.players[0];
      this.animStates[0].emoteTimer = 0.65;
      this.audio.playEmotePing();
      this.triggerFloorSonar(p0.x, p0.z, p0.bleedStacks > 0 ? 0x34d399 : 0x38bdf8);
      const readyVent =
        p0.bleedStacks > 0
          ? this.vents.find((v) => v.roomIndex === this.currentRoomIndex && v.cooldown <= 0)
          : undefined;
      const farSniper = this.enemies.find(
        (e) => e.roomIndex === this.currentRoomIndex && e.archetype === 'sniper' && e.hp > 0
      );
      if (readyVent) {
        this.spawnShockwave(readyVent.x, readyVent.z, 3.6, 0x34d399, 0.55);
        this.spawnFloatingLabel(readyVent.x, 2.15, readyVent.z, 'VENT!', '#34d399');
        if (this.bot && this.bot.state !== 'disabled') {
          this.spawnFloatingLabel(this.bot.x, 1.9, this.bot.z, 'COVERING!', '#38bdf8');
        }
        if (this.elapsedSeconds - this.lastPingCommsAt > 12) {
          this.lastPingCommsAt = this.elapsedSeconds;
          this.commsOverlay.enqueue(getTacticalPingBeat('vent', this.bot !== null, this.persistence.state.leadSweeper ?? 'vera'));
        }
      } else if (farSniper) {
        farSniper.paintedTimer = Math.max(farSniper.paintedTimer, 4.0);
        this.spawnShockwave(farSniper.x, farSniper.z, 3.0, 0xf43f5e, 0.5);
        this.spawnFloatingLabel(farSniper.x, 2.25, farSniper.z, 'SNIPER!', '#f43f5e');
        if (this.bot && this.bot.state !== 'disabled') {
          this.spawnFloatingLabel(this.bot.x, 1.9, this.bot.z, 'PAINTED!', '#38bdf8');
        }
        if (this.elapsedSeconds - this.lastPingCommsAt > 12) {
          this.lastPingCommsAt = this.elapsedSeconds;
          this.commsOverlay.enqueue(getTacticalPingBeat('sniper', this.bot !== null, this.persistence.state.leadSweeper ?? 'vera'));
        }
      } else {
        this.spawnShockwave(p0.x, p0.z, 3.8, 0x38bdf8, 0.42);
        this.spawnFloatingLabel(p0.x, 2.15, p0.z, pickCharacterBark('emote_push'), '#38bdf8');
        if (this.bot && this.bot.state !== 'disabled') {
          this.spawnFloatingLabel(this.bot.x, 1.9, this.bot.z, 'ON IT!', '#38bdf8');
        }
        if (this.elapsedSeconds - this.lastPingCommsAt > 12) {
          this.lastPingCommsAt = this.elapsedSeconds;
          const pingCtx =
            this.boss?.active && !this.boss.defeated && this.currentRoomIndex === this.layout.bossArenaIndex
              ? 'boss'
              : this.enemies.some((e) => e.roomIndex === this.currentRoomIndex && e.hp > 0)
                ? 'contact'
                : 'clear';
          this.commsOverlay.enqueue(getTacticalPingBeat(pingCtx, this.bot !== null, this.persistence.state.leadSweeper ?? 'vera'));
        }
      }
    }

    // Ghost Replay recording & playback
    this.ghostRecordTimer += realDt;
    if (this.ghostRecordTimer >= 0.4 && this.players[0] && this.ghostSamples.length < 600) {
      this.ghostRecordTimer = 0;
      this.ghostSamples.push({
        t: this.elapsedSeconds,
        x: this.players[0].x,
        z: this.players[0].z,
        s: this.sectorIndex,
      });
    }
    const bestGhost = this.persistence.state.settings.showGhost !== false ? this.persistence.state.bestGhost : undefined;
    if (bestGhost && bestGhost.length > 1) {
      const sample = bestGhost.find((g) => g.s === this.sectorIndex && g.t >= this.elapsedSeconds);
      if (sample) {
        this.ghostMesh.visible = true;
        this.ghostMesh.position.set(sample.x, 0.72, sample.z);
        this.ghostMesh.rotation.y += realDt * 1.4;
        if (Math.random() < realDt * 5) {
          this.spawnParticles(sample.x, 0.45, sample.z, 0x38bdf8, 1, 'spark');
        }
      } else {
        this.ghostMesh.visible = false;
      }
    } else {
      this.ghostMesh.visible = false;
    }

    // Update destructible debris physics, lore terminals, pickup orbs & dash ghosts
    this.destructibles.update(dt);
    this.signage.update(dt, this.players.some((pl) => pl.dashActiveTimer > 0) ? 0.5 : 0);
    this.updateLoreTerminals(realDt);
    this.updateEmpConsoles(realDt);
    if (this.signalShrine && this.shrineVisual) {
      this.shrineVisual.crystal.rotation.y += realDt * 1.9;
      this.shrineVisual.crystal.position.y = 1.15 + Math.sin(this.elapsedSeconds * 3.1) * 0.14;
      if (!this.signalShrine.claimed && this.signalShrine.roomIndex === this.currentRoomIndex) {
        const res = stepSignalShrine(this.signalShrine, dt, this.players);
        this.shrineVisual.fill.scale.setScalar(Math.max(0.01, this.signalShrine.progress));
        this.shrineVisual.ringMat.opacity = res.capturing ? 0.95 : 0.55 + Math.sin(this.elapsedSeconds * 4) * 0.15;
        if (res.capturing) {
          this.shrineTickTimer += realDt;
          if (this.shrineTickTimer >= 0.28) {
            this.shrineTickTimer = 0;
            this.audio.playShrineTick(this.signalShrine.progress);
          }
        } else {
          this.shrineTickTimer = 0;
        }
        if (res.claimedNow) {
          this.addScore(450);
          for (const pl of this.players) {
            if (!pl.downed) {
              pl.hp = Math.min(pl.maxHp, pl.hp + 30);
              pl.stamina = pl.maxStamina;
              pl.resonanceCharge = Math.min(100, pl.resonanceCharge + 45);
            }
          }
          this.shrineVisual.group.visible = false;
          this.audio.playUpgradePick(true);
          this.spawnShockwave(this.signalShrine.x, this.signalShrine.z, 5.2, 0xfbbf24, 0.55);
          this.spawnParticles(this.signalShrine.x, 1.1, this.signalShrine.z, 0xfef08a, 24, 'spark');
          this.spawnFloatingLabel(this.signalShrine.x, 2.55, this.signalShrine.z, 'CACHE CLAIMED +450', '#fde047');
        }
      }
    }
    this.updatePickups(realDt);
    this.updateDashGhosts(realDt);

    // Update Compass Ring directional threat / vent / revive blips!
    this.updateCompassRing();

    // Update KESTREL-4 Tactical Bot
    if (this.bot && this.botRig && this.players[0]) {
      const loadout = this.getActiveLoadout();
      const prevBotDisabled = this.bot.state === 'disabled';
      updateKestrelBot(this.bot, {
        dt,
        behavior: loadout.bot,
        player: this.players[0],
        enemies: this.enemies.filter((e) => e.roomIndex === this.currentRoomIndex && e.hp > 0),
        projectiles: this.projectiles,
        obstacles: activeObstacles,
        spawnSuppressionPing: (x, z, vx, vz) => {
          this.spawnProjectile({
            x,
            z,
            vx,
            vz,
            kind: 'bot_ping',
            damage: 6,
            owner: 'bot',
            color: getBotBehavior(loadout.bot).lensColor,
            radius: 0.15,
          });
        },
        onInterceptProjectile: (proj) => {
          this.spawnParticles(proj.x, 0.75, proj.z, 0x38bdf8, 8, 'spark');
          this.removeProjectile(proj);
        },
        onSiphonPulse: () => {
          const p0 = this.players[0];
          if (p0 && p0.bleedStacks > 0) {
            p0.bleedStacks = Math.max(0, p0.bleedStacks - 1);
            p0.hp = Math.min(p0.maxHp, p0.hp + 6);
            this.totalBleedPurged++;
            this.spawnShockwave(this.bot!.x, this.bot!.z, 2.8, 0x34d399, 0.35);
            this.spawnFloatingLabel(p0.x, 1.9, p0.z, 'RELAY +6', '#34d399');
          }
        },
      });
      const nowBotDisabled = this.bot.state === 'disabled';
      if (!prevBotDisabled && nowBotDisabled) {
        this.commsOverlay.enqueue(
          getKestrelStatusBeat('disabled', this.persistence.state.leadSweeper ?? 'vera')
        );
      } else if (prevBotDisabled && !nowBotDisabled) {
        this.commsOverlay.enqueue(
          getKestrelStatusBeat('recovered', this.persistence.state.leadSweeper ?? 'vera')
        );
      }
      this.syncBotVisual(realDt);
    }

    // Update enemies in active room
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.roomIndex !== this.currentRoomIndex) continue;
      const room = this.layout.rooms[e.roomIndex];
      updateEnemy(e, {
        dt,
        sectorIndex: this.sectorIndex,
        players: this.players,
        room,
        obstacles: activeObstacles,
        spawnProjectile: (opts) => this.spawnProjectile(opts),
        onMeleeHit: (pl, dmg, fx, fz) => this.damagePlayer(pl, dmg, fx, fz, 1),
        onWallSlam: (slammed, nx, nz) => {
          const slamDmg = Math.round(18 * this.mods.wallSlamMult);
          this.damageEnemy(slammed, slamDmg, false, this.players[0]);
          if (this.mods.synergies.has('juggernaut')) {
            this.spawnShockwave(slammed.x, slammed.z, 3.8, 0xf472b6, 0.36);
            for (const other of [...this.enemies]) {
              if (other === slammed || other.roomIndex !== this.currentRoomIndex || other.hp <= 0) continue;
              if (Math.hypot(other.x - slammed.x, other.z - slammed.z) <= 3.8) {
                this.damageEnemy(other, Math.round(slamDmg * 0.6), false, this.players[0]);
                if (other.hp > 0) other.staggerTimer = Math.max(other.staggerTimer, 0.55);
              }
            }
          }
          const roomObs = this.layout.rooms[this.currentRoomIndex]?.obstacles ?? [];
          for (const obs of roomObs) {
            if (obs.destructible && !obs.destroyed && Math.hypot(obs.x - slammed.x, obs.z - slammed.z) < Math.max(obs.w, obs.d) * 0.5 + 1.35) {
              this.damageCrate(obs, 30);
            }
          }
          // Barrel slam: shoving an enemy into an explosive barrel detonates it immediately!
          for (const b of this.barrels) {
            if (!b.exploded && b.roomIndex === this.currentRoomIndex && Math.hypot(b.x - slammed.x, b.z - slammed.z) < b.radius + 1.35) {
              this.spawnFloatingLabel(b.x, 2.35, b.z, 'BARREL SLAM!', '#f97316');
              this.detonateBarrel(b);
            }
          }
          this.spawnFloatingLabel(slammed.x, 2.55, slammed.z, `SLAM ${slamDmg}`, '#fbbf24');
          this.spawnParticles(slammed.x, 0.8, slammed.z, 0xfbbf24, 12, 'spark');
          this.shake(0.32, -nx, -nz);
          this.cameraRig.addZoomPunch(0.35);
        },
        onTelegraphTick: () => {
          this.audio.playTelegraphTick();
          if (e.archetype === 'sniper') {
            this.spawnFloatingLabel(e.x, 2.55, e.z, 'LOCK', '#f43f5e');
          }
        },
        onFireSfx: (kind) => this.audio.playSpatialEnemyFire(kind, e.x, this.cameraRig.focus.x),
        onSpawnHazard: (opts) => this.spawnHazard(opts),
        onAlerted: (en) => {
          this.spawnFloatingLabel(en.x, 2.45, en.z, '!', '#fbbf24');
        },
        onHealPulse: (hx, hz) => {
          this.spawnShockwave(hx, hz, 3.6, 0x2dd4bf, 0.42);
        },
        allies: this.enemies.filter((en) => en.roomIndex === this.currentRoomIndex && en.hp > 0),
        telegraphSlowMult: 1 + this.mods.jammerLevel * 0.16,
      });

      if (e.hp > 0 && e.staggerTimer > 0 && !e.elevated) {
        for (const v of this.vents) {
          if (v.cooldown <= 0 && v.roomIndex === this.currentRoomIndex && Math.hypot(e.x - v.x, e.z - v.z) <= v.radius + e.radius + 0.35) {
            v.cooldown = 12;
            this.damageEnemy(e, 45, true, this.players[0]);
            this.spawnShockwave(v.x, v.z, 4.2, 0x38bdf8, 0.45);
            this.spawnParticles(v.x, 0.85, v.z, 0xe0f2fe, 18, 'smoke');
            this.spawnFloatingLabel(v.x, 2.75, v.z, 'VENT BLAST! 45', '#38bdf8');
            this.audio.playVentPurge();
            this.shake(0.36);
            if (this.players[0]) {
              this.players[0].bleedStacks = Math.max(0, this.players[0].bleedStacks - 1);
              this.players[0].hp = Math.min(this.players[0].maxHp, this.players[0].hp + 8);
            }
            break;
          }
        }
      }
      if (e.hp <= 0) {
        this.killEnemy(e, i, this.players[0], false);
      } else {
        this.syncEnemyVisual(e);
      }
    }

    // Soft radial separation between active enemies and Boss so units never overlap into a blob!
    const activeEn = this.enemies.filter((en) => en.roomIndex === this.currentRoomIndex && !en.elevated);
    for (let i = 0; i < activeEn.length; i++) {
      for (let j = i + 1; j < activeEn.length; j++) {
        const a = activeEn[i];
        const b = activeEn[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const minD = a.radius + b.radius + 0.14;
        const d = Math.hypot(dx, dz) || 0.001;
        if (d < minD) {
          const push = (minD - d) * 0.5;
          a.x -= (dx / d) * push;
          a.z -= (dz / d) * push;
          b.x += (dx / d) * push;
          b.z += (dz / d) * push;
        }
      }
      if (this.boss?.active && !this.boss.defeated && this.currentRoomIndex === this.layout.bossArenaIndex) {
        const a = activeEn[i];
        const dx = a.x - this.boss.x;
        const dz = a.z - this.boss.z;
        const minD = a.radius + this.boss.radius + 0.2;
        const d = Math.hypot(dx, dz) || 0.001;
        if (d < minD) {
          a.x = this.boss.x + (dx / d) * minD;
          a.z = this.boss.z + (dz / d) * minD;
        }
      }
    }

    // Update Boss in Boss Arena
    if (this.boss && !this.boss.defeated && this.currentRoomIndex === this.layout.bossArenaIndex) {
      if (!this.boss.active) {
        this.boss.active = true;
        this.audio.playBossHorn();
        this.audio.setMusicIntensity(0.95);
        this.cameraRig.triggerBossReveal(this.boss.x, this.boss.z);
        if (!this.narrative.beatsSeen.includes(`intro_${this.boss.id}`)) {
          this.narrative.beatsSeen.push(`intro_${this.boss.id}`);
          this.commsOverlay.enqueue(getBossIntroBeat(this.boss.id, this.narrative));
        }
        this.motionGraphics.triggerBossStinger(
          this.boss.name,
          this.boss.subtitle,
          this.theme.accentHex
        );
        this.aberrationPulse = 0.55;
      }
      updateBoss(this.boss, {
        dt,
        room: this.layout.rooms[this.layout.bossArenaIndex],
        players: this.players,
        obstacles: activeObstacles,
        spawnProjectile: (opts) => this.spawnProjectile(opts),
        spawnHazard: (opts) => this.spawnHazard(opts),
        spawnParasite: (x, z) => {
          if (this.enemies.filter((e) => e.roomIndex === this.layout.bossArenaIndex).length >= 5) return;
          const pEnemy = createEnemyFromSpawn(
            {
              id: `par_${Math.random().toString(36).slice(2, 8)}`,
              archetype: 'parasite',
              x,
              z,
              facing: 0,
              roomIndex: this.layout.bossArenaIndex,
            },
            this.sectorIndex
          );
          this.enemies.push(pEnemy);
          const rig = this.meshFactory.buildEnemyRig('parasite');
          this.entityGroup.add(rig.root);
          this.enemyRigs.set(pEnemy.id, rig);
        },
        onBossSfx: (k) => {
          if (k === 'horn') this.audio.playBossHorn();
          else if (k === 'rail') this.audio.playEnemyFire('rail');
          else if (k === 'heavy') this.audio.playEnemyFire('heavy');
          else if (k === 'mortar') this.audio.playExplosion();
          else if (k === 'slash') this.audio.playStrike(1);
          else if (k === 'blackout') this.audio.playBossHorn();
        },
        onShake: (mag, dx, dz) => this.shake(mag, dx, dz),
        onPlayerMeleeHit: (pl, dmg, fx, fz) => this.damagePlayer(pl, dmg, fx, fz, 1),
        onFloatingText: (x, z, text, color) => this.spawnFloatingLabel(x, 2.4, z, text, color),
      });

      this.syncBossVisual(dt);
      const auraCol =
        this.boss.id === 'mimic_host'
          ? this.boss.state === 'regen' ? 0x34d399 : 0xfb7185
          : this.boss.id === 'cryo_leviathan'
            ? 0x38bdf8
            : this.boss.id === 'director_volkov'
              ? 0xf43f5e
              : 0xf59e0b;
      this.bossAuraLight.color.setHex(auraCol);
      this.bossAuraLight.position.set(this.boss.x, 2.3, this.boss.z);
      const blackoutDim = this.boss.blackoutActive && this.boss.blackoutLightTimer <= 0 ? 0.35 : 1.0;
      this.bossAuraLight.intensity = (1.6 + this.boss.phase * 0.75 + Math.sin(this.elapsedSeconds * 5) * 0.4) * blackoutDim;
      if (this.boss.hp <= this.boss.maxHp * 0.52 && !this.narrative.beatsSeen.includes(`boss_mid_${this.boss.id}`)) {
        this.narrative.beatsSeen.push(`boss_mid_${this.boss.id}`);
        this.commsOverlay.enqueue(getBossMidBeat(this.boss.id, this.narrative));
      }
      if (this.boss.hp > 0 && this.boss.hp <= this.boss.maxHp * 0.24 && !this.narrative.beatsSeen.includes(`boss_ls_${this.boss.id}`)) {
        this.narrative.beatsSeen.push(`boss_ls_${this.boss.id}`);
        this.commsOverlay.enqueue(getBossLastStandBeat(this.boss.id, this.narrative));
        this.cameraRig.addZoomPunch(0.42);
        this.audio.setBossPhaseTempo(3);
      }
      if (this.boss.phase !== this.lastBossPhase) {
        this.lastBossPhase = this.boss.phase;
        if (this.boss.id === 'director_volkov' && this.boss.phase >= 3 && !this.narrative.beatsSeen.includes('evt_blackout')) {
          this.narrative.beatsSeen.push('evt_blackout');
          const b = getEventCommsBeat('volkov_blackout', this.persistence.state.leadSweeper ?? 'vera', this.narrative);
          if (b) this.commsOverlay.enqueue(b);
        }
        this.hemiLight.intensity = this.theme.hemiIntensity * (this.theme.index <= 1 ? 0.76 : 0.92) * (this.boss.phase >= 2 ? 0.8 : 1.0);
        this.bossAuraLight.intensity += 1.8;
        this.audio.setBossPhaseTempo(this.boss.phase);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.075);
        this.flareWash = 0.72;
        this.impactFramePulse = 1.0;
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + this.elapsedSeconds;
          this.chainBolts.spawn(
            this.boss.x,
            this.boss.z,
            this.boss.x + Math.cos(ang) * 5.2,
            this.boss.z + Math.sin(ang) * 5.2,
            this.boss.phase >= 3 ? 0xf43f5e : 0xfef08a,
            1.4
          );
        }
        this.flareLight.position.set(this.boss.x, 5.2, this.boss.z);
        this.flareLight.color.setHex(this.boss.phase >= 3 ? 0xf43f5e : 0xf59e0b);
        this.flareLight.intensity = 6.8;
        this.spawnShockwave(this.boss.x, this.boss.z, 13, this.boss.phase >= 3 ? 0xf43f5e : 0xf59e0b, 0.7);
        this.spawnShockwave(this.boss.x, this.boss.z, 7.5, 0xfef08a, 0.36);
        this.triggerFloorSonar(this.boss.x, this.boss.z, this.boss.phase >= 3 ? 0xf43f5e : 0xf59e0b);
        this.cameraRig.addZoomPunch(0.55);
        this.motionGraphics.triggerSectorStinger(
          this.sectorIndex,
          this.boss.name,
          this.boss.phase === 2 ? 'PHASE II — OVERDRIVE' : 'PHASE III — BLACKOUT',
          this.boss.phase >= 3 ? '#f43f5e' : '#f59e0b'
        );
        // Fair cross-phase bullet clear: convert hostile rounds into harmless sparks!
        for (const pr of [...this.projectiles]) {
          if (pr.owner === 'enemy' || pr.owner === 'boss') {
            this.spawnParticles(pr.x, 0.65, pr.z, 0xfbbf24, 3, 'spark');
            this.removeProjectile(pr);
          }
        }
      }
    } else {
      this.flareLight.intensity = Math.max(0, this.flareLight.intensity - realDt * 4);
      this.bossAuraLight.intensity = Math.max(0, this.bossAuraLight.intensity - realDt * 5);
    }

    // Update beacon repair tether beams cleanly
    this.updateBeaconTethers();

    // Update projectiles, hazards, thermal vents, barrels, radar dishes
    this.updateProjectiles(dt, activeObstacles);
    this.updateHazards(dt);
    this.updateSurfacePools(dt);
    this.updateThermalVents(dt, realDt);
    this.updateParticlesAndFx(realDt);
    this.updateAmbientParticles(0);

    for (const d of this.radarDishes) {
      d.rotation.y += dt * 0.55;
    }

    // Update Dynamic Camera (Exploration aim-bias vs Boss Arena full-frame vs 2P Co-op midpoint)
    this.updateCameraFocus(activeRoom);

    // Music intensity
    const inCombat = this.enemies.some((e) => e.roomIndex === this.currentRoomIndex);
    if (this.boss?.active && !this.boss.defeated) {
      this.audio.setMusicIntensity(1.0);
      const bRatio = this.boss.hp / Math.max(1, this.boss.maxHp);
      this.audio.setMusicTempo(bRatio < 0.3 ? 1.18 : this.boss.phase >= 3 ? 1.14 : this.boss.phase === 2 ? 1.08 : 1.0);
    } else if (inCombat) {
      this.audio.setMusicIntensity(0.72);
      this.audio.setMusicTempo(1.0);
    } else {
      this.audio.setMusicIntensity(0.32);
      this.audio.setMusicTempo(1.0);
    }
    const pLow = this.players[0];
    const lowHpFactor =
      pLow && !pLow.downed && pLow.hp < pLow.maxHp * 0.3
        ? 1 - pLow.hp / Math.max(1, pLow.maxHp * 0.3)
        : 0;
    this.audio.update(realDt, this.worldTimeScale, maxBleed, true, lowHpFactor);

    // Check Defeat (all active players hit 0 HP / downed)
    if (this.players.every((p) => p.downed || p.hp <= 0)) {
      this.finishRun(false);
    }
  }

  private updatePlayer(
    p: PlayerEntity,
    input: ReturnType<InputManager['samplePlayer']>,
    realDt: number
  ): void {
    const loadout = this.getActiveLoadout();
    const vane = getVaneVariant(loadout.vane);
    const perkStamina = loadout.perk === 'field_battery' ? 1.2 : 1.0;
    const perkBleed = loadout.perk === 'phase_liner' ? 0.85 : 1.0;
    const perkDeflectDmg = loadout.perk === 'acoustic_lens' ? 1.15 : 1.0;

    // Input activity drives Kinematic Static!
    const moveMag = Math.hypot(input.moveX, input.moveZ);
    if (moveMag > 0.15) this.tutorialStatus.moved = true;

    const worldMove = this.cameraRig.screenMoveToWorld(input.moveX, input.moveZ);
    const moveLen = Math.hypot(worldMove.x, worldMove.z);
    if (moveLen > 0.08) {
      p.lastMoveDirX = worldMove.x / moveLen;
      p.lastMoveDirZ = worldMove.z / moveLen;
    }

    // Aim resolution (Pointer raycast vs Gamepad Right Stick vs smart KB-only auto-facing)
    let aimTargetDelta = 0;
    if (input.aimActive) {
      const targetAngle = Math.atan2(input.aimDirZ, input.aimDirX);
      aimTargetDelta = Math.abs(angleDiff(targetAngle, p.aimAngle));
      p.aimAngle = lerpAngle(p.aimAngle, targetAngle, 1 - Math.exp(-22 * realDt));
    } else if (input.hasPointerAim) {
      const targetAngle = Math.atan2(input.aimWorldZ - p.z, input.aimWorldX - p.x);
      aimTargetDelta = Math.abs(angleDiff(targetAngle, p.aimAngle));
      p.aimAngle = lerpAngle(p.aimAngle, targetAngle, 1 - Math.exp(-24 * realDt));
    } else {
      // KB-only smart facing: snap gently toward nearest incoming projectile or enemy in front cone
      let snapAngle: number | null = null;
      let bestDist = 8.5;
      for (const proj of this.projectiles) {
        if (proj.owner === 'player' || proj.owner === 'bot' || proj.deflected) continue;
        const d = Math.hypot(proj.x - p.x, proj.z - p.z);
        if (d < bestDist) {
          bestDist = d;
          snapAngle = Math.atan2(proj.z - p.z, proj.x - p.x);
        }
      }
      if (snapAngle === null && moveLen > 0.15) {
        snapAngle = Math.atan2(p.lastMoveDirZ, p.lastMoveDirX);
      } else if (snapAngle === null) {
        let bestEnemyDist = 11;
        for (const e of this.enemies) {
          if (e.roomIndex !== this.currentRoomIndex) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d < bestEnemyDist) {
            bestEnemyDist = d;
            snapAngle = Math.atan2(e.z - p.z, e.x - p.x);
          }
        }
      }
      if (snapAngle !== null) {
        p.aimAngle = lerpAngle(p.aimAngle, snapAngle, 1 - Math.exp(-16 * realDt));
      }
    }

    // Cooldowns & timers (scaled softly so responsive player actions never feel sluggish in slow-mo!)
    const playerDt = realDt * Math.max(0.55, this.worldTimeScale);
    p.invulnTimer = Math.max(0, p.invulnTimer - playerDt);
    p.flashTimer = Math.max(0, p.flashTimer - realDt);
    p.strikeCooldown = Math.max(0, p.strikeCooldown - playerDt);
    p.strikeTimer = Math.max(0, p.strikeTimer - playerDt);
    p.strikeFollowupTimer = Math.max(0, p.strikeFollowupTimer - playerDt);
    p.guardBreakTimer = Math.max(0, p.guardBreakTimer - playerDt);
    p.dashIframeTimer = Math.max(0, p.dashIframeTimer - playerDt);
    p.deflectChainTimer = Math.max(0, p.deflectChainTimer - playerDt);
    if (p.deflectChainTimer <= 0) p.deflectChain = 0;

    // Dash charge recharge
    if (p.dashCharges < p.maxDashCharges) {
      p.dashRechargeTimer += playerDt * perkStamina;
      if (p.dashRechargeTimer >= 1.15 * this.mods.dashCooldownMult) {
        p.dashRechargeTimer = 0;
        p.dashCharges++;
      }
    }

    // Stamina regen when not actively holding guard
    if (!p.guarding) {
      p.stamina = Math.min(
        p.maxStamina,
        p.stamina + 34 * this.mods.staminaRegenMult * perkStamina * playerDt
      );
    }

    // Dash activation (with i-frames, ghost trail & optional Phase Surge shockwave!)
    if (input.dashPressed && p.dashCharges > 0 && p.dashActiveTimer <= 0) {
      this.tutorialStatus.dashed = true;
      p.dashCharges--;
      p.dashActiveTimer = 0.16;
      p.dashIframeTimer = 0.24 + (this.mods.dashCooldownMult < 1 ? 0.08 : 0);
      p.dashDirX = moveLen > 0.15 ? p.lastMoveDirX : Math.cos(p.aimAngle);
      p.dashDirZ = moveLen > 0.15 ? p.lastMoveDirZ : Math.sin(p.aimAngle);
      p.actionImpulse = 1.0;
      p.squash = 1.44;
      this.audio.playDash();
      this.spawnDecal(p.x, p.z, 0.55, 'skid', Math.atan2(p.dashDirZ, p.dashDirX));
      if (this.mods.synergies.has('resonant_wake')) {
        this.emitShockwaveAttack(p, 2.4, 14, 0x2dd4bf);
      }

      if (this.mods.phaseSurgeLevel > 0) {
        this.emitShockwaveAttack(p, 2.7 + this.mods.phaseSurgeLevel * 0.5, 16 * this.mods.phaseSurgeLevel, 0xf59e0b);
      }
      if (this.mods.afterburnLevel > 0 || this.mods.synergies.has('nova_step')) {
        this.emitShockwaveAttack(
          p,
          this.mods.synergies.has('nova_step') ? 4.4 : 2.6,
          this.mods.synergies.has('nova_step') ? 26 : 12 * this.mods.afterburnLevel,
          0xfb923c
        );
      }
    }

    // Deflect / Guard state (Resonance Vane mirror-face!)
    const wasGuarding = p.guarding;
    this.lowStamWarnCooldown[p.id] = Math.max(0, (this.lowStamWarnCooldown[p.id] ?? 0) - realDt);
    if (p.guarding && p.stamina < 22 && this.lowStamWarnCooldown[p.id] <= 0) {
      this.lowStamWarnCooldown[p.id] = 1.6;
      this.spawnFloatingLabel(p.x, 2.15, p.z, 'LOW STAMINA', '#fbbf24');
    }
    p.guarding =
      p.guardBreakTimer <= 0 &&
      p.dashActiveTimer <= 0 &&
      (input.deflectHeld || input.deflectPressed) &&
      p.stamina > 6;

    if (p.guarding) {
      if (!wasGuarding || input.deflectPressed) {
        p.perfectWindowTimer =
          WORLD_CONSTANTS.PERFECT_DEFLECT_WINDOW +
          vane.perfectWindowDelta +
          this.mods.perfectWindowBonus +
          (this.signalSurge.phase === 'active' ? 0.08 : 0);
        p.actionImpulse = 1.0;
        p.guardTimer = 0;
        this.audio.playShieldRaise();
      } else {
        p.guardTimer += realDt;
        p.perfectWindowTimer = Math.max(0, p.perfectWindowTimer - realDt);
        // Holding guard slowly drains stamina (reduced by Vanguard Brace!)
        p.stamina = Math.max(0, p.stamina - 18 * this.mods.guardDrainMult * realDt);
      }
    } else {
      p.perfectWindowTimer = 0;
      p.guardTimer = 0;
    }

    // Check immediate active projectile deflect window if player snapped up Resonance Vane!
    if (p.guarding) {
      this.checkPlayerDeflects(p, vane.guardArcMult, vane.deflectDamageMult * perkDeflectDmg);
    }

    // Strike cleave (Resonance Vane kinetic slash — fresh press cancels guard smoothly into counter-cleave!)
    const canStrike =
      (input.strikePressed || (input.strikeHeld && !p.guarding && p.strikeCooldown <= 0)) &&
      p.strikeCooldown <= 0 &&
      p.dashActiveTimer <= 0;
    if (canStrike) {
      if (input.strikePressed && p.guarding) {
        p.guarding = false;
        p.perfectWindowTimer = 0;
      }
      this.triggerStrike(p, vane, false);
      if (vane.doubleCleave) {
        p.strikeFollowupTimer = 0.14;
      }
    } else if (p.strikeFollowupTimer > 0 && p.strikeFollowupTimer - playerDt <= 0) {
      this.triggerStrike(p, vane, true);
    }

    // Update active movement physics
    p.chilledTimer = Math.max(0, (p.chilledTimer ?? 0) - realDt);
    this.overclockTimers[p.id] = clampOverclockTimer((this.overclockTimers[p.id] ?? 0) - realDt);
    const overSpeed = (this.overclockTimers[p.id] ?? 0) > 0 ? 1.18 : 1.0;
    if ((this.overclockTimers[p.id] ?? 0) > 0 && Math.random() < realDt * 9) {
      this.spawnParticles(p.x + (Math.random() - 0.5) * 0.5, 0.7, p.z + (Math.random() - 0.5) * 0.5, 0xfef08a, 1, 'spark');
    }
    if (p.dashActiveTimer > 0) {
      p.dashActiveTimer -= realDt;
      const chillMult = (p.chilledTimer ?? 0) > 0 ? 0.78 : 1.0;
      const dashSpeed = 20.5 * vane.dashSpeedMult * chillMult;
      p.vx = p.dashDirX * dashSpeed;
      p.vz = p.dashDirZ * dashSpeed;
      if (Math.random() < 0.72) {
        this.spawnDashGhost(p);
        const kickCol =
          this.theme.index === 0 ? 0xf1f5f9 : this.theme.index === 1 ? 0xa7f3d0 : this.theme.index === 2 ? 0x94a3b8 : this.theme.index === 3 ? 0x7dd3fc : 0xf97316;
        this.spawnParticles(p.x, 0.2, p.z, kickCol, 2, 'smoke');
      }
    } else {
      const feverMult = this.combo >= 8 ? 1.1 : 1.0;
      const topSpeed = (p.guarding ? 3.8 : 7.4) * overSpeed * feverMult * ((p.chilledTimer ?? 0) > 0 ? 0.8 : 1.0);
      if (this.combo >= 8 && moveLen > 0.25 && Math.random() < realDt * 7) {
        this.spawnParticles(p.x, 0.35, p.z, 0xfde047, 1, 'spark');
      }
      const targetVx = worldMove.x * topSpeed;
      const targetVz = worldMove.z * topSpeed;
      const accel = moveLen > 0.08 ? 22 : 18;
      const alpha = 1 - Math.exp(-accel * realDt);
      p.vx = lerp(p.vx, targetVx, alpha);
      p.vz = lerp(p.vz, targetVz, alpha);
    }

    p.x += p.vx * realDt;
    p.z += p.vz * realDt;

    // Collide against obstacles + closed blast doors
    const obstacles = this.getActiveObstacles();
    for (const obs of obstacles) {
      if (!obs.blocksMovement) continue;
      const res = resolveCircleVsAABB(p.x, p.z, WORLD_CONSTANTS.PLAYER_RADIUS, obs.x, obs.z, obs.w, obs.d);
      if (res.collided) {
        // Action-hero Dash-Bash: smash straight through destructible timber crates!
        if (obs.destructible && !obs.destroyed && p.dashActiveTimer > 0) {
          this.damageCrate(obs, 120);
          this.audio.playCrateSmash();
          this.spawnParticles(obs.x, 0.72, obs.z, this.theme.coverColor, 10, 'shard');
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.028);
          this.shake(0.28, p.dashDirX, p.dashDirZ);
          this.spawnFloatingLabel(obs.x, 2.0, obs.z, 'SMASH!', '#fbbf24');
          continue;
        }
        p.x = res.x;
        p.z = res.z;
      }
    }
    for (const door of this.doors) {
      if (door.open) continue;
      const res = resolveCircleVsAABB(p.x, p.z, WORLD_CONSTANTS.PLAYER_RADIUS, door.def.x, door.def.z, door.def.w, door.def.d);
      if (res.collided) {
        p.x = res.x;
        p.z = res.z;
      }
    }

    // Clamp inside circular bore-shaft pit (+ falling tile hazards!)
    const activeRoom = this.layout.rooms[this.currentRoomIndex];
    if (activeRoom.shape === 'circle' && activeRoom.radius) {
      const dx = p.x - activeRoom.centerX;
      const dz = p.z - activeRoom.centerZ;
      const dist = Math.hypot(dx, dz);
      const maxR = activeRoom.radius - WORLD_CONSTANTS.PLAYER_RADIUS - 0.35;
      if (dist > maxR && dist > 0.001) {
        p.x = activeRoom.centerX + (dx / dist) * maxR;
        p.z = activeRoom.centerZ + (dz / dist) * maxR;
      }
      // Check gone collapsing tiles -> knock player back safely with minor thermal burn
      if (this.boss) {
        for (const tile of this.boss.fallingTiles) {
          if (tile.state === 'gone') {
            if (Math.abs(p.x - tile.x) < tile.w * 0.45 && Math.abs(p.z - tile.z) < tile.d * 0.45) {
              const pullX = activeRoom.centerX - p.x;
              const pullZ = activeRoom.centerZ - p.z;
              const pullLen = Math.hypot(pullX, pullZ) || 1;
              p.x += (pullX / pullLen) * 2.2;
              p.z += (pullZ / pullLen) * 2.2;
              this.damagePlayer(p, 14, tile.x, tile.z, 1);
              this.spawnFloatingLabel(p.x, 1.8, p.z, 'PITFALL!', '#fb923c');
            }
          }
        }
      }
    }

    // Soft leash inside camera bounds during 2P co-op
    if (this.players.length === 2) {
      const f = this.cameraRig.focus;
      const hb = this.cameraRig.getVisibleHalfBounds();
      p.x = clamp(p.x, f.x - hb.halfX + 1.0, f.x + hb.halfX - 1.0);
      p.z = clamp(p.z, f.z - hb.halfZ + 1.5, f.z + hb.halfZ - 1.5);
    }

    // Thermal-Static Bleed drain (scaled calmly during 0.05x slow-mo so reading sightlines feels fair!)
    if (p.bleedStacks > 0) {
      const drainRate = computeBleedDrainPerSec(p.bleedStacks, this.mods.bleedDrainMult * perkBleed);
      const bleedScale = Math.max(0.18, this.worldTimeScale);
      p.hp = Math.max(0, p.hp - drainRate * realDt * bleedScale);
      if (p.hp <= 0) {
        this.onPlayerDowned(p);
      }
    }

    // Soft-cover crouch check (within 1.5 units of low cover block)
    p.nearCover = obstacles.some(
      (o) =>
        o.blocksProjectiles &&
        o.kind !== 'wall' &&
        Math.hypot(p.x - o.x, p.z - o.z) < Math.max(o.w, o.d) * 0.5 + 1.15
    );

    // Decay action impulse & squash-and-stretch
    p.actionImpulse = Math.max(0, p.actionImpulse - realDt / WORLD_CONSTANTS.ACTION_IMPULSE_DECAY);
    const aimNudge = aimTargetDelta > 0.04 ? 0.1 : 0;
    const guardAct = p.guarding ? 0.25 : 0;
    p.activity = clamp(Math.max(moveMag, p.actionImpulse, aimNudge, guardAct), 0, 1);
    p.squash = lerp(p.squash, 1, 1 - Math.exp(-14 * realDt));

    if (p.dashActiveTimer > 0 && Math.random() < realDt * 28) {
      this.snowTrails.stampSkid(p.x, p.z, Math.cos(p.aimAngle), Math.sin(p.aimAngle));
    }
    const rig = this.playerRigs[p.id];
    if (rig) this.syncPlayerVisual(p, rig, realDt);
  }

  private triggerStrike(
    p: PlayerEntity,
    vane: ReturnType<typeof getVaneVariant>,
    isFollowup: boolean
  ): void {
    this.tutorialStatus.struck = true;
    p.strikeCooldown = isFollowup ? 0.22 : vane.doubleCleave ? 0.34 : 0.28;
    p.strikeTimer = 0.21;
    p.strikeSwingDir = -p.strikeSwingDir;
    p.strikeComboStep = (p.strikeComboStep + 1) % 3;
    const isFinisher = !isFollowup && p.strikeComboStep === 2;
    p.actionImpulse = 1.0;
    p.squash = isFinisher ? 1.42 : 1.34;
    this.audio.playStrike(p.strikeComboStep);

    // Subtle forward lunge feel
    p.vx += Math.cos(p.aimAngle) * (isFinisher ? 5.2 : 3.8);
    p.vz += Math.sin(p.aimAngle) * (isFinisher ? 5.2 : 3.8);

    const range = 2.65 * vane.strikeReachMult * (isFinisher ? 1.18 : 1.0);
    const halfArc = 1.05 * vane.strikeArcMult * (isFinisher ? 1.12 : 1.0);
    const damage =
      (isFollowup ? 20 : 28) *
      vane.strikeDamageMult *
      this.mods.strikeDamageMult *
      ((this.overclockTimers[p.id] ?? 0) > 0 ? 1.2 : 1.0) *
      (isFinisher ? 1.35 : 1.0);
    const shove = 11.8 * this.mods.strikeShoveMult * (isFinisher ? 1.32 : 1.0);

    // Spawn curved GLSL kinetic slash ribbon arc!
    this.slashFx.spawn(p.x, p.z, p.aimAngle, range, p.strikeSwingDir, isFollowup ? 1 : p.strikeComboStep);
    if (isFinisher) {
      const fx = p.x + Math.cos(p.aimAngle) * 1.1;
      const fz = p.z + Math.sin(p.aimAngle) * 1.1;
      this.spawnShockwave(fx, fz, 2.8, 0xfbbf24, 0.28);
      this.chainBolts.spawn(
        p.x,
        p.z,
        p.x + Math.cos(p.aimAngle) * 3.8,
        p.z + Math.sin(p.aimAngle) * 3.8,
        this.theme.index < 2 ? 0xea580c : 0xfef08a,
        0.95
      );
      this.snowTrails.stampScorch(fx, fz, 12);
    }

    // SONIC LANCE synergy fires a forward acoustic wave blade on every strike!
    if (!isFollowup && this.mods.synergies.has('sonic_lance')) {
      this.spawnProjectile({
        x: p.x + Math.cos(p.aimAngle) * 0.9,
        z: p.z + Math.sin(p.aimAngle) * 0.9,
        vx: Math.cos(p.aimAngle) * 18,
        vz: Math.sin(p.aimAngle) * 18,
        kind: 'wave',
        damage: 22,
        owner: 'player',
        ownerPlayerId: p.id,
        color: 0xfb7185,
        radius: 0.34,
      });
    }

    // Hit enemies (with Stealth Opening Takedown bonus on unalerted rear foes!)
    for (const e of this.enemies) {
      if (e.roomIndex !== this.currentRoomIndex || e.hp <= 0) continue;
      if (isPointInCone(p.x, p.z, p.aimAngle, halfArc, range, e.x, e.z, e.radius)) {
        const back = isBackstab(p.x, p.z, e.x, e.z, e.facing);
        const stealthKill = !e.alerted && back;
        const finalDmg = stealthKill ? damage * 2.8 : back ? damage * 1.45 : damage;
        const pushX = Math.cos(p.aimAngle) * shove;
        const pushZ = Math.sin(p.aimAngle) * shove;
        e.vx = pushX;
        e.vz = pushZ;
        e.staggerTimer = 0.35;
        e.flashTimer = 0.12;
        if (e.shieldHp > 0 && !back) {
          e.shieldHp = Math.max(0, e.shieldHp - damage * 1.6);
          this.audio.playGuardBlock();
          this.spawnParticles(e.x, 0.85, e.z, 0xf97316, 8, 'spark');
          if (e.shieldHp <= 0) {
            this.destructibles.spawnRubble(e.x, 0.9, e.z, 0xf97316, 6);
            this.spawnFloatingLabel(e.x, 2.55, e.z, 'GUARD BREAK', '#fbbf24');
          }
        } else {
          this.damageEnemy(e, finalDmg, back || stealthKill, p);
          if (stealthKill) {
            p.stealthShieldTimer = 2.0;
            this.audio.playStealthTakedown();
            this.spawnFloatingLabel(e.x, 2.65, e.z, 'STEALTH TAKEDOWN!', '#2dd4bf');
            this.checkAchievements({ stealthKillJustNow: true });
          } else if (back) {
            this.spawnFloatingLabel(e.x, 2.55, e.z, 'BACKSTAB!', '#34d399');
            this.cameraRig.addZoomPunch(0.52);
            this.impactFramePulse = Math.max(this.impactFramePulse, 0.55);
            if (!this.narrative.beatsSeen.includes('evt_backstab')) {
              this.narrative.beatsSeen.push('evt_backstab');
              const b = getEventCommsBeat('first_backstab', this.persistence.state.leadSweeper ?? 'vera', this.narrative);
              if (b) this.commsOverlay.enqueue(b);
            }
          }
        }
        this.spawnParticles(e.x, 0.85, e.z, isFinisher ? 0xfbbf24 : vane.bladeColor, isFinisher ? 12 : 7, 'spark');
        if (isFinisher) this.spawnFloatingLabel(e.x, 2.75, e.z, 'FINISHER!', '#fde047');
        this.hitstopTimer = Math.max(this.hitstopTimer, isFinisher ? 0.048 : 0.032);
        this.shake(isFinisher ? 0.34 : 0.22, Math.cos(p.aimAngle), Math.sin(p.aimAngle));
      }
    }

    // Hit Boss or Twin Sniper
    if (this.boss && this.boss.active && !this.boss.defeated && this.currentRoomIndex === this.layout.bossArenaIndex) {
      if (isPointInCone(p.x, p.z, p.aimAngle, halfArc, range, this.boss.x, this.boss.z, this.boss.radius)) {
        const back = isBackstab(p.x, p.z, this.boss.x, this.boss.z, this.boss.facing);
        const mult = back && this.boss.id === 'gatekeeper_twins' ? 1.85 : this.boss.vulnerableMultiplier;
        this.damageBoss(damage * mult, p.x, p.z, false);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.038);
        this.shake(0.26, Math.cos(p.aimAngle), Math.sin(p.aimAngle));
      }
    }

    // Shove/detonate barrels
    for (const b of this.barrels) {
      if (b.exploded || b.roomIndex !== this.currentRoomIndex) continue;
      if (isPointInCone(p.x, p.z, p.aimAngle, halfArc, range, b.x, b.z, b.radius)) {
        this.detonateBarrel(b);
      }
    }

    // Strike destructible cover crates!
    const roomObs = this.layout.rooms[this.currentRoomIndex]?.obstacles ?? [];
    for (const obs of roomObs) {
      if (!obs.destructible || obs.destroyed) continue;
      if (isPointInCone(p.x, p.z, p.aimAngle, halfArc, range, obs.x, obs.z, Math.max(obs.w, obs.d) * 0.5)) {
        this.damageCrate(obs, damage);
      }
    }
  }

  private checkPlayerDeflects(
    p: PlayerEntity,
    guardArcMult: number,
    deflectDmgBonus: number
  ): void {
    const arc = 2.25 * guardArcMult;
    const isPerfect = p.perfectWindowTimer > 0;
    const checkRadius = 1.68;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      if (proj.owner === 'player' || proj.owner === 'bot' || proj.deflected) continue;
      const dist = Math.hypot(proj.x - p.x, proj.z - p.z);
      if (dist > checkRadius + proj.radius) continue;

      // Find firing source for subtle magnetic reflection assist
      let sourcePos: { x: number; z: number } | null = null;
      if (proj.sourceEnemyId) {
        const e = this.enemies.find((en) => en.id === proj.sourceEnemyId);
        if (e) sourcePos = { x: e.x, z: e.z };
        else if (this.boss && proj.sourceEnemyId === this.boss.id) {
          sourcePos = { x: this.boss.x, z: this.boss.z };
        } else if (this.boss?.partner && proj.sourceEnemyId === this.boss.partner.id) {
          sourcePos = { x: this.boss.partner.x, z: this.boss.partner.z };
        }
      }

      const res = evaluateDeflect(
        p.aimAngle,
        arc,
        isPerfect,
        proj,
        { x: p.x, z: p.z },
        sourcePos,
        deflectDmgBonus * this.mods.deflectDamageMult
      );
      if (res.outcome === 'miss') continue;

      proj.deflected = true;
      proj.owner = 'player';
      proj.ownerPlayerId = p.id;
      proj.vx = res.reflectVx;
      proj.vz = res.reflectVz;
      proj.damage *= res.damageMultiplier;
      proj.life = proj.maxLife;
      proj.chainLeft = this.mods.ricochetChains;

      if (res.outcome === 'perfect') {
        this.tutorialStatus.deflected = true;
        proj.perfectDeflected = true;
        proj.color = 0xfef08a;
        p.deflectChain++;
        p.deflectChainTimer = 4.2;
        p.perfectWindowTimer = 0.14; // Chain forgiveness!
        p.dashCharges = Math.min(p.maxDashCharges, p.dashCharges + 1);
        this.animStates[p.id].recoilSpring = 1.0;
        if (this.mods.synergies.has('iron_front')) {
          p.stamina = p.maxStamina;
          this.emitShockwaveAttack(p, 4.2, 22, 0x818cf8);
        }
        const bleedBefore = p.bleedStacks;
        const purged = applyPerfectDeflectRecovery(p, this.mods.perfectHealBonus);
        this.totalPerfectDeflects++;
        this.totalBleedPurged += purged;
        const lead = this.persistence.state.leadSweeper ?? 'vera';
        const clutch = getClutchBleedPurgeBeat(lead, this.bot !== null, bleedBefore);
        if (clutch && !this.narrative.beatsSeen.includes(clutch.id)) {
          this.narrative.beatsSeen.push(clutch.id);
          this.commsOverlay.enqueue(clutch);
        }
        const streakBeat = getDeflectStreakBeat(p.deflectChain, lead, this.bot !== null);
        if (streakBeat && !this.narrative.beatsSeen.includes(streakBeat.id)) {
          this.narrative.beatsSeen.push(streakBeat.id);
          this.commsOverlay.enqueue(streakBeat);
        }
        p.resonanceCharge = Math.min(
          100,
          p.resonanceCharge + Math.round((this.activeMutators.has('speed_creep') ? 46 : 28) * this.mods.pulseChargeMult)
        );
        if (p.resonanceCharge >= 100) {
          this.spawnFloatingLabel(p.x, 2.65, p.z, 'PULSE READY [Q]', '#38bdf8');
        }
        if (this.mods.synergies.has('prism_volley')) {
          const baseAng = Math.atan2(proj.vz, proj.vx);
          const spd = Math.hypot(proj.vx, proj.vz);
          for (const spread of [-0.26, 0.26]) {
            this.spawnProjectile({
              x: proj.x,
              z: proj.z,
              vx: Math.cos(baseAng + spread) * spd,
              vz: Math.sin(baseAng + spread) * spd,
              kind: 'bullet',
              damage: Math.round(proj.damage * 0.72),
              owner: 'player',
              color: 0xfde047,
            });
          }
        }
        if (p.deflectChain > this.maxDeflectChain) this.maxDeflectChain = p.deflectChain;
        const parrySyn = evaluateParrySynergyWindow(
          this.elapsedSeconds,
          this.lastParryTimeByPlayer[p.id] ?? -10,
          this.players.length > 1 ? this.lastParryTimeByPlayer[1 - p.id] : undefined
        );
        this.lastParryTimeByPlayer[p.id] = this.elapsedSeconds;
        if (parrySyn === 'synchro') {
          this.addScore(350);
          for (const mate of this.players) {
            if (!mate.downed) {
              mate.hp = Math.min(mate.maxHp, mate.hp + 8);
              mate.bleedStacks = 0;
            }
          }
          this.audio.playParrySynergyChord();
          this.spawnShockwave(p.x, p.z, 5.2, 0xfef08a, 0.45);
          this.spawnFloatingLabel(p.x, 3.05, p.z, 'SYNCHRO PARRY!', '#fef08a');
        } else if (parrySyn === 'multi') {
          this.addScore(250);
          p.bleedStacks = Math.max(0, p.bleedStacks - 1);
          this.audio.playParrySynergyChord();
          this.spawnShockwave(p.x, p.z, 4.4, 0xfde047, 0.36);
          this.spawnFloatingLabel(p.x, 2.95, p.z, 'MULTI-PARRY!', '#fde047');
        }
        if (p.deflectChain >= 3) {
          const wasActive = (this.overclockTimers[p.id] ?? 0) > 0;
          this.overclockTimers[p.id] = 2.6;
          if (!wasActive) {
            this.audio.playOverclockSurge();
            this.spawnShockwave(p.x, p.z, 3.8, 0xfef08a, 0.4);
            this.spawnFloatingLabel(p.x, 2.75, p.z, 'OVERCLOCK!', '#fef08a');
          }
        }
        if (p.deflectChain === 3 || p.deflectChain === 5 || p.deflectChain === 8 || p.deflectChain === 10) {
          this.audio.playChainMilestone(p.deflectChain);
          this.spawnFloatingLabel(p.x, 3.05, p.z, `CHAIN ×${p.deflectChain}!`, '#fef08a');
          this.spawnParticles(p.x, 1.0, p.z, 0xfef08a, 18, 'spark');
        }
        this.addScore(150 * p.deflectChain);
        this.hitstopTimer = 0.055;
        this.flashTint = 'radial-gradient(circle, rgba(254, 240, 138, 0.72), rgba(245, 158, 11, 0.25))';
        this.flashAlpha = 0.42;
        this.aberrationPulse = 0.85;
        this.flareWash = 0.62;
        this.impactFramePulse = 0.92;
        this.attachShockConeIfRail(proj);
        this.cameraRig.addZoomPunch(0.75);
        this.motionGraphics.triggerParryStamp(p.deflectChain);
        this.shieldPulseTimers[p.id] = 1.0;
        this.muzzleLight.position.set(proj.x, 1.4, proj.z);
        this.muzzleLight.color.setHex(0xfef08a);
        this.muzzleLight.intensity = 5.2;
        const deflectShake = proj.kind === 'rail' ? 0.62 : proj.kind === 'heavy' ? 0.52 : 0.42;
        this.shake(deflectShake, Math.cos(p.aimAngle), Math.sin(p.aimAngle));
        this.audio.playPerfectDeflectByKind(proj.kind, p.deflectChain);
        this.input.rumble(0.75, 0.45, 110);
        this.spawnParticles(proj.x, 0.78, proj.z, 0xfef08a, 22, 'spark');
        this.spawnShockwave(p.x, p.z, 3.2, 0xfbbf24, 0.28);
        this.spawnShockwave(p.x, p.z, 2.1, 0xffffff, 0.16);
        this.spawnFloatingLabel(
          p.x,
          2.1,
          p.z,
          p.deflectChain > 1 ? `PARRY ×${p.deflectChain}` : 'PERFECT!',
          '#fbbf24'
        );
        this.maybeBark(p, p.deflectChain > 1 ? 'chain' : 'parry', '#fde047');
        if (p.deflectChain >= 3 && !this.narrative.beatsSeen.includes('evt_oc')) {
          this.narrative.beatsSeen.push('evt_oc');
          applyNarrativeDelta(this.narrative, 4, 3, 0);
          const b = getEventCommsBeat('first_overclock', this.persistence.state.leadSweeper ?? 'vera', this.narrative);
          if (b) this.commsOverlay.enqueue(b);
        }

        // Sector 5 Volkov Blackout Flare!
        if (this.boss?.id === 'director_volkov' && this.boss.blackoutActive) {
          this.boss.blackoutLightTimer = 5.4;
          this.flareLight.position.set(p.x, 5.2, p.z);
          this.flareLight.intensity = 5.5;
          this.spawnShockwave(p.x, p.z, 18, 0xfde68a, 0.75);
          this.spawnFloatingLabel(this.boss.x, 2.7, this.boss.z, 'ARENA FLARED!', '#fef08a');
        }

        if (this.mods.counterPulseLevel > 0) {
          this.emitShockwaveAttack(p, 3.6, 18 * this.mods.counterPulseLevel, 0x2dd4bf);
        }
      } else {
        // Standard Guard block
        const stamCost = proj.kind === 'rail' ? 42 : 18;
        p.stamina = Math.max(0, p.stamina - stamCost);
        if (p.stamina <= 0) {
          p.guardBreakTimer = 0.9;
          this.shake(0.36);
          this.input.rumble(0.75, 0.5, 180);
          this.spawnParticles(p.x, 0.9, p.z, 0xef4444, 14, 'spark');
          this.spawnFloatingLabel(p.x, 1.9, p.z, 'GUARD BROKEN', '#ef4444');
        }
        proj.color = 0x38bdf8;
        this.audio.playGuardBlock();
        this.cameraRig.addShake(0.16);
        this.spawnParticles(proj.x, 0.75, proj.z, 0x38bdf8, 8, 'spark');
      }

      // Sync projectile mesh tint
      const pMesh = this.projMeshes.get(proj.id);
      if (pMesh) {
        (pMesh.material as THREE.MeshBasicMaterial).color.setHex(proj.color);
      }
      this.projTrails.recolor(proj.id, proj.color, proj.perfectDeflected ? 1.5 : 1.15);
    }
  }

  private emitShockwaveAttack(p: PlayerEntity, radius: number, damage: number, color: number): void {
    this.spawnShockwave(p.x, p.z, radius, color, 0.34);
    for (const e of this.enemies) {
      if (e.roomIndex !== this.currentRoomIndex || e.hp <= 0) continue;
      const dx = e.x - p.x;
      const dz = e.z - p.z;
      const d = Math.hypot(dx, dz) || 0.01;
      if (d <= radius + e.radius) {
        e.vx = (dx / d) * 10.5;
        e.vz = (dz / d) * 10.5;
        e.staggerTimer = 0.55;
        this.damageEnemy(e, damage, false, p);
      }
    }
  }

  private triggerMeridianPulse(p: PlayerEntity): void {
    p.resonanceCharge = 0;
    this.audio.playOverdrivePulse();
    this.checkAchievements({ overdriveJustNow: true });
    this.hitstopTimer = 0.065;
    this.aberrationPulse = 0.95;
    this.flareWash = 0.8;
    this.cameraRig.addZoomPunch(1.1);
    this.shake(0.65);
    this.triggerFloorSonar(p.x, p.z, 0xfef08a);
    this.spawnShockwave(p.x, p.z, 12.2, 0x38bdf8, 0.55);
    this.spawnShockwave(p.x, p.z, 8.2, 0xfef08a, 0.42);
    this.spawnParticles(p.x, 0.9, p.z, 0x38bdf8, 22, 'spark');
    this.spawnParticles(p.x, 0.9, p.z, 0xfef08a, 12, 'spark');
    p.bleedStacks = 0;
    this.spawnFloatingLabel(p.x, 2.5, p.z, 'MERIDIAN PULSE!', '#38bdf8');
    // Simultaneously reflect EVERY nearby enemy projectile back along radial vectors!
    let reflectedCount = 0;
    for (const proj of this.projectiles) {
      if (proj.owner === 'player' || proj.owner === 'bot' || proj.deflected) continue;
      const d = Math.hypot(proj.x - p.x, proj.z - p.z);
      if (d <= 12.5) {
        proj.deflected = true;
        proj.perfectDeflected = true;
        proj.owner = 'player';
        proj.ownerPlayerId = p.id;
        proj.vx = -proj.vx * 2.0;
        proj.vz = -proj.vz * 2.0;
        proj.damage *= 2.5;
        proj.color = 0x38bdf8;
        const m = this.projMeshes.get(proj.id);
        if (m) (m.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
        this.attachShockConeIfRail(proj);
        reflectedCount++;
      }
    }
    if (reflectedCount > 0) {
      this.addScore(reflectedCount * 120);
      this.spawnFloatingLabel(p.x, 2.95, p.z, `REFLECTED ×${reflectedCount}!`, '#fef08a');
    }
    this.emitShockwaveAttack(p, 7.5, 36, 0x38bdf8);
  }

  private damagePlayer(
    p: PlayerEntity,
    rawDmg: number,
    fromX: number,
    fromZ: number,
    bleedStacks = 1
  ): void {
    if (p.downed || p.invulnTimer > 0 || p.dashIframeTimer > 0 || p.stealthShieldTimer > 0) return;
    if (this.activeMutators.has('glass_cannon')) rawDmg *= 1.35;
    p.invulnTimer = 0.52;
    p.flashTimer = 0.24;
    p.deflectChain = 0;
    this.combo = 1;
    applyBleedHit(p, rawDmg, bleedStacks);
    this.totalDamageTaken += rawDmg;

    const dx = p.x - fromX;
    const dz = p.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    p.vx += (dx / len) * 6.5;
    p.vz += (dz / len) * 6.5;
    this.animStates[p.id].hitFlinch = 1.0;
    const hitAng = Math.atan2(fromZ - p.z, fromX - p.x);
    this.tmpVec.set(p.x, 0.8, p.z).project(this.cameraRig.camera);
    this.tmpVec2.set(fromX, 0.8, fromZ).project(this.cameraRig.camera);
    this.hitDirRing.trigger(Math.atan2(-(this.tmpVec2.y - this.tmpVec.y), this.tmpVec2.x - this.tmpVec.x));
    void hitAng;
    this.maybeBark(p, 'bleed', '#fca5a5');
    if (p.bleedStacks > 0 && !this.narrative.beatsSeen.includes('evt_bleed')) {
      this.narrative.beatsSeen.push('evt_bleed');
      const b = getEventCommsBeat('first_bleed', this.persistence.state.leadSweeper ?? 'vera', this.narrative);
      if (b) this.commsOverlay.enqueue(b);
    }

    this.audio.playHit(true);
    this.input.rumble(0.85, 0.65, 160);
    this.shake(0.46, dx / len, dz / len);
    this.spawnParticles(p.x, 0.85, p.z, 0xef4444, 14, 'spark');
    this.spawnFloatingLabel(p.x, 1.95, p.z, `-${Math.round(rawDmg)} BLEED`, '#f87171');

    if (p.hp <= 0) {
      this.onPlayerDowned(p);
    }
  }

  private onPlayerDowned(p: PlayerEntity): void {
    if (this.sessionMode === 'TRAINING') {
      p.hp = Math.max(20, Math.round(p.maxHp * 0.2));
      p.bleedStacks = 0;
      p.invulnTimer = 1.2;
      this.spawnFloatingLabel(p.x, 2.0, p.z, 'RANGE RESET', '#38bdf8');
      this.spawnShockwave(p.x, p.z, 3.0, 0x38bdf8, 0.35);
      return;
    }
    p.hp = 0;
    p.downed = true;
    p.reviveProgress = 0;
    p.bleedStacks = 0;
    this.spawnParticles(p.x, 0.8, p.z, 0xf87171, 20, 'shard');
    this.spawnFloatingLabel(p.x, 2.0, p.z, `${p.label} DOWN`, '#ef4444');
  }

  private updateCoopRevive(realDt: number): void {
    for (let i = 0; i < 2; i++) {
      const target = this.players[i];
      const rescuer = this.players[1 - i];
      if (!target.downed || rescuer.downed) continue;
      if (Math.hypot(rescuer.x - target.x, rescuer.z - target.z) < 1.85) {
        target.reviveProgress += realDt * 0.48;
        if (Math.random() < realDt * 3.5) {
          this.spawnParticles(target.x, 0.5, target.z, 0x34d399, 1, 'spark');
        }
        if (target.reviveProgress >= 1) {
          target.downed = false;
          target.hp = Math.round(target.maxHp * 0.45);
          target.bleedStacks = 0;
          target.invulnTimer = 1.4;
          target.reviveProgress = 0;
          this.spawnShockwave(target.x, target.z, 2.6, 0x34d399, 0.4);
          this.spawnFloatingLabel(target.x, 2.0, target.z, 'REVIVED!', '#34d399');
          this.audio.playVentPurge();
          const lead = this.persistence.state.leadSweeper ?? 'vera';
          const reviver = rescuer.id === 0 ? lead : lead === 'vera' ? 'kova' : 'vera';
          this.commsOverlay.enqueue(getCoopReviveBeat(reviver));
        }
      } else {
        target.reviveProgress = Math.max(0, target.reviveProgress - realDt * 0.15);
        this.reviveWarnTimer -= realDt;
        if (this.reviveWarnTimer <= 0) {
          this.reviveWarnTimer = 1.8;
          this.spawnFloatingLabel(target.x, 2.2, target.z, 'REVIVE!', '#34d399');
        }
      }
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    dmg: number,
    backstab: boolean,
    attacker?: PlayerEntity
  ): void {
    if (this.activeMutators.has('glass_cannon')) dmg *= 1.45;
    e.hp -= dmg;
    e.flashTimer = 0.14;
    e.alerted = true;
    this.audio.playHit(dmg > 32);
    this.spawnFloatingLabel(
      e.x + (Math.random() - 0.5) * 0.55,
      2.38,
      e.z,
      `${Math.round(dmg)}`,
      backstab ? '#34d399' : '#f8fafc'
    );
    if (e.hp <= 0 && attacker) {
      const idx = this.enemies.indexOf(e);
      if (idx >= 0) this.killEnemy(e, idx, attacker, backstab);
    }
  }

  private killEnemy(e: EnemyEntity, index: number, killer: PlayerEntity, backstab: boolean): void {
    this.enemies.splice(index, 1);
    const rig = this.enemyRigs.get(e.id);
    if (rig) {
      this.entityGroup.remove(rig.root);
      this.enemyRigs.delete(e.id);
    }
    this.totalKills++;
    if (e.elite) this.elitesSlain++;
    const prevCombo = this.combo;
    this.combo = Math.min(12, this.combo + 1);
    const ms = getComboMilestone(prevCombo, this.combo);
    if (ms > 0) {
      this.audio.playChainMilestone(ms);
      this.flareWash = Math.max(this.flareWash, ms >= 12 ? 0.52 : 0.34);
      const label = ms >= 12 ? 'APEX ×12!' : ms >= 8 ? 'FEVER ×8!' : 'STREAK ×5!';
      this.spawnFloatingLabel(killer.x, 2.85, killer.z, label, ms >= 8 ? '#fef08a' : '#38bdf8');
      if (ms >= 8 && !this.narrative.beatsSeen.includes('evt_fever')) {
        this.narrative.beatsSeen.push('evt_fever');
        const b = getEventCommsBeat('combo_fever', this.persistence.state.leadSweeper ?? 'vera', this.narrative);
        if (b) this.commsOverlay.enqueue(b);
      }
    }
    if (this.combo > this.peakCombo) this.peakCombo = this.combo;
    this.comboTimer = 4.2;
    this.addScore(e.elite ? 240 : 120);
    if (e.archetype === 'shield_beacon') {
      killer.resonanceCharge = Math.min(100, killer.resonanceCharge + 25);
      this.spawnPickup(e.x, e.z, 'stamina');
      this.spawnFloatingLabel(e.x, 2.5, e.z, 'RELAY DOWN +25%', '#2dd4bf');
    }
    if (e.elite === 'volatile') {
      this.spawnHazard({
        x: e.x,
        z: e.z,
        radius: 3.15,
        duration: 0.68,
        damage: 24,
        kind: 'explosion',
        damagesEnemies: true,
      });
      this.spawnFloatingLabel(e.x, 2.7, e.z, 'VOLATILE!', '#f97316');
    }
    if (this.mods.staticHarpoonLevel > 0) {
      killer.dashCharges = Math.min(killer.maxDashCharges, killer.dashCharges + 1);
    }
    if (this.mods.phaseSiphonLevel > 0) {
      killer.stamina = Math.min(killer.maxStamina, killer.stamina + 25 * this.mods.phaseSiphonLevel);
      if ((this.overclockTimers[killer.id] ?? 0) > 0) {
        this.overclockTimers[killer.id] = clampOverclockTimer(
          this.overclockTimers[killer.id] + 0.5 * this.mods.phaseSiphonLevel
        );
      }
    }
    if (e.elite || Math.random() < 0.25) {
      this.spawnPickup(e.x, e.z, Math.random() < 0.35 ? 'heal' : Math.random() < 0.5 ? 'stamina' : 'score');
    }

    // Clean Kill siphon mitigates Thermal-Static Bleed & charges Resonance Overdrive!
    const purged = applyCleanKillSiphon(killer, backstab, this.mods.killSiphonBonus);
    this.totalBleedPurged += purged;
    killer.resonanceCharge = Math.min(100, killer.resonanceCharge + Math.round(12 * this.mods.pulseChargeMult));
    this.destructibles.spawnRubble(e.x, 0.75, e.z, 0x64748b, 7);
    this.spawnParticles(e.x, 0.72, e.z, 0xfbbf24, 16, 'spark');
    this.spawnParticles(e.x, 0.85, e.z, 0x334155, e.elite ? 8 : 4, 'smoke');
    if (e.elite) this.cameraRig.addZoomPunch(0.28);
    this.spawnDecal(e.x, e.z, 0.75, 'scorch', Math.random() * Math.PI * 2);
    this.snowTrails.stampScorch(e.x, e.z, 9);
    this.spawnShockwave(e.x, e.z, 1.8, 0xf97316, 0.25);
  }

  private damageBoss(dmg: number, fromX: number, fromZ: number, isPerfectReflect: boolean): void {
    if (!this.boss || this.boss.defeated) return;
    let mult = this.boss.vulnerableMultiplier * (this.activeMutators.has('glass_cannon') ? 1.45 : 1.0);

    // Mimic-Host Regen Interrupt on deflected spore dart!
    if (this.boss.id === 'mimic_host' && this.boss.state === 'regen' && isPerfectReflect) {
      this.boss.state = 'recover';
      this.boss.stateTimer = 2.0;
      this.boss.staggerTimer = 1.6;
      mult = 2.2;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
      this.impactFramePulse = Math.max(this.impactFramePulse, 0.65);
      this.cameraRig.addZoomPunch(0.45);
      this.spawnFloatingLabel(this.boss.x, 2.7, this.boss.z, 'REGEN BROKEN!', '#34d399');
      this.spawnShockwave(this.boss.x, this.boss.z, 4.2, 0x34d399, 0.45);
    }

    // Dam Gatekeeper Bruiser front armor reduction / rear flank bonus (applies to reflected shots too!)
    if (this.boss.id === 'gatekeeper_twins') {
      const fromAng = Math.atan2(fromZ - this.boss.z, fromX - this.boss.x);
      const diff = Math.abs(angleDiff(fromAng, this.boss.facing));
      if (diff > Math.PI * 0.58) {
        mult = Math.max(mult, 1.85);
        if (isPerfectReflect) {
          this.spawnFloatingLabel(this.boss.x, 2.8, this.boss.z, 'REAR CRIT!', '#ffb347');
        }
      } else if (this.boss.shieldBrokenTimer <= 0 && diff < 1.15) {
        if (isPerfectReflect) {
          this.boss.shieldBrokenTimer = 4.6;
          this.boss.staggerTimer = 1.4;
          mult = 2.0;
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
          this.impactFramePulse = Math.max(this.impactFramePulse, 0.8);
          this.cameraRig.addZoomPunch(0.5);
          this.spawnParticles(this.boss.x, 1.2, this.boss.z, 0xfbbf24, 18, 'shard');
          this.spawnFloatingLabel(this.boss.x, 2.8, this.boss.z, 'ARMOR SHATTERED!', '#ffb347');
        } else {
          mult *= 0.45;
        }
      }
    }

    const finalDmg = dmg * mult;
    this.boss.hp = Math.max(0, this.boss.hp - finalDmg);
    this.boss.flashTimer = 0.14;
    this.audio.playHit(isPerfectReflect);
    this.spawnFloatingLabel(
      this.boss.x,
      2.3,
      this.boss.z,
      `${Math.round(finalDmg)}`,
      isPerfectReflect ? '#fbbf24' : '#f8fafc'
    );

    if (this.boss.hp <= 0) {
      this.onBossDefeated();
    }
  }

  private onBossDefeated(): void {
    if (!this.boss) return;
    const dos = getBossDossier(this.boss.id);
    if (this.sectorElapsed < 150) {
      this.score += 300;
      this.spawnFloatingLabel(this.boss.x, 3.0, this.boss.z, 'FAST CLEAR +300', '#34d399');
    }
    this.hud.showRadioLog(dos.code, `${dos.name} OFFLINE`, dos.defeatLog);
    this.commsOverlay.enqueue(getBossVictoryBeat(this.boss.id, this.narrative));
    this.boss.defeated = true;
    this.boss.active = false;
    this.audio.playBossDefeatDrop();
    this.boss.clones.length = 0;
    for (const [, cm] of this.bossCloneMeshes) {
      this.fxGroup.remove(cm);
      (cm.material as THREE.Material).dispose();
    }
    this.bossCloneMeshes.clear();
    this.cameraRig.clearCinematics();
    this.addScore(1000 + this.sectorIndex * 450);
    if (this.sessionMode === 'CAMPAIGN' || this.sessionMode === 'DAILY') {
      const spSec = Math.max(1, Math.round(this.elapsedSeconds));
      const delta = this.persistence.recordSectorSplit(this.sectorIndex, spSec);
      this.sectorSplits[this.sectorIndex] = spSec;
      const m = Math.floor(spSec / 60);
      const s = String(spSec % 60).padStart(2, '0');
      const timeLabel = `${m}:${s}`;
      this.splitBadges.push({
        sector: this.sectorIndex + 1,
        timeLabel,
        deltaLabel: delta.label,
        tone: delta.tone,
      });
      this.hud.showRadioLog(`S0${this.sectorIndex + 1} SPLIT`, `${timeLabel} · ${delta.label}`, 'Sector telemetry logged.');
    }
    this.audio.playBossDefeatChord();
    this.audio.playExplosion();
    this.hitstopTimer = 0.08;
    this.impactFramePulse = 1.0;
    this.flareWash = 0.82;
    this.cameraRig.addZoomPunch(1.05);
    this.flashTint = 'rgba(255, 255, 255, 0.85)';
    this.flashAlpha = 0.6;
    this.shake(0.95);
    this.spawnShockwave(this.boss.x, this.boss.z, 8.5, 0xfbbf24, 0.72);
    this.spawnShockwave(this.boss.x, this.boss.z, 12.5, 0xffffff, 0.42);
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      this.chainBolts.spawn(
        this.boss.x,
        this.boss.z,
        this.boss.x + Math.cos(ang) * 6.8,
        this.boss.z + Math.sin(ang) * 6.8,
        0xfef08a,
        1.5
      );
    }
    this.destructibles.spawnRubble(this.boss.x, 1.4, this.boss.z, 0xf59e0b, 22);
    this.spawnParticles(this.boss.x, 1.4, this.boss.z, 0xf59e0b, 46, 'shard');
    if (this.bossRig) {
      this.bossRig.root.visible = false;
      if (this.bossRig.partnerGroup) this.bossRig.partnerGroup.visible = false;
    }

    // Clear leftover threats
    for (const p of [...this.projectiles]) this.removeProjectile(p);

    // Dramatic 1.3s slow-mo Kill-Cam zoom before advancing!
    const afterFn = () => {
      if (this.sessionMode === 'ENDLESS') {
        this.sm.force('PLAYING');
        return;
      }
      if (this.sessionMode === 'BOSS_RUSH') {
        this.sectorSplits[this.sectorIndex] = Math.round(this.elapsedSeconds);
        if (this.sectorIndex >= WORLD_CONSTANTS.MAX_SECTORS - 1) {
          this.persistence.recordBossRushTime(this.elapsedSeconds);
          this.finishRun(true);
        } else {
          this.hud.hideModal();
          this.motionGraphics.triggerWipe();
          this.loadSector(this.sectorIndex + 1, this.runSeed, false);
          const br = this.layout.rooms[this.layout.bossArenaIndex];
          this.currentRoomIndex = this.layout.bossArenaIndex;
          this.placeSquadInArena(br, 6.2);
          this.cameraRig.snap(br.centerX, br.centerZ - 0.5, 12.8);
          this.sm.force('PLAYING');
          this.touchControls.setVisible(true);
          this.hud.showRadioLog(this.theme.code, `BOSS RUSH · ${this.theme.bossName}`, this.theme.bossSubtitle);
          this.motionGraphics.triggerSectorStinger(
            this.sectorIndex,
            'BOSS RUSH',
            this.theme.bossName,
            this.theme.accentHex
          );
        }
        return;
      }
      if (this.sectorIndex >= WORLD_CONSTANTS.MAX_SECTORS - 1) {
        this.finishRun(true);
      } else if (this.persistence.state.runMode === 'STANDARD') {
        this.upgradeChoices = rollUpgradeChoices(this.upgradeStacks, this.rng, 3);
        if (this.upgradeChoices.length > 0) {
          this.sm.transition('UPGRADE');
          this.touchControls.setVisible(false);
          this.hud.showUpgradeModal(
            this.upgradeChoices,
            this.sectorIndex + 1,
            getActiveSynergies(this.upgradeStacks),
            this.upgradeStacks
          );
        } else {
          this.openSectorClearCard();
        }
      } else {
        this.openSectorClearCard();
      }
    };
    this.killCamTimer = 1.25;
    this.pendingAfterKillCam = afterFn;
  }

  private pickUpgrade(id: UpgradeId): void {
    const prevIds = new Set(getActiveSynergies(this.upgradeStacks).map((s) => s.id));
    this.upgradeStacks[id] = (this.upgradeStacks[id] ?? 0) + 1;
    this.mods = computeUpgradeModifiers(this.upgradeStacks);
    const unlockedNow = getActiveSynergies(this.upgradeStacks).filter((s) => !prevIds.has(s.id));
    for (const p of this.players) {
      const nextMaxHp = 100 + this.mods.maxHpBonus;
      const diff = nextMaxHp - p.maxHp;
      p.maxHp = nextMaxHp;
      if (diff > 0) p.hp += diff;
      p.maxDashCharges = 2 + this.mods.extraDashCharges;
      p.dashCharges = p.maxDashCharges;
    }
    if (this.sessionMode === 'ENDLESS') {
      this.audio.playUpgradePick(unlockedNow.length > 0);
      this.hud.hideModal();
      this.endlessWaitingClear = false;
      this.sm.force('PLAYING');
      this.touchControls.setVisible(true);
      this.endlessWave++;
      this.spawnEndlessWave(this.endlessWave);
      if (unlockedNow.length > 0) {
        const syn = unlockedNow[0];
        this.hud.showRadioLog('SYNERGY', syn.name, syn.tagline);
        const sb = getSynergyEvolutionBeat(syn.id, this.persistence.state.leadSweeper ?? 'vera', this.bot !== null);
        if (sb) this.commsOverlay.enqueue(sb);
      }
      return;
    }
    this.openSectorClearCard();
    this.audio.playUpgradePick(unlockedNow.length > 0);
    if (unlockedNow.length > 0) {
      const syn = unlockedNow[0];
      this.hud.showRadioLog('SYNERGY', syn.name, syn.tagline);
      const sb = getSynergyEvolutionBeat(syn.id, this.persistence.state.leadSweeper ?? 'vera', this.bot !== null);
      if (sb) this.commsOverlay.enqueue(sb);
    }
  }

  private placeSquadInArena(br: RoomDef, zOffset: number): void {
    const offsets = this.players.length > 1 ? [-1.1, 1.1] : [0];
    for (let i = 0; i < this.players.length; i++) {
      const pl = this.players[i];
      pl.x = br.centerX + (offsets[i] ?? 0);
      pl.z = br.centerZ + zOffset;
      pl.vx = 0;
      pl.vz = 0;
      if (pl.downed) {
        pl.downed = false;
        pl.hp = Math.round(pl.maxHp * 0.45);
        pl.bleedStacks = 0;
        pl.reviveProgress = 0;
      }
    }
    if (this.bot) {
      this.bot.x = br.centerX + 1.4;
      this.bot.z = br.centerZ + zOffset + 0.9;
      this.bot.vx = 0;
      this.bot.vz = 0;
    }
  }

  private spawnEndlessWave(wave: number): void {
    const br = this.layout.rooms[this.layout.bossArenaIndex];
    const p0 = this.players[0];
    const spawns = buildEndlessWaveSpawns(
      wave,
      br,
      this.runSeed,
      p0?.x ?? br.centerX,
      p0?.z ?? br.centerZ
    );
    for (const sp of spawns) {
      const en = createEnemyFromSpawn(sp, Math.min(8, Math.floor((wave - 1) * 0.75)));
      const ascEndHp = getAscensionDef(this.persistence.state.ascension).enemyHpMult;
      if (ascEndHp > 1) {
        en.maxHp = Math.round(en.maxHp * ascEndHp);
        en.hp = en.maxHp;
      }
      this.enemies.push(en);
      const rig = this.meshFactory.buildEnemyRig(sp.archetype, sp.elite);
      rig.root.position.set(en.x, en.y, en.z);
      this.entityGroup.add(rig.root);
      this.enemyRigs.set(en.id, rig);
    }
    if (isEndlessBossWave(wave) && this.boss && this.bossRig) {
      const scaled = computeEndlessBossHp(this.endlessBaseBossHp, wave);
      this.boss.hp = scaled;
      this.boss.maxHp = scaled;
      this.boss.defeated = false;
      this.boss.active = true;
      this.boss.phase = 1;
      this.boss.state = 'idle';
      this.boss.stateTimer = 1.0;
      this.boss.staggerTimer = 0;
      this.boss.x = br.centerX;
      this.boss.z = br.centerZ;
      this.bossRig.root.visible = true;
      this.lastBossPhase = 1;
      this.audio.playBossHorn();
      this.audio.playChainMilestone(5);
      this.spawnShockwave(br.centerX, br.centerZ, 13.5, 0xfef08a, 0.7);
      this.spawnFloatingLabel(br.centerX, 3.2, br.centerZ, `MILESTONE W${String(wave).padStart(2, '0')}!`, '#fef08a');
    }
    const targetVisual = getEndlessThemeSectorIndex(wave);
    if (wave > 1 && targetVisual !== this.endlessVisualSector) {
      this.endlessVisualSector = targetVisual;
      const shifted = getSectorTheme(targetVisual);
      this.theme = shifted;
      this.applyThemeLighting(shifted);
      this.hud.showRadioLog(`W${String(wave).padStart(2, '0')}`, 'ATMOSPHERE SHIFT', `${shifted.name} lighting engaged.`);
    }
    this.motionGraphics.triggerSectorStinger(
      this.sectorIndex,
      'ENDLESS',
      isEndlessBossWave(wave) ? `WAVE ${String(wave).padStart(2, '0')} · BOSS` : `WAVE ${String(wave).padStart(2, '0')}`,
      isEndlessBossWave(wave) ? '#f43f5e' : '#38bdf8'
    );
    this.spawnShockwave(br.centerX, br.centerZ, 12, isEndlessBossWave(wave) ? 0xf43f5e : 0x38bdf8, 0.55);
    const liveBarrels = this.barrels.filter((b) => !b.exploded && b.roomIndex === br.index).length;
    if (wave >= 2 && wave % 2 === 0 && liveBarrels < 2) {
      const ang = this.rng.range(0, Math.PI * 2);
      const bx = br.centerX + Math.cos(ang) * 5.2;
      const bz = br.centerZ + Math.sin(ang) * 5.2;
      const kind: 'fuel' | 'cryo' = wave % 4 === 0 ? 'cryo' : 'fuel';
      const bId = `end_b_${wave}`;
      const def = { id: bId, kind, x: bx, z: bz, radius: 0.48, roomIndex: br.index };
      this.barrels.push({ ...def, hp: 20, exploded: false });
      const bMesh = this.meshFactory.buildBarrelMesh(def);
      this.entityGroup.add(bMesh);
      this.barrelMeshes.set(bId, bMesh);
    }
    if (wave >= 3 && wave % 3 === 0) {
      const sx = br.centerX + this.rng.range(-4.0, 4.0);
      const sz = br.centerZ + this.rng.range(-3.0, 3.0);
      this.spawnPickup(sx, sz, 'heal');
      this.spawnPickup(sx + 0.9, sz, 'stamina');
      this.spawnFloatingLabel(sx, 2.2, sz, 'SUPPLY DROP!', '#34d399');
      this.spawnShockwave(sx, sz, 2.8, 0x34d399, 0.45);
    }
  }

  private openSectorClearCard(): void {
    const nextTheme = getSectorTheme(this.sectorIndex + 1);
    this.sm.transition('SECTOR_CLEAR');
    this.touchControls.setVisible(false);
    this.hud.showSectorClearModal(
      this.sectorIndex + 1,
      nextTheme.name,
      nextTheme.radioLog,
      this.sessionMode === 'CAMPAIGN' || this.sessionMode === 'DAILY'
        ? getChoiceAfterSector(this.sectorIndex)
        : null,
      this.narrative
    );
    this.audio.playSectorClearFanfare();
  }

  private applyStoryChoice(optionId: string): void {
    const ch = getChoiceAfterSector(this.sectorIndex);
    const opt = ch?.options.find((o) => o.id === optionId);
    if (!opt) return;
    applyNarrativeDelta(this.narrative, opt.resolveDelta, opt.bondDelta, opt.driftDelta);
    this.narrative.choicesMade.push(opt.id);
    this.persistence.recordRunChoices(this.narrative.choicesMade);
    this.pendingChoiceReply = opt.reply;
    const p0 = this.players[0];
    if (p0) {
      if (opt.bonus === 'heal_15') {
        p0.hp = Math.min(p0.maxHp, p0.hp + 15);
      } else if (opt.bonus === 'pulse_25') {
        p0.resonanceCharge = Math.min(100, (p0.resonanceCharge ?? 0) + 25);
      } else if (opt.bonus === 'chain_start') {
        p0.deflectChain = Math.max(p0.deflectChain, 2);
      }
    }
  }

  private advanceToNextSector(): void {
    this.hud.hideModal();
    this.motionGraphics.triggerWipe();
    this.loadSector(this.sectorIndex + 1, this.runSeed, false);
    this.cameraRig.triggerSectorIntro();
    this.sm.transition('PLAYING');
    this.touchControls.setVisible(true);
    this.hud.showRadioLog(this.theme.code, this.theme.name, this.theme.radioLog);
    const banter = getSectorEntryBanter(
      this.sectorIndex,
      this.persistence.state.leadSweeper ?? 'vera',
      this.persistence.state.coopMode === '1P_BOT',
      this.narrative
    );
    if (banter.length > 0) this.commsOverlay.enqueue(banter);
    if (this.pendingChoiceReply) {
      this.commsOverlay.enqueue(this.pendingChoiceReply);
      this.pendingChoiceReply = null;
    }
    this.motionGraphics.triggerSectorStinger(
      this.sectorIndex,
      this.theme.code,
      this.theme.name,
      this.theme.accentHex
    );
  }

  private finishRun(victory: boolean): void {
    this.sm.force(victory ? 'VICTORY' : 'GAMEOVER');
    this.endLockoutTimer = 0.42;
    this.input.clearRestart();
    this.cameraRig.clearCinematics();
    if (victory) {
      this.cameraRig.setVictoryOrbit(true);
      this.flareWash = 0.7;
      this.audio.playRankUp();
    } else {
      this.audio.playGameOverChord();
    }
    this.touchControls.setVisible(false);
    this.input.clearAll();

    this.persistence.addCareerStats({
      kills: this.totalKills,
      perfectDeflects: this.totalPerfectDeflects,
      cratesBroken: this.cratesBroken,
      maxChain: this.maxDeflectChain,
      victory,
    });
    const rank = computeMasteryRank(
      this.persistence.state.career,
      this.persistence.state.collectedLogs.length
    );

    const stats: RunStats = {
      seedCode: this.seedCode,
      seedNumber: this.runSeed,
      score: Math.round(this.score),
      sectorReached: this.sessionMode === 'ENDLESS' ? this.endlessWave : this.sectorIndex + 1,
      elapsedSeconds: this.elapsedSeconds,
      kills: this.totalKills,
      perfectDeflects: this.totalPerfectDeflects,
      maxDeflectChain: this.maxDeflectChain,
      damageTaken: Math.round(this.totalDamageTaken),
      bleedPurged: this.totalBleedPurged,
      coopMode: this.persistence.state.coopMode,
      runMode: this.persistence.state.runMode,
      sessionMode: this.sessionMode,
      mutator: this.activeMutator,
      logsCollected: this.persistence.state.collectedLogs.length,
      rankCode: rank.code,
      cratesBroken: this.cratesBroken,
      elitesSlain: this.elitesSlain,
      empOverrides: this.empOverrides,
      peakStyleRank: getComboStyleRank(this.peakCombo).label,
      sectorSplits: this.sectorSplits.length > 0 ? [...this.sectorSplits] : undefined,
      pactMultiplier: Number(
        (
          computePactScoreMultiplier(Array.from(this.activeMutators)) *
          getAscensionDef(this.persistence.state.ascension).scoreMult
        ).toFixed(2)
      ),
      ascension: this.persistence.state.ascension,
      victory,
    };

    const board = this.persistence.recordRun(stats);
    if (this.sessionMode === 'ENDLESS') {
      this.persistence.recordEndlessResult(this.endlessWave, stats.score);
    }
    this.checkAchievements({ stats });
    const doneBounties = evaluateDailyBounties(
      getDailyBounties(),
      {
        perfectDeflects: this.totalPerfectDeflects,
        kills: this.totalKills,
        cratesBroken: this.cratesBroken,
        elitesSlain: this.elitesSlain,
        empOverrides: this.empOverrides,
      },
      this.persistence.state.claimedBounties ?? []
    );
    for (const b of this.persistence.claimBounties(doneBounties)) {
      this.achToast.enqueue({
        id: b.id,
        code: b.code,
        title: b.label,
        desc: `Contract cleared · +${b.xpReward} XP`,
        accent: '#34d399',
      });
    }
    this.persistence.saveGhost(this.ghostSamples, stats.score);
    void this.persistence.syncOptionalOnlineLeaderboard(stats);
    const existing = new Set(this.persistence.state.unlocks);
    const newlyEarned = evaluateNewUnlocks(stats, existing);
    if (newlyEarned.length > 0) {
      this.persistence.addUnlocks(newlyEarned.map((u) => u.unlockId));
    }

    const endingDef = victory ? resolveEnding(this.narrative) : undefined;
    const isNewEnding = this.persistence.recordNarrativeStats(
      this.narrative.bond,
      this.narrative.resolve,
      this.narrative.signalDrift,
      endingDef?.id
    );
    this.persistence.recordRunChoices(this.narrative.choicesMade);
    this.persistence.archiveCommsBeats(this.commsOverlay.getHistory());
    const defeatBeat = victory ? undefined : getDefeatLine(this.sectorIndex, this.narrative);
    this.commsOverlay.clear();
    this.hud.showEndModal(
      stats,
      newlyEarned,
      board,
      getActiveSynergies(this.upgradeStacks),
      this.splitBadges,
      computeNextUnlockHint(stats, new Set(this.persistence.state.unlocks)),
      {
        ending: endingDef,
        defeatBeat,
        narrative: this.narrative,
        isNewEnding,
      }
    );
  }

  private addScore(points: number): void {
    const surgeMult = this.signalSurge.phase === 'active' ? 1.5 : 1.0;
    const pactMult = computePactScoreMultiplier(Array.from(this.activeMutators));
    const ascMult = getAscensionDef(this.persistence.state.ascension).scoreMult;
    this.score += points * this.combo * surgeMult * pactMult * ascMult;
  }

  private getActiveObstacles(): ObstacleBox[] {
    const list: ObstacleBox[] = [];
    for (const r of this.layout.rooms) {
      for (const o of r.obstacles) {
        if (o.destroyed) continue;
        if (o.dynamicY !== undefined && o.dynamicY < -0.7) continue;
        list.push(o);
      }
    }
    return list;
  }

  private updateRoomProgression(realDt: number): void {
    const lead = this.players.find((p) => !p.downed) ?? this.players[0];
    if (!lead) return;

    // Detect room player is currently inside
    for (const room of this.layout.rooms) {
      if (isInsideRoom(room, lead.x, lead.z, 0.2)) {
        if (room.index !== this.currentRoomIndex) {
          this.currentRoomIndex = room.index;
          this.snowTrails.configureRoom(
            room.centerX,
            room.centerZ,
            room.width,
            room.depth,
            this.theme.index === 0
          );
        }
        break;
      }
    }

    // Check if current room enemies are cleared -> unlock next blast door (or respawn Range 00 targets!)
    if (this.sessionMode === 'ENDLESS') {
      const brIdx = this.layout.bossArenaIndex;
      const aliveEnemies = this.enemies.some((e) => e.roomIndex === brIdx && e.hp > 0);
      const bossAlive = Boolean(this.boss && this.boss.active && !this.boss.defeated);
      if (!aliveEnemies && !bossAlive && !this.endlessWaitingClear) {
        this.endlessWaveDelay += realDt;
        if (this.endlessWaveDelay >= 1.25) {
          this.endlessWaveDelay = 0;
          this.addScore(150 * this.endlessWave);
          this.persistence.recordEndlessResult(this.endlessWave, this.score);
          for (const pl of this.players) {
            if (!pl.downed) pl.hp = Math.min(pl.maxHp, pl.hp + 15);
          }
          this.audio.playSectorClearFanfare();
          if (isEndlessUpgradeWave(this.endlessWave) && this.persistence.state.runMode === 'STANDARD') {
            this.upgradeChoices = rollUpgradeChoices(this.upgradeStacks, this.rng, 3);
            if (this.upgradeChoices.length > 0) {
              this.endlessWaitingClear = true;
              this.sm.transition('UPGRADE');
              this.touchControls.setVisible(false);
              this.hud.showUpgradeModal(
                this.upgradeChoices,
                this.endlessWave,
                getActiveSynergies(this.upgradeStacks),
                this.upgradeStacks,
                'WAVE'
              );
              return;
            }
          }
          this.endlessWave++;
          this.spawnEndlessWave(this.endlessWave);
        }
      }
      return;
    }
    if (this.sessionMode === 'TRAINING' && this.currentRoomIndex === 0) {
      const alive = this.enemies.some((e) => e.roomIndex === 0 && e.hp > 0);
      if (!alive) {
        this.trainingRespawnTimer += realDt;
        if (this.trainingRespawnTimer >= 1.4) {
          this.trainingRespawnTimer = 0;
          const r0 = this.layout.rooms[0];
          const presets: Array<{ archetype: 'turret' | 'sniper'; dx: number; dz: number }> = [
            { archetype: 'turret', dx: -4.2, dz: -3.5 },
            { archetype: 'sniper', dx: 4.5, dz: -4.2 },
          ];
          for (const pr of presets) {
            const spawned = createEnemyFromSpawn(
              {
                id: `rng_${Math.random().toString(36).slice(2, 8)}`,
                archetype: pr.archetype,
                x: r0.centerX + pr.dx,
                z: r0.centerZ + pr.dz,
                facing: Math.PI * 0.5,
                roomIndex: 0,
              },
              0
            );
            this.enemies.push(spawned);
            const rig = this.meshFactory.buildEnemyRig(pr.archetype);
            rig.root.position.set(spawned.x, spawned.y, spawned.z);
            this.entityGroup.add(rig.root);
            this.enemyRigs.set(spawned.id, rig);
          }
          this.spawnFloatingLabel(r0.centerX, 2.2, r0.centerZ - 2, 'TARGETS RESET', '#38bdf8');
        }
      } else {
        this.trainingRespawnTimer = 0;
      }
    } else if (this.currentRoomIndex < this.layout.bossArenaIndex) {
      const alive = this.enemies.some((e) => e.roomIndex === this.currentRoomIndex && e.hp > 0);
      if (!alive && !this.clearedRooms.has(this.currentRoomIndex)) {
        this.clearedRooms.add(this.currentRoomIndex);
        const door = this.doors.find((d) => d.def.fromRoom === this.currentRoomIndex);
        if (door && !door.open) {
          door.open = true;
          const isBossGate = door.def.toRoom === this.layout.bossArenaIndex;
          const gateCol = isBossGate ? 0xf59e0b : 0x34d399;
          door.stripMat.color.setHex(gateCol);
          this.audio.playDoorOpen();
          this.spawnShockwave(door.def.x, door.def.z, isBossGate ? 5.2 : 3.8, gateCol, 0.55);
          this.spawnFloatingLabel(door.def.x, 2.5, door.def.z, isBossGate ? 'BOSS GATE OPEN' : 'SECTOR OPEN', isBossGate ? '#fbbf24' : '#34d399');
          const rcBeat = getRoomClearBeat(
            this.sectorIndex,
            isBossGate,
            this.persistence.state.leadSweeper ?? 'vera',
            this.bot !== null,
            this.narrative
          );
          if (rcBeat) this.commsOverlay.enqueue(rcBeat);
        }
      }
    }

    // Animate blast doors sliding smoothly open + towering green beacon column!
    for (const d of this.doors) {
      const target = d.open ? 1 : 0;
      d.openAnim = lerp(d.openAnim, target, 1 - Math.exp(-5.5 * realDt));
      d.leftLeaf.position.x = -d.def.w * 0.25 - d.openAnim * d.def.w * 0.48;
      d.rightLeaf.position.x = d.def.w * 0.25 + d.openAnim * d.def.w * 0.48;
      d.beaconMat.uniforms.uTime.value = this.elapsedSeconds;
      d.beaconMat.uniforms.uOpacity.value = d.openAnim * 0.48;
      if (!d.open) {
        const pulse = 0.55 + 0.45 * Math.sin(this.elapsedSeconds * 4.5 + d.def.fromRoom);
        d.stripMat.color.setRGB(0.55 + pulse * 0.42, 0.12 + pulse * 0.1, 0.12 + pulse * 0.1);
      }
    }

    // Update diegetic floor wayfinding chevron
    if (this.beaconChevron) {
      const openDoor = this.doors.find((d) => d.def.fromRoom === this.currentRoomIndex && d.open);
      if (openDoor) {
        this.beaconChevron.visible = true;
        const bob = Math.sin(this.elapsedSeconds * 5) * 0.45;
        this.beaconChevron.position.set(openDoor.def.x, 0.25, openDoor.def.z + 2.6 + bob);
      } else {
        this.beaconChevron.visible = false;
      }
    }
  }

  private updateCameraFocus(activeRoom: RoomDef): void {
    const alive = this.players.filter((p) => !p.downed);
    const activeSet = alive.length > 0 ? alive : this.players;
    let avgX = 0;
    let avgZ = 0;
    let maxDist = 0;
    for (const p of activeSet) {
      avgX += p.x;
      avgZ += p.z;
    }
    avgX /= activeSet.length;
    avgZ /= activeSet.length;
    if (activeSet.length === 2) {
      maxDist = Math.hypot(activeSet[0].x - activeSet[1].x, activeSet[0].z - activeSet[1].z);
    }

    if (activeRoom.kind === 'boss') {
      // Smoothly pull back to frame entire miniature boss diorama room cleanly!
      const zoom = activeRoom.shape === 'circle' ? 14.2 : 12.8;
      this.cameraRig.setTarget(activeRoom.centerX, activeRoom.centerZ - 0.5, zoom);
    } else {
      // Sightline look-ahead biased slightly toward P1's aim direction
      const p0 = this.players[0];
      const aimBiasX = Math.cos(p0.aimAngle) * 1.45;
      const aimBiasZ = Math.sin(p0.aimAngle) * 1.45;
      const halfH = clamp(10.5 + maxDist * 0.28, 10.5, 13.8);
      this.cameraRig.setTarget(avgX + aimBiasX, avgZ + aimBiasZ, halfH);
    }
  }

  private spawnProjectile(opts: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    kind: ProjectileEntity['kind'];
    damage: number;
    owner: ProjectileEntity['owner'];
    ownerPlayerId?: number;
    sourceEnemyId?: string;
    radius?: number;
    bouncesLeft?: number;
    color?: number;
  }): void {
    const id = `proj_${++this.projCounter}`;
    const color = opts.color ?? (opts.owner === 'player' ? 0x38bdf8 : 0xf43f5e);
    const spdScale = this.activeMutators.has('speed_creep') && opts.owner !== 'player' ? 1.22 : 1.0;
    const proj: ProjectileEntity = {
      id,
      kind: opts.kind,
      x: opts.x,
      z: opts.z,
      prevX: opts.x,
      prevZ: opts.z,
      vx: opts.vx * spdScale,
      vz: opts.vz * spdScale,
      radius: opts.radius ?? 0.2,
      damage: opts.damage,
      owner: opts.owner,
      ownerPlayerId: opts.ownerPlayerId,
      sourceEnemyId: opts.sourceEnemyId,
      life: opts.kind === 'rail' ? 2.4 : 4.2,
      maxLife: opts.kind === 'rail' ? 2.4 : 4.2,
      deflected: false,
      perfectDeflected: false,
      bouncesLeft: opts.bouncesLeft ?? 0,
      chainLeft: 0,
      color,
    };
    // Spawn spinning brass shell casing on enemy firearm bursts!
    if ((opts.owner === 'enemy' || opts.owner === 'boss') && opts.kind !== 'spore') {
      this.destructibles.spawnCasing(opts.x, 0.85, opts.z, Math.atan2(opts.vz, opts.vx) + Math.PI * 0.55);
    }
    this.projectiles.push(proj);

    const geo =
      opts.kind === 'rail'
        ? this.projRailGeo
        : opts.kind === 'wave'
          ? this.projWaveGeo
          : this.projSphereGeo;
    let mat = this.projMatCache.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this.projMatCache.set(color, mat);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(opts.x, 0.78, opts.z);
    mesh.rotation.y = -Math.atan2(opts.vz, opts.vx);
    this.projGroup.add(mesh);
    this.projMeshes.set(id, mesh);
    this.projTrails.spawn(
      id,
      opts.x,
      opts.z,
      color,
      opts.kind === 'rail' ? 0.16 : opts.kind === 'wave' ? 0.22 : 0.11
    );

    // Acquire zero-alloc trajectory hairline from pre-allocated pool!
    const slot = this.projLinePool.find((p) => !p.active);
    if (slot) {
      slot.active = true;
      slot.mat.opacity = 0;
      slot.line.visible = true;
      this.projLines.set(id, slot);
    }
  }

  private attachShockConeIfRail(proj: ProjectileEntity): void {
    const pMesh = this.projMeshes.get(proj.id);
    if (!pMesh) return;
    pMesh.scale.set(proj.kind === 'rail' ? 1.4 : 1.2, 1.2, 1.2);
    if (proj.kind !== 'rail' || this.projShockMeshes.has(proj.id)) return;
    const coneMat = createShockConeMaterial(0xfef08a);
    const cone = new THREE.Mesh(this.projShockGeo, coneMat);
    pMesh.add(cone);
    this.projShockMeshes.set(proj.id, cone);
  }

  private removeProjectile(proj: ProjectileEntity): void {
    this.projTrails.remove(proj.id);
    const idx = this.projectiles.indexOf(proj);
    if (idx >= 0) this.projectiles.splice(idx, 1);
    const cone = this.projShockMeshes.get(proj.id);
    if (cone) {
      cone.parent?.remove(cone);
      (cone.material as THREE.Material).dispose();
      this.projShockMeshes.delete(proj.id);
    }
    const mesh = this.projMeshes.get(proj.id);
    if (mesh) {
      this.projGroup.remove(mesh);
      this.projMeshes.delete(proj.id);
    }
    const slot = this.projLines.get(proj.id);
    if (slot) {
      slot.active = false;
      slot.line.visible = false;
      slot.mat.opacity = 0;
      this.projLines.delete(proj.id);
    }
  }

  private updateProjectiles(dt: number, obstacles: readonly ObstacleBox[]): void {
    const slowHairline = clamp((0.72 - this.worldTimeScale) / 0.65, 0, 0.68);
    if (this.calloutChevron) this.calloutChevron.visible = false;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.prevX = proj.x;
      proj.prevZ = proj.z;
      proj.x += proj.vx * dt;
      proj.z += proj.vz * dt;
      proj.life -= dt;

      let alive = proj.life > 0;

      // Obstacle collisions & bouncing spore darts!
      if (alive) {
        for (const obs of obstacles) {
          if (!obs.blocksProjectiles) continue;
          const res = resolveCircleVsAABB(proj.x, proj.z, proj.radius, obs.x, obs.z, obs.w, obs.d);
          if (res.collided) {
            if (obs.destructible && !obs.destroyed && (proj.owner === 'player' || proj.perfectDeflected)) {
              this.damageCrate(obs, proj.damage * 0.85);
            }
            if (proj.bouncesLeft > 0) {
              proj.bouncesLeft--;
              proj.x = res.x;
              proj.z = res.z;
              const dot = proj.vx * res.normalX + proj.vz * res.normalZ;
              proj.vx -= 2 * dot * res.normalX;
              proj.vz -= 2 * dot * res.normalZ;
              this.spawnParticles(proj.x, 0.78, proj.z, proj.color, 5, 'spark');
            } else {
              this.spawnParticles(proj.x, 0.78, proj.z, proj.color, 6, 'spark');
              this.spawnParticles(proj.x, 0.72, proj.z, this.theme.coverColor, 4, 'shard');
              if (proj.kind === 'heavy' || proj.kind === 'rail') {
                this.spawnDecal(proj.x, proj.z, 0.55, 'scorch', Math.atan2(proj.vz, proj.vx));
              }
              alive = false;
            }
            break;
          }
        }
      }

      // Check barrel hits
      if (alive) {
        for (const b of this.barrels) {
          if (b.exploded || b.roomIndex !== this.currentRoomIndex) continue;
          if (Math.hypot(proj.x - b.x, proj.z - b.z) < b.radius + proj.radius) {
            const alreadyFusing = this.pendingBarrelBlasts.some((pb) => pb.barrel === b);
            if (!proj.deflected && proj.damage < 24 && !alreadyFusing) {
              this.pendingBarrelBlasts.push({ barrel: b, timer: 0.45 });
              this.spawnFloatingLabel(b.x, 2.05, b.z, 'FUSE!', b.kind === 'cryo' ? '#38bdf8' : '#fb923c');
              this.spawnParticles(b.x, 1.0, b.z, b.kind === 'cryo' ? 0x7dd3fc : 0xfbbf24, 5, 'spark');
            } else {
              this.detonateBarrel(b);
            }
            alive = false;
            break;
          }
        }
      }

      // Hits against players
      if (alive && (proj.owner === 'enemy' || proj.owner === 'boss')) {
        for (const p of this.players) {
          if (p.downed) continue;
          if (Math.hypot(proj.x - p.x, proj.z - p.z) < WORLD_CONSTANTS.PLAYER_HURT_RADIUS + proj.radius) {
            if (p.dashActiveTimer > 0 && this.mods.synergies.has('chrono_blade') && proj.kind !== 'mortar') {
              proj.deflected = true;
              proj.perfectDeflected = true;
              proj.owner = 'player';
              proj.ownerPlayerId = p.id;
              proj.vx = -proj.vx * 1.85;
              proj.vz = -proj.vz * 1.85;
              proj.damage *= 1.65;
              proj.color = 0xc084fc;
              proj.life = proj.maxLife;
              this.audio.playPerfectDeflectByKind(proj.kind, 1);
              this.spawnFloatingLabel(p.x, 2.5, p.z, 'CHRONO PARRY!', '#c084fc');
              this.spawnParticles(proj.x, 0.78, proj.z, 0xc084fc, 10, 'spark');
              break;
            }
            if (proj.sourceEnemyId) {
              const src = this.enemies.find((en) => en.id === proj.sourceEnemyId);
              if (src?.elite === 'cryo') {
                p.chilledTimer = 2.0;
                this.spawnFloatingLabel(p.x, 1.9, p.z, 'CHILLED!', '#38bdf8');
              }
            }
            this.damagePlayer(p, proj.damage, proj.prevX, proj.prevZ, 1);
            alive = false;
            break;
          }
        }
      }

      // Hits against enemies (player deflected shots or KESTREL suppression pings)
      if (alive && (proj.owner === 'player' || proj.owner === 'bot')) {
        for (const e of this.enemies) {
          if (e.roomIndex !== this.currentRoomIndex || e.hp <= 0) continue;
          if (Math.hypot(proj.x - e.x, proj.z - e.z) < e.radius + proj.radius) {
            const creditPlayer =
              (proj.ownerPlayerId !== undefined ? this.players[proj.ownerPlayerId] : null) ??
              this.players[0];
            // Chain-Parry Bullet Tennis: shielded Breachers can bat reflected light rounds back once!
            if (
              proj.deflected &&
              e.archetype === 'breacher' &&
              e.shieldHp > 0 &&
              (proj.tennisBounces ?? 0) < 2 &&
              Math.abs(angleDiff(Math.atan2(proj.prevZ - e.z, proj.prevX - e.x), e.facing)) < 0.9
            ) {
              proj.tennisBounces = (proj.tennisBounces ?? 0) + 1;
              proj.deflected = false;
              proj.perfectDeflected = false;
              proj.owner = 'enemy';
              proj.vx = -proj.vx * 1.18;
              proj.vz = -proj.vz * 1.18;
              proj.damage *= 1.4;
              proj.color = 0xfb923c;
              const pm = this.projMeshes.get(proj.id);
              if (pm) (pm.material as THREE.MeshBasicMaterial).color.setHex(proj.color);
              this.projTrails.recolor(proj.id, proj.color, 1.35);
              this.audio.playTennisBounce(proj.tennisBounces);
              this.spawnFloatingLabel(e.x, 2.4, e.z, `VOLLEY ×${proj.tennisBounces + 1}!`, '#fb923c');
              this.spawnParticles(proj.x, 0.85, proj.z, 0xfb923c, 12, 'spark');
              break;
            }
            this.damageEnemy(e, proj.damage, proj.perfectDeflected, creditPlayer);
            this.spawnParticles(proj.x, 0.8, proj.z, proj.color, 10, 'spark');
            if (proj.chainLeft > 0) {
              proj.chainLeft--;
              const next = this.enemies.find(
                (o) => o.id !== e.id && o.roomIndex === this.currentRoomIndex && o.hp > 0 && Math.hypot(o.x - e.x, o.z - e.z) < 9
              );
              if (next) {
                this.chainBolts.spawn(e.x, e.z, next.x, next.z, 0xfef08a, 0.92);
                const spd = Math.hypot(proj.vx, proj.vz);
                const ang = Math.atan2(next.z - proj.z, next.x - proj.x);
                proj.vx = Math.cos(ang) * spd;
                proj.vz = Math.sin(ang) * spd;
                break;
              }
            }
            alive = false;
            break;
          }
        }

        // Hits against Boss or Twin Sniper
        if (alive && this.boss && this.boss.active && !this.boss.defeated && this.currentRoomIndex === this.layout.bossArenaIndex) {
          if (Math.hypot(proj.x - this.boss.x, proj.z - this.boss.z) < this.boss.radius + proj.radius) {
            this.damageBoss(proj.damage, proj.prevX, proj.prevZ, proj.perfectDeflected);
            this.spawnParticles(proj.x, 1.0, proj.z, proj.color, 12, 'spark');
            alive = false;
          } else if (
            this.boss.partner &&
            this.boss.partner.hp > 0 &&
            Math.hypot(proj.x - this.boss.partner.x, proj.z - this.boss.partner.z) < 1.15
          ) {
            this.boss.partner.hp = Math.max(0, this.boss.partner.hp - proj.damage);
            this.boss.partner.flashTimer = 0.16;
            this.spawnFloatingLabel(this.boss.partner.x, 2.5, this.boss.partner.z, `${Math.round(proj.damage)}`, '#ffb347');
            if (this.boss.partner.hp <= 0) {
              this.spawnShockwave(this.boss.partner.x, this.boss.partner.z, 3.8, 0xfbbf24, 0.45);
              this.audio.playExplosion();
            }
            alive = false;
          }
        }
      }

      if (!alive) {
        this.removeProjectile(proj);
        continue;
      }

      const mesh = this.projMeshes.get(proj.id);
      if (mesh) {
        mesh.position.set(proj.x, 0.78, proj.z);
        mesh.rotation.y = -Math.atan2(proj.vz, proj.vx);
      }
      this.projTrails.pushSample(proj.id, proj.x, proj.z);

      const slot = this.projLines.get(proj.id);
      if (slot) {
        const speed = Math.hypot(proj.vx, proj.vz) || 1;
        const stretch = 4.2 + slowHairline * 5.2;
        const dx = (proj.vx / speed) * stretch;
        const dz = (proj.vz / speed) * stretch;
        const pos = slot.line.geometry.attributes.position as THREE.BufferAttribute;
        pos.setXYZ(0, proj.x, 0, proj.z);
        pos.setXYZ(1, proj.x + dx, 0, proj.z + dz);
        pos.needsUpdate = true;
        slot.mat.color.setHex(
          proj.kind === 'rail' ? 0xfb7185 : proj.kind === 'heavy' || proj.kind === 'spore' ? 0xfbbf24 : 0xe2e8f0
        );
        slot.mat.opacity =
          proj.owner === 'enemy' || proj.owner === 'boss' ? slowHairline : 0;
      }

      if (this.calloutChevron && this.bot?.calloutProjId === proj.id) {
        this.calloutChevron.visible = true;
        this.calloutChevron.position.set(proj.x, 1.48, proj.z);
        this.calloutChevron.rotation.y += 0.12;
      }
      // Dramatic Volkov Phase 3 Blackout: reflected shots illuminate the obsidian vault!
      if (
        proj.deflected &&
        this.boss &&
        this.boss.id === 'director_volkov' &&
        this.boss.phase >= 3
      ) {
        this.flareLight.position.set(proj.x, 3.8, proj.z);
        this.flareLight.color.setHex(0xfef08a);
        this.flareLight.intensity = Math.max(this.flareLight.intensity, 5.4);
      }
    }
  }

  private spawnHazard(opts: {
    x: number;
    z: number;
    radius: number;
    duration: number;
    damage: number;
    kind: HazardRingEntity['kind'];
    damagesEnemies?: boolean;
  }): void {
    const id = `haz_${Math.random().toString(36).slice(2, 9)}`;
    const haz: HazardRingEntity = {
      id,
      x: opts.x,
      z: opts.z,
      radius: opts.radius,
      timer: opts.duration,
      duration: opts.duration,
      damage: opts.damage,
      kind: opts.kind,
      resolved: false,
      damagesEnemies: opts.damagesEnemies,
    };
    this.hazards.push(haz);

    const color = opts.kind === 'cryo' ? 0x38bdf8 : 0xf43f5e;
    const mat = createHazardRingMaterial(color);
    const mesh = new THREE.Mesh(this.hazardGeo, mat);
    mesh.scale.set(opts.radius, 1, opts.radius);
    mesh.position.set(opts.x, 0.08, opts.z);

    this.fxGroup.add(mesh);
    this.hazardMeshes.set(id, { mesh, mat });

    // True 3D parabolic arcing mortar shell descending into target ring (cached material!)
    if (opts.kind === 'mortar' || opts.kind === 'cryo') {
      const mColor = opts.kind === 'cryo' ? 0x7dd3fc : 0xfbbf24;
      let sMat = this.projMatCache.get(mColor);
      if (!sMat) {
        sMat = new THREE.MeshBasicMaterial({ color: mColor });
        this.projMatCache.set(mColor, sMat);
      }
      const shell = new THREE.Mesh(this.projSphereGeo, sMat);
      shell.scale.setScalar(1.35);
      shell.position.set(opts.x, 8.5, opts.z);
      this.fxGroup.add(shell);
      this.mortarShells.set(id, shell);
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timer -= dt;
      const progress = clamp(1 - h.timer / h.duration, 0, 1);
      const vis = this.hazardMeshes.get(h.id);
      if (vis) {
        vis.mat.uniforms.uTime.value = this.elapsedSeconds;
        vis.mat.uniforms.uProgress.value = progress;
      }
      const shell = this.mortarShells.get(h.id);
      if (shell) {
        shell.position.set(h.x, (1 - progress * progress) * 8.5 + 0.35, h.z);
        shell.rotation.x += dt * 8;
      }

      if (h.timer <= 0) {
        this.spawnShockwave(h.x, h.z, h.radius, h.kind === 'cryo' ? 0x38bdf8 : 0xf97316, 0.38);
        this.spawnParticles(h.x, 0.45, h.z, h.kind === 'cryo' ? 0x7dd3fc : 0xf59e0b, 18, 'spark');
        this.spawnDecal(h.x, h.z, h.radius * 0.65, h.kind === 'cryo' ? 'frost' : 'scorch', 0);
        this.audio.playExplosion();
        this.aberrationPulse = Math.max(this.aberrationPulse, 0.38);
        this.shake(0.42);
        this.cameraRig.addZoomPunch(0.45);
        for (const p of this.players) {
          if (p.downed) continue;
          if (Math.hypot(p.x - h.x, p.z - h.z) <= h.radius) {
            this.damagePlayer(p, h.damage, h.x, h.z, 1);
          }
        }
        if (h.damagesEnemies) {
          for (const en of [...this.enemies]) {
            if (en.roomIndex !== this.currentRoomIndex || en.hp <= 0) continue;
            if (Math.hypot(en.x - h.x, en.z - h.z) <= h.radius + en.radius) {
              this.damageEnemy(en, h.damage * 1.65, false, this.players[0]);
            }
          }
        }
        if (vis) {
          this.fxGroup.remove(vis.mesh);
          vis.mat.dispose();
          this.hazardMeshes.delete(h.id);
        }
        const sh = this.mortarShells.get(h.id);
        if (sh) {
          this.fxGroup.remove(sh);
          this.mortarShells.delete(h.id);
        }
        this.hazards.splice(i, 1);
      }
    }
  }

  private triggerFloorSonar(x: number, z: number, color: number): void {
    this.floorSonar.active = true;
    this.floorSonar.x = x;
    this.floorSonar.z = z;
    this.floorSonar.progress = 0.02;
    this.floorSonar.color = color;
  }

  private detonateBarrel(b: BarrelEntity, isChain = false): void {
    if (b.exploded) return;
    b.exploded = true;
    const mesh = this.barrelMeshes.get(b.id);
    if (mesh) mesh.visible = false;
    if (isChain) {
      this.addScore(120);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.036);
      this.cameraRig.addZoomPunch(0.45);
      this.spawnFloatingLabel(b.x, 2.55, b.z, 'CHAIN BLAST!', '#fbbf24');
    }

    const radius = 3.8;
    const color = b.kind === 'cryo' ? 0x38bdf8 : 0xf97316;
    this.audio.playExplosion();
    this.aberrationPulse = Math.max(this.aberrationPulse, 0.55);
    this.muzzleLight.position.set(b.x, 1.6, b.z);
    this.muzzleLight.color.setHex(color);
    this.muzzleLight.intensity = 5.8;
    this.shake(0.55);
    this.spawnShockwave(b.x, b.z, radius, color, 0.38);
    this.spawnParticles(b.x, 0.7, b.z, color, 24, 'shard');
    this.spawnDecal(b.x, b.z, 1.85, b.kind === 'cryo' ? 'frost' : 'scorch', 0);
    if (b.kind !== 'cryo') this.snowTrails.stampScorch(b.x, b.z, 18);
    // Persistent feathered interactive cryo-frost or fuel-burn pool (zero-alloc pooled!)
    const poolKind = b.kind === 'cryo' ? 'frost' : 'burn';
    const slot = this.surfacePoolSlots.find((s) => !s.active);
    if (slot) {
      slot.active = true;
      slot.mat.color.setHex(poolKind === 'frost' ? 0x38bdf8 : 0xf97316);
      slot.mat.opacity = 0.42;
      slot.mesh.scale.setScalar(radius * 0.88);
      slot.mesh.position.set(b.x, 0.055, b.z);
      slot.mesh.visible = true;
      this.surfacePools.push({ x: b.x, z: b.z, radius: radius * 0.72, kind: poolKind, life: 4.5, slot });
    }

    for (const e of [...this.enemies]) {
      if (e.roomIndex !== b.roomIndex || e.hp <= 0) continue;
      if (Math.hypot(e.x - b.x, e.z - b.z) <= radius + e.radius) {
        this.damageEnemy(e, b.kind === 'cryo' ? 42 : 68, false, this.players[0]);
        if (e.hp > 0) e.staggerTimer = 0.75;
      }
    }
    if (this.boss && this.boss.active && !this.boss.defeated && b.roomIndex === this.layout.bossArenaIndex) {
      if (Math.hypot(this.boss.x - b.x, this.boss.z - b.z) <= radius + this.boss.radius) {
        this.damageBoss(55, b.x, b.z, false);
      }
    }
    const brObs = this.layout.rooms[b.roomIndex]?.obstacles ?? [];
    for (const obs of brObs) {
      if (obs.destructible && !obs.destroyed && Math.hypot(obs.x - b.x, obs.z - b.z) <= radius + 1.2) {
        this.damageCrate(obs, 60);
      }
    }
    // Staggered Hollywood chain explosions when nearby barrels catch the blast!
    for (const b2 of this.barrels) {
      if (b2 === b || b2.exploded || b2.roomIndex !== b.roomIndex) continue;
      if (Math.hypot(b2.x - b.x, b2.z - b.z) <= radius + b2.radius + 0.65) {
        if (!this.pendingBarrelBlasts.some((p) => p.barrel === b2)) {
          this.pendingBarrelBlasts.push({ barrel: b2, timer: 0.14 });
        }
      }
    }
  }

  private updateSurfacePools(dt: number): void {
    for (let i = this.pendingBarrelBlasts.length - 1; i >= 0; i--) {
      const pb = this.pendingBarrelBlasts[i];
      pb.timer -= dt;
      const bMesh = this.barrelMeshes.get(pb.barrel.id);
      if (bMesh && !pb.barrel.exploded) {
        const pulse = 1 + Math.sin(this.elapsedSeconds * 44) * 0.09;
        bMesh.scale.set(pulse, 1 / pulse, pulse);
        if (Math.random() < dt * 14) {
          this.spawnParticles(
            pb.barrel.x,
            1.1,
            pb.barrel.z,
            pb.barrel.kind === 'cryo' ? 0x7dd3fc : 0xfbbf24,
            1,
            'spark'
          );
        }
      }
      if (pb.timer <= 0) {
        if (bMesh) bMesh.scale.setScalar(1);
        this.pendingBarrelBlasts.splice(i, 1);
        if (!pb.barrel.exploded) this.detonateBarrel(pb.barrel, true);
      }
    }
    for (let i = this.crateRecoils.length - 1; i >= 0; i--) {
      const cr = this.crateRecoils[i];
      cr.timer -= dt;
      if (cr.timer <= 0 || cr.obs.destroyed) {
        if (!cr.obs.destroyed) cr.mesh.scale.setScalar(1);
        this.crateRecoils.splice(i, 1);
      } else {
        const s = 1 - 0.08 * (cr.timer / 0.1);
        cr.mesh.scale.setScalar(s);
      }
    }
    for (let i = this.surfacePools.length - 1; i >= 0; i--) {
      const sp = this.surfacePools[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.slot.active = false;
        sp.slot.mesh.visible = false;
        this.surfacePools.splice(i, 1);
        continue;
      }
      sp.slot.mat.opacity = Math.min(0.42, sp.life * 0.16);
      for (const e of [...this.enemies]) {
        if (e.roomIndex !== this.currentRoomIndex || e.hp <= 0 || e.elevated) continue;
        if (Math.hypot(e.x - sp.x, e.z - sp.z) <= sp.radius + e.radius) {
          if (sp.kind === 'burn') {
            e.hp -= 12 * dt;
            if (e.flashTimer <= 0) e.flashTimer = 0.06;
            if (e.hp <= 0) {
              const idx = this.enemies.indexOf(e);
              if (idx >= 0) this.killEnemy(e, idx, this.players[0], false);
            }
          } else {
            e.chilledTimer = 0.45;
            e.vx *= Math.exp(-4.2 * dt);
            e.vz *= Math.exp(-4.2 * dt);
          }
        }
      }
    }
  }

  private updateThermalVents(dt: number, realDt: number): void {
    for (const v of this.vents) {
      v.cooldown = Math.max(0, v.cooldown - dt);
      const vis = this.ventMeshes.get(v.id);
      if (!vis) continue;
      const ready = v.cooldown <= 0;
      vis.mat.uniforms.uReady.value = ready ? 1.0 : 0.0;

      if (ready && v.roomIndex === this.currentRoomIndex && Math.random() < realDt * 4.2) {
        this.spawnParticles(
          v.x + (Math.random() - 0.5) * 1.1,
          0.35,
          v.z + (Math.random() - 0.5) * 1.1,
          0xfef3c7,
          1,
          'smoke'
        );
      }

      if (!ready) {
        for (const p of this.players) {
          if (p.onVentId === v.id) {
            p.ventProgress = 0;
            p.onVentId = null;
          }
        }
        vis.fill.scale.set(0.01, 0.01, 1);
        continue;
      }

      let highestProg = 0;
      for (const p of this.players) {
        if (p.downed) continue;
        if (Math.hypot(p.x - v.x, p.z - v.z) <= v.radius + 0.3) {
          p.ventProgress += realDt * 1.65 * this.mods.ventSpeedMult;
          highestProg = Math.max(highestProg, p.ventProgress);
          if (Math.random() < realDt * 10) {
            this.spawnParticles(p.x, 0.55, p.z, 0x34d399, 1, 'spark');
          }
          if (p.ventProgress >= 1) {
            p.ventProgress = 0;
            v.cooldown = v.maxCooldown;
            const purged = applyThermalVentPurge(p);
            this.totalBleedPurged += purged;
            this.audio.playVentPurge();
            p.thermalFootTimer = 4.5;
            if (this.mods.synergies.has('absolute_zero')) {
              this.emitShockwaveAttack(p, 6.0, 42, 0x38bdf8);
              this.spawnFloatingLabel(p.x, 2.55, p.z, 'ABSOLUTE ZERO!', '#38bdf8');
            }
            this.spawnShockwave(v.x, v.z, 3.0, 0x34d399, 0.45);
            this.spawnParticles(v.x, 0.4, v.z, 0x6ee7b7, 16, 'smoke');
            this.spawnFloatingLabel(p.x, 2.0, p.z, 'STABILIZED +24', '#34d399');
            // Thermal Overload defensive knockback wave pushes nearby enemies away!
            let blasted = 0;
            for (const en of [...this.enemies]) {
              if (en.roomIndex !== this.currentRoomIndex || en.hp <= 0) continue;
              const kb = computeVentOverloadKnockback(v.x, v.z, en.x, en.z, 4.4);
              if (kb.hit) {
                blasted++;
                en.vx += kb.vx;
                en.vz += kb.vz;
                en.staggerTimer = Math.max(en.staggerTimer, 0.65);
                this.damageEnemy(en, kb.dmg, false, p);
              }
            }
            if (blasted > 0) {
              this.spawnShockwave(v.x, v.z, 4.4, 0xfef08a, 0.38);
              this.spawnFloatingLabel(v.x, 2.65, v.z, 'OVERLOAD!', '#fef08a');
              if (!this.narrative.beatsSeen.includes('evt_vent_ov')) {
                this.narrative.beatsSeen.push('evt_vent_ov');
                const b = getEventCommsBeat('first_vent_overload', this.persistence.state.leadSweeper ?? 'vera', this.narrative);
                if (b) this.commsOverlay.enqueue(b);
              }
            }
          }
        } else if (p.onVentId === v.id) {
          p.ventProgress = 0;
          p.onVentId = null;
        }
        if (Math.hypot(p.x - v.x, p.z - v.z) <= v.radius + 0.3) {
          p.onVentId = v.id;
        }
      }
      const s = Math.max(0.01, clamp(highestProg, 0, 1));
      vis.fill.scale.set(s, s, 1);
    }
  }

  private syncPlayerVisual(p: PlayerEntity, rig: PlayerRig, dt: number): void {
    rig.root.position.set(p.x, 0, p.z);
    rig.root.visible = true;
    const uTimeVal = this.sm.state === 'TITLE' ? this.titleTime : this.elapsedSeconds;

    rig.reviveRing.visible = p.downed;
    if (p.downed) {
      rig.reviveRingMat.uniforms.uProgress.value = p.reviveProgress;
      rig.reviveRingMat.uniforms.uTime.value = this.elapsedSeconds;
      rig.reviveRing.scale.setScalar(0.95 + Math.sin(this.elapsedSeconds * 5) * 0.04);
    }

    // Full articulated skeletal animation solver!
    updateSweeperAnimation(rig, this.animStates[p.id], {
      dt,
      time: uTimeVal,
      vx: p.vx,
      vz: p.vz,
      aimAngle: p.aimAngle,
      hpRatio: clamp(p.hp / Math.max(1, p.maxHp), 0, 1),
      bleedStacks: p.bleedStacks,
      dashActive: p.dashActiveTimer > 0,
      guarding: p.guarding,
      perfectWindow: p.perfectWindowTimer > 0,
      strikeTimer: p.strikeTimer,
      strikeDuration: 0.21,
      strikeSwingDir: p.strikeSwingDir,
      strikeComboStep: p.strikeComboStep,
      nearCover: Boolean(p.nearCover),
      downed: p.downed,
      victory: this.sm.state === 'VICTORY',
      squash: p.squash,
      baseVisorColor: rig.baseVisorColor,
      worldTimeScale: this.sm.state === 'PLAYING' ? this.worldTimeScale : 1.0,
    });

    // Verlet scarf + snow/thermal footprints + footsteps
    const speed = Math.hypot(p.vx, p.vz);
    p.stealthShieldTimer = Math.max(0, p.stealthShieldTimer - dt);
    p.thermalFootTimer = Math.max(0, p.thermalFootTimer - dt);
    if (!p.downed) {
      const windX = this.theme.index === 0 ? -0.9 : 0.25;
      const windZ = this.theme.index === 0 ? 0.55 : 0.12;
      const scarfAnchorX = p.x - Math.cos(p.aimAngle) * 0.28;
      const scarfAnchorZ = p.z - Math.sin(p.aimAngle) * 0.28;
      rig.scarf.update(scarfAnchorX, 1.0 + rig.body.position.y, scarfAnchorZ, windX - p.vx * 0.45, windZ - p.vz * 0.45, dt);

      if (speed > 0.65 && p.dashActiveTimer <= 0 && this.sm.state === 'PLAYING') {
        this.footstepTimers[p.id] -= dt;
        this.footprintTimers[p.id] -= dt;
        if (this.footprintTimers[p.id] <= 0 && (this.theme.index === 0 || p.thermalFootTimer > 0)) {
          this.footprintTimers[p.id] = 0.22;
          this.spawnDecal(
            p.x,
            p.z,
            0.22,
            p.thermalFootTimer > 0 ? 'frost' : 'skid',
            Math.atan2(p.vz, p.vx)
          );
          this.snowTrails.stampPrint(p.x, p.z, Math.atan2(p.vx, p.vz), 2.5);
        }
        if (this.footstepTimers[p.id] <= 0) {
          this.footstepTimers[p.id] = 0.29;
          this.audio.playFootstep(this.sectorIndex);
        }
      }
      // Subtle bleed phase-steam hiss particles from cracked collar
      if (p.bleedStacks > 0 && Math.random() < dt * 4.5) {
        this.spawnParticles(p.x, 1.05, p.z, 0xf87171, 1, 'smoke');
      }
    }

    rig.coatMat.emissive.setHex(p.flashTimer > 0 ? 0xef4444 : p.bleedStacks > 0 ? 0x7f1d1d : 0x000000);
    rig.coatMat.emissiveIntensity = p.flashTimer > 0 ? 0.85 : p.bleedStacks > 0 ? 0.2 + Math.abs(Math.sin(uTimeVal * 6)) * 0.16 : 0;

    // Custom GLSL Hexagonal Fresnel Resonance Vane Shield Barrier uniforms!
    rig.shieldShaderMat.uniforms.uTime.value = uTimeVal;
    rig.shieldShaderMat.uniforms.uPulse.value = this.shieldPulseTimers[p.id] ?? 0;
    if (p.guarding) {
      rig.shieldShaderMat.uniforms.uOpacity.value = p.perfectWindowTimer > 0 ? 0.95 : 0.72;
      rig.shieldShaderMat.uniforms.uPerfect.value = p.perfectWindowTimer > 0 ? 1.0 : 0.0;
    } else {
      rig.shieldShaderMat.uniforms.uOpacity.value = 0;
    }

    // Kinetic crescent slash GLSL shader uniforms!
    rig.slashMat.uniforms.uTime.value = uTimeVal;
    rig.slashMat.uniforms.uProgress.value = p.strikeTimer > 0 ? clamp(1 - p.strikeTimer / 0.21, 0.01, 0.99) : 0;
    rig.slashMat.uniforms.uDir.value = p.strikeSwingDir;

    // GPU Diegetic ground ring (anti-aliased HP arc + bleed pulse + aim chevron!)
    const hpRatio = clamp(p.hp / p.maxHp, 0, 1);
    rig.groundRingMat.uniforms.uTime.value = uTimeVal;
    rig.groundRingMat.uniforms.uHpRatio.value = hpRatio;
    rig.groundRingMat.uniforms.uBleed.value = p.bleedStacks;
    rig.groundRingMat.uniforms.uOverclock.value =
      (this.overclockTimers[p.id] ?? 0) > 0 ? clamp(this.overclockTimers[p.id] / 2.6, 0, 1) : 0;
    if (rig.groundRingMat.uniforms.uStatic) {
      rig.groundRingMat.uniforms.uStatic.value =
        this.sm.state === 'PLAYING' && this.worldTimeScale < 0.35
          ? clamp((0.35 - this.worldTimeScale) / 0.3, 0, 1)
          : 0;
    }
    rig.groundRingMat.uniforms.uAimAngle.value = p.aimAngle;

    // Dash pips
    for (let i = 0; i < rig.dashPips.length; i++) {
      rig.dashPips[i].visible = i < p.maxDashCharges;
      (rig.dashPips[i].material as THREE.MeshBasicMaterial).opacity =
        i < p.dashCharges ? 0.96 : 0.22;
    }
  }

  private syncBotVisual(realDt: number): void {
    if (!this.bot || !this.botRig) return;
    this.botRig.root.position.set(this.bot.x, 0, this.bot.z);
    const disabled = this.bot.state === 'disabled';
    const painting = this.bot.state === 'paint';
    this.botRig.cube.position.y =
      (disabled ? 0.85 : 1.45) + Math.sin(this.bot.hoverPhase) * (disabled ? 0.05 : 0.16);
    this.botRig.cube.rotation.y = -this.bot.aimAngle;
    this.botRig.cube.rotation.z = disabled
      ? Math.sin(this.elapsedSeconds * 18) * 0.28 + 0.32
      : clamp(this.bot.vx * -0.032, -0.25, 0.25);
    this.botRig.cube.rotation.x = disabled
      ? Math.cos(this.elapsedSeconds * 14) * 0.14
      : clamp(this.bot.vz * 0.032 + (painting ? -0.14 : 0), -0.28, 0.28);
    if (disabled && this.sm.state === 'PLAYING' && Math.random() < realDt * 6.5) {
      this.spawnParticles(this.bot.x, 0.92, this.bot.z, 0xfbbf24, 1, 'spark');
    }
    if (this.botRig.thrusterRing) {
      this.botRig.thrusterRing.scale.setScalar(
        disabled ? 0.45 : (painting ? 1.15 : 0.9) + Math.sin(this.elapsedSeconds * 14) * 0.12
      );
    }
    const botColor =
      this.bot.state === 'disabled'
        ? 0x64748b
        : this.bot.state === 'intercept'
          ? 0xfbbf24
          : this.bot.calloutProjId && this.bot.interceptCooldown <= 0
            ? 0xfef08a
            : getBotBehavior(this.getActiveLoadout().bot).lensColor;
    this.botRig.lensMat.color.setHex(botColor);
    this.botPingTimer += realDt;
    const pingProg = (this.botPingTimer * (this.bot.state === 'paint' ? 2.4 : 1.1)) % 1;
    this.botRig.pingRing.scale.setScalar(0.8 + pingProg * 1.35);
    this.botRig.pingMat.color.setHex(botColor);
    this.botRig.pingMat.opacity =
      this.bot.state === 'disabled' ? 0 : (1 - pingProg) * (this.bot.state === 'paint' ? 0.65 : 0.25);

    if (this.botAimLine) {
      const target = this.bot.targetEnemyId
        ? this.enemies.find((e) => e.id === this.bot!.targetEnemyId)
        : null;
      if (target && this.bot.state !== 'disabled') {
        this.botAimLine.visible = true;
        const pos = this.botAimLine.geometry.attributes.position as THREE.BufferAttribute;
        pos.setXYZ(0, this.bot.x, 1.4, this.bot.z);
        pos.setXYZ(1, target.x, 0.9, target.z);
        pos.needsUpdate = true;
      } else {
        this.botAimLine.visible = false;
      }
    }
    void realDt;
  }

  private syncEnemyVisual(e: EnemyEntity): void {
    const rig = this.enemyRigs.get(e.id);
    if (!rig) return;
    const nearRoom = Math.abs(e.roomIndex - this.currentRoomIndex) <= 1;
    rig.root.visible = nearRoom;
    if (!nearRoom) return;
    rig.root.position.set(e.x, e.y, e.z);
    rig.body.rotation.y = -e.facing;
    animateEnemyBody(
      rig.body,
      e.archetype,
      e.state,
      Math.hypot(e.vx, e.vz),
      this.elapsedSeconds,
      e.id.charCodeAt(e.id.length - 1)
    );
    if (rig.eliteRing) {
      const isVol = e.elite === 'volatile';
      rig.eliteRing.rotation.z += isVol ? 0.09 : 0.04;
      rig.eliteRing.scale.setScalar(
        0.95 + Math.sin(this.elapsedSeconds * (isVol ? 13 : 5)) * (isVol ? 0.12 : 0.06)
      );
      if (this.sm.state === 'PLAYING' && Math.random() < 0.04) {
        const sparkCol = e.elite === 'cryo' ? 0x7dd3fc : e.elite === 'volatile' ? 0xf97316 : 0xfde047;
        this.spawnParticles(e.x, 0.9, e.z, sparkCol, 1, 'spark');
      }
    }
    const lowHp = e.hp > 0 && e.hp / Math.max(1, e.maxHp) < 0.4;
    const chilled = Boolean(e.chilledTimer && e.chilledTimer > 0);
    rig.primaryMat.emissive.setHex(
      e.flashTimer > 0 ? 0xffffff : chilled ? 0x0ea5e9 : lowHp ? 0x7f1d1d : 0x000000
    );
    rig.primaryMat.emissiveIntensity =
      e.flashTimer > 0
        ? 0.85
        : chilled
          ? 0.42
          : lowHp
            ? 0.25 + Math.abs(Math.sin(this.elapsedSeconds * 8)) * 0.2
            : 0;
    const hitSq = e.flashTimer > 0 ? 1 + e.flashTimer * 1.15 : 1;
    rig.root.scale.set(hitSq, 1 / Math.sqrt(hitSq), hitSq);

    if (rig.shieldMesh) {
      rig.shieldMesh.visible = e.shieldHp > 0;
    }

    rig.telegraphMat.uniforms.uTime.value = this.elapsedSeconds;
    if (e.state === 'telegraph') {
      const chargeRatio = clamp(1 - e.stateTimer / Math.max(0.1, e.telegraphDuration), 0, 1);
      rig.telegraphLine.rotation.y = -e.telegraphAngle;
      if (this.persistence.state.settings.colorblindMode) {
        rig.telegraphMat.uniforms.uColor.value.setHex(0xe879f9);
      }
      rig.telegraphMat.uniforms.uOpacity.value = 0.65 + chargeRatio * 0.35;
      rig.chargeMat.opacity = 0.4 + chargeRatio * 0.6;
      rig.chargeBulb.scale.setScalar(0.45 + chargeRatio * 0.95);
      // Diegetic golden parry-window ring contracts/flashes in the final 35% of telegraph!
      if (chargeRatio >= 0.65) {
        const pProg = (chargeRatio - 0.65) / 0.35;
        rig.parryRing.lookAt(this.cameraRig.camera.position);
        rig.parryRing.scale.setScalar(1.9 - pProg * 1.15);
        rig.parryRingMat.opacity = 0.92;
        if (this.parryGlintCooldown <= 0 && chargeRatio < 0.72) {
          this.parryGlintCooldown = 0.28;
          this.audio.playParryGlint();
        }
      } else {
        rig.parryRingMat.opacity = 0;
      }
    } else {
      rig.telegraphMat.uniforms.uOpacity.value = 0;
      rig.chargeMat.opacity = 0;
      rig.parryRingMat.opacity = 0;
    }

    rig.paintReticle.visible = e.paintedTimer > 0;
    rig.visionMat.uniforms.uTime.value = this.elapsedSeconds;
    rig.visionMat.uniforms.uOpacity.value = e.alerted
      ? 0
      : e.archetype === 'sniper' || e.archetype === 'turret'
        ? 0.34
        : 0.22;

    if (e.hp < e.maxHp) {
      rig.hpBarGroup.visible = true;
      rig.hpBarGroup.lookAt(this.cameraRig.camera.position);
      const r = clamp(e.hp / e.maxHp, 0, 1);
      rig.hpBarFill.scale.x = Math.max(0.01, r);
      rig.hpBarFill.position.x = -(1 - r) * 0.42;
    } else {
      rig.hpBarGroup.visible = false;
    }
  }

  private syncBossVisual(dt: number): void {
    if (!this.boss || !this.bossRig) return;
    this.bossRig.root.position.set(this.boss.x, 0, this.boss.z);
    this.bossRig.body.rotation.y = -this.boss.facing;
    animateBossRig(this.boss, this.bossRig, this.elapsedSeconds, dt);

    // Blackout dim in Sector 5 Phase 3!
    if (this.boss.id === 'director_volkov' && this.boss.blackoutActive) {
      const lit = this.boss.blackoutLightTimer > 0;
      this.sunLight.intensity = lerp(this.sunLight.intensity, lit ? 1.4 : 0.14, 1 - Math.exp(-5 * dt));
      this.hemiLight.intensity = lerp(this.hemiLight.intensity, lit ? 0.65 : 0.18, 1 - Math.exp(-5 * dt));
      this.flareLight.intensity = lit ? clamp(this.boss.blackoutLightTimer * 1.4, 0, 5.5) : 0;
      if (!this.bossRig.primaryMat.transparent) {
        this.bossRig.primaryMat.transparent = true;
        this.bossRig.primaryMat.needsUpdate = true;
      }
      this.bossRig.primaryMat.opacity = lit ? 1 : 0.34;
      // Fair blackout readability: chest core & halo glint softly right before attacks!
      this.bossRig.coreMat.emissiveIntensity =
        this.boss.state === 'telegraph' ? 2.4 : lit ? 1.5 : 0.78;
    }

    const bossLowHp = !this.boss.defeated && this.boss.hp / Math.max(1, this.boss.maxHp) < 0.3;
    const lowPulse = bossLowHp ? 0.24 + Math.abs(Math.sin(this.elapsedSeconds * 9.5)) * 0.28 : 0;
    this.bossRig.primaryMat.emissive.setHex(
      this.boss.flashTimer > 0
        ? 0xffffff
        : this.boss.state === 'regen'
          ? 0x34d399
          : bossLowHp
            ? 0x991b1b
            : 0x000000
    );
    this.bossRig.primaryMat.emissiveIntensity =
      this.boss.flashTimer > 0 ? 0.9 : this.boss.state === 'regen' ? 0.5 : lowPulse;
    if (bossLowHp && !(this.boss.id === 'director_volkov' && this.boss.blackoutActive)) {
      this.bossRig.coreMat.emissiveIntensity = 1.45 + Math.sin(this.elapsedSeconds * 11.5) * 0.55;
    }

    this.bossRig.telegraphMat.uniforms.uTime.value = this.elapsedSeconds;
    if (this.boss.state === 'telegraph') {
      this.bossRig.telegraphCone.rotation.y = -this.boss.telegraphAngle;
      this.bossRig.telegraphMat.uniforms.uOpacity.value = 0.72 + Math.sin(this.elapsedSeconds * 24) * 0.2;
    } else {
      this.bossRig.telegraphMat.uniforms.uOpacity.value = 0;
    }

    // Twin sniper visual
    if (this.boss.partner && this.bossRig.partnerGroup) {
      const sn = this.boss.partner;
      this.bossRig.partnerGroup.visible = sn.hp > 0;
      this.bossRig.partnerGroup.position.set(sn.x, sn.y, sn.z);
      this.bossRig.partnerGroup.rotation.y = -sn.facing;
      if (this.bossRig.partnerMat) {
        this.bossRig.partnerMat.emissive.setHex(sn.flashTimer > 0 ? 0xffffff : 0x000000);
        this.bossRig.partnerMat.emissiveIntensity = sn.flashTimer > 0 ? 0.9 : 0;
      }
      if (this.bossRig.partnerLineMat && this.bossRig.partnerLine) {
        this.bossRig.partnerLineMat.uniforms.uTime.value = this.elapsedSeconds;
        this.bossRig.partnerLineMat.uniforms.uOpacity.value =
          sn.state === 'telegraph' ? 0.78 + Math.sin(this.elapsedSeconds * 30) * 0.2 : 0;
      }
    }

    // Dynamic vertical pillars (Sector 5 Volkov)
    for (const p of this.boss.dynamicPillars) {
      const mesh = this.obstacleMeshes.get(p.id);
      if (mesh && p.dynamicY !== undefined) {
        mesh.position.y = p.dynamicY;
      }
    }

    // Collapsing edge tiles (Sector 4 Cryo-Shaft Leviathan)
    for (const tile of this.boss.fallingTiles) {
      const mesh = this.fallingTileMeshes.get(tile.id);
      if (!mesh) continue;
      mesh.position.y = (tile.state === 'warning' ? -0.26 : -0.39) + tile.yOffset;
      mesh.visible = tile.state !== 'gone';
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (tile.state === 'warning') {
        mat.color.setHex(Math.floor(this.elapsedSeconds * 12) % 2 === 0 ? 0xf59e0b : 0xef4444);
      } else {
        mat.color.setHex(0x3a465c);
      }
    }

    // Echoing doppelgänger clones (Sector 5 Volkov — zero-alloc shared materials!)
    const activeIds = new Set(this.boss.clones.map((c) => c.id));
    for (const [id, mesh] of this.bossCloneMeshes) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(mesh);
        this.bossCloneMeshes.delete(id);
      }
    }
    for (const c of this.boss.clones) {
      let mesh = this.bossCloneMeshes.get(c.id);
      if (!mesh) {
        mesh = new THREE.Mesh(this.bossCloneGeo, this.bossCloneMatTele);
        this.fxGroup.add(mesh);
        this.bossCloneMeshes.set(c.id, mesh);
      }
      mesh.position.set(c.x, 0.92, c.z);
      mesh.rotation.y = -c.angle;
      mesh.material = c.telegraphTimer > 0 ? this.bossCloneMatTele : this.bossCloneMatLive;
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    color: number,
    count: number,
    kind: ActiveParticle['kind']
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) {
        this.particles.shift();
      }
      const scale0 = kind === 'shard' ? 1.4 : kind === 'ghost' ? 2.4 : kind === 'smoke' ? 2.0 : 0.9;
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'ghost' ? 0.1 : kind === 'smoke' ? 0.8 + Math.random() * 1.2 : 2.5 + Math.random() * 5.8;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: kind === 'smoke' ? 2.4 : kind === 'ghost' ? 0.4 : 2.2 + Math.random() * 4.5,
        vz: Math.sin(ang) * spd,
        life: kind === 'ghost' ? 0.22 : kind === 'smoke' ? 0.6 : 0.38 + Math.random() * 0.2,
        maxLife: kind === 'ghost' ? 0.22 : kind === 'smoke' ? 0.6 : 0.55,
        gravity: kind === 'smoke' || kind === 'ghost' ? 0 : 16,
        scale0,
        colorHex: color,
        kind,
      });
    }
  }

  private spawnShockwave(x: number, z: number, maxRadius: number, color: number, duration: number): void {
    const slot = this.shockwaves.find((s) => !s.active) ?? this.shockwaves[0];
    if (!slot) return;
    slot.mat.color.setHex(color);
    slot.mat.opacity = 0.9;
    slot.mesh.position.set(x, 0.12, z);
    slot.mesh.scale.setScalar(0.2);
    slot.mesh.visible = true;
    slot.life = duration;
    slot.maxLife = duration;
    slot.maxRadius = maxRadius;
    slot.active = true;
  }

  private spawnDecal(x: number, z: number, radius: number, kind: 'scorch' | 'skid' | 'frost', angle: number): void {
    if (this.decals.length === 0) return;
    const slot = this.decals[this.decalCursor % this.decals.length];
    this.decalCursor = (this.decalCursor + 1) % this.decals.length;
    const color = kind === 'frost' ? 0xbae6fd : kind === 'skid' ? 0x334155 : 0x1e1b18;
    slot.mat.color.setHex(color);
    slot.mat.opacity = kind === 'skid' ? 0.25 : 0.38;
    slot.mesh.position.set(x, 0.02, z);
    slot.mesh.scale.set(radius, radius * (kind === 'skid' ? 0.45 : 1), 1);
    slot.mesh.rotation.z = angle;
    slot.mesh.visible = true;
  }

  private spawnFloatingLabel(x: number, y: number, z: number, text: string, color: string): void {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = `position:absolute;font-family:var(--font-mono);font-size:11px;font-weight:900;letter-spacing:0.08em;color:${color};text-shadow:0 2px 6px rgba(0,0,0,0.75);white-space:nowrap;transform:translate(-50%,-50%);`;
    this.tickLayer.appendChild(el);
    this.floatingLabels.push({ el, x, y, z, life: 0.85, maxLife: 0.85 });
    while (this.floatingLabels.length > 24) {
      const oldest = this.floatingLabels.shift()!;
      oldest.el.remove();
    }
  }

  private maybeBark(p: PlayerEntity, event: Parameters<typeof pickCharacterBark>[0], color: string): void {
    if (this.elapsedSeconds - this.lastBarkTime < 1.8) return;
    this.lastBarkTime = this.elapsedSeconds;
    this.spawnFloatingLabel(p.x, 2.55, p.z, pickCharacterBark(event), color);
  }

  private damageCrate(obs: ObstacleBox, dmg: number): void {
    if (!obs.destructible || obs.destroyed) return;
    obs.hp = (obs.hp ?? 45) - dmg;
    const mesh = this.obstacleMeshes.get(obs.id);
    if (obs.hp <= 0) {
      obs.destroyed = true;
      this.cratesBroken++;
      if (mesh) mesh.visible = false;
      this.audio.playCrateBreak();
      this.destructibles.spawnRubble(obs.x, 0.7, obs.z, 0xc29a76, 12);
      this.spawnDecal(obs.x, obs.z, 1.15, 'scorch', 0);
      this.spawnPickup(obs.x, obs.z, Math.random() < 0.4 ? 'stamina' : 'score');
      this.alertNearbyEnemies(obs.x, obs.z, 10.5);
      if (this.players[0]) this.maybeBark(this.players[0], 'crate', '#fde047');
    } else if (mesh) {
      mesh.scale.setScalar(0.93);
      if ((obs.hp ?? 45) <= (obs.maxHp ?? 45) * 0.55) {
        mesh.rotation.z = (Math.random() - 0.5) * 0.085;
        this.spawnParticles(obs.x, 0.85, obs.z, 0x94a3b8, 3, 'smoke');
        this.spawnParticles(obs.x, 0.75, obs.z, 0xc29a76, 3, 'shard');
      }
      const existing = this.crateRecoils.find((c) => c.obs === obs);
      if (existing) {
        existing.timer = 0.1;
      } else {
        this.crateRecoils.push({ obs, mesh, timer: 0.1 });
      }
    }
  }

  private spawnDashGhost(p: PlayerEntity): void {
    if (this.dashGhosts.length === 0) return;
    const slot = this.dashGhosts[this.dashGhostCursor % this.dashGhosts.length];
    this.dashGhostCursor = (this.dashGhostCursor + 1) % this.dashGhosts.length;
    slot.mat.color.setHex(p.id === 0 ? 0x38bdf8 : 0xfb7185);
    slot.mat.opacity = 0.44;
    slot.mesh.position.set(p.x, 0.74, p.z);
    if (Math.hypot(p.dashDirX, p.dashDirZ) > 0.01) {
      slot.mesh.rotation.y = Math.atan2(p.dashDirX, p.dashDirZ);
      slot.mesh.scale.set(0.86, 0.96, 1.42);
    }
    slot.mesh.visible = true;
    slot.life = 0.24;
    slot.active = true;
  }

  private updateDashGhosts(realDt: number): void {
    for (let i = 0; i < this.dashGhosts.length; i++) {
      const g = this.dashGhosts[i];
      if (!g.active) continue;
      g.life -= realDt;
      if (g.life <= 0) {
        g.active = false;
        g.mesh.visible = false;
        g.mat.opacity = 0;
      } else {
        g.mat.opacity = (g.life / 0.24) * 0.42;
      }
    }
  }

  private spawnPickup(x: number, z: number, kind: PickupEntity['kind']): void {
    const id = `pk_${Math.random().toString(36).slice(2, 8)}`;
    const pk: PickupEntity = { id, kind, x, z, bobPhase: Math.random() * Math.PI * 2, life: 16 };
    const mesh = this.meshFactory.buildPickupMesh(kind);
    mesh.position.set(x, 0.55, z);
    this.fxGroup.add(mesh);
    this.pickups.push(pk);
    this.pickupMeshes.set(id, mesh);
  }

  private updatePickups(realDt: number): void {
    const p0 = this.players[0];
    const pullRadius = this.mods.staticHarpoonLevel > 0 ? 7.5 : 3.2;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= realDt;
      pk.bobPhase += realDt * 4.5;
      const mesh = this.pickupMeshes.get(pk.id);
      if (p0 && !p0.downed) {
        const dx = p0.x - pk.x;
        const dz = p0.z - pk.z;
        const d = Math.hypot(dx, dz) || 0.001;
        if (d < pullRadius) {
          pk.x += (dx / d) * realDt * 7.2;
          pk.z += (dz / d) * realDt * 7.2;
        }
        if (d < 0.85) {
          this.audio.playPickup();
          if (pk.kind === 'heal') {
            p0.hp = Math.min(p0.maxHp, p0.hp + 12);
            this.spawnFloatingLabel(p0.x, 2.0, p0.z, '+12 HP', '#34d399');
          } else if (pk.kind === 'stamina') {
            p0.stamina = p0.maxStamina;
            p0.dashCharges = Math.min(p0.maxDashCharges, p0.dashCharges + 1);
            this.spawnFloatingLabel(p0.x, 2.0, p0.z, '+DASH CELL', '#38bdf8');
          } else {
            this.addScore(150);
            this.spawnFloatingLabel(p0.x, 2.0, p0.z, '+150', '#fbbf24');
          }
          pk.life = -1;
        }
      }
      if (pk.life <= 0) {
        if (mesh) {
          this.fxGroup.remove(mesh);
          this.pickupMeshes.delete(pk.id);
        }
        this.pickups.splice(i, 1);
      } else if (mesh) {
        mesh.position.set(pk.x, 0.55 + Math.sin(pk.bobPhase) * 0.16, pk.z);
        mesh.rotation.y += realDt * 2.5;
      }
    }
  }

  private updateBeaconTethers(): void {
    let cursor = 0;
    const roomEnemies = this.enemies.filter((e) => e.roomIndex === this.currentRoomIndex && e.hp > 0);
    for (const b of roomEnemies) {
      if (b.archetype !== 'shield_beacon') continue;
      if (cursor >= this.tetherLinePool.length) break;
      const patient = roomEnemies.find(
        (ally) => ally.id !== b.id && ally.hp < ally.maxHp && Math.hypot(ally.x - b.x, ally.z - b.z) <= 8.5
      );
      if (!patient) continue;
      const slot = this.tetherLinePool[cursor++];
      slot.active = true;
      slot.line.visible = true;
      const pos = slot.line.geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, b.x, 0.9, b.z);
      pos.setXYZ(1, patient.x, 0.75, patient.z);
      pos.needsUpdate = true;
      slot.mat.opacity = 0.52 + 0.34 * Math.sin(this.elapsedSeconds * 18 + b.x);
    }
    for (let i = cursor; i < this.tetherLinePool.length; i++) {
      const slot = this.tetherLinePool[i];
      if (slot.active || slot.line.visible) {
        slot.active = false;
        slot.line.visible = false;
      }
    }
  }

  private alertNearbyEnemies(x: number, z: number, radius: number): void {
    for (const e of this.enemies) {
      if (e.roomIndex !== this.currentRoomIndex || e.alerted || e.hp <= 0) continue;
      if (Math.hypot(e.x - x, e.z - z) <= radius) {
        e.alerted = true;
        this.spawnFloatingLabel(e.x, 2.4, e.z, '?', '#fde047');
      }
    }
  }

  private shake(mag: number, dx?: number, dz?: number): void {
    const scale = this.persistence.state.settings.shakeScale;
    if (scale <= 0.01) return;
    this.cameraRig.addShake(mag * scale, dx, dz);
  }

  private updateEmpConsoles(_realDt: number): void {
    const p0 = this.players[0];
    for (const ec of this.empConsoles) {
      const vis = this.empMeshes.get(ec.id);
      if (vis && !ec.used) {
        vis.orb.position.y = 1.32 + Math.sin(this.elapsedSeconds * 5) * 0.12;
        vis.orbMat.color.setHex(Math.sin(this.elapsedSeconds * 8) > 0 ? 0x38bdf8 : 0xfef08a);
      }
      if (!ec.used && p0 && !p0.downed && ec.roomIndex === this.currentRoomIndex) {
        if (Math.hypot(p0.x - ec.x, p0.z - ec.z) < 1.85) {
          ec.used = true;
          this.empOverrides++;
          this.checkAchievements({ empJustNow: true });
          if (vis) vis.orbMat.color.setHex(0x475569);
          this.audio.playOverdrivePulse();
          this.flareWash = 0.7;
          this.spawnShockwave(ec.x, ec.z, 18, 0x38bdf8, 0.75);
          this.spawnFloatingLabel(ec.x, 2.5, ec.z, 'EMP OVERRIDE!', '#38bdf8');
          for (const e of this.enemies) {
            if (e.roomIndex !== this.currentRoomIndex || e.hp <= 0) continue;
            e.shieldHp = 0;
            e.staggerTimer = Math.max(e.staggerTimer, 2.4);
            e.flashTimer = 0.25;
            this.spawnParticles(e.x, 1.05, e.z, 0x38bdf8, 8, 'spark');
            this.damageEnemy(e, 18, false, p0);
          }
        }
      }
    }
  }

  private updateLoreTerminals(realDt: number): void {
    const p0 = this.players[0];
    for (const lt of this.loreTerminals) {
      if (lt.collected) continue;
      const vis = this.loreMeshes.get(lt.id);
      if (vis) {
        vis.beacon.rotation.y += realDt * 2.4;
        vis.beacon.position.y = 1.32 + Math.sin(this.elapsedSeconds * 3.5) * 0.12;
      }
      if (p0 && !p0.downed && lt.roomIndex === this.currentRoomIndex) {
        if (Math.hypot(p0.x - lt.x, p0.z - lt.z) < 1.85) {
          lt.collected = true;
          if (vis) {
            this.sectorGroup.remove(vis.group);
            this.loreMeshes.delete(lt.id);
          }
          const isNew = this.persistence.collectLog(lt.logId);
          const entry = FIELD_LOGS.find((l) => l.id === lt.logId);
          this.audio.playLogCollect();
          this.checkAchievements();
          this.addScore(250);
          if (entry && isNew) {
            this.hud.showRadioLog(entry.code, `LOG RECOVERED · ${entry.title}`, entry.line);
            applyNarrativeDelta(this.narrative, 4, 6, 4);
            const logBeat = getFieldLogBeat(
              lt.logId,
              this.persistence.state.leadSweeper ?? 'vera',
              this.bot !== null
            );
            if (logBeat) {
              this.commsOverlay.enqueue(logBeat);
            } else if (!this.narrative.beatsSeen.includes('evt_log')) {
              this.narrative.beatsSeen.push('evt_log');
              const b = getEventCommsBeat('first_log', this.persistence.state.leadSweeper ?? 'vera', this.narrative);
              if (b) this.commsOverlay.enqueue(b);
            }
          }
          this.spawnShockwave(lt.x, lt.z, 3.0, 0xfef08a, 0.45);
        }
      }
    }
  }

  private updateCompassRing(): void {
    const p0 = this.players[0];
    if (!p0 || this.sm.state !== 'PLAYING') {
      this.compassRing.update([], false);
      return;
    }
    this.tmpVec.set(p0.x, 0.8, p0.z).project(this.cameraRig.camera);
    const projectScreenAngle = (tx: number, tz: number): number => {
      this.tmpVec2.set(tx, 0.8, tz).project(this.cameraRig.camera);
      return Math.atan2(-(this.tmpVec2.y - this.tmpVec.y), this.tmpVec2.x - this.tmpVec.x);
    };

    const blips: CompassBlip[] = [];
    for (const e of this.enemies) {
      if (e.roomIndex !== this.currentRoomIndex || e.archetype !== 'sniper') continue;
      const d = Math.hypot(e.x - p0.x, e.z - p0.z);
      if (d > 8.5) {
        blips.push({ angle: projectScreenAngle(e.x, e.z), kind: 'sniper', distMeters: d });
      }
    }
    if (p0.bleedStacks > 0) {
      for (const v of this.vents) {
        if (v.roomIndex === this.currentRoomIndex && v.cooldown <= 0) {
          blips.push({
            angle: projectScreenAngle(v.x, v.z),
            kind: 'vent',
            distMeters: Math.hypot(v.x - p0.x, v.z - p0.z),
          });
        }
      }
    }
    if (this.players[1]?.downed) {
      blips.push({
        angle: projectScreenAngle(this.players[1].x, this.players[1].z),
        kind: 'revive',
        distMeters: Math.hypot(this.players[1].x - p0.x, this.players[1].z - p0.z),
      });
    }
    if (this.boss?.active && !this.boss.defeated) {
      blips.push({
        angle: projectScreenAngle(this.boss.x, this.boss.z),
        kind: 'boss',
        distMeters: Math.hypot(this.boss.x - p0.x, this.boss.z - p0.z),
      });
    }
    if (this.signalShrine && !this.signalShrine.claimed && this.signalShrine.roomIndex === this.currentRoomIndex) {
      blips.push({
        angle: projectScreenAngle(this.signalShrine.x, this.signalShrine.z),
        kind: 'shrine',
        distMeters: Math.hypot(this.signalShrine.x - p0.x, this.signalShrine.z - p0.z),
      });
    }
    for (const e of this.enemies) {
      if (e.roomIndex === this.currentRoomIndex && e.archetype === 'shield_beacon' && e.hp > 0) {
        blips.push({
          angle: projectScreenAngle(e.x, e.z),
          kind: 'beacon',
          distMeters: Math.hypot(e.x - p0.x, e.z - p0.z),
        });
      }
    }
    this.compassRing.update(blips.slice(0, 8), blips.length > 0);
  }

  private updateAmbientParticles(_dt: number): void {
    // Legacy box particle emitter retired in favor of GPU THREE.Points AtmosphereSystem.
  }

  private updateParticlesAndFx(dt: number): void {
    let writeIdx = 0;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const r = Math.max(0.001, p.life / p.maxLife);
      const sc = p.scale0 * (p.kind === 'smoke' ? (1.45 - r * 0.5) * r : r);
      this.tmpVec.set(p.x, p.y, p.z);
      if (p.kind === 'spark') {
        // Velocity-aligned elongated metallic spark streak (0 extra allocations / 0 extra draw calls!)
        const spd = Math.hypot(p.vx, p.vy, p.vz);
        if (spd > 0.25) {
          this.tmpVelDir.set(p.vx / spd, p.vy / spd, p.vz / spd);
          this.tmpQuat.setFromUnitVectors(this.tmpUnitX, this.tmpVelDir);
          this.tmpScale.set(sc * Math.min(3.6, 1.6 + spd * 0.22), sc * 0.52, sc * 0.52);
        } else {
          this.tmpQuat.identity();
          this.tmpScale.setScalar(sc);
        }
      } else {
        this.tmpQuat.identity();
        this.tmpScale.setScalar(sc);
      }
      this.tmpMat4.compose(this.tmpVec, this.tmpQuat, this.tmpScale);
      this.particleMesh.setMatrixAt(writeIdx, this.tmpMat4);
      this.tmpColor.setHex(p.colorHex);
      this.particleMesh.setColorAt(writeIdx, this.tmpColor);
      writeIdx++;
    }
    this.particleMesh.count = writeIdx;
    if (writeIdx > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.active = false;
        sw.mesh.visible = false;
        sw.mat.opacity = 0;
        continue;
      }
      const p = 1 - sw.life / sw.maxLife;
      sw.mesh.scale.setScalar(0.2 + p * sw.maxRadius);
      sw.mat.opacity = (1 - p) * 0.9;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = this.floatingLabels.length - 1; i >= 0; i--) {
      const fl = this.floatingLabels[i];
      fl.life -= dt;
      fl.y += dt * 1.15;
      if (fl.life <= 0) {
        fl.el.remove();
        this.floatingLabels.splice(i, 1);
        continue;
      }
      this.tmpVec.set(fl.x, fl.y, fl.z).project(this.cameraRig.camera);
      fl.el.style.left = `${(this.tmpVec.x * 0.5 + 0.5) * w}px`;
      fl.el.style.top = `${(-this.tmpVec.y * 0.5 + 0.5) * h}px`;
      fl.el.style.opacity = Math.min(1, (fl.life / fl.maxLife) * 1.6).toFixed(2);
    }
  }
}
