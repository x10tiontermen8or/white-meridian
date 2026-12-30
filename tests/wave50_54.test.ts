import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createBossEntity } from '../src/ai/BossAI';
import { computePactScoreMultiplier, getAscensionDef } from '../src/gameplay/CustomRun';
import { Persistence } from '../src/gameplay/Persistence';
import { generateSectorLayout } from '../src/procedural/SectorGenerator';

describe('Wave 50-54 Invariants & Containment', () => {
  it('keeps all 8 Cryo-Shaft Leviathan collapsing tiles strictly inside the circular arena rim', () => {
    for (let s = 1; s <= 10; s++) {
      const layout = generateSectorLayout(s * 911, 3);
      const br = layout.rooms[layout.bossArenaIndex];
      const boss = createBossEntity('cryo_leviathan', br.centerX, br.centerZ, br);
      const r = br.radius ?? 12.2;
      assert.equal(boss.fallingTiles.length, 8);
      for (const ft of boss.fallingTiles) {
        const dist = Math.hypot(ft.x - br.centerX, ft.z - br.centerZ);
        const halfDiag = Math.hypot(ft.w * 0.5, ft.d * 0.5);
        assert.ok(dist + halfDiag <= r + 0.05, `tile ${ft.id} exceeds rim: ${dist + halfDiag} > ${r}`);
      }
    }
  });

  it('archives ascension tier and pactMultiplier inside RunHistoryEntry across reloads', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    const p1 = new Persistence(storage);
    p1.setAscension(2);
    p1.recordRun({
      seedCode: 'HIST01',
      seedNumber: 1,
      score: 4500,
      sectorReached: 4,
      elapsedSeconds: 185,
      kills: 28,
      perfectDeflects: 11,
      maxDeflectChain: 5,
      damageTaken: 40,
      bleedPurged: 18,
      coopMode: '1P_BOT',
      runMode: 'STANDARD',
      peakStyleRank: 'S',
      pactMultiplier: 1.75,
      victory: false,
    });
    const p2 = new Persistence(storage);
    const entry = p2.state.runHistory?.[0];
    assert.ok(entry);
    assert.equal(entry.ascension, 2);
    assert.equal(entry.pactMultiplier, 1.75);
    assert.equal(p2.state.ascension, 2);
  });

  it('computes combined Ascension x Challenge Pact multipliers accurately', () => {
    const pact = computePactScoreMultiplier(['glass_cannon', 'double_snipers']); // 1.70
    const combined = Number((pact * getAscensionDef(2).scoreMult).toFixed(2)); // 1.70 * 1.60 = 2.72
    assert.equal(combined, 2.72);
  });
});
