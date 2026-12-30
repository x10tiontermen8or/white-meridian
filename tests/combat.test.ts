import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBleedHit,
  applyCleanKillSiphon,
  applyPerfectDeflectRecovery,
  applyThermalVentPurge,
  computeBleedDrainPerSec,
  computeTargetTimeScale,
  evaluateDeflect,
  hasLineOfSight,
  isBackstab,
  resolveCircleVsAABB,
  stepWorldTimeScale,
} from '../src/gameplay/Combat';
import { WORLD_CONSTANTS } from '../src/core/types';

describe('Kinematic Static Time Scaling', () => {
  it('idles at 0.05x creep and ramps smoothly to 1.0x', () => {
    assert.equal(computeTargetTimeScale([0]), WORLD_CONSTANTS.TIME_MIN);
    assert.equal(computeTargetTimeScale([1]), WORLD_CONSTANTS.TIME_MAX);
    const mid = stepWorldTimeScale(0.05, 1.0, 0.05);
    assert.ok(mid > 0.45 && mid < 1.0);
    const easeDown = stepWorldTimeScale(1.0, 0.05, 0.1);
    assert.ok(easeDown < 0.7 && easeDown > 0.2);
  });

  it('uses max player activity in 2P co-op so neither player locks the other', () => {
    const t = computeTargetTimeScale([0, 1]);
    assert.equal(t, 1.0);
    const t2 = computeTargetTimeScale([0.9, 0.0]);
    assert.ok(t2 >= 0.9);
  });
});

describe('Resonance Vane Deflect Math', () => {
  it('reflects projectile at 2x speed and 2.5x damage on Perfect Deflect', () => {
    const res = evaluateDeflect(
      0, // aiming +X
      2.2,
      true,
      { x: 1, z: 0, vx: -10, vz: 0, kind: 'bullet' },
      { x: 0, z: 0 },
      { x: 10, z: 0 }
    );
    assert.equal(res.outcome, 'perfect');
    assert.ok(Math.abs(Math.hypot(res.reflectVx, res.reflectVz) - 22) < 0.5);
    assert.ok(res.reflectVx > 20);
    assert.equal(res.damageMultiplier, 2.5);
  });

  it('misses projectiles hitting from behind the shield arc', () => {
    const res = evaluateDeflect(
      0, // facing +X
      2.0,
      true,
      { x: -1, z: 0, vx: 10, vz: 0, kind: 'bullet' }, // coming from -X rear
      { x: 0, z: 0 }
    );
    assert.equal(res.outcome, 'miss');
  });

  it('detects backstabs cleanly', () => {
    assert.equal(isBackstab(-2, 0, 0, 0, 0), true); // attacker behind enemy facing +X
    assert.equal(isBackstab(2, 0, 0, 0, 0), false); // attacker in front
  });
});

describe('Thermal-Static Bleed & Recovery', () => {
  it('caps bleed stacks at 3 and scales drain rate properly', () => {
    const p = { hp: 100, maxHp: 100, bleedStacks: 0, bleedTimer: 0, stamina: 50, maxStamina: 100 };
    applyBleedHit(p, 10, 1);
    applyBleedHit(p, 10, 1);
    applyBleedHit(p, 10, 2);
    assert.equal(p.bleedStacks, 3);
    assert.equal(computeBleedDrainPerSec(3), 4.0);

    // Perfect deflect purges completely and heals +10
    const purged = applyPerfectDeflectRecovery(p, 0);
    assert.equal(purged, 3);
    assert.equal(p.bleedStacks, 0);
    assert.equal(p.hp, 80);
  });

  it('siphons HP on clean kill and purges on thermal vent', () => {
    const p = { hp: 60, maxHp: 100, bleedStacks: 2, bleedTimer: 10, stamina: 20, maxStamina: 100 };
    applyCleanKillSiphon(p, false, 0);
    assert.equal(p.bleedStacks, 1);
    assert.equal(p.hp, 66);
    applyThermalVentPurge(p);
    assert.equal(p.bleedStacks, 0);
    assert.equal(p.hp, 90);
    assert.equal(p.stamina, 100);
  });
});

describe('Collision & Sightline Math', () => {
  it('pushes overlapping circle out of AABB cleanly', () => {
    const res = resolveCircleVsAABB(1.1, 0, 0.4, 0, 0, 2, 2);
    assert.equal(res.collided, true);
    assert.ok(res.x >= 1.39);
    assert.ok(Math.abs(res.normalX - 1) < 0.01);
  });

  it('detects sightline obstruction accurately', () => {
    const wall = {
      id: 'w',
      x: 0,
      z: 0,
      w: 2,
      d: 2,
      h: 2,
      kind: 'wall' as const,
      blocksMovement: true,
      blocksProjectiles: true,
    };
    assert.equal(hasLineOfSight(-5, 0, 5, 0, [wall]), false);
    assert.equal(hasLineOfSight(-5, 4, 5, 4, [wall]), true);
  });
});
