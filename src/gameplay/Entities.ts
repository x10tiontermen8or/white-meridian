import type {
  BossId,
  EnemyArchetype,
  ObstacleBox,
  ProjectileKind,
  Vec2,
} from '../core/types';

export interface PlayerEntity {
  id: number;
  label: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  bleedStacks: number;
  bleedTimer: number;
  dashCharges: number;
  maxDashCharges: number;
  dashRechargeTimer: number;
  dashActiveTimer: number;
  dashDirX: number;
  dashDirZ: number;
  dashIframeTimer: number;
  strikeTimer: number;
  strikeCooldown: number;
  strikeSwingDir: number;
  strikeComboStep: number;
  strikeFollowupTimer: number;
  strikeHitIds: Set<string>;
  guarding: boolean;
  guardTimer: number;
  perfectWindowTimer: number;
  guardBreakTimer: number;
  deflectChain: number;
  deflectChainTimer: number;
  invulnTimer: number;
  flashTimer: number;
  activity: number;
  actionImpulse: number;
  squash: number;
  downed: boolean;
  reviveProgress: number;
  ventProgress: number;
  onVentId: string | null;
  lastMoveDirX: number;
  lastMoveDirZ: number;
  resonanceCharge: number; // 0..100 for Meridian Pulse overdrive (Q / E)
  stealthShieldTimer: number;
  thermalFootTimer: number;
  chilledTimer?: number;
  afterburnTimer?: number;
  nearCover?: boolean;
}

export type BotState =
  | 'follow'
  | 'cover'
  | 'paint'
  | 'flank'
  | 'intercept'
  | 'disabled';

export interface BotEntity {
  x: number;
  z: number;
  vx: number;
  vz: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  state: BotState;
  stateTimer: number;
  fireCooldown: number;
  interceptCooldown: number;
  siphonCooldown?: number;
  disabledTimer: number;
  targetEnemyId: string | null;
  calloutProjId: string | null;
  hoverPhase: number;
  flashTimer: number;
}

export interface EnemyEntity {
  id: string;
  archetype: EnemyArchetype;
  roomIndex: number;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  radius: number;
  facing: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp?: number;
  shieldArc: number;
  elevated: boolean;
  elite?: 'overcharged' | 'cryo' | 'volatile';
  alerted: boolean;
  alertTimer: number;
  state: 'patrol' | 'chase' | 'aim' | 'telegraph' | 'attack' | 'recover' | 'stagger';
  stateTimer: number;
  telegraphDuration: number;
  fireCooldown: number;
  flashTimer: number;
  staggerTimer: number;
  patrolA: Vec2;
  patrolB: Vec2;
  patrolToB: boolean;
  telegraphAngle: number;
  dashDirX: number;
  dashDirZ: number;
  wallSlamCooldown: number;
  paintedTimer: number;
  chilledTimer?: number;
}

export interface BossCloneEntity {
  id: string;
  x: number;
  z: number;
  angle: number;
  telegraphTimer: number;
  telegraphDuration: number;
  attackTimer: number;
  life: number;
  hasHit: boolean;
}

export interface FallingTileEntity {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  state: 'solid' | 'warning' | 'falling' | 'gone' | 'rising';
  timer: number;
  yOffset: number;
}

export interface BossEntity {
  id: BossId;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  facing: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  active: boolean;
  defeated: boolean;
  state: 'idle' | 'move' | 'telegraph' | 'attack' | 'regen' | 'recover' | 'blackout';
  stateTimer: number;
  patternIndex: number;
  telegraphDuration: number;
  telegraphAngle: number;
  telegraphTargetX: number;
  telegraphTargetZ: number;
  attackSubTimer: number;
  shotsRemaining: number;
  flashTimer: number;
  staggerTimer: number;
  blackoutLightTimer: number;
  blackoutActive: boolean;
  vulnerableMultiplier: number;
  clones: BossCloneEntity[];
  fallingTiles: FallingTileEntity[];
  partner?: {
    id: string;
    x: number;
    z: number;
    y: number;
    facing: number;
    hp: number;
    maxHp: number;
    state: 'aim' | 'telegraph' | 'recover' | 'stagger';
    timer: number;
    telegraphDuration: number;
    telegraphAngle: number;
    padIndex: number;
    flashTimer: number;
  };
  shieldBrokenTimer: number;
  arenaCenterX: number;
  arenaCenterZ: number;
  arenaRadius: number;
  dynamicPillars: ObstacleBox[];
}

export interface ProjectileEntity {
  id: string;
  kind: ProjectileKind;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  owner: 'player' | 'enemy' | 'boss' | 'bot';
  ownerPlayerId?: number;
  sourceEnemyId?: string;
  life: number;
  maxLife: number;
  deflected: boolean;
  perfectDeflected: boolean;
  tennisBounces?: number;
  bouncesLeft: number;
  chainLeft: number;
  mortarTargetX?: number;
  mortarTargetZ?: number;
  mortarDuration?: number;
  mortarElapsed?: number;
  mortarRadius?: number;
  color: number;
}

export interface HazardRingEntity {
  id: string;
  x: number;
  z: number;
  radius: number;
  timer: number;
  duration: number;
  damage: number;
  kind: 'mortar' | 'slam' | 'sweep' | 'explosion' | 'cryo';
  resolved: boolean;
  damagesEnemies?: boolean;
}

export interface ThermalVentEntity {
  id: string;
  x: number;
  z: number;
  radius: number;
  roomIndex: number;
  cooldown: number;
  maxCooldown: number;
  activeGlow: number;
}

export interface BarrelEntity {
  id: string;
  x: number;
  z: number;
  radius: number;
  roomIndex: number;
  kind: 'fuel' | 'cryo';
  hp: number;
  exploded: boolean;
}

export interface ParticleEvent {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: number;
  size: number;
  life: number;
  kind: 'spark' | 'snow' | 'smoke' | 'ring' | 'shard' | 'heal' | 'ghost' | 'slash';
  angle?: number;
}

export interface FloatingTick {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface ShockwaveEvent {
  x: number;
  z: number;
  maxRadius: number;
  color: number;
  life: number;
  kind: 'deflect' | 'dash' | 'slam' | 'flare' | 'death' | 'vent';
}

export interface DecalEvent {
  x: number;
  z: number;
  radius: number;
  kind: 'scorch' | 'skid' | 'frost' | 'crack';
  angle: number;
}

export interface PickupEntity {
  id: string;
  kind: 'score' | 'stamina' | 'heal';
  x: number;
  z: number;
  bobPhase: number;
  life: number;
}

export interface LoreTerminalEntity {
  id: string;
  logId: string;
  roomIndex: number;
  x: number;
  z: number;
  collected: boolean;
}

export interface EmpConsoleEntity {
  id: string;
  roomIndex: number;
  x: number;
  z: number;
  used: boolean;
}
