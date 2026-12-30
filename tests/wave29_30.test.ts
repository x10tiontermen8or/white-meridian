import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computePactScoreMultiplier,
  sanitizeMutators,
  togglePactMutator,
} from '../src/gameplay/CustomRun';
import { Persistence, type StorageLike } from '../src/gameplay/Persistence';

function mem(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe('Wave 29–30 Custom Run Challenge Pacts', () => {
  it('sanitizes, deduplicates, toggles, and computes stacking score multipliers cleanly', () => {
    assert.deepEqual(sanitizeMutators(['zero_vents', 'bogus', 'zero_vents', 42]), ['zero_vents']);
    assert.equal(computePactScoreMultiplier([]), 1.0);
    assert.equal(computePactScoreMultiplier(['zero_vents', 'glass_cannon']), 1.75);
    assert.equal(computePactScoreMultiplier(['zero_vents', 'zero_vents']), 1.35);

    const t1 = togglePactMutator([], 'perma_dusk');
    assert.deepEqual(t1, ['perma_dusk']);
    const t2 = togglePactMutator(t1, 'heavy_fog');
    assert.deepEqual(t2, ['perma_dusk', 'heavy_fog']);
    const t3 = togglePactMutator(t2, 'perma_dusk');
    assert.deepEqual(t3, ['heavy_fog']);
  });

  it('persists selected custom mutators cleanly across reloads', () => {
    const store = mem();
    const p1 = new Persistence(store);
    p1.setCustomMutators(['glass_cannon', 'double_snipers']);
    const p2 = new Persistence(store);
    assert.deepEqual(p2.state.customMutators, ['glass_cannon', 'double_snipers']);
  });
});
