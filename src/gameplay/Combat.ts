import { WORLD_CONSTANTS, type ObstacleBox, type RoomDef, type Vec2 } from '../core/types';
import type { PlayerEntity, ProjectileEntity } from './Entities';

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function normalizeAngle(angle: number): number {
  let a = angle % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function angleDiff(a: number, b: number): number {
  return normalizeAngle(a - b);
}

export function lerpAngle(a: number, b: number, t: number): number {
  return a + angleDiff(b, a) * t;
}

/**
 * Kinematic Static time scale rule:
 * Single player: smoothly eases between 0.05x (idle) and 1.0x (active).
 * 2P co-op: takes max activity across active players so neither freezes the other.
 */
export function computeTargetTimeScale(activities: readonly number[]): number {
  if (activities.length === 0) return WORLD_CONSTANTS.TIME_MIN;
  let maxAct = 0;
  let sumAct = 0;
  for (let i = 0; i < activities.length; i++) {
    const a = clamp(activities[i], 0, 1);
    if (a > maxAct) maxAct = a;
    sumAct += a;
  }
  const blended = clamp(maxAct + (sumAct - maxAct) * 0.12, 0, 1);
  return WORLD_CONSTANTS.TIME_MIN + (WORLD_CONSTANTS.TIME_MAX - WORLD_CONSTANTS.TIME_MIN) * blended;
}

export function stepWorldTimeScale(
  current: number,
  target: number,
  realDt: number
): number {
  const rate = target > current ? 15.5 : 7.2;
  const alpha = 1 - Math.exp(-rate * Math.max(0, realDt));
  return clamp(lerp(current, target, alpha), WORLD_CONSTANTS.TIME_MIN, WORLD_CONSTANTS.TIME_MAX);
}

export interface DeflectResult {
  outcome: 'miss' | 'guard' | 'perfect';
  reflectVx: number;
  reflectVz: number;
  damageMultiplier: number;
}

/**
 * Computes Resonance Vane deflection outcome and reflected velocity.
 * Perfect deflects reflect along the player's aim vector (snapping slightly toward
 * source/target within a generous cone) at 2.0x projectile speed.
 */
export function evaluateDeflect(
  playerAngle: number,
  guardArcRadians: number,
  isPerfectWindow: boolean,
  projectile: Pick<ProjectileEntity, 'x' | 'z' | 'vx' | 'vz' | 'kind'>,
  playerPos: Vec2,
  sourcePos?: Vec2 | null,
  deflectDamageBonus = 1.0
): DeflectResult {
  const speed = Math.hypot(projectile.vx, projectile.vz) || 1;
  const incomingFromX = projectile.x - playerPos.x;
  const incomingFromZ = projectile.z - playerPos.z;
  const incomingDist = Math.hypot(incomingFromX, incomingFromZ);

  const dirToProjAngle =
    incomingDist > 0.001
      ? Math.atan2(incomingFromZ, incomingFromX)
      : Math.atan2(-projectile.vz, -projectile.vx);

  const angularOffset = Math.abs(angleDiff(dirToProjAngle, playerAngle));
  const halfArc = guardArcRadians * 0.5;

  if (angularOffset > halfArc) {
    return { outcome: 'miss', reflectVx: projectile.vx, reflectVz: projectile.vz, damageMultiplier: 1 };
  }

  let outAngle = playerAngle;
  if (sourcePos) {
    const toSourceAngle = Math.atan2(sourcePos.z - playerPos.z, sourcePos.x - playerPos.x);
    const snapDiff = angleDiff(toSourceAngle, playerAngle);
    // Smart subtle magnetic assist toward shooter if already aiming near them.
    if (Math.abs(snapDiff) <= 0.34) {
      outAngle = playerAngle + snapDiff * 0.85;
    }
  }

  if (isPerfectWindow) {
    const boostSpeed = Math.max(speed * 2.0, projectile.kind === 'rail' ? 38 : 22);
    return {
      outcome: 'perfect',
      reflectVx: Math.cos(outAngle) * boostSpeed,
      reflectVz: Math.sin(outAngle) * boostSpeed,
      damageMultiplier: (projectile.kind === 'rail' ? 3.2 : 2.5) * deflectDamageBonus,
    };
  }

  // Standard guard deflects light rounds cleanly at 1.15x speed, absorbs rails less cleanly.
  const guardSpeed = speed * 1.15;
  return {
    outcome: 'guard',
    reflectVx: Math.cos(outAngle) * guardSpeed,
    reflectVz: Math.sin(outAngle) * guardSpeed,
    damageMultiplier: 1.2 * deflectDamageBonus,
  };
}

export function isPointInCone(
  originX: number,
  originZ: number,
  dirAngle: number,
  halfArcRadians: number,
  maxRange: number,
  targetX: number,
  targetZ: number,
  targetRadius = 0
): boolean {
  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const dist = Math.hypot(dx, dz);
  if (dist > maxRange + targetRadius) return false;
  if (dist < 0.001) return true;
  const angleToTarget = Math.atan2(dz, dx);
  return Math.abs(angleDiff(angleToTarget, dirAngle)) <= halfArcRadians + Math.atan2(targetRadius, Math.max(0.2, dist)) * 0.45;
}

export function isBackstab(
  attackerX: number,
  attackerZ: number,
  enemyX: number,
  enemyZ: number,
  enemyFacing: number
): boolean {
  const fromEnemyAngle = Math.atan2(attackerZ - enemyZ, attackerX - enemyX);
  const diffFromFront = Math.abs(angleDiff(fromEnemyAngle, enemyFacing));
  return diffFromFront > Math.PI * 0.58;
}

/**
 * Thermal-Static Bleed damage drain calculation.
 */
export function computeBleedDrainPerSec(stacks: number, bleedDrainMult = 1.0): number {
  const clamped = clamp(Math.floor(stacks), 0, WORLD_CONSTANTS.MAX_BLEED_STACKS);
  if (clamped <= 0) return 0;
  return (1.0 + clamped * 1.0) * bleedDrainMult; // 2.0, 3.0, 4.0 HP/s
}

export function applyBleedHit(
  player: Pick<PlayerEntity, 'hp' | 'bleedStacks' | 'bleedTimer'>,
  rawDamage: number,
  bleedStacksAdded = 1
): void {
  player.hp = Math.max(0, player.hp - rawDamage);
  player.bleedStacks = clamp(
    player.bleedStacks + bleedStacksAdded,
    0,
    WORLD_CONSTANTS.MAX_BLEED_STACKS
  );
  player.bleedTimer = 14.0;
}

export function applyPerfectDeflectRecovery(
  player: Pick<PlayerEntity, 'hp' | 'maxHp' | 'bleedStacks' | 'bleedTimer' | 'stamina' | 'maxStamina'>,
  healBonus = 0
): number {
  const purged = player.bleedStacks;
  player.bleedStacks = 0;
  player.bleedTimer = 0;
  player.hp = Math.min(player.maxHp, player.hp + 10 + healBonus);
  player.stamina = Math.min(player.maxStamina, player.stamina + 35);
  return purged;
}

export function applyCleanKillSiphon(
  player: Pick<PlayerEntity, 'hp' | 'maxHp' | 'bleedStacks' | 'bleedTimer'>,
  backstabBonus: boolean,
  siphonBonus = 0
): number {
  const purged = player.bleedStacks > 0 ? 1 : 0;
  player.bleedStacks = Math.max(0, player.bleedStacks - (backstabBonus ? 2 : 1));
  if (player.bleedStacks === 0) {
    player.bleedTimer = 0;
  } else {
    player.bleedTimer = Math.max(player.bleedTimer, 8.0);
  }
  const heal = (backstabBonus ? 10 : 6) + siphonBonus;
  player.hp = Math.min(player.maxHp, player.hp + heal);
  return purged;
}

export function applyThermalVentPurge(
  player: Pick<PlayerEntity, 'hp' | 'maxHp' | 'bleedStacks' | 'bleedTimer' | 'stamina' | 'maxStamina'>
): number {
  const purged = player.bleedStacks;
  player.bleedStacks = 0;
  player.bleedTimer = 0;
  player.hp = Math.min(player.maxHp, player.hp + 24);
  player.stamina = player.maxStamina;
  return purged;
}

export interface CircleCollisionResult {
  x: number;
  z: number;
  collided: boolean;
  normalX: number;
  normalZ: number;
}

export function resolveCircleVsAABB(
  cx: number,
  cz: number,
  radius: number,
  boxX: number,
  boxZ: number,
  boxW: number,
  boxD: number
): CircleCollisionResult {
  const halfW = boxW * 0.5;
  const halfD = boxD * 0.5;
  const closestX = clamp(cx, boxX - halfW, boxX + halfW);
  const closestZ = clamp(cz, boxZ - halfD, boxZ + halfD);
  const dx = cx - closestX;
  const dz = cz - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x: cx, z: cz, collided: false, normalX: 0, normalZ: 0 };
  }

  if (distSq > 0.000001) {
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    const overlap = radius - dist;
    return {
      x: cx + nx * overlap,
      z: cz + nz * overlap,
      collided: true,
      normalX: nx,
      normalZ: nz,
    };
  }

  // Center is inside box; push out along minimum penetration axis.
  const penLeft = Math.abs(cx - (boxX - halfW));
  const penRight = Math.abs(boxX + halfW - cx);
  const penTop = Math.abs(cz - (boxZ - halfD));
  const penBottom = Math.abs(boxZ + halfD - cz);
  const minPen = Math.min(penLeft, penRight, penTop, penBottom);

  if (minPen === penLeft) {
    return { x: boxX - halfW - radius, z: cz, collided: true, normalX: -1, normalZ: 0 };
  }
  if (minPen === penRight) {
    return { x: boxX + halfW + radius, z: cz, collided: true, normalX: 1, normalZ: 0 };
  }
  if (minPen === penTop) {
    return { x: cx, z: boxZ - halfD - radius, collided: true, normalX: 0, normalZ: -1 };
  }
  return { x: cx, z: boxZ + halfD + radius, collided: true, normalX: 0, normalZ: 1 };
}

