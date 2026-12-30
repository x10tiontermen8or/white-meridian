import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSignalSurgeState, stepSignalSurge } from '../src/gameplay/SignalSurge';
import { generateSectorLayout, verifySectorLayout } from '../src/procedural/SectorGenerator';
import { Persistence, type StorageLike } from '../src/gameplay/Persistence';
import { updateEnemy } from '../src/ai/EnemyAI';
import type { EnemyEntity, PlayerEntity } from '../src/gameplay/Entities';

function makeStore(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } };
}

describe('Signal Surge Risk-Reward State Machine', () => {
  it('stays idle in Sectors 1-2 and cycles idle -> warning -> active -> idle in Sectors 3-5', () => {
    const s1 = createSignalSurgeState();
    const r1 = stepSignalSurge(s1, 20, 0);
    assert.equal(s1.phase, 'idle');
    assert.equal(r1.scoreMult, 1.0);

    const s3 = createSignalSurgeState();
    const warn = stepSignalSurge(s3, 14.5, 2);
    assert.equal(warn.enteredWarning, true);
    assert.equal(s3.phase, 'warning');

    const act = stepSignalSurge(s3, 2.0, 2);
    assert.equal(act.enteredActive, true);
    assert.equal(act.perfectWindowBonus, 0.08);
    assert.equal(act.scoreMult, 1.5);

    const end = stepSignalSurge(s3, 4.5, 2);
    assert.equal(end.endedActive, true);
    assert.equal(s3.phase, 'idle');
  });
});

describe('Lead Sweeper Persistence', () => {
  it('defaults to vera and persists switching to kova cleanly', () => {
    const store = makeStore();
    const p1 = new Persistence(store);
    assert.equal(p1.state.leadSweeper, 'vera');
    p1.setLeadSweeper('kova');
    const p2 = new Persistence(store);
    assert.equal(p2.state.leadSweeper, 'kova');
  });
});

describe('Enemy Projectile Wall Clearance', () => {
  it('spawns grunt projectile safely inside room center rather than buried in wall', () => {
    let spawnedX = 0;
    const grunt: EnemyEntity = {
      id: 'g_clear',
      archetype: 'grunt',
      roomIndex: 0,
      x: 1.0,
      z: 0,
      y: 0,
      vx: 0,
      vz: 0,
      radius: 0.44,
      facing: 0,
      hp: 40,
      maxHp: 40,
      shieldHp: 0,
      shieldArc: 0,
      elevated: false,
      alerted: true,
      alertTimer: 0,
      state: 'telegraph',
      stateTimer: 0.01,
      telegraphDuration: 0.48,
      fireCooldown: 0,
      flashTimer: 0,
      staggerTimer: 0,
      patrolA: { x: 0, z: 0 },
      patrolB: { x: 2, z: 0 },
      patrolToB: true,
      telegraphAngle: 0,
      dashDirX: 0,
      dashDirZ: 0,
      wallSlamCooldown: 0,
      paintedTimer: 0,
    };
    const player = { id: 0, x: 5, z: 0, hp: 100, downed: false } as PlayerEntity;
    updateEnemy(grunt, {
      dt: 0.05,
      sectorIndex: 0,
      players: [player],
      room: {
        index: 0, kind: 'combat', shape: 'rect', centerX: 0, centerZ: 0, width: 20, depth: 16,
        obstacles: [], vents: [], barrels: [], spawns: [], entryPoint: { x: 0, z: 5 }, exitPoint: { x: 0, z: -5 },
      },
      obstacles: [{ id: 'thin', x: 1.55, z: 0, w: 0.4, d: 2, h: 2, kind: 'cover', blocksMovement: true, blocksProjectiles: true }],
      spawnProjectile: (opts) => { spawnedX = opts.x; },
      onMeleeHit: () => {},
      onTelegraphTick: () => {},
      onFireSfx: () => {},
    });
    assert.equal(spawnedX, 1.0);
  });
});

describe('SectorGenerator 250-Layout Stress Test', () => {
  it('generates 50 seeds x 5 sectors (250 layouts) with zero overlap or connectivity defects', () => {
    for (let seed = 100; seed < 150; seed++) {
      for (let sector = 0; sector < 5; sector++) {
        const layout = generateSectorLayout(seed * 7919 + 17, sector);
        const issues = verifySectorLayout(layout);
        assert.equal(issues.length, 0, `Seed ${seed} Sector ${sector}: ${JSON.stringify(issues)}`);
      }
    }
  });
});
