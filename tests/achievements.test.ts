import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, evaluateAchievements } from '../src/gameplay/Achievements';
import { Persistence, type StorageLike } from '../src/gameplay/Persistence';

function makeStore(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } };
}

describe('Achievements / Medals System', () => {
  it('defines 15 unique medals and unlocks matching feats cleanly without duplicates', () => {
    assert.equal(ACHIEVEMENTS.length, 15);
    assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, 15);

    const earned = evaluateAchievements(
      {
        career: {
          totalRuns: 2,
          totalKills: 15,
          totalPerfectDeflects: 12,
          totalCratesBroken: 6,
          victories: 1,
          maxChain: 4,
        },
        logsCount: 5,
        stealthKillJustNow: true,
        overdriveJustNow: true,
        empJustNow: true,
        bossRushBest: 240,
        endlessBestWave: 6,
        stats: {
          seedCode: 'TST123',
          seedNumber: 1,
          score: 8000,
          sectorReached: 5,
          elapsedSeconds: 400,
          kills: 15,
          perfectDeflects: 10,
          maxDeflectChain: 4,
          damageTaken: 40,
          bleedPurged: 4,
          coopMode: '1P_BOT',
          runMode: 'PURE_SKILL',
          elitesSlain: 2,
          empOverrides: 1,
          ascension: 1,
          pactMultiplier: 1.75,
          victory: true,
        },
      },
      new Set(['first_blood'])
    );
    const ids = earned.map((e) => e.id);
    assert.ok(!ids.includes('first_blood'));
    assert.ok(ids.includes('parry_3'));
    assert.ok(ids.includes('parry_10'));
    assert.ok(ids.includes('stealth_kill'));
    assert.ok(ids.includes('overdrive'));
    assert.ok(ids.includes('emp_used'));
    assert.ok(ids.includes('crate_5'));
    assert.ok(ids.includes('elite_hunter'));
    assert.ok(ids.includes('archivist'));
    assert.ok(ids.includes('pure_clear'));
    assert.ok(ids.includes('victory'));
    assert.ok(ids.includes('boss_rush'));
    assert.ok(ids.includes('endless_5'));
    assert.ok(ids.includes('ascension_clear'));
    assert.ok(ids.includes('pact_run'));
  });

  it('persists unlocked achievements safely with deduplication', () => {
    const store = makeStore();
    const p = new Persistence(store);
    assert.deepEqual(p.unlockAchievements(['first_blood', 'parry_3']), ['first_blood', 'parry_3']);
    assert.deepEqual(p.unlockAchievements(['first_blood']), []);
    const p2 = new Persistence(store);
    assert.equal(p2.state.achievements.length, 2);
  });
});
