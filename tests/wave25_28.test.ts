import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildEndlessWaveSpawns,
  isEndlessBossWave,
  isEndlessUpgradeWave,
} from '../src/gameplay/EndlessMode';
import { buildContextualRunTip } from '../src/gameplay/RunTips';
import { Persistence, type StorageLike } from '../src/gameplay/Persistence';
import { generateSectorLayout } from '../src/procedural/SectorGenerator';

function mem(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe('Wave 25–28 Endless Mode & RunTips', () => {
  it('paces upgrades every 2 waves and bosses every 5 waves', () => {
    assert.equal(isEndlessUpgradeWave(1), false);
    assert.equal(isEndlessUpgradeWave(2), true);
    assert.equal(isEndlessUpgradeWave(4), true);
    assert.equal(isEndlessBossWave(4), false);
    assert.equal(isEndlessBossWave(5), true);
    assert.equal(isEndlessBossWave(10), true);
  });

  it('spawns safe escalating squads with elites from Wave 3 onward', () => {
    const layout = generateSectorLayout(3, 999);
    const arena = layout.rooms[layout.bossArenaIndex];
    const w1 = buildEndlessWaveSpawns(1, arena, 999, arena.centerX, arena.centerZ + 3);
    const w4 = buildEndlessWaveSpawns(4, arena, 999, arena.centerX, arena.centerZ + 3);
    assert.ok(w1.length >= 4);
    assert.ok(w4.length > w1.length);
    assert.ok(w4.some((s) => s.elite !== undefined));
    for (const s of [...w1, ...w4]) {
      assert.ok(Number.isFinite(s.x) && Number.isFinite(s.z));
      assert.equal(s.roomIndex, arena.index);
    }
  });

  it('persists endlessBestWave and endlessBestScore monotonically', () => {
    const p = new Persistence(mem());
    p.recordEndlessResult(3, 1200);
    assert.equal(p.state.endlessBestWave, 3);
    assert.equal(p.state.endlessBestScore, 1200);
    p.recordEndlessResult(2, 1800);
    assert.equal(p.state.endlessBestWave, 3);
    assert.equal(p.state.endlessBestScore, 1800);
  });

  it('generates tailored coaching tips across victory and loss profiles', () => {
    const base = {
      seedCode: 'TEST01',
      seedNumber: 1,
      score: 1000,
      sectorReached: 1,
      elapsedSeconds: 30,
      kills: 2,
      perfectDeflects: 0,
      maxDeflectChain: 0,
      damageTaken: 100,
      bleedPurged: 0,
      coopMode: '1P_BOT' as const,
      runMode: 'STANDARD' as const,
      victory: false,
    };
    assert.ok(buildContextualRunTip(base).includes('RMB'));
    assert.ok(buildContextualRunTip({ ...base, perfectDeflects: 3, bleedPurged: 25, sectorReached: 5 }).includes('flare'));
    assert.ok(buildContextualRunTip({ ...base, perfectDeflects: 5, bleedPurged: 25, sectorReached: 3 }).includes('rail beam'));
    assert.ok(buildContextualRunTip({ ...base, victory: true, runMode: 'PURE_SKILL' }).includes('zero augments'));
  });
});
