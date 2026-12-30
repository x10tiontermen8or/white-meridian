import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateDailyBounties, getDailyBounties } from '../src/gameplay/Bounties';
import { Persistence, type StorageLike } from '../src/gameplay/Persistence';
import { computeMasteryRank } from '../src/gameplay/CharacterLore';

function mem(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe('Daily Bounties & Bonus Mastery XP', () => {
  it('generates 3 distinct deterministic contracts per UTC day', () => {
    const d = new Date('2026-12-30T12:00:00Z');
    const a = getDailyBounties(d);
    const b = getDailyBounties(d);
    assert.equal(a.length, 3);
    assert.deepEqual(a, b);
    assert.equal(new Set(a.map((x) => x.code)).size, 3);
    const other = getDailyBounties(new Date('2026-12-31T12:00:00Z'));
    assert.notDeepEqual(a.map((x) => x.id), other.map((x) => x.id));
  });

  it('evaluates and claims bounties strictly once while adding permanent Mastery XP', () => {
    const d = new Date('2026-12-30T12:00:00Z');
    const list = getDailyBounties(d);
    const hits = evaluateDailyBounties(
      list,
      { perfectDeflects: 99, kills: 99, cratesBroken: 99, elitesSlain: 99, empOverrides: 99 },
      []
    );
    assert.equal(hits.length, 3);

    const p = new Persistence(mem());
    const baseXp = computeMasteryRank(p.state.career, 0).xp;
    const claimed = p.claimBounties(hits);
    assert.equal(claimed.length, 3);
    const expectedGain = hits.reduce((s, b) => s + b.xpReward, 0);
    assert.equal(computeMasteryRank(p.state.career, 0).xp, baseXp + expectedGain);
    assert.equal(p.claimBounties(hits).length, 0);
  });
});