export function pointInBox(
  px: number,
  pz: number,
  boxX: number,
  boxZ: number,
  boxW: number,
  boxD: number,
  margin = 0
): boolean {
  return (
    Math.abs(px - boxX) <= boxW * 0.5 + margin &&
    Math.abs(pz - boxZ) <= boxD * 0.5 + margin
  );
}

export function segmentIntersectsAABB(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  box: Pick<ObstacleBox, 'x' | 'z' | 'w' | 'd'>,
  pad = 0
): boolean {
  const minX = box.x - box.w * 0.5 - pad;
  const maxX = box.x + box.w * 0.5 + pad;
  const minZ = box.z - box.d * 0.5 - pad;
  const maxZ = box.z + box.d * 0.5 + pad;
  const dx = x1 - x0;
  const dz = z1 - z0;
  let tmin = 0;
  let tmax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (x0 < minX || x0 > maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - x0) * inv;
    let t2 = (maxX - x0) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  if (Math.abs(dz) < 1e-6) {
    if (z0 < minZ || z0 > maxZ) return false;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - z0) * inv;
    let t2 = (maxZ - z0) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  return true;
}

export function hasLineOfSight(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  obstacles: readonly ObstacleBox[]
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (!obs.blocksProjectiles) continue;
    if (obs.dynamicY !== undefined && obs.dynamicY < -0.5) continue;
    if (segmentIntersectsAABB(x0, z0, x1, z1, obs)) return false;
  }
  return true;
}

export function isInsideRoom(room: RoomDef, x: number, z: number, margin = 0): boolean {
  if (room.shape === 'circle' && room.radius) {
    const dist = Math.hypot(x - room.centerX, z - room.centerZ);
    return dist <= room.radius - margin;
  }
  return (
    Math.abs(x - room.centerX) <= room.width * 0.5 - margin &&
    Math.abs(z - room.centerZ) <= room.depth * 0.5 - margin
  );
}

export function evaluateParrySynergyWindow(
  nowSec: number,
  ownLastParrySec: number,
  allyLastParrySec?: number
): 'none' | 'multi' | 'synchro' {
  if (allyLastParrySec !== undefined && allyLastParrySec >= 0 && nowSec - allyLastParrySec <= 0.65) {
    return 'synchro';
  }
  if (ownLastParrySec >= 0 && nowSec - ownLastParrySec <= 0.18) {
    return 'multi';
  }
  return 'none';
}
