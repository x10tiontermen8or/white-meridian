import type { BossId, ObstacleBox, RoomDef } from '../core/types';
import type { BossEntity, FallingTileEntity, PlayerEntity } from '../gameplay/Entities';
import { getSectorTheme } from '../procedural/SectorThemes';
import { angleDiff, clamp, lerpAngle, resolveCircleVsAABB } from '../gameplay/Combat';

export interface BossAIContext {
  dt: number;
  room: RoomDef;
  players: readonly PlayerEntity[];
  obstacles: readonly ObstacleBox[];
  spawnProjectile: (opts: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    kind: 'bullet' | 'heavy' | 'spore' | 'rail' | 'wave';
    damage: number;
    owner: 'boss';
    sourceEnemyId: string;
    radius?: number;
    bouncesLeft?: number;
    color?: number;
  }) => void;
  spawnHazard: (opts: {
    x: number;
    z: number;
    radius: number;
    duration: number;
    damage: number;
    kind: 'mortar' | 'slam' | 'sweep' | 'cryo';
  }) => void;
  spawnParasite: (x: number, z: number) => void;
  onBossSfx: (kind: 'horn' | 'rail' | 'heavy' | 'mortar' | 'slash' | 'blackout') => void;
  onShake: (mag: number, dx?: number, dz?: number) => void;
  onPlayerMeleeHit: (player: PlayerEntity, dmg: number, fx: number, fz: number) => void;
  onFloatingText: (x: number, z: number, text: string, color: string) => void;
}

export function createBossEntity(
  bossId: BossId,
  x: number,
  z: number,
  room: RoomDef
): BossEntity {
  const theme = getSectorTheme(
    bossId === 'relay_walker'
      ? 0
      : bossId === 'mimic_host'
        ? 1
        : bossId === 'gatekeeper_twins'
          ? 2
          : bossId === 'cryo_leviathan'
            ? 3
            : 4
  );

  const hpTable: Record<BossId, number> = {
    relay_walker: 360,
    mimic_host: 460,
    gatekeeper_twins: 520,
    cryo_leviathan: 640,
    director_volkov: 780,
  };

  const radiusTable: Record<BossId, number> = {
    relay_walker: 1.45,
    mimic_host: 1.2,
    gatekeeper_twins: 1.25,
    cryo_leviathan: 2.0,
    director_volkov: 0.95,
  };

  const fallingTiles: FallingTileEntity[] = [];
  if (bossId === 'cryo_leviathan') {
    // 8 collapsing outer-ring tiles kept cleanly inside the circular amber bore-shaft rim!
    const count = 8;
    const dist = Math.min(7.8, Math.max(5.5, (room.radius ?? 12.2) - 4.0));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      fallingTiles.push({
        id: `ft_${i}`,
        x: room.centerX + Math.cos(ang) * dist,
        z: room.centerZ + Math.sin(ang) * dist,
        w: 3.2,
        d: 3.2,
        state: 'solid',
        timer: 0,
        yOffset: 0,
      });
    }
  }

  const dynamicPillars = room.obstacles.filter((o) => o.dynamicY !== undefined);

  const boss: BossEntity = {
    id: bossId,
    name: theme.bossName,
    subtitle: theme.bossSubtitle,
    x,
    z,
    vx: 0,
    vz: 0,
    radius: radiusTable[bossId],
    facing: Math.PI * 0.5,
    hp: hpTable[bossId],
    maxHp: hpTable[bossId],
    phase: 1,
    active: false,
    defeated: false,
    state: 'idle',
    stateTimer: 1.0,
    patternIndex: 0,
    telegraphDuration: 0.65,
    telegraphAngle: Math.PI * 0.5,
    telegraphTargetX: x,
    telegraphTargetZ: z + 4,
    attackSubTimer: 0,
    shotsRemaining: 0,
    flashTimer: 0,
    staggerTimer: 0,
    blackoutLightTimer: 0,
    blackoutActive: false,
    vulnerableMultiplier: 1.0,
    clones: [],
    fallingTiles,
    shieldBrokenTimer: 0,
    arenaCenterX: room.centerX,
    arenaCenterZ: room.centerZ,
    arenaRadius: room.radius ?? 12.5,
    dynamicPillars,
  };

  if (bossId === 'gatekeeper_twins') {
    boss.partner = {
      id: 'twin_sniper',
      x: room.centerX - 9.8,
      z: room.centerZ - 6.4,
      y: 1.3,
      facing: Math.PI * 0.4,
      hp: 240,
      maxHp: 240,
      state: 'aim',
      timer: 1.8,
      telegraphDuration: 0.85,
      telegraphAngle: Math.PI * 0.4,
      padIndex: 0,
      flashTimer: 0,
    };
  }

  return boss;
}

