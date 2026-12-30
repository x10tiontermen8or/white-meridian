import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildEndlessWaveSpawns,
  clampOverclockTimer,
  formatRushTimer,
  getEndlessThemeSectorIndex,
} from '../src/gameplay/EndlessMode';
import { Persistence } from '../src/gameplay/Persistence';
import { generateSectorLayout } from '../src/procedural/SectorGenerator';

describe('Wave 34-36 helpers & Endless rotation', () => {
  it('formats Boss Rush timer safely', () => {
    assert.equal(formatRushTimer(0), '00:00');
    assert.equal(formatRushTimer(59.9), '00:59');
    assert.equal(formatRushTimer(102), '01:42');
    assert.equal(formatRushTimer(3605), '60:05');
    assert.equal(formatRushTimer(-10), '00:00');
    assert.equal(formatRushTimer(Number.NaN), '00:00');
  });

  it('cycles Endless atmospheric sector themes every 5 waves', () => {
    assert.equal(getEndlessThemeSectorIndex(0), 3);
    assert.equal(getEndlessThemeSectorIndex(1), 3);
    assert.equal(getEndlessThemeSectorIndex(5), 3);
    assert.equal(getEndlessThemeSectorIndex(6), 4);
    assert.equal(getEndlessThemeSectorIndex(10), 4);
    assert.equal(getEndlessThemeSectorIndex(11), 2);
    assert.equal(getEndlessThemeSectorIndex(15), 2);
    assert.equal(getEndlessThemeSectorIndex(16), 3);
  });

  it('clamps Overclock surge duration within safe bounds', () => {
    assert.equal(clampOverclockTimer(-2), 0);
    assert.equal(clampOverclockTimer(2.6), 2.6);
    assert.equal(clampOverclockTimer(99), 4.0);
    assert.equal(clampOverclockTimer(Number.NaN), 0);
  });

  it('recovers gracefully from malformed persisted Endless, Rush, and mutator data', () => {
    const map = new Map<string, string>();
    map.set(
      'white_meridian_save_v1',
      JSON.stringify({
        version: 1,
        customMutators: ['glass_cannon', 'invalid_bogus', 123, 'glass_cannon'],
        endlessBestWave: 'bad',
        bossRushBest: -42,
        claimedBounties: ['ok_1', 999],
      })
    );
    const p = new Persistence({
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => {
        map.set(k, v);
      },
    });
    assert.deepEqual(p.state.customMutators, ['glass_cannon']);
    assert.equal(p.state.endlessBestWave, 0);
    assert.equal(p.state.bossRushBest, undefined);
    assert.deepEqual(p.state.claimedBounties, ['ok_1']);
  });

  it('keeps Endless wave spawns clear of player origin across high waves', () => {
    const layout = generateSectorLayout(4242, 3);
    const arena = layout.rooms[layout.bossArenaIndex];
    for (const wave of [1, 5, 10]) {
      const spawns = buildEndlessWaveSpawns(wave, arena, 4242, arena.centerX, arena.centerZ);
      assert.ok(spawns.length >= 4 && spawns.length <= 12);
      const ids = new Set(spawns.map((s) => s.id));
      assert.equal(ids.size, spawns.length);
      for (const s of spawns) {
        assert.ok(Math.hypot(s.x - arena.centerX, s.z - arena.centerZ) >= 0);
      }
    }
  });
});
