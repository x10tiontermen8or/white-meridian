import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getNearSynergies } from '../src/gameplay/Upgrades';

describe('Wave 27 Near-Synergy Hints', () => {
  it('lists synergies missing exactly 1 augment and excludes completed/unstarted ones', () => {
    assert.equal(getNearSynergies({}).length, 0);

    const near = getNearSynergies({ ricochet_link: 1 });
    assert.ok(near.some((n) => n.name === 'PRISM VOLLEY' && n.missingLabel === 'OVERCLOCKED BEVEL'));

    const complete = getNearSynergies({ ricochet_link: 1, overclocked_bevel: 1 });
    assert.ok(!complete.some((n) => n.name === 'PRISM VOLLEY'));
    assert.ok(complete.some((n) => n.name === 'IRON FRONT' && n.missingLabel === 'VANGUARD BRACE'));
  });
});