let nextCloneSeq = 0;

function getTargetPlayer(boss: BossEntity, players: readonly PlayerEntity[]): PlayerEntity | null {
  let best: PlayerEntity | null = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.downed || p.hp <= 0) continue;
    const d = Math.hypot(p.x - boss.x, p.z - boss.z);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function keepBossInArena(boss: BossEntity, room: RoomDef, obstacles: readonly ObstacleBox[]): void {
  for (const obs of obstacles) {
    if (!obs.blocksMovement || obs.kind === 'ledge') continue;
    if (obs.dynamicY !== undefined && obs.dynamicY < -0.5) continue;
    const res = resolveCircleVsAABB(boss.x, boss.z, boss.radius, obs.x, obs.z, obs.w, obs.d);
    if (res.collided) {
      boss.x = res.x;
      boss.z = res.z;
    }
  }
  if (room.shape === 'circle' && room.radius) {
    const dx = boss.x - room.centerX;
    const dz = boss.z - room.centerZ;
    const dist = Math.hypot(dx, dz);
    const maxR = room.radius - boss.radius - 0.8;
    if (dist > maxR && dist > 0.001) {
      boss.x = room.centerX + (dx / dist) * maxR;
      boss.z = room.centerZ + (dz / dist) * maxR;
    }
  } else {
    const hw = room.width * 0.5 - boss.radius - 1.0;
    const hd = room.depth * 0.5 - boss.radius - 1.0;
    boss.x = clamp(boss.x, room.centerX - hw, room.centerX + hw);
    boss.z = clamp(boss.z, room.centerZ - hd, room.centerZ + hd);
  }
}

export function updateBoss(boss: BossEntity, ctx: BossAIContext): void {
  if (!boss.active || boss.defeated) return;
  const { dt, room } = ctx;
  boss.flashTimer = Math.max(0, boss.flashTimer - dt);
  boss.shieldBrokenTimer = Math.max(0, boss.shieldBrokenTimer - dt);
  boss.blackoutLightTimer = Math.max(0, boss.blackoutLightTimer - dt);

  // Update dynamic vertical pillars (Sector 5 Volkov)
  for (const p of boss.dynamicPillars) {
    const target = p.targetY ?? 0;
    const curr = p.dynamicY ?? 0;
    p.dynamicY = curr + (target - curr) * (1 - Math.exp(-4.5 * dt));
  }

  // Phase escalation
  const ratio = boss.hp / boss.maxHp;
  const prevPhase = boss.phase;
  if (boss.id === 'director_volkov') {
    boss.phase = ratio <= 0.36 ? 3 : ratio <= 0.68 ? 2 : 1;
  } else {
    boss.phase = ratio <= 0.5 ? 2 : 1;
  }
  if (boss.phase > prevPhase) {
    ctx.onBossSfx('horn');
    ctx.onShake(0.65);
    if (boss.id === 'director_volkov' && boss.phase === 3) {
      boss.blackoutActive = true;
      boss.blackoutLightTimer = 1.6;
      ctx.onBossSfx('blackout');
      ctx.onFloatingText(boss.x, boss.z, 'BLACKOUT — DEFLECT TO FLARE', '#fbbf24');
    } else {
      ctx.onFloatingText(boss.x, boss.z, `PHASE ${boss.phase}`, '#f59e0b');
    }
  }

  if (boss.staggerTimer > 0) {
    boss.staggerTimer -= dt;
    boss.x += boss.vx * dt;
    boss.z += boss.vz * dt;
    boss.vx *= Math.exp(-7 * dt);
    boss.vz *= Math.exp(-7 * dt);
    keepBossInArena(boss, room, ctx.obstacles);
    return;
  }

  const target = getTargetPlayer(boss, ctx.players);
  if (!target) return;

  switch (boss.id) {
    case 'relay_walker':
      updateRelayWalker(boss, target, ctx);
      break;
    case 'mimic_host':
      updateMimicHost(boss, target, ctx);
      break;
    case 'gatekeeper_twins':
      updateGatekeeperTwins(boss, target, ctx);
      break;
    case 'cryo_leviathan':
      updateCryoLeviathan(boss, target, ctx);
      break;
    case 'director_volkov':
      updateDirectorVolkov(boss, target, ctx);
      break;
  }

  // Update clones (Volkov Phase 2/3)
  for (let i = boss.clones.length - 1; i >= 0; i--) {
    const clone = boss.clones[i];
    if (clone.telegraphTimer > 0) {
      clone.telegraphTimer -= dt;
      if (clone.telegraphTimer <= 0) {
        clone.attackTimer = 0.22;
        ctx.onBossSfx('slash');
      }
    } else if (clone.attackTimer > 0) {
      clone.attackTimer -= dt;
      clone.x += Math.cos(clone.angle) * 20 * dt;
      clone.z += Math.sin(clone.angle) * 20 * dt;
      // Keep doppelgängers clamped safely inside the arena room!
      const chw = room.width * 0.5 - 0.8;
      const chd = room.depth * 0.5 - 0.8;
      clone.x = clamp(clone.x, room.centerX - chw, room.centerX + chw);
      clone.z = clamp(clone.z, room.centerZ - chd, room.centerZ + chd);
      if (!clone.hasHit) {
        for (const p of ctx.players) {
          if (p.downed) continue;
          if (Math.hypot(p.x - clone.x, p.z - clone.z) < 1.15) {
            clone.hasHit = true;
            ctx.onPlayerMeleeHit(p, 17, clone.x, clone.z);
          }
        }
      }
    } else {
      clone.life -= dt;
    }
    if (clone.life <= 0) {
      boss.clones.splice(i, 1);
    }
  }

  // Update collapsing edge tiles (Sector 4 Cryo-Shaft Leviathan)
  for (const tile of boss.fallingTiles) {
    if (tile.state === 'warning') {
      tile.timer -= dt;
      if (tile.timer <= 0) {
        tile.state = 'falling';
        tile.timer = 0.55;
      }
    } else if (tile.state === 'falling') {
      tile.timer -= dt;
      tile.yOffset -= 18 * dt;
      if (tile.timer <= 0) {
        tile.state = 'gone';
        tile.timer = 5.5;
      }
    } else if (tile.state === 'gone') {
      tile.timer -= dt;
      if (tile.timer <= 0) {
        tile.state = 'rising';
        tile.timer = 0.65;
      }
    } else if (tile.state === 'rising') {
      tile.timer -= dt;
      tile.yOffset = Math.min(0, tile.yOffset + 16 * dt);
      if (tile.timer <= 0) {
        tile.yOffset = 0;
        tile.state = 'solid';
      }
    }
  }

  keepBossInArena(boss, room, ctx.obstacles);
}

