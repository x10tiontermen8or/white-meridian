import { generateSectorLayout } from '../src/procedural/SectorGenerator';
import { getSectorTheme } from '../src/procedural/SectorThemes';
import { createEnemyFromSpawn, updateEnemy } from '../src/ai/EnemyAI';
import { createBossEntity, updateBoss } from '../src/ai/BossAI';
import {
  applyBleedHit,
  applyCleanKillSiphon,
  applyPerfectDeflectRecovery,
  applyThermalVentPurge,
  computeBleedDrainPerSec,
  evaluateDeflect,
  resolveCircleVsAABB,
} from '../src/gameplay/Combat';
import type { EnemyEntity, PlayerEntity } from '../src/gameplay/Entities';

interface SimProjectile {
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  owner: 'enemy' | 'boss' | 'player';
  kind: 'bullet' | 'heavy' | 'spore' | 'rail' | 'wave';
  life: number;
}

function makeBotPlayer(x: number, z: number): PlayerEntity {
  return {
    id: 0,
    label: 'BOT',
    x,
    z,
    vx: 0,
    vz: 0,
    aimAngle: 0,
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    bleedStacks: 0,
    bleedTimer: 0,
    dashCharges: 2,
    maxDashCharges: 2,
    dashRechargeTimer: 0,
    dashActiveTimer: 0,
    dashDirX: 1,
    dashDirZ: 0,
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
    activity: 1,
    actionImpulse: 0,
    squash: 1,
    downed: false,
    reviveProgress: 0,
    ventProgress: 0,
    onVentId: null,
    lastMoveDirX: 1,
    lastMoveDirZ: 0,
    resonanceCharge: 0,
    stealthShieldTimer: 0,
    thermalFootTimer: 0,
  };
}

interface SectorBotMetrics {
  sector: number;
  bossId: string;
  roomsCleared: number;
  totalEnemiesKilled: number;
  perfectDeflects: number;
  bleedPurged: number;
  bossPhasesSeen: number;
  bossDefeated: boolean;
  simSeconds: number;
  endHp: number;
  maxHazardsConcurrent: number;
  nanDetected: boolean;
}

