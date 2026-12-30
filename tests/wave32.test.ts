import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computePactScoreMultiplier } from '../src/gameplay/CustomRun';
import { DAILY_MUTATORS } from '../src/gameplay/DailyChallenge';
import { buildEndlessWaveSpawns } from '../src/gameplay/EndlessMode';
import { generateSectorLayout } from '../src/procedural/SectorGenerator';
import { formatEmojiRunGrid } from '../src/ui/RunCardExporter';

describe('Wave 32 Full-Stack Invariants', () => {
  it('computes max all-6 Challenge Pact multiplier accurately (2.80x)', () => {
    const allIds = DAILY_MUTATORS.map((m) => m.id);
    assert.equal(computePactScoreMultiplier(allIds), 2.8);
  });

  it('includes active pactMultiplier cleanly inside emoji share grids', () => {
    const grid = formatEmojiRunGrid({
      seedCode: 'PACTS1',
      seedNumber: 9,
      score: 9999,
      sectorReached: 4,
      elapsedSeconds: 205,
      kills: 20,
      perfectDeflects: 8,
      maxDeflectChain: 4,
      damageTaken: 25,
      bleedPurged: 20,
      coopMode: '1P_BOT',
      runMode: 'STANDARD',
      peakStyleRank: 'S',
      pactMultiplier: 1.75,
      victory: false,
    });
    assert.ok(grid.includes('×1.75'));
  });

  it('generates valid Endless spawns across 50 seeds x waves 1, 3, 5, 10 without NaN or wall clipping', () => {
    for (let s = 1; s <= 50; s++) {
      const layout = generateSectorLayout(s * 777, 3);
      const arena = layout.rooms[layout.bossArenaIndex];
      const maxR = arena.radius ?? 12.5;
      for (const w of [1, 3, 5, 10]) {
        const list = buildEndlessWaveSpawns(w, arena, s * 777, arena.centerX, arena.centerZ);
        assert.ok(list.length >= 4 && list.length <= 12);
        for (const sp of list) {
          assert.ok(Number.isFinite(sp.x) && Number.isFinite(sp.z));
          const dist = Math.hypot(sp.x - arena.centerX, sp.z - arena.centerZ);
          assert.ok(dist <= maxR, `spawn outside arena radius: ${dist} > ${maxR}`);
        }
      }
    }
  });
});