/** BOSS 1 — Helipad Relay-Walker (Easy: teaches sightlines, dash i-frames & deflect) */
function updateRelayWalker(boss: BossEntity, target: PlayerEntity, ctx: BossAIContext): void {
  const { dt } = ctx;
  const dx = target.x - boss.x;
  const dz = target.z - boss.z;
  const dist = Math.hypot(dx, dz) || 1;
  const ang = Math.atan2(dz, dx);

  if (boss.state === 'idle' || boss.state === 'recover') {
    boss.facing = lerpAngle(boss.facing, ang, 1 - Math.exp(-3.5 * dt));
    boss.stateTimer -= dt;
    if (dist > 7.5) {
      boss.x += (dx / dist) * 2.1 * dt;
      boss.z += (dz / dist) * 2.1 * dt;
    }
    if (boss.stateTimer <= 0) {
      boss.patternIndex = (boss.patternIndex + 1) % 3;
      boss.state = 'telegraph';
      boss.telegraphAngle = ang;
      boss.telegraphTargetX = target.x;
      boss.telegraphTargetZ = target.z;
      boss.telegraphDuration = boss.patternIndex === 1 ? 0.68 : 0.56;
      boss.stateTimer = boss.telegraphDuration;
      ctx.onBossSfx('heavy');
    }
  } else if (boss.state === 'telegraph') {
    boss.facing = lerpAngle(boss.facing, ang, 1 - Math.exp(-2.8 * dt));
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'attack';
      if (boss.patternIndex === 0) {
        boss.shotsRemaining = boss.phase === 2 ? 5 : 3;
        boss.attackSubTimer = 0;
        boss.stateTimer = 1.6;
      } else if (boss.patternIndex === 1) {
        // Telegraphed mortar circles around player!
        const rings = boss.phase === 2 ? 3 : 2;
        for (let i = 0; i < rings; i++) {
          const offset = i === 0 ? 0 : 2.8;
          const a = ang + (i === 1 ? 0.8 : -0.8);
          ctx.spawnHazard({
            x: clamp(target.x + Math.cos(a) * offset, ctx.room.centerX - 10, ctx.room.centerX + 10),
            z: clamp(target.z + Math.sin(a) * offset, ctx.room.centerZ - 7, ctx.room.centerZ + 7),
            radius: 2.5,
            duration: 1.05 + i * 0.2,
            damage: 20,
            kind: 'mortar',
          });
        }
        ctx.onBossSfx('mortar');
        boss.stateTimer = 0.8;
      } else {
        // Sweeping burst arc — prime Resonance Vane showcase!
        const base = boss.telegraphAngle;
        const count = boss.phase === 2 ? 7 : 5;
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) * 0.5) * 0.22;
          const a = base + spread;
          ctx.spawnProjectile({
            x: boss.x + Math.cos(a) * 1.5,
            z: boss.z + Math.sin(a) * 1.5,
            vx: Math.cos(a) * 9.8,
            vz: Math.sin(a) * 9.8,
            kind: 'bullet',
            damage: 14,
            owner: 'boss',
            sourceEnemyId: boss.id,
            color: 0xf97316,
          });
        }
        ctx.onBossSfx('heavy');
        boss.stateTimer = 0.65;
        // Phase 2 upgrade: Relay-Walker also drops a blizzard smoke mortar cover burst!
        if (boss.phase === 2) {
          ctx.spawnHazard({
            x: boss.x + Math.cos(boss.telegraphAngle + 0.5) * 4.5,
            z: boss.z + Math.sin(boss.telegraphAngle + 0.5) * 4.5,
            radius: 3.1,
            duration: 1.25,
            damage: 16,
            kind: 'cryo',
          });
        }
      }
    }
  } else if (boss.state === 'attack') {
    boss.stateTimer -= dt;
    if (boss.patternIndex === 0 && boss.shotsRemaining > 0) {
      boss.attackSubTimer -= dt;
      if (boss.attackSubTimer <= 0) {
        boss.shotsRemaining--;
        boss.attackSubTimer = 0.28;
        const a = Math.atan2(target.z - boss.z, target.x - boss.x);
        boss.facing = a;
        ctx.spawnProjectile({
          x: boss.x + Math.cos(a) * 1.5,
          z: boss.z + Math.sin(a) * 1.5,
          vx: Math.cos(a) * 10.6,
          vz: Math.sin(a) * 10.6,
          kind: 'heavy',
          damage: 16,
          owner: 'boss',
          sourceEnemyId: boss.id,
          radius: 0.24,
          color: 0xfb923c,
        });
        ctx.onBossSfx('heavy');
      }
    }
    if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = boss.phase === 2 ? 1.0 : 1.35;
    }
  }
}

