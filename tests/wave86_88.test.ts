import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeTargetTimeScale,
  evaluateDeflect,
  isBackstab,
  stepWorldTimeScale,
} from '../src/gameplay/Combat';

describe('Wave 86-88 Full-Circle Combat & Time-Scaling Fuzz', () => {
  it('computes finite, valid Kinematic Static scaling across 2,000 mixed 1P/2P activity inputs', () => {
    let prev = 0.05;
    for (let i = 0; i < 2000; i++) {
      const a1 = i % 2 === 0 ? Math.abs(Math.sin(i * 0.07)) : 0;
      const a2 = i % 3 === 0 ? Math.abs(Math.cos(i * 0.11)) : 0;
      const target = computeTargetTimeScale([a1, a2]);
      const next = stepWorldTimeScale(prev, target, 0.016);
      assert.ok(Number.isFinite(next) && next >= 0.05 && next <= 1.0);
      prev = next;
    }
  });

  it('produces finite reflection vectors across all 360 angles and projectile kinds', () => {
    const kinds = ['bullet', 'heavy', 'spore', 'rail', 'wave'] as const;
    for (const kind of kinds) {
      for (let deg = 0; deg < 360; deg += 15) {
        const ang = (deg * Math.PI) / 180;
        const res = evaluateDeflect(
          ang,
          Math.PI * 0.8,
          true,
          { x: Math.cos(ang), z: Math.sin(ang), vx: -Math.cos(ang) * 12, vz: -Math.sin(ang) * 12, kind },
          { x: 0, z: 0 },
          { x: Math.cos(ang) * 5, z: Math.sin(ang) * 5 },
          1.25
        );
        assert.ok(Number.isFinite(res.reflectVx) && Number.isFinite(res.reflectVz));
        assert.equal(res.outcome, 'perfect');
        assert.ok(res.damageMultiplier > 2.0);
      }
    }
  });

  it('detects rear flank backstabs symmetrically regardless of facing angle', () => {
    for (let deg = 0; deg < 360; deg += 45) {
      const facing = (deg * Math.PI) / 180;
      const behindX = -Math.cos(facing) * 2;
      const behindZ = -Math.sin(facing) * 2;
      const frontX = Math.cos(facing) * 2;
      const frontZ = Math.sin(facing) * 2;
      assert.equal(isBackstab(behindX, behindZ, 0, 0, facing), true);
      assert.equal(isBackstab(frontX, frontZ, 0, 0, facing), false);
    }
  });

  it('locks time cleanly to 0.05x floor when all players are idle', () => {
    let scale = 1.0;
    const target = computeTargetTimeScale([0, 0]);
    for (let i = 0; i < 400; i++) {
      scale = stepWorldTimeScale(scale, target, 0.016);
    }
    assert.ok(scale <= 0.06 && scale >= 0.05);
  });
});
