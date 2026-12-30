import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEnemyFromSpawn, updateEnemy } from '../src/ai/EnemyAI';
import { updateKestrelBot } from '../src/ai/KestrelBotAI';
import type { RoomDef } from '../src/core/types';
import type { BotEntity, PlayerEntity } from '../src/gameplay/Entities';

function makeRoom(): RoomDef {
  return {
    index: 0,
    kind: 'staging',
    shape: 'rect',
    centerX: 0,
    centerZ: 0,
    width: 20,
    depth: 16,
    obstacles: [
      {
        id: 'wall_east',
        x: 3.0,
        z: 0,
        w: 1.0,
        d: 6.0,
        h: 2.0,
        kind: 'wall',
        blocksMovement: true,
        blocksProjectiles: true,
      },
    ],
    vents: [],
    barrels: [],
    spawns: [],
    entryPoint: { x: 0, z: 6 },
    exitPoint: { x: 0, z: -6 },
  };
}

function makePlayer(id: number, x: number, z: number): PlayerEntity {
  return {
    id,
    label: `P${id + 1}`,
    x,
    z,
    vx: 0,
    vz: 0,
    aimAngle: 0,
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    bleedStacks: 2,
    bleedTimer: 10,
    dashCharges: 2,
    maxDashCharges: 2,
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
}

describe('EnemyAI Bugfix Regressions', () => {
  it('fires onWallSlam when staggered enemy slams into an obstacle at high speed', () => {
    const room = makeRoom();
    const enemy = createEnemyFromSpawn(
      { id: 'r0_e_0', archetype: 'grunt', x: 2.0, z: 0, facing: 0, roomIndex: 0 },
      0
    );
    enemy.staggerTimer = 0.3;
    enemy.vx = 12;
    enemy.vz = 0;

    let slammed = false;
    updateEnemy(enemy, {
      dt: 0.05,
      sectorIndex: 0,
      players: [makePlayer(0, -4, 0)],
      room,
      obstacles: room.obstacles,
      spawnProjectile: () => {},
      onMeleeHit: () => {},
      onWallSlam: () => {
        slammed = true;
      },
      onTelegraphTick: () => {},
      onFireSfx: () => {},
    });
    assert.equal(slammed, true);
    assert.ok(enemy.wallSlamCooldown > 0);
  });

  it('hits P2 in 2P co-op when parasite collides with P2 even if P1 is farther', () => {
    const room = makeRoom();
    const p1 = makePlayer(0, -5, 0);
    const p2 = makePlayer(1, 0.2, 0);
    const parasite = createEnemyFromSpawn(
      { id: 'par_1', archetype: 'parasite', x: 0.0, z: 0, facing: 0, roomIndex: 0 },
      0
    );
    const hitIds: number[] = [];
    updateEnemy(parasite, {
      dt: 0.016,
      sectorIndex: 0,
      players: [p1, p2],
      room,
      obstacles: [],
      spawnProjectile: () => {},
      onMeleeHit: (pl) => hitIds.push(pl.id),
      onTelegraphTick: () => {},
      onFireSfx: () => {},
    });
    assert.deepEqual(hitIds, [1]);
  });
});

describe('KestrelBotAI Siphon-Relay Cooldown Independence', () => {
  it('triggers siphon pulse independently of intercept stateTimer', () => {
    const p = makePlayer(0, 0, 0);
    const bot: BotEntity = {
      x: 1,
      z: 0,
      vx: 0,
      vz: 0,
      aimAngle: 0,
      hp: 60,
      maxHp: 60,
      state: 'intercept',
      stateTimer: 5.0, // long busy timer from intercept!
      fireCooldown: 0,
      interceptCooldown: 0,
      siphonCooldown: 0,
      disabledTimer: 0,
      targetEnemyId: null,
      calloutProjId: null,
      hoverPhase: 0,
      flashTimer: 0,
    };
    let pulsed = false;
    updateKestrelBot(bot, {
      dt: 0.05,
      behavior: 'siphon',
      player: p,
      enemies: [],
      projectiles: [],
      obstacles: [],
      spawnSuppressionPing: () => {},
      onInterceptProjectile: () => {},
      onSiphonPulse: () => {
        pulsed = true;
      },
    });
    assert.equal(pulsed, true);
    assert.ok((bot.siphonCooldown ?? 0) > 6.0);
  });
});
