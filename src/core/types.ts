export type GameState =
  | 'TITLE'
  | 'PLAYING'
  | 'UPGRADE'
  | 'SECTOR_CLEAR'
  | 'PAUSED'
  | 'GAMEOVER'
  | 'VICTORY';

export type CoopMode = '1P_BOT' | '1P_SOLO' | '2P_COOP';

export type RunMode = 'STANDARD' | 'PURE_SKILL';

export type SessionMode = 'CAMPAIGN' | 'BOSS_RUSH' | 'TRAINING' | 'DAILY' | 'ENDLESS';

export type DailyMutatorId =
  | 'zero_vents'
  | 'double_snipers'
  | 'perma_dusk'
  | 'glass_cannon'
  | 'speed_creep'
  | 'heavy_fog';

export interface DailyMutatorDef {
  id: DailyMutatorId;
  label: string;
  description: string;
}

export interface GhostSample {
  t: number;
  x: number;
  z: number;
  s: number; // sectorIndex
}

export type VaneVariantId = 'standard' | 'bastion' | 'razor';

export type BotBehaviorId = 'spotter' | 'interceptor' | 'siphon';

export type StartingPerkId = 'none' | 'field_battery' | 'phase_liner' | 'acoustic_lens';

export type EnemyArchetype =
  | 'grunt'
  | 'breacher'
  | 'sniper'
  | 'dasher'
  | 'turret'
  | 'parasite'
  | 'mortar_trooper'
  | 'shield_beacon';

export type BossId =
  | 'relay_walker'
  | 'mimic_host'
  | 'gatekeeper_twins'
  | 'cryo_leviathan'
  | 'director_volkov';

export type ProjectileKind =
  | 'bullet'
  | 'heavy'
  | 'spore'
  | 'rail'
  | 'mortar'
  | 'wave'
  | 'bot_ping';

export interface Vec2 {
  x: number;
  z: number;
}

export interface RectBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ObstacleBox {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  kind: 'wall' | 'cover' | 'cabin' | 'crate' | 'ledge' | 'pillar' | 'desk' | 'snowcat' | 'radar';
  blocksProjectiles: boolean;
  blocksMovement: boolean;
  destructible?: boolean;
  hp?: number;
  maxHp?: number;
  destroyed?: boolean;
  dynamicY?: number;
  targetY?: number;
}

export interface ThermalVentDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  roomIndex: number;
}

export interface BarrelDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  roomIndex: number;
  kind: 'fuel' | 'cryo';
}

export interface EnemySpawnDef {
  id: string;
  archetype: EnemyArchetype;
  x: number;
  z: number;
  facing: number;
  roomIndex: number;
  elevated?: boolean;
  elite?: 'overcharged' | 'cryo' | 'volatile';
  patrolA?: Vec2;
  patrolB?: Vec2;
}

export interface DoorDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  axis: 'x' | 'z';
  fromRoom: number;
  toRoom: number;
}

export interface RoomDef {
  index: number;
  kind: 'staging' | 'combat' | 'flank' | 'boss';
  shape: 'rect' | 'circle';
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  radius?: number;
  obstacles: ObstacleBox[];
  vents: ThermalVentDef[];
  barrels: BarrelDef[];
  spawns: EnemySpawnDef[];
  entryPoint: Vec2;
  exitPoint: Vec2;
}

export interface PropDef {
  x: number;
  z: number;
  kind: 'pine' | 'radar_dish' | 'crt' | 'pipe' | 'lamp' | 'spore_cluster' | 'monolith_pylon' | 'crate_stack' | 'antenna';
  scale: number;
  rotY: number;
}

export interface SectorLayout {
  sectorIndex: number;
  seed: number;
  rooms: RoomDef[];
  doors: DoorDef[];
  props: PropDef[];
  playerSpawns: Vec2[];
  bossSpawn: Vec2;
  bossArenaIndex: number;
  bossId: BossId;
  worldBounds: RectBounds;
}

export interface LoadoutSelection {
  vane: VaneVariantId;
  bot: BotBehaviorId;
  perk: StartingPerkId;
}

export interface AccessibilitySettings {
  shakeScale: number; // 0..1
  reducedMotion: boolean;
  colorblindMode: boolean;
  graphicsQuality?: 'high' | 'balanced' | 'fast';
  showFps?: boolean;
  reticleStyle?: 'ring' | 'cross' | 'dot';
  showGhost?: boolean;
}

export interface RunStats {
  seedCode: string;
  seedNumber: number;
  score: number;
  sectorReached: number;
  elapsedSeconds: number;
  kills: number;
  perfectDeflects: number;
  maxDeflectChain: number;
  damageTaken: number;
  bleedPurged: number;
  coopMode: CoopMode;
  runMode: RunMode;
  sessionMode?: SessionMode;
  logsCollected?: number;
  rankCode?: string;
  cratesBroken?: number;
  elitesSlain?: number;
  empOverrides?: number;
  peakStyleRank?: string;
  sectorSplits?: number[];
  pactMultiplier?: number;
  ascension?: number;
  victory: boolean;
  mutator?: DailyMutatorId;
}

export const WORLD_CONSTANTS = {
  PLAYER_RADIUS: 0.42,
  PLAYER_HURT_RADIUS: 0.31,
  BOT_RADIUS: 0.34,
  TIME_MIN: 0.05,
  TIME_MAX: 1.0,
  ACTION_IMPULSE_DECAY: 0.21,
  PERFECT_DEFLECT_WINDOW: 0.22,
  INPUT_BUFFER_SECONDS: 0.12,
  FIXED_DT_CAP: 0.05,
  MAX_BLEED_STACKS: 3,
  MAX_SECTORS: 5,
} as const;
