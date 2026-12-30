import { WORLD_CONSTANTS, type EnemyArchetype, type EnemySpawnDef, type ObstacleBox, type RoomDef } from '../core/types';
import type { EnemyEntity, PlayerEntity } from '../gameplay/Entities';
import {
  angleDiff,
  hasLineOfSight,
  isInsideRoom,
  lerpAngle,
  resolveCircleVsAABB,
} from '../gameplay/Combat';

export interface EnemyAIContext {
  dt: number;
  sectorIndex: number;
  players: readonly PlayerEntity[];
  room: RoomDef;
  obstacles: readonly ObstacleBox[];
  spawnProjectile: (opts: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    kind: 'bullet' | 'heavy' | 'spore' | 'rail';
    damage: number;
    owner: 'enemy';
    sourceEnemyId: string;
    radius?: number;
    bouncesLeft?: number;
    color?: number;
  }) => void;
  onMeleeHit: (player: PlayerEntity, damage: number, fromX: number, fromZ: number) => void;
  onWallSlam?: (enemy: EnemyEntity, normalX: number, normalZ: number, impactSpeed: number) => void;
  onTelegraphTick: (x: number, z: number) => void;
  onFireSfx: (kind: 'bullet' | 'heavy' | 'rail' | 'spore') => void;
  onSpawnHazard?: (opts: {
    x: number;
    z: number;
    radius: number;
    duration: number;
    damage: number;
    kind: 'mortar' | 'cryo';
  }) => void;
  onAlerted?: (enemy: EnemyEntity) => void;
  onHealPulse?: (x: number, z: number) => void;
  allies?: readonly EnemyEntity[];
  telegraphSlowMult?: number;
}

const ARCHETYPE_STATS: Record<
  EnemyArchetype,
  { hp: number; radius: number; shieldHp: number; shieldArc: number }
> = {
  grunt: { hp: 38, radius: 0.44, shieldHp: 0, shieldArc: 0 },
  breacher: { hp: 72, radius: 0.56, shieldHp: 45, shieldArc: 1.75 },
  sniper: { hp: 34, radius: 0.42, shieldHp: 0, shieldArc: 0 },
  dasher: { hp: 42, radius: 0.42, shieldHp: 0, shieldArc: 0 },
  turret: { hp: 62, radius: 0.54, shieldHp: 0, shieldArc: 0 },
  parasite: { hp: 22, radius: 0.34, shieldHp: 0, shieldArc: 0 },
  mortar_trooper: { hp: 46, radius: 0.46, shieldHp: 0, shieldArc: 0 },
  shield_beacon: { hp: 50, radius: 0.48, shieldHp: 0, shieldArc: 0 },
};

export function createEnemyFromSpawn(spawn: EnemySpawnDef, sectorIndex: number): EnemyEntity {
  const stats = ARCHETYPE_STATS[spawn.archetype];
  const eliteMult = spawn.elite ? 1.55 : 1.0;
  const hpScale = (1 + sectorIndex * 0.16) * eliteMult;
  const maxHp = Math.round(stats.hp * hpScale);
  return {
    id: spawn.id,
    archetype: spawn.archetype,
    roomIndex: spawn.roomIndex,
    x: spawn.x,
    z: spawn.z,
    y: spawn.elevated ? 1.05 : 0,
    vx: 0,
    vz: 0,
    radius: stats.radius * (spawn.elite ? 1.08 : 1.0),
    facing: spawn.facing,
    hp: maxHp,
    maxHp,
    shieldHp: Math.round(stats.shieldHp * hpScale),
    maxShieldHp: Math.round(stats.shieldHp * hpScale),
    shieldArc: stats.shieldArc,
    elevated: Boolean(spawn.elevated),
    elite: spawn.elite,
    alerted: spawn.archetype === 'parasite',
    alertTimer: 0,
    state: 'patrol',
    stateTimer: 0.4 + Math.random() * 0.8,
    telegraphDuration: spawn.archetype === 'sniper' ? 0.68 : 0.48,
    fireCooldown: 0.65 + Math.random() * 0.65,
    flashTimer: 0,
    staggerTimer: 0,
    patrolA: spawn.patrolA ?? { x: spawn.x - 1.5, z: spawn.z },
    patrolB: spawn.patrolB ?? { x: spawn.x + 1.5, z: spawn.z },
    patrolToB: true,
    telegraphAngle: spawn.facing,
    dashDirX: 0,
    dashDirZ: 0,
    wallSlamCooldown: 0,
    paintedTimer: 0,
  };
}