function runSectorBot(seed: number, sectorIndex: number): SectorBotMetrics {
  const layout = generateSectorLayout(seed, sectorIndex);
  const theme = getSectorTheme(sectorIndex);
  const player = makeBotPlayer(layout.playerSpawns[0].x, layout.playerSpawns[0].z);

  const dt = 1 / 60;
  let simSeconds = 0;
  let roomsCleared = 0;
  let totalEnemiesKilled = 0;
  let perfectDeflects = 0;
  let bleedPurged = 0;
  let maxHazardsConcurrent = 0;
  let nanDetected = false;

  // 1. Simulate every non-boss combat room clear
  for (const room of layout.rooms) {
    if (room.kind === 'boss') continue;
    player.x = room.centerX;
    player.z = room.centerZ + room.depth * 0.32;
    player.hp = Math.min(player.maxHp, player.hp + 15);
    const enemies: EnemyEntity[] = room.spawns.map((sp) => createEnemyFromSpawn(sp, sectorIndex));
    const projs: SimProjectile[] = [];
    let hazards = 0;
    let roomTimer = 0;

    while (enemies.length > 0 && roomTimer < 45 && player.hp > 0) {
      roomTimer += dt;
      simSeconds += dt;
      const target = enemies[0];
      const dx = target.x - player.x;
      const dz = target.z - player.z;
      const dist = Math.hypot(dx, dz) || 1;
      player.aimAngle = Math.atan2(dz, dx);

      // Orbit/close distance while keeping clear of obstacles
      const moveSpd = dist > 2.2 ? 6.2 : 0;
      player.vx = (dx / dist) * moveSpd;
      player.vz = (dz / dist) * moveSpd;
      player.x += player.vx * dt;
      player.z += player.vz * dt;
      for (const obs of room.obstacles) {
        const res = resolveCircleVsAABB(player.x, player.z, 0.45, obs.x, obs.z, obs.w, obs.d);
        player.x = res.x;
        player.z = res.z;
      }

      // Trigger simulated deflect window on incoming projectiles (~72% skill bot)
      let incoming = false;
      for (const pr of projs) {
        if (pr.owner !== 'player' && Math.hypot(pr.x - player.x, pr.z - player.z) < 2.2) {
          incoming = true;
          break;
        }
      }
      player.guarding = incoming;
      player.perfectWindowTimer = incoming ? 0.16 : 0;

      // Cleave when close
      player.strikeCooldown = Math.max(0, player.strikeCooldown - dt);
      if (dist <= 2.7 && player.strikeCooldown <= 0) {
        player.strikeCooldown = 0.28;
        target.hp -= 28;
      }

      // Bleed drain & vent recovery check
      if (player.bleedStacks > 0) {
        const drain = computeBleedDrainPerSec(player.bleedStacks);
        player.hp -= drain * dt;
        if (room.vents.length > 0 && player.bleedStacks >= 2) {
          bleedPurged += applyThermalVentPurge(player);
        }
      }

      for (const e of enemies) {
        updateEnemy(e, {
          dt,
          sectorIndex,
          room,
          obstacles: room.obstacles,
          allies: enemies,
          players: [player],
          spawnProjectile: (opts) => {
            projs.push({
              x: opts.x,
              z: opts.z,
              vx: opts.vx,
              vz: opts.vz,
              damage: opts.damage,
              owner: 'enemy',
              kind: opts.kind,
              life: 3.0,
            });
          },
          onSpawnHazard: () => {
            hazards++;
            maxHazardsConcurrent = Math.max(maxHazardsConcurrent, hazards);
          },
          onFireSfx: () => {},
          onTelegraphTick: () => {},
          onMeleeHit: (pl, dmg) => {
            applyBleedHit(pl, dmg * 0.45);
          },
        });
      }

      for (let i = projs.length - 1; i >= 0; i--) {
        const pr = projs[i];
        pr.life -= dt;
        pr.x += pr.vx * dt;
        pr.z += pr.vz * dt;
        if (!Number.isFinite(pr.x) || !Number.isFinite(pr.z)) nanDetected = true;
        if (pr.life <= 0) {
          projs.splice(i, 1);
          continue;
        }
        if (pr.owner === 'enemy' && Math.hypot(pr.x - player.x, pr.z - player.z) < 0.85) {
          const def = evaluateDeflect(
            player.aimAngle,
            1.35,
            player.perfectWindowTimer > 0,
            pr,
            { x: player.x, z: player.z },
            null,
            1.0
          );
          if (def.outcome === 'perfect') {
            perfectDeflects++;
            bleedPurged += applyPerfectDeflectRecovery(player);
            pr.owner = 'player';
            pr.vx = def.reflectVx;
            pr.vz = def.reflectVz;
            pr.damage *= def.damageMultiplier;
          } else {
            applyBleedHit(player, pr.damage * 0.35);
            projs.splice(i, 1);
          }
        } else if (pr.owner === 'player') {
          const hit = enemies.find((e) => Math.hypot(e.x - pr.x, e.z - pr.z) < 0.9);
          if (hit) {
            hit.hp -= pr.damage;
            projs.splice(i, 1);
          }
        }
      }

      for (let i = enemies.length - 1; i >= 0; i--) {
        if (enemies[i].hp <= 0) {
          bleedPurged += applyCleanKillSiphon(player, false);
          enemies.splice(i, 1);
          totalEnemiesKilled++;
        }
      }
    }
    if (enemies.length === 0) roomsCleared++;
  }

  // 2. Simulate Sector Boss encounter across phase transitions!
  const bossRoom = layout.rooms[layout.bossArenaIndex];
  const boss = createBossEntity(theme.bossId, bossRoom.centerX, bossRoom.centerZ - 1.5, bossRoom);
  boss.active = true;
  player.x = bossRoom.centerX;
  player.z = bossRoom.centerZ + 6.2;
  player.hp = player.maxHp;
  player.bleedStacks = 0;

  const bossProjs: SimProjectile[] = [];
  const phasesSeen = new Set<number>([1]);
  let bossTimer = 0;
  let bossHazards = 0;

  while (!boss.defeated && bossTimer < 55 && player.hp > 0) {
    bossTimer += dt;
    simSeconds += dt;
    const dx = boss.x - player.x;
    const dz = boss.z - player.z;
    const dist = Math.hypot(dx, dz) || 1;
    player.aimAngle = Math.atan2(dz, dx);

    const orbit = bossTimer * 0.8;
    player.x = bossRoom.centerX + Math.cos(orbit) * Math.min(6.0, dist);
    player.z = bossRoom.centerZ + Math.sin(orbit) * Math.min(6.0, dist);

    // Simulated periodic strikes + deflects
    player.strikeCooldown = Math.max(0, player.strikeCooldown - dt);
    if (player.strikeCooldown <= 0) {
      player.strikeCooldown = 0.42;
      boss.hp -= 24 * boss.vulnerableMultiplier;
      if (boss.hp <= 0) boss.defeated = true;
    }

    updateBoss(boss, {
      dt,
      room: bossRoom,
      players: [player],
      obstacles: bossRoom.obstacles,
      spawnProjectile: (opts) => {
        bossProjs.push({
          x: opts.x,
          z: opts.z,
          vx: opts.vx,
          vz: opts.vz,
          damage: opts.damage,
          owner: 'boss',
          kind: opts.kind,
          life: 3.5,
        });
      },
      spawnHazard: () => {
        bossHazards++;
        maxHazardsConcurrent = Math.max(maxHazardsConcurrent, bossHazards);
      },
      spawnParasite: () => {},
      onBossSfx: () => {},
      onShake: () => {},
      onPlayerMeleeHit: (pl, dmg) => {
        applyBleedHit(pl, dmg * 0.35);
      },
      onFloatingText: () => {},
    });
    phasesSeen.add(boss.phase);

    if (!Number.isFinite(boss.x) || !Number.isFinite(boss.z) || !Number.isFinite(boss.hp)) {
      nanDetected = true;
    }

    for (let i = bossProjs.length - 1; i >= 0; i--) {
      const pr = bossProjs[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.z += pr.vz * dt;
      if (!Number.isFinite(pr.x) || !Number.isFinite(pr.z)) nanDetected = true;
      if (pr.life <= 0) {
        bossProjs.splice(i, 1);
        continue;
      }
      if (pr.owner === 'boss' && Math.hypot(pr.x - player.x, pr.z - player.z) < 1.1) {
        perfectDeflects++;
        bleedPurged += applyPerfectDeflectRecovery(player);
        boss.hp -= pr.damage * 2.2;
        if (boss.hp <= 0) boss.defeated = true;
        bossProjs.splice(i, 1);
      }
    }
  }

  return {
    sector: sectorIndex + 1,
    bossId: theme.bossId,
    roomsCleared,
    totalEnemiesKilled,
    perfectDeflects,
    bleedPurged: Math.round(bleedPurged * 10) / 10,
    bossPhasesSeen: phasesSeen.size,
    bossDefeated: boss.defeated,
    simSeconds: Math.round(simSeconds * 10) / 10,
    endHp: Math.round(player.hp * 10) / 10,
    maxHazardsConcurrent,
    nanDetected,
  };
}

const seed = 42077;
const results = [0, 1, 2, 3, 4].map((idx) => runSectorBot(seed, idx));
const allPassed = results.every(
  (r) => !r.nanDetected && r.roomsCleared >= 2 && r.bossDefeated && r.bossPhasesSeen >= 2
);

console.log(JSON.stringify({ seed, allPassed, sectors: results }, null, 2));
if (!allPassed) {
  process.exit(1);
}