/** BOSS 2 — Conservatory Mimic-Host (lunger + bouncing spore darts; deflect interrupts regen!) */
function updateMimicHost(boss: BossEntity, target: PlayerEntity, ctx: BossAIContext): void {
  const { dt } = ctx;
  const dx = target.x - boss.x;
  const dz = target.z - boss.z;
  const dist = Math.hypot(dx, dz) || 1;
  const ang = Math.atan2(dz, dx);

  if (boss.state === 'regen') {
    // Slowly regenerates HP while spitting deflectable spore darts! Reflecting interrupts regen!
    boss.hp = Math.min(boss.maxHp, boss.hp + 14 * dt);
    boss.facing += 2.2 * dt;
    boss.stateTimer -= dt;
    boss.attackSubTimer -= dt;
    if (boss.attackSubTimer <= 0) {
      boss.attackSubTimer = 0.62;
      ctx.spawnProjectile({
        x: boss.x + Math.cos(ang) * 1.25,
        z: boss.z + Math.sin(ang) * 1.25,
        vx: Math.cos(ang) * 10.5,
        vz: Math.sin(ang) * 10.5,
        kind: 'spore',
        damage: 16,
        owner: 'boss',
        sourceEnemyId: boss.id,
        bouncesLeft: 2,
        color: 0xfb7185,
      });
      ctx.onBossSfx('heavy');
    }
    if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = 0.9;
    }
    return;
  }

  if (boss.state === 'idle' || boss.state === 'recover') {
    boss.facing = lerpAngle(boss.facing, ang, 1 - Math.exp(-5 * dt));
    boss.x += (dx / dist) * 2.8 * dt;
    boss.z += (dz / dist) * 2.8 * dt;
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.patternIndex = (boss.patternIndex + 1) % (boss.phase === 2 ? 4 : 3);
      if (boss.patternIndex === 3) {
        boss.state = 'regen';
        boss.stateTimer = 4.2;
        boss.attackSubTimer = 0.3;
        ctx.onFloatingText(boss.x, boss.z, 'REGEN — DEFLECT DART!', '#34d399');
        // Phase 2 evolution: Mimic-Host sprouts spore parasite adds during regen!
        ctx.spawnParasite(boss.x - 2.6, boss.z + 1.5);
        ctx.spawnParasite(boss.x + 2.6, boss.z + 1.5);
        ctx.onBossSfx('horn');
      } else {
        boss.state = 'telegraph';
        boss.telegraphDuration = 0.52;
        boss.stateTimer = boss.telegraphDuration;
        boss.telegraphAngle = ang;
      }
    }
  } else if (boss.state === 'telegraph') {
    boss.facing = lerpAngle(boss.facing, ang, 1 - Math.exp(-3.5 * dt));
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'attack';
      if (boss.patternIndex === 0) {
        // Aggressive lunge across conservatory
        boss.telegraphAngle = ang;
        boss.vx = Math.cos(ang) * 16.5;
        boss.vz = Math.sin(ang) * 16.5;
        boss.stateTimer = 0.42;
        ctx.onBossSfx('slash');
      } else {
        // Radial bouncing spore dart volley
        const n = boss.phase === 2 ? 6 : 4;
        for (let i = 0; i < n; i++) {
          const a = ang + (i - (n - 1) * 0.5) * 0.36;
          ctx.spawnProjectile({
            x: boss.x + Math.cos(a) * 1.25,
            z: boss.z + Math.sin(a) * 1.25,
            vx: Math.cos(a) * 10.2,
            vz: Math.sin(a) * 10.2,
            kind: 'spore',
            damage: 15,
            owner: 'boss',
            sourceEnemyId: boss.id,
            bouncesLeft: 2,
            radius: 0.24,
            color: 0xfb7185,
          });
        }
        ctx.onBossSfx('heavy');
        boss.stateTimer = 0.5;
      }
    }
  } else if (boss.state === 'attack') {
    boss.stateTimer -= dt;
    if (boss.patternIndex === 0) {
      boss.x += boss.vx * dt;
      boss.z += boss.vz * dt;
      boss.vx *= Math.exp(-2.8 * dt);
      boss.vz *= Math.exp(-2.8 * dt);
      for (const p of ctx.players) {
        if (p.downed || p.hp <= 0) continue;
        if (Math.hypot(p.x - boss.x, p.z - boss.z) < boss.radius + 0.72) {
          ctx.onPlayerMeleeHit(p, 20, boss.x, boss.z);
          boss.stateTimer = 0;
          break;
        }
      }
    }
    if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = boss.phase === 2 ? 0.85 : 1.15;
    }
  }
}

