import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DAILY_MUTATORS } from '../src/gameplay/DailyChallenge';
import { ENEMY_BESTIARY } from '../src/gameplay/CharacterLore';
import { formatSplitDelta, Persistence, type StorageLike } from '../src/gameplay/Persistence';
import { getPotentialSynergiesForUpgrade } from '../src/gameplay/Upgrades';
import { createEnemyFromSpawn, updateEnemy } from '../src/ai/EnemyAI';
import type { PlayerEntity } from '../src/gameplay/Entities';

function makeMemoryStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => {
      m.set(k, v);
    },
  };
}

function makeDummyPlayer(): PlayerEntity {
  return {
    id: 0,
    label: 'P1',
    x: 0,
    z: 6,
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
    dashDirX: 0,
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
    lastMoveDirX: 0,
    lastMoveDirZ: 1,
    resonanceCharge: 0,
    stealthShieldTimer: 0,
    thermalFootTimer: 0,
  };
}

describe('Wave 7–9 Systems', () => {
  it('previews exact synergy evolutions before picking an upgrade and excludes owned upgrades', () => {
    const evolves = getPotentialSynergiesForUpgrade({ ricochet_link: 1 }, 'overclocked_bevel');
    assert.ok(evolves.some((s) => s.id === 'prism_volley'));

    const alreadyOwned = getPotentialSynergiesForUpgrade(
      { ricochet_link: 1, overclocked_bevel: 1 },
      'overclocked_bevel'
    );
    assert.equal(alreadyOwned.length, 0);

    const none = getPotentialSynergiesForUpgrade({}, 'cryo_clot');
    assert.equal(none.length, 0);
  });

  it('defines 6 unique daily mutators with labels and descriptions', () => {
    assert.equal(DAILY_MUTATORS.length, 6);
    const ids = new Set(DAILY_MUTATORS.map((m) => m.id));
    assert.equal(ids.size, 6);
    for (const m of DAILY_MUTATORS) {
      assert.ok(m.label.length > 0 && m.description.length > 0);
    }
  });

  it('documents all 8 enemy archetypes in the Intel bestiary with unique codes', () => {
    assert.equal(ENEMY_BESTIARY.length, 8);
    assert.equal(new Set(ENEMY_BESTIARY.map((e) => e.code)).size, 8);
    assert.ok(ENEMY_BESTIARY.some((e) => e.name.includes('SHIELD BEACON')));
    assert.ok(ENEMY_BESTIARY.some((e) => e.name.includes('MORTAR TROOPER')));
  });

  it('formats and persists sector split PBs accurately', () => {
    assert.deepEqual(formatSplitDelta(64, undefined), { label: 'NEW PB', tone: 'new' });
    assert.deepEqual(formatSplitDelta(58, 64), { label: '-6s', tone: 'faster' });
    assert.deepEqual(formatSplitDelta(64, 64), { label: 'EVEN', tone: 'faster' });
    assert.deepEqual(formatSplitDelta(70, 64), { label: '+6s', tone: 'slower' });

    const p = new Persistence(makeMemoryStorage());
    assert.equal(p.recordSectorSplit(0, 75).tone, 'new');
    assert.equal(p.recordSectorSplit(0, 68).label, '-7s');
    assert.equal(p.state.bestSectorSplits?.[0], 68);
    assert.equal(p.recordSectorSplit(0, 82).label, '+14s');
    assert.equal(p.state.bestSectorSplits?.[0], 68);
  });

  it('slows enemy internal cooldown timers at 0.52x when chilled inside frost pools', () => {
    const e1 = createEnemyFromSpawn(
      { id: 'chill_a', archetype: 'grunt', x: 0, z: 0, facing: 0, roomIndex: 0 },
      0
    );
    const e2 = createEnemyFromSpawn(
      { id: 'chill_b', archetype: 'grunt', x: 0, z: 0, facing: 0, roomIndex: 0 },
      0
    );
    e1.fireCooldown = 1.0;
    e2.fireCooldown = 1.0;
    e2.chilledTimer = 0.5;
    const room = {
      index: 0,
      kind: 'combat' as const,
      shape: 'rect' as const,
      centerX: 0,
      centerZ: 0,
      width: 18,
      depth: 18,
      bounds: { minX: -9, maxX: 9, minZ: -9, maxZ: 9 },
      obstacles: [],
      vents: [],
      barrels: [],
      spawns: [],
      props: [],
      entryPoint: { x: 0, z: 7 },
      exitPoint: { x: 0, z: -7 },
    };
    const baseCtx = {
      dt: 0.25,
      sectorIndex: 0,
      players: [makeDummyPlayer()],
      room,
      obstacles: [],
      spawnProjectile: () => {},
      onMeleeHit: () => {},
      onTelegraphTick: () => {},
      onFireSfx: () => {},
    };
    updateEnemy(e1, baseCtx);
    updateEnemy(e2, baseCtx);
    assert.ok(e2.fireCooldown > e1.fireCooldown, 'chilled enemy should cool down slower');
    assert.ok(Math.abs(e2.fireCooldown - (1.0 - 0.25 * 0.52)) < 0.001);
  });
});
