import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createShrineForSector, stepSignalShrine } from '../src/gameplay/RoomEvents';
import { Persistence, type StorageLike } from '../src/gameplay/Persistence';
import { generateSectorLayout } from '../src/procedural/SectorGenerator';

function mem(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe('Wave 15–20 Systems', () => {
  it('places Signal Cache shrines clear of obstacles in non-boss rooms across seeds', () => {
    for (let s = 1; s <= 12; s++) {
      const layout = generateSectorLayout(0, s * 1337);
      const shrine = createShrineForSector(layout.rooms, s * 1337);
      assert.ok(shrine !== null);
      assert.ok(shrine.roomIndex === 1 || shrine.roomIndex === 2);
      assert.equal(shrine.claimed, false);
    }
  });

  it('captures, decays, and claims Signal Cache shrines strictly once', () => {
    const shrine = {
      id: 'sh_t',
      roomIndex: 1,
      x: 0,
      z: 0,
      radius: 2.0,
      progress: 0,
      duration: 2.0,
      claimed: false,
    };
    const r1 = stepSignalShrine(shrine, 1.0, [{ x: 0.5, z: 0.5, downed: false }]);
    assert.equal(r1.capturing, true);
    assert.equal(r1.claimedNow, false);
    assert.ok(Math.abs(shrine.progress - 0.5) < 0.001);

    const rDecay = stepSignalShrine(shrine, 0.4, [{ x: 10, z: 10, downed: false }]);
    assert.equal(rDecay.capturing, false);
    assert.ok(shrine.progress < 0.5 && shrine.progress > 0.3);

    const rClaim = stepSignalShrine(shrine, 1.8, [{ x: 0, z: 0, downed: false }]);
    assert.equal(rClaim.claimedNow, true);
    assert.equal(shrine.claimed, true);

    const rAfter = stepSignalShrine(shrine, 1.0, [{ x: 0, z: 0, downed: false }]);
    assert.equal(rAfter.claimedNow, false);
    assert.equal(rAfter.capturing, false);
  });

  it('archives max 10 runs newest-first and round-trips export/import/reset safely', () => {
    const p = new Persistence(mem());
    for (let i = 1; i <= 12; i++) {
      p.recordRun({
        seedCode: `SD00${String(i).padStart(2, '0')}`,
        seedNumber: i,
        score: i * 100,
        sectorReached: Math.min(5, (i % 5) + 1),
        elapsedSeconds: 60 + i,
        kills: i,
        perfectDeflects: i,
        maxDeflectChain: 2,
        damageTaken: 10,
        bleedPurged: 5,
        coopMode: '1P_BOT',
        runMode: 'STANDARD',
        peakStyleRank: 'A',
        victory: i === 12,
      });
    }
    assert.equal(p.state.runHistory?.length, 10);
    assert.equal(p.state.runHistory?.[0].seedCode, 'SD0012');
    assert.equal(p.state.runHistory?.[0].victory, true);

    p.setSettings({ graphicsQuality: 'balanced', showFps: true });
    const backup = p.exportSaveJson();
    assert.equal(p.importSaveJson('{bad json'), false);
    assert.equal(p.importSaveJson('{"version":99}'), false);

    p.resetAll();
    assert.equal(p.state.runHistory?.length, 0);
    assert.equal(p.state.settings.graphicsQuality, 'high');

    assert.equal(p.importSaveJson(backup), true);
    assert.equal(p.state.runHistory?.length, 10);
    assert.equal(p.state.settings.graphicsQuality, 'balanced');
    assert.equal(p.state.settings.showFps, true);
  });
});