function isSpawnClear(x: number, z: number, obstacles: readonly ObstacleBox[]): boolean {
  for (const obs of obstacles) {
    if (!obs.blocksProjectiles) continue;
    if (obs.dynamicY !== undefined && obs.dynamicY < -0.5) continue;
    if (resolveCircleVsAABB(x, z, 0.14, obs.x, obs.z, obs.w, obs.d).collided) return false;
  }
  return true;
}

function findNearestLivingPlayer(enemy: EnemyEntity, players: readonly PlayerEntity[]): PlayerEntity | null {
  let best: PlayerEntity | null = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.downed || p.hp <= 0) continue;
    const d = Math.hypot(p.x - enemy.x, p.z - enemy.z);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

export function updateEnemy(enemy: EnemyEntity, ctx: EnemyAIContext): void {
  const rawDt = ctx.dt;
  if (enemy.chilledTimer && enemy.chilledTimer > 0) {
    enemy.chilledTimer = Math.max(0, enemy.chilledTimer - rawDt);
  }
  const dt = enemy.chilledTimer && enemy.chilledTimer > 0 ? rawDt * 0.52 : rawDt;
  const { obstacles, room } = ctx;
  ctx = dt === rawDt ? ctx : { ...ctx, dt };
  enemy.flashTimer = Math.max(0, enemy.flashTimer - dt);
  enemy.wallSlamCooldown = Math.max(0, enemy.wallSlamCooldown - dt);
  enemy.paintedTimer = Math.max(0, enemy.paintedTimer - dt);
  enemy.fireCooldown = Math.max(0, enemy.fireCooldown - dt);

  const target = findNearestLivingPlayer(enemy, ctx.players);

  // Staggered state (from strike shove or broken guard)
  if (enemy.staggerTimer > 0) {
    enemy.staggerTimer -= dt;
    enemy.x += enemy.vx * dt;
    enemy.z += enemy.vz * dt;
    enemy.vx *= Math.exp(-8 * dt);
    enemy.vz *= Math.exp(-8 * dt);
    if (!enemy.elevated) {
      const impactSpeed = Math.hypot(enemy.vx, enemy.vz);
      for (const obs of obstacles) {
        if (!obs.blocksMovement) continue;
        const res = resolveCircleVsAABB(enemy.x, enemy.z, enemy.radius, obs.x, obs.z, obs.w, obs.d);
        if (res.collided) {
          enemy.x = res.x;
          enemy.z = res.z;
          if (impactSpeed >= 6.5 && enemy.wallSlamCooldown <= 0) {
            enemy.wallSlamCooldown = 0.45;
            enemy.vx *= -0.25;
            enemy.vz *= -0.25;
            ctx.onWallSlam?.(enemy, res.normalX, res.normalZ, impactSpeed);
          }
        }
      }
      clampEnemyToRoom(enemy, room);
    }
    if (enemy.staggerTimer <= 0) {
      enemy.state = 'chase';
      enemy.stateTimer = 0.25;
    }
    return;
  }

  // Friction decay for shoved knockback
  enemy.vx *= Math.exp(-9 * dt);
  enemy.vz *= Math.exp(-9 * dt);

  if (!target) return;

  const dx = target.x - enemy.x;
  const dz = target.z - enemy.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const angleToTarget = Math.atan2(dz, dx);
  const los = hasLineOfSight(enemy.x, enemy.z, target.x, target.z, obstacles);

  // Alert check
  if (!enemy.alerted) {
    if (dist < 13.5 && (los || Math.abs(angleDiff(angleToTarget, enemy.facing)) < 1.2)) {
      enemy.alerted = true;
      ctx.onAlerted?.(enemy);
    } else if (dist < 7.0) {
      enemy.alerted = true;
      ctx.onAlerted?.(enemy);
    }
  }

  let moveX = 0;
  let moveZ = 0;

  if (!enemy.alerted) {
    // Calm patrol before player enters outpost sightline
    if (enemy.archetype !== 'turret' && !enemy.elevated) {
      const dest = enemy.patrolToB ? enemy.patrolB : enemy.patrolA;
      const pdx = dest.x - enemy.x;
      const pdz = dest.z - enemy.z;
      const pdist = Math.hypot(pdx, pdz);
      if (pdist < 0.35) {
        enemy.patrolToB = !enemy.patrolToB;
      } else {
        moveX = (pdx / pdist) * 1.45;
        moveZ = (pdz / pdist) * 1.45;
        enemy.facing = lerpAngle(enemy.facing, Math.atan2(pdz, pdx), 1 - Math.exp(-4 * dt));
      }
    } else {
      enemy.facing += Math.sin(enemy.stateTimer * 0.5) * 0.45 * dt;
      enemy.stateTimer += dt;
    }
  } else {
    // Active combat AI per archetype
    switch (enemy.archetype) {
      case 'grunt': {
        enemy.facing = lerpAngle(enemy.facing, angleToTarget, 1 - Math.exp(-7 * dt));
        if (enemy.state === 'telegraph') {
          enemy.stateTimer -= dt;
          enemy.telegraphAngle = lerpAngle(enemy.telegraphAngle, angleToTarget, 1 - Math.exp(-3 * dt));
          if (enemy.stateTimer <= 0) {
            const speed = 10.6 + ctx.sectorIndex * 0.8;
            const mx = enemy.x + Math.cos(enemy.telegraphAngle) * 0.58;
            const mz = enemy.z + Math.sin(enemy.telegraphAngle) * 0.58;
            ctx.spawnProjectile({
              x: isSpawnClear(mx, mz, obstacles) ? mx : enemy.x,
              z: isSpawnClear(mx, mz, obstacles) ? mz : enemy.z,
              vx: Math.cos(enemy.telegraphAngle) * speed,
              vz: Math.sin(enemy.telegraphAngle) * speed,
              kind: 'bullet',
              damage: 13 + ctx.sectorIndex * 1.5,
              owner: 'enemy',
              sourceEnemyId: enemy.id,
              color: 0xf43f5e,
            });
            ctx.onFireSfx('bullet');
            enemy.state = 'chase';
            enemy.fireCooldown = Math.max(0.95, 1.55 - ctx.sectorIndex * 0.1);
          }
        } else {
          // Maintain tactical spacing & flank around cover
          if (!los || dist > 9.0) {
            moveX = (dx / dist) * 2.8;
            moveZ = (dz / dist) * 2.8;
          } else if (dist < 4.5) {
            moveX = (-dx / dist) * 1.8;
            moveZ = (-dz / dist) * 1.8;
          } else {
            // Deterministic lateral strafe parity across all IDs
            const strafe = enemy.id.charCodeAt(enemy.id.length - 1) % 2 === 0 ? 1 : -1;
            moveX = (-dz / dist) * 1.5 * strafe;
            moveZ = (dx / dist) * 1.5 * strafe;
          }
          // Flanking separation: spread out laterally instead of stacking single-file
          if (ctx.allies) {
            for (const ally of ctx.allies) {
              if (ally === enemy || ally.archetype !== 'grunt') continue;
              const adx = enemy.x - ally.x;
              const adz = enemy.z - ally.z;
              const ad = Math.hypot(adx, adz);
              if (ad > 0.05 && ad < 2.2) {
                const push = (2.2 - ad) * 1.25;
                moveX += (adx / ad) * push;
                moveZ += (adz / ad) * push;
              }
            }
          }
          if (los && dist < 14 && enemy.fireCooldown <= 0) {
            enemy.state = 'telegraph';
            enemy.telegraphDuration = 0.48;
            enemy.stateTimer = enemy.telegraphDuration;
            enemy.telegraphAngle = angleToTarget;
            ctx.onTelegraphTick(enemy.x, enemy.z);
          }
        }
        break;
      }

      case 'breacher': {
        const turnRate = enemy.state === 'telegraph' ? 2.1 : 4.2;
        enemy.facing = lerpAngle(enemy.facing, angleToTarget, 1 - Math.exp(-turnRate * dt));
        if (enemy.state === 'telegraph') {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            // Fires 3-shot heavy spread fan
            const base = enemy.telegraphAngle;
            for (const spread of [-0.22, 0, 0.22]) {
              const a = base + spread;
              const speed = 9.4 + ctx.sectorIndex * 0.6;
              ctx.spawnProjectile({
                x: enemy.x + Math.cos(a) * 0.72,
                z: enemy.z + Math.sin(a) * 0.72,
                vx: Math.cos(a) * speed,
                vz: Math.sin(a) * speed,
                kind: 'heavy',
                damage: 16 + ctx.sectorIndex * 1.5,
                owner: 'enemy',
                sourceEnemyId: enemy.id,
                radius: 0.24,
                color: 0xf97316,
              });
            }
            ctx.onFireSfx('heavy');
            enemy.state = 'recover';
            enemy.stateTimer = 0.55;
            enemy.fireCooldown = 1.9;
          }
        } else if (enemy.state === 'recover') {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) enemy.state = 'chase';
        } else {
          // Advances steadily behind shield
          if (dist > 3.8 || !los) {
            moveX = (dx / dist) * 2.1;
            moveZ = (dz / dist) * 2.1;
          }
          if (los && dist < 10.5 && enemy.fireCooldown <= 0) {
            enemy.state = 'telegraph';
            enemy.telegraphDuration = 0.58;
            enemy.stateTimer = enemy.telegraphDuration;
            enemy.telegraphAngle = angleToTarget;
            ctx.onTelegraphTick(enemy.x, enemy.z);
          }
        }
        break;
      }

      case 'sniper': {
        const jam = ctx.telegraphSlowMult ?? 1.0;
        if (enemy.state === 'telegraph') {
          enemy.stateTimer -= dt;
          // Slight tracking during first 60% of laser telegraph, locks right before firing (fair!)
          if (enemy.stateTimer > enemy.telegraphDuration * 0.35) {
            enemy.telegraphAngle = lerpAngle(enemy.telegraphAngle, angleToTarget, 1 - Math.exp((-5 / jam) * dt));
            enemy.facing = enemy.telegraphAngle;
          }
          if (enemy.stateTimer <= 0) {
            const speed = 21.5 + ctx.sectorIndex * 1.2;
            ctx.spawnProjectile({
              x: enemy.x + Math.cos(enemy.telegraphAngle) * 0.72,
              z: enemy.z + Math.sin(enemy.telegraphAngle) * 0.72,
              vx: Math.cos(enemy.telegraphAngle) * speed,
              vz: Math.sin(enemy.telegraphAngle) * speed,
              kind: 'rail',
              damage: 24 + ctx.sectorIndex * 2,
              owner: 'enemy',
              sourceEnemyId: enemy.id,
              radius: 0.2,
              color: 0xf43f5e,
            });
            ctx.onFireSfx('rail');
            enemy.state = 'recover';
            enemy.stateTimer = 0.65;
            enemy.fireCooldown = 2.4;
          }
        } else if (enemy.state === 'recover') {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) enemy.state = 'chase';
        } else {
          enemy.facing = lerpAngle(enemy.facing, angleToTarget, 1 - Math.exp(-6 * dt));
          if (!enemy.elevated) {
            if (dist < 6.8 && los) {
              const strafe = enemy.id.charCodeAt(enemy.id.length - 1) % 2 === 0 ? 1 : -1;
              moveX = (-dx / dist) * 1.8 + (-dz / dist) * 1.15 * strafe;
              moveZ = (-dz / dist) * 1.8 + (dx / dist) * 1.15 * strafe;
            } else if (!los) {
              moveX = (dx / dist) * 1.9;
              moveZ = (dz / dist) * 1.9;
            }
          }
          if (los && dist < 19 && enemy.fireCooldown <= 0) {
            enemy.state = 'telegraph';
            enemy.telegraphDuration = (enemy.elite === 'overcharged' ? 0.6 : 0.72) * (ctx.telegraphSlowMult ?? 1.0);
            enemy.stateTimer = enemy.telegraphDuration;
            enemy.telegraphAngle = angleToTarget;
            ctx.onTelegraphTick(enemy.x, enemy.z);
          }
        }
        break;
      }

      case 'dasher': {
        if (enemy.state === 'telegraph') {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            enemy.state = 'attack';
            enemy.stateTimer = 0.28;
            enemy.dashDirX = Math.cos(enemy.telegraphAngle);
            enemy.dashDirZ = Math.sin(enemy.telegraphAngle);
            // Safely check wall clearance before firing spore dart ahead
            const spX = enemy.x + enemy.dashDirX * 0.48;
            const spZ = enemy.z + enemy.dashDirZ * 0.48;
            let spBlocked = false;
            for (const obs of obstacles) {
              if (!obs.blocksProjectiles) continue;
              if (resolveCircleVsAABB(spX, spZ, 0.16, obs.x, obs.z, obs.w, obs.d).collided) {
                spBlocked = true;
                break;
              }
            }
            if (!spBlocked) {
              ctx.spawnProjectile({
                x: spX,
                z: spZ,
                vx: enemy.dashDirX * (enemy.elite === 'overcharged' ? 13.4 : 11.2),
                vz: enemy.dashDirZ * (enemy.elite === 'overcharged' ? 13.4 : 11.2),
                kind: 'spore',
                damage: 14 + ctx.sectorIndex,
                owner: 'enemy',
                sourceEnemyId: enemy.id,
                bouncesLeft: 1,
                color: enemy.elite === 'cryo' ? 0x38bdf8 : 0xfb7185,
              });
              ctx.onFireSfx('spore');
            }
          }
        } else if (enemy.state === 'attack') {
          enemy.stateTimer -= dt;
          moveX = enemy.dashDirX * 10.5;
          moveZ = enemy.dashDirZ * 10.5;
          let hitPlayer = false;
          for (const p of ctx.players) {
            if (p.downed || p.hp <= 0) continue;
            if (Math.hypot(p.x - enemy.x, p.z - enemy.z) < enemy.radius + WORLD_CONSTANTS.PLAYER_HURT_RADIUS + 0.25) {
              ctx.onMeleeHit(p, 16 + ctx.sectorIndex * 1.5, enemy.x, enemy.z);
              hitPlayer = true;
              break;
            }
          }
          if (hitPlayer) {
            enemy.state = 'recover';
            enemy.stateTimer = 0.55;
          } else if (enemy.stateTimer <= 0) {
            enemy.state = 'recover';
            enemy.stateTimer = 0.5;
            enemy.fireCooldown = 1.65;
          }
        } else if (enemy.state === 'recover') {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) enemy.state = 'chase';
        } else {
          enemy.facing = lerpAngle(enemy.facing, angleToTarget, 1 - Math.exp(-8 * dt));
          // Flank sideways while closing in
          moveX = (dx / dist) * 2.9 + (-dz / dist) * 1.25;
          moveZ = (dz / dist) * 2.9 + (dx / dist) * 1.25;
          if (los && dist < 8.5 && enemy.fireCooldown <= 0) {
            enemy.state = 'telegraph';
            enemy.telegraphDuration = 0.5;
            enemy.stateTimer = enemy.telegraphDuration;
            enemy.telegraphAngle = angleToTarget;
            enemy.facing = angleToTarget;
            ctx.onTelegraphTick(enemy.x, enemy.z);
          }
        }
        break;
      }

      case 'turret': {
        enemy.facing = lerpAngle(enemy.facing, angleToTarget, 1 - Math.exp(-4.5 * dt));
        if (enemy.state === 'telegraph') {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            const base = enemy.telegraphAngle;
            const speed = 10.2 + ctx.sectorIndex * 0.7;
            const tx = enemy.x + Math.cos(base) * 0.66;
            const tz = enemy.z + Math.sin(base) * 0.66;
            ctx.spawnProjectile({
              x: isSpawnClear(tx, tz, obstacles) ? tx : enemy.x,
              z: isSpawnClear(tx, tz, obstacles) ? tz : enemy.z,
              vx: Math.cos(base) * speed,
              vz: Math.sin(base) * speed,
              kind: 'bullet',
              damage: 14 + ctx.sectorIndex,
              owner: 'enemy',
              sourceEnemyId: enemy.id,
              color: 0xfb923c,
            });
            ctx.onFireSfx('bullet');
            enemy.state = 'chase';
            enemy.fireCooldown = Math.max(0.85, 1.35 - ctx.sectorIndex * 0.08);
          }
        } else if (los && dist < 15.5 && enemy.fireCooldown <= 0) {
          enemy.state = 'telegraph';
          enemy.telegraphDuration = 0.48;
          enemy.stateTimer = enemy.telegraphDuration;
          enemy.telegraphAngle = angleToTarget;
          ctx.onTelegraphTick(enemy.x, enemy.z);
        }
        break;
      }

      case 'parasite': {
        enemy.facing = lerpAngle(enemy.facing, angleToTarget, 1 - Math.exp(-9 * dt));
        moveX = (dx / dist) * 4.2;
        moveZ = (dz / dist) * 4.2;
        for (const p of ctx.players) {
          if (p.downed || p.hp <= 0) continue;
          const pd = Math.hypot(p.x - enemy.x, p.z - enemy.z);
          if (pd < enemy.radius + WORLD_CONSTANTS.PLAYER_HURT_RADIUS + 0.15) {
            ctx.onMeleeHit(p, 11, enemy.x, enemy.z);
            const inv = 1 / Math.max(0.01, pd);
            enemy.vx = (enemy.x - p.x) * inv * 7.5;
            enemy.vz = (enemy.z - p.z) * inv * 7.5;
            enemy.staggerTimer = 0.45;
            break;
          }
        }
        break;
      }

      case 'mortar_trooper': {
        enemy.facing = lerpAngle(enemy.facing, angleToTarget, 1 - Math.exp(-5 * dt));
        if (enemy.state === 'telegraph') {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            ctx.onSpawnHazard?.({
              x: target.x + target.vx * 0.18,
              z: target.z + target.vz * 0.18,
              radius: 2.35,
              duration: 1.25,
              damage: 18 + ctx.sectorIndex * 2,
              kind: enemy.elite === 'cryo' ? 'cryo' : 'mortar',
            });
            ctx.onFireSfx('heavy');
            enemy.state = 'recover';
            enemy.stateTimer = 0.65;
            enemy.fireCooldown = Math.max(2.6, 3.6 - ctx.sectorIndex * 0.2);
          }
        } else if (enemy.state === 'recover') {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) enemy.state = 'chase';
        } else {
          if (dist < 7.0) {
            moveX = (-dx / dist) * 1.8;
            moveZ = (-dz / dist) * 1.8;
          }
          if (dist < 16 && enemy.fireCooldown <= 0) {
            enemy.state = 'telegraph';
            enemy.telegraphDuration = 0.72 * (ctx.telegraphSlowMult ?? 1.0);
            enemy.stateTimer = enemy.telegraphDuration;
            enemy.telegraphAngle = angleToTarget;
            ctx.onTelegraphTick(enemy.x, enemy.z);
          }
        }
        break;
      }

      case 'shield_beacon': {
        // Support drone orbits cautiously & repairs nearby wounded allies!
        enemy.facing += dt * 1.8;
        if (dist < 6.5) {
          moveX = (-dx / dist) * 1.5;
          moveZ = (-dz / dist) * 1.5;
        }
        if (enemy.fireCooldown <= 0) {
          enemy.fireCooldown = 1.65;
          let healed = false;
          for (const ally of ctx.allies ?? []) {
            if (ally.id === enemy.id || ally.hp <= 0 || ally.hp >= ally.maxHp) continue;
            if (Math.hypot(ally.x - enemy.x, ally.z - enemy.z) <= 8.5) {
              ally.hp = Math.min(ally.maxHp, ally.hp + 7);
              healed = true;
            }
          }
          if (healed) ctx.onHealPulse?.(enemy.x, enemy.z);
        }
        break;
      }
    }
  }

  if (!enemy.elevated && enemy.archetype !== 'turret') {
    enemy.x += (moveX + enemy.vx) * dt;
    enemy.z += (moveZ + enemy.vz) * dt;
    for (const obs of obstacles) {
      if (!obs.blocksMovement) continue;
      if (obs.dynamicY !== undefined && obs.dynamicY < -0.5) continue;
      const res = resolveCircleVsAABB(enemy.x, enemy.z, enemy.radius, obs.x, obs.z, obs.w, obs.d);
      if (res.collided) {
        enemy.x = res.x;
        enemy.z = res.z;
        // Stop dashers cleanly against cover walls so they don't slide endlessly into geometry
        if (enemy.archetype === 'dasher' && enemy.state === 'attack') {
          enemy.state = 'recover';
          enemy.stateTimer = 0.65;
          enemy.vx = -res.normalX * 2.5;
          enemy.vz = -res.normalZ * 2.5;
          ctx.onWallSlam?.(enemy, res.normalX, res.normalZ, 10.5);
        }
      }
    }
    clampEnemyToRoom(enemy, room);
  }
}

function clampEnemyToRoom(enemy: EnemyEntity, room: RoomDef): void {
  if (room.shape === 'circle' && room.radius) {
    const dx = enemy.x - room.centerX;
    const dz = enemy.z - room.centerZ;
    const dist = Math.hypot(dx, dz);
    const maxR = room.radius - enemy.radius - 0.6;
    if (dist > maxR && dist > 0.001) {
      enemy.x = room.centerX + (dx / dist) * maxR;
      enemy.z = room.centerZ + (dz / dist) * maxR;
    }
  } else if (!isInsideRoom(room, enemy.x, enemy.z, enemy.radius + 0.4)) {
    const hw = room.width * 0.5 - enemy.radius - 0.4;
    const hd = room.depth * 0.5 - enemy.radius - 0.4;
    enemy.x = Math.max(room.centerX - hw, Math.min(room.centerX + hw, enemy.x));
    enemy.z = Math.max(room.centerZ - hd, Math.min(room.centerZ + hd, enemy.z));
  }
}
