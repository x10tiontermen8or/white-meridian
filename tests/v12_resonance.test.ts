import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBossSlowMoScale,
  computeVentOverloadKnockback,
  getComboMilestone,
} from '../src/gameplay/ResonanceHelpers';

describe('v1.2.0 Signal Resonance Helpers', () => {
  it('triggers combo milestones cleanly only when crossing 5, 8, or 12 upward', () => {
    assert.equal(getComboMilestone(0, 4), 0);
    assert.equal(getComboMilestone(4, 5), 5);
    assert.equal(getComboMilestone(5, 5), 0);
    assert.equal(getComboMilestone(7, 8), 8);
    assert.equal(getComboMilestone(10, 12), 12);
    assert.equal(getComboMilestone(12, 12), 0);
    assert.equal(getComboMilestone(6, 4), 0);
  });

  it('eases boss defeat slow-mo scale smoothly from 0.22x to 1.0x', () => {
    assert.equal(computeBossSlowMoScale(0, 0.68), 1.0);
    assert.equal(computeBossSlowMoScale(-0.1, 0.68), 1.0);
    const start = computeBossSlowMoScale(0.68, 0.68);
    const mid = computeBossSlowMoScale(0.34, 0.68);
    const end = computeBossSlowMoScale(0.01, 0.68);
    assert.ok(Math.abs(start - 0.22) < 0.001);
    assert.ok(mid > start && mid < 1.0);
    assert.ok(end > 0.99 && end <= 1.0);
  });

  it('pushes nearby enemies outward on Thermal Vent overload and ignores distant targets', () => {
    const miss = computeVentOverloadKnockback(0, 0, 6.0, 0, 4.4);
    assert.equal(miss.hit, false);
    assert.equal(miss.dmg, 0);

    const hit = computeVentOverloadKnockback(0, 0, 2.0, 0, 4.4);
    assert.equal(hit.hit, true);
    assert.ok(hit.vx > 8 && Math.abs(hit.vz) < 0.001);
    assert.ok(hit.dmg >= 12 && hit.dmg <= 18);

    const exact = computeVentOverloadKnockback(3, 4, 3, 4, 4.4);
    assert.equal(exact.hit, true);
    assert.ok(Number.isFinite(exact.vx) && Number.isFinite(exact.vz));
  });
});