/** BOSS 3 — Dam Gatekeeper Twins (Heavy Shield Bruiser + Elevated Rail-Sniper) */
function updateGatekeeperTwins(boss: BossEntity, target: PlayerEntity, ctx: BossAIContext): void {
  const { dt } = ctx;
  const dx = target.x - boss.x;
  const dz = target.z - boss.z;
  const dist = Math.hypot(dx, dz) || 1;
  const ang = Math.atan2(dz, dx);

  // Update Elevated Rail-Sniper Partner
  const sniper = boss.partner;
  if (sniper && sniper.hp > 0) {
    sniper.flashTimer = Math.max(0, sniper.flashTimer - dt);
    const sAng = Math.atan2(target.z - sniper.z, target.x - sniper.x);
    if (sniper.state === 'aim') {
      sniper.facing = lerpAngle(sniper.facing, sAng, 1 - Math.exp(-4.5 * dt));
      sniper.timer -= dt;
      if (sniper.timer <= 0) {
        sniper.state = 'telegraph';
        sniper.telegraphDuration = 0.82;
        sniper.timer = sniper.telegraphDuration;
        sniper.telegraphAngle = sAng;
      }
    } else if (sniper.state === 'telegraph') {
      if (sniper.timer > 0.25) {
        sniper.telegraphAngle = lerpAngle(sniper.telegraphAngle, sAng, 1 - Math.exp(-3.6 * dt));
        sniper.facing = sniper.telegraphAngle;
      }
      sniper.timer -= dt;
      if (sniper.timer <= 0) {
        ctx.spawnProjectile({
          x: sniper.x + Math.cos(sniper.telegraphAngle) * 0.9,
          z: sniper.z + Math.sin(sniper.telegraphAngle) * 0.9,
          vx: Math.cos(sniper.telegraphAngle) * 23,
          vz: Math.sin(sniper.telegraphAngle) * 23,
          kind: 'rail',
          damage: 24,
          owner: 'boss',
          sourceEnemyId: sniper.id,
          radius: 0.22,
          color: 0xffb347,
        });
        ctx.onBossSfx('rail');
        sniper.state = 'recover';
        sniper.timer = boss.phase === 2 ? 1.85 : 2.55;
      }
    } else if (sniper.state === 'recover' || sniper.state === 'stagger') {
      sniper.timer -= dt;
      if (sniper.timer <= 0) {
        // Relocate between left & right high perches!
        sniper.padIndex = 1 - sniper.padIndex;
        sniper.x = ctx.room.centerX + (sniper.padIndex === 0 ? -9.8 : 9.8);
        sniper.z = ctx.room.centerZ - 6.4;
        sniper.state = 'aim';
        sniper.timer = 1.65;
      }
    }
  }

  // Heavy Shield Bruiser AI (front armor resists bullets, weak to rear flank OR reflected rail-shot!)
  boss.vulnerableMultiplier = boss.shieldBrokenTimer > 0 ? 1.75 : 1.0;

  if (boss.state === 'idle' || boss.state === 'recover') {
    boss.facing = lerpAngle(boss.facing, ang, 1 - Math.exp(-2.8 * dt));
    boss.x += (dx / dist) * (boss.phase === 2 ? 2.8 : 2.2) * dt;
    boss.z += (dz / dist) * (boss.phase === 2 ? 2.8 : 2.2) * dt;
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'telegraph';
      boss.patternIndex = (boss.patternIndex + 1) % 2;
      boss.telegraphDuration = 0.58;
      boss.stateTimer = boss.telegraphDuration;
      boss.telegraphAngle = ang;
    }
  } else if (boss.state === 'telegraph') {
    boss.facing = lerpAngle(boss.facing, ang, 1 - Math.exp(-2.0 * dt));
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'attack';
      if (boss.patternIndex === 0) {
        // Heavy shield slam shockwave
        ctx.spawnHazard({
          x: boss.x + Math.cos(boss.facing) * 1.4,
          z: boss.z + Math.sin(boss.facing) * 1.4,
          radius: 3.4,
          duration: 0.45,
          damage: 22,
          kind: 'slam',
        });
        ctx.onShake(0.45);
        ctx.onBossSfx('mortar');
        boss.stateTimer = 0.5;
      } else {
        // Twin heavy barrage
        for (const spread of [-0.28, 0, 0.28]) {
          const a = boss.telegraphAngle + spread;
          ctx.spawnProjectile({
            x: boss.x + Math.cos(a) * 1.35,
            z: boss.z + Math.sin(a) * 1.35,
            vx: Math.cos(a) * 11.2,
            vz: Math.sin(a) * 11.2,
            kind: 'heavy',
            damage: 18,
            owner: 'boss',
            sourceEnemyId: boss.id,
            radius: 0.26,
            color: 0xe2725b,
          });
        }
        ctx.onBossSfx('heavy');
        boss.stateTimer = 0.55;
        // Phase 2 synchronized cross-beam assist from Elevated Sniper!
        if (boss.phase === 2 && sniper && sniper.hp > 0) {
          const sa = Math.atan2(target.z - sniper.z, target.x - sniper.x);
          ctx.spawnProjectile({
            x: sniper.x + Math.cos(sa) * 0.9,
            z: sniper.z + Math.sin(sa) * 0.9,
            vx: Math.cos(sa) * 20,
            vz: Math.sin(sa) * 20,
            kind: 'rail',
            damage: 20,
            owner: 'boss',
            sourceEnemyId: sniper.id,
            radius: 0.2,
            color: 0xfde047,
          });
        }
      }
    }
  } else if (boss.state === 'attack') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = boss.phase === 2 ? 0.9 : 1.25;
    }
  }
}

