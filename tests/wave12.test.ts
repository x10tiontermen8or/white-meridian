import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeUpgradeModifiers, rollUpgradeChoices, UPGRADE_POOL } from '../src/gameplay/Upgrades';
import { SeededRng } from '../src/core/Prng';

describe('Wave 12 Upgrade Stacking & Roll Safety', () => {
  it('stacks level 2 modifiers monotonically across key augments', () => {
    const lv0 = computeUpgradeModifiers({});
    const lv1 = computeUpgradeModifiers({
      overclocked_bevel: 1,
      cryo_clot: 1,
      thermal_lattice: 1,
      vanguard_brace: 1,
    });
    const lv2 = computeUpgradeModifiers({
      overclocked_bevel: 2,
      cryo_clot: 2,
      thermal_lattice: 2,
      vanguard_brace: 2,
    });

    assert.ok(lv2.perfectWindowBonus > lv1.perfectWindowBonus && lv1.perfectWindowBonus > lv0.perfectWindowBonus);
    assert.ok(lv2.bleedDrainMult < lv1.bleedDrainMult && lv1.bleedDrainMult < lv0.bleedDrainMult);
    assert.equal(lv2.maxHpBonus, 50);
    assert.ok(lv2.guardDrainMult < lv1.guardDrainMult && lv1.guardDrainMult < 1);
  });

  it('never rolls upgrades already at maxStacks', () => {
    const maxed: Record<string, number> = {};
    for (const u of UPGRADE_POOL) maxed[u.id] = u.maxStacks;
    maxed.cryo_clot = 1;
    const rng = new SeededRng(42);
    const rolled = rollUpgradeChoices(maxed, rng, 3);
    assert.equal(rolled.length, 1);
    assert.equal(rolled[0].id, 'cryo_clot');
  });
});
