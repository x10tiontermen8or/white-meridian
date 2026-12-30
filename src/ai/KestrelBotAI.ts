import type { BotBehaviorId, ObstacleBox } from '../core/types';
import type { BotEntity, EnemyEntity, PlayerEntity, ProjectileEntity } from '../gameplay/Entities';
import { hasLineOfSight, lerpAngle, resolveCircleVsAABB } from '../gameplay/Combat';

export interface KestrelContext {
  dt: number;
  behavior: BotBehaviorId;
  player: PlayerEntity;
  enemies: readonly EnemyEntity[];
  projectiles: readonly ProjectileEntity[];
  obstacles: readonly ObstacleBox[];
  spawnSuppressionPing: (x: number, z: number, vx: number, vz: number) => void;
  onInterceptProjectile: (proj: ProjectileEntity) => void;
  onSiphonPulse: () => void;
}

/**
 * Finite-state tactical AI for KESTREL-4 floating acoustic cube drone.
 * Never steals the player's spotlight: suppresses, paints high-priority threats,
 * intercepts loose incoming fire on cooldown, and hugs cover cleanly.
 */
export function updateKestrelBot(bot: BotEntity, ctx: KestrelContext): void {
  const { dt, behavior, player, enemies, projectiles, obstacles } = ctx;
  bot.hoverPhase += dt * 3.8;
  bot.flashTimer = Math.max(0, bot.flashTimer - dt);
  bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);
  bot.interceptCooldown = Math.max(0, bot.interceptCooldown - dt);
  bot.siphonCooldown = Math.max(0, (bot.siphonCooldown ?? 0) - dt);
  bot.calloutProjId = null;

  // Disabled / recovery state
  if (bot.state === 'disabled') {
    const distToPlayer = Math.hypot(player.x - bot.x, player.z - bot.z);
    // Recover faster when player stands nearby!
    const rate = distToPlayer < 3.0 ? 2.4 : 1.0;
    bot.disabledTimer -= dt * rate;
    if (bot.disabledTimer <= 0) {
      bot.state = 'follow';
      bot.hp = bot.maxHp;
      bot.stateTimer = 0;
    }
    return;
  }

  // Flag incoming deflectable projectile for diegetic chevron callout
  let nearestThreatProj: ProjectileEntity | null = null;
  let nearestThreatDist = 6.2;
  for (const p of projectiles) {
    if (p.owner === 'player' || p.owner === 'bot' || p.deflected || p.kind === 'mortar') continue;
    const d = Math.hypot(p.x - player.x, p.z - player.z);
    if (d < nearestThreatDist) {
      nearestThreatDist = d;
      nearestThreatProj = p;
    }
  }
  if (nearestThreatProj) {
    bot.calloutProjId = nearestThreatProj.id;
  }

  // Interceptor mode actively intercepts a stray round approaching player on cooldown
  const interceptRange = behavior === 'interceptor' ? 3.8 : 2.3;
  const interceptCooldownMax = behavior === 'interceptor' ? 4.2 : 8.5;
  if (
    nearestThreatProj &&
    nearestThreatDist < interceptRange &&
    nearestThreatProj.kind !== 'rail' &&
    bot.interceptCooldown <= 0 &&
    !player.guarding
  ) {
    bot.state = 'intercept';
    bot.interceptCooldown = interceptCooldownMax;
    bot.stateTimer = 0.35;
    bot.aimAngle = Math.atan2(nearestThreatProj.z - bot.z, nearestThreatProj.x - bot.x);
    ctx.onInterceptProjectile(nearestThreatProj);
  }

  // Pick high-priority target (snipers/turrets first in Spotter mode!)
  let priority: EnemyEntity | null = null;
  let bestScore = -Infinity;
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const dist = Math.hypot(e.x - player.x, e.z - player.z);
    if (dist > 17) continue;
    const hasLos = hasLineOfSight(bot.x, bot.z, e.x, e.z, obstacles);
    let score = -dist * 0.6 + (hasLos ? 4 : 0);
    if (behavior === 'spotter' && (e.archetype === 'sniper' || e.archetype === 'turret')) {
      score += 6;
    }
    if (e.state === 'telegraph') score += 4;
    if (score > bestScore) {
      bestScore = score;
      priority = e;
    }
  }
  bot.targetEnemyId = priority?.id ?? null;

  // Compute desired hover position slightly outside player's line of fire
  const perpX = -Math.sin(player.aimAngle);
  const perpZ = Math.cos(player.aimAngle);
  let desiredX = player.x + perpX * 2.1 - Math.cos(player.aimAngle) * 1.1;
  let desiredZ = player.z + perpZ * 2.1 - Math.sin(player.aimAngle) * 1.1;

  if (bot.stateTimer > 0) {
    bot.stateTimer -= dt;
  } else if (nearestThreatProj && nearestThreatDist < 5.0) {
    bot.state = 'cover';
    // Slide slightly behind nearest cover or perpendicular offset
    desiredX = player.x + perpX * 2.8;
    desiredZ = player.z + perpZ * 2.8;
  } else if (priority) {
    bot.state = behavior === 'spotter' ? 'paint' : 'flank';
    if (bot.state === 'paint') {
      priority.paintedTimer = Math.max(priority.paintedTimer, 0.35);
    }
    const angToEnemy = Math.atan2(priority.z - player.z, priority.x - player.x);
    desiredX = player.x + Math.cos(angToEnemy + 1.25) * 3.1;
    desiredZ = player.z + Math.sin(angToEnemy + 1.25) * 3.1;
  } else {
    bot.state = 'follow';
  }

  // Smooth steering
  const dx = desiredX - bot.x;
  const dz = desiredZ - bot.z;
  const dist = Math.hypot(dx, dz);
  const maxSpeed = bot.state === 'intercept' ? 11.5 : 7.8;
  if (dist > 0.25) {
    const speed = Math.min(maxSpeed, dist * 4.5);
    bot.vx = (dx / dist) * speed;
    bot.vz = (dz / dist) * speed;
  } else {
    bot.vx *= Math.exp(-8 * dt);
    bot.vz *= Math.exp(-8 * dt);
  }

  bot.x += bot.vx * dt;
  bot.z += bot.vz * dt;

  // Softly avoid solid walls while hovering cleanly over low obstacles
  for (const obs of obstacles) {
    if (!obs.blocksMovement || obs.h < 1.35) continue;
    const res = resolveCircleVsAABB(bot.x, bot.z, 0.34, obs.x, obs.z, obs.w, obs.d);
    if (res.collided) {
      bot.x = res.x;
      bot.z = res.z;
    }
  }

  if (priority) {
    const aim = Math.atan2(priority.z - bot.z, priority.x - bot.x);
    bot.aimAngle = lerpAngle(bot.aimAngle, aim, 1 - Math.exp(-10 * dt));
    const fireInterval = behavior === 'interceptor' ? 1.05 : 1.55;
    if (
      bot.fireCooldown <= 0 &&
      hasLineOfSight(bot.x, bot.z, priority.x, priority.z, obstacles)
    ) {
      bot.fireCooldown = fireInterval;
      const spd = 16.0;
      ctx.spawnSuppressionPing(
        bot.x + Math.cos(aim) * 0.45,
        bot.z + Math.sin(aim) * 0.45,
        Math.cos(aim) * spd,
        Math.sin(aim) * spd
      );
    }
  } else {
    bot.aimAngle = lerpAngle(bot.aimAngle, player.aimAngle, 1 - Math.exp(-5 * dt));
  }

  // Siphon-Relay passive pulse eases bleed tension independently of intercept cooldown
  if (behavior === 'siphon' && player.bleedStacks > 0) {
    if ((bot.siphonCooldown ?? 0) <= 0 && Math.hypot(player.x - bot.x, player.z - bot.z) < 4.5) {
      bot.siphonCooldown = 6.5;
      ctx.onSiphonPulse();
    }
  }
}