/** BOSS 4 — Cryo-Shaft Leviathan (circular diorama pit, sweeping thermal arcs, collapsing edge tiles, parasite drones) */
function updateCryoLeviathan(boss: BossEntity, target: PlayerEntity, ctx: BossAIContext): void {
  const { dt } = ctx;
  const ang = Math.atan2(target.z - boss.z, target.x - boss.x);
  boss.facing = lerpAngle(boss.facing, ang, 1 - Math.exp(-3.2 * dt));

  // Slowly hover near pit center
  boss.x += (ctx.room.centerX - boss.x) * dt * 1.2;
  boss.z += (ctx.room.centerZ - boss.z) * dt * 1.2;

  if (boss.state === 'idle' || boss.state === 'recover') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.patternIndex = (boss.patternIndex + 1) % 3;
      boss.state = 'telegraph';
      boss.telegraphDuration = 0.62;
      boss.stateTimer = boss.telegraphDuration;
      boss.telegraphAngle = ang;
      if (boss.patternIndex === 1) {
        // Trigger 2-3 DISTINCT telegraphed collapsing edge tiles (no duplicate selection!)
        const pool = [...boss.fallingTiles.filter((t) => t.state === 'solid')];
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = pool[i];
          pool[i] = pool[j];
          pool[j] = tmp;
        }
        const count = Math.min(pool.length, boss.phase === 2 ? 3 : 2);
        for (let i = 0; i < count; i++) {
          pool[i].state = 'warning';
          pool[i].timer = 1.15;
        }
        ctx.onBossSfx('mortar');
      }
    }
  } else if (boss.state === 'telegraph') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'attack';
      if (boss.patternIndex === 0) {
        // Rotating dual thermal sweeping arcs
        boss.attackSubTimer = 0;
        boss.shotsRemaining = boss.phase === 2 ? 10 : 7;
        boss.stateTimer = 2.6;
        ctx.onBossSfx('horn');
      } else if (boss.patternIndex === 1) {
        // Radial cryo rings
        for (let i = 0; i < 3; i++) {
          const a = ang + (i - 1) * 1.05;
          ctx.spawnHazard({
            x: ctx.room.centerX + Math.cos(a) * 5.8,
            z: ctx.room.centerZ + Math.sin(a) * 5.8,
            radius: 2.9,
            duration: 0.95,
            damage: 20,
            kind: 'cryo',
          });
        }
        boss.stateTimer = 0.9;
      } else {
        // Summon surging parasite drones!
        const n = boss.phase === 2 ? 3 : 2;
        for (let i = 0; i < n; i++) {
          const a = ang + (i - (n - 1) * 0.5) * 1.2 + Math.PI;
          ctx.spawnParasite(boss.x + Math.cos(a) * 3.4, boss.z + Math.sin(a) * 3.4);
        }
        ctx.onBossSfx('heavy');
        boss.stateTimer = 0.7;
      }
    }
  } else if (boss.state === 'attack') {
    boss.stateTimer -= dt;
    if (boss.patternIndex === 0 && boss.shotsRemaining > 0) {
      boss.attackSubTimer -= dt;
      if (boss.attackSubTimer <= 0) {
        boss.shotsRemaining--;
        boss.attackSubTimer = 0.24;
        boss.telegraphAngle += 0.34;
        for (const offset of [0, Math.PI]) {
          const a = boss.telegraphAngle + offset;
          ctx.spawnProjectile({
            x: boss.x + Math.cos(a) * 2.1,
            z: boss.z + Math.sin(a) * 2.1,
            vx: Math.cos(a) * 10.2,
            vz: Math.sin(a) * 10.2,
            kind: 'wave',
            damage: 16,
            owner: 'boss',
            sourceEnemyId: boss.id,
            radius: 0.32,
            color: 0xf59e0b,
          });
        }
        ctx.onBossSfx('heavy');
      }
    }
    if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = boss.phase === 2 ? 0.8 : 1.15;
    }
  }
}

/** BOSS 5 — Director Volkov / THE FIRST BROADCAST (Multi-phase finale with blackout flare!) */
function updateDirectorVolkov(boss: BossEntity, target: PlayerEntity, ctx: BossAIContext): void {
  const { dt } = ctx;
  const dx = target.x - boss.x;
  const dz = target.z - boss.z;
  const dist = Math.hypot(dx, dz) || 1;
  const ang = Math.atan2(dz, dx);

  // During Phase 3 blackout, reflected shot flares reveal weak point for massive damage!
  if (boss.phase === 3) {
    boss.blackoutActive = true;
    boss.vulnerableMultiplier = boss.blackoutLightTimer > 0 ? 1.8 : 0.7;
  } else {
    boss.blackoutActive = false;
    boss.vulnerableMultiplier = 1.0;
  }

  if (boss.state === 'idle' || boss.state === 'recover') {
    boss.facing = lerpAngle(boss.facing, ang, 1 - Math.exp(-6 * dt));
    // Elegant lateral reposition
    const strafeX = -dz / dist;
    const strafeZ = dx / dist;
    boss.x += strafeX * 2.8 * Math.sin(boss.stateTimer * 2.2) * dt;
    boss.z += strafeZ * 2.8 * Math.sin(boss.stateTimer * 2.2) * dt;
    if (dist > 8.5) {
      boss.x += (dx / dist) * 2.5 * dt;
      boss.z += (dz / dist) * 2.5 * dt;
    }
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.patternIndex = (boss.patternIndex + 1) % (boss.phase === 1 ? 3 : 4);
      boss.state = 'telegraph';
      boss.telegraphDuration = boss.phase === 3 ? 0.56 : 0.62;
      boss.stateTimer = boss.telegraphDuration;
      boss.telegraphAngle = ang;

      // Toggle shifting modular monolith pillars periodically
      if (boss.patternIndex === 2 && boss.dynamicPillars.length > 0) {
        for (const p of boss.dynamicPillars) {
          p.targetY = (p.targetY ?? 0) < -0.5 ? 0 : -2.35;
        }
        ctx.onShake(0.35);
      }
    }
  } else if (boss.state === 'telegraph') {
    if (boss.stateTimer > boss.telegraphDuration * 0.3) {
      boss.telegraphAngle = lerpAngle(boss.telegraphAngle, ang, 1 - Math.exp(-4 * dt));
      boss.facing = boss.telegraphAngle;
    }
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'attack';
      if (boss.patternIndex === 0) {
        // Exosuit rifle volley burst (perfect deflect showcase!)
        boss.shotsRemaining = boss.phase >= 2 ? 5 : 3;
        boss.attackSubTimer = 0;
        boss.stateTimer = 1.65;
      } else if (boss.patternIndex === 1) {
        // High-velocity broadcast rail-shot (flares the arena when reflected in Phase 3!)
        ctx.spawnProjectile({
          x: boss.x + Math.cos(boss.telegraphAngle) * 1.1,
          z: boss.z + Math.sin(boss.telegraphAngle) * 1.1,
          vx: Math.cos(boss.telegraphAngle) * 21.5,
          vz: Math.sin(boss.telegraphAngle) * 21.5,
          kind: 'rail',
          damage: 25,
          owner: 'boss',
          sourceEnemyId: boss.id,
          radius: 0.24,
          color: 0xf43f5e,
        });
        ctx.onBossSfx('rail');
        boss.stateTimer = 0.6;
      } else if (boss.patternIndex === 2) {
        // Radial spread wave
        const count = boss.phase === 3 ? 9 : 7;
        for (let i = 0; i < count; i++) {
          const a = boss.telegraphAngle + (i - (count - 1) * 0.5) * 0.24;
          ctx.spawnProjectile({
            x: boss.x + Math.cos(a) * 1.2,
            z: boss.z + Math.sin(a) * 1.2,
            vx: Math.cos(a) * 11.4,
            vz: Math.sin(a) * 11.4,
            kind: 'heavy',
            damage: 16,
            owner: 'boss',
            sourceEnemyId: boss.id,
            radius: 0.24,
            color: 0xfbbf24,
          });
        }
        ctx.onBossSfx('heavy');
        boss.stateTimer = 0.7;
      } else {
        // Echoing doppelgänger lane strikes!
        const cloneCount = boss.phase === 3 ? 3 : 2;
        for (let i = 0; i < cloneCount; i++) {
          const laneAngle = ang + (i - (cloneCount - 1) * 0.5) * 0.75;
          const distSpawn = 7.2;
          const cx = clamp(target.x - Math.cos(laneAngle) * distSpawn, ctx.room.centerX - 11, ctx.room.centerX + 11);
          const cz = clamp(target.z - Math.sin(laneAngle) * distSpawn, ctx.room.centerZ - 8, ctx.room.centerZ + 8);
          boss.clones.push({
            id: `clone_${++nextCloneSeq}_${i}`,
            x: cx,
            z: cz,
            angle: Math.atan2(target.z - cz, target.x - cx),
            telegraphTimer: 0.68 + i * 0.14,
            telegraphDuration: 0.68,
            attackTimer: 0,
            life: 0.35,
            hasHit: false,
          });
        }
        ctx.onBossSfx('horn');
        boss.stateTimer = 1.05;
      }
    }
  } else if (boss.state === 'attack') {
    boss.stateTimer -= dt;
    if (boss.patternIndex === 0 && boss.shotsRemaining > 0) {
      boss.attackSubTimer -= dt;
      if (boss.attackSubTimer <= 0) {
        boss.shotsRemaining--;
        boss.attackSubTimer = 0.22;
        const a = Math.atan2(target.z - boss.z, target.x - boss.x);
        boss.facing = a;
        const spread = (boss.shotsRemaining % 2 === 0 ? 1 : -1) * 0.08;
        ctx.spawnProjectile({
          x: boss.x + Math.cos(a) * 1.1,
          z: boss.z + Math.sin(a) * 1.1,
          vx: Math.cos(a + spread) * 13.0,
          vz: Math.sin(a + spread) * 13.0,
          kind: 'bullet',
          damage: 15,
          owner: 'boss',
          sourceEnemyId: boss.id,
          color: 0xf43f5e,
        });
        ctx.onBossSfx('heavy');
      }
    }
    // Safety safeguard against idle dead angles during blackout
    if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = boss.phase === 3 ? 0.72 : 1.05;
    }
  }
  // Ensure angleDiff utility stays utilized cleanly if needed for rear hits
  void angleDiff;
}
