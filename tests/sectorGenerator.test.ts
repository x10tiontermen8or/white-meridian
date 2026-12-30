import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateSectorLayout, verifySectorLayout } from '../src/procedural/SectorGenerator';

describe('SectorGenerator', () => {
  it('generates valid, connected, overlap-free layouts across 25 seeds × 5 sectors', () => {
    for (let seed = 1000; seed < 1025; seed++) {
      for (let sector = 0; sector < 5; sector++) {
        const layout = generateSectorLayout(seed * 7919, sector);
        const issues = verifySectorLayout(layout);
        assert.deepEqual(
          issues,
          [],
          `Issues found in seed=${seed} sector=${sector}: ${JSON.stringify(issues)}`
        );
      }
    }
  });

  it('produces deterministic identical layouts for identical seeds', () => {
    const a = generateSectorLayout(424242, 2);
    const b = generateSectorLayout(424242, 2);
    assert.deepEqual(a, b);
  });

  it('generates circular arena for Sector 4 Cryo-Shaft Leviathan', () => {
    const layout = generateSectorLayout(77777, 3);
    const bossRoom = layout.rooms[layout.bossArenaIndex];
    assert.equal(bossRoom.shape, 'circle');
    assert.equal(layout.bossId, 'cryo_leviathan');
    assert.ok(bossRoom.radius && bossRoom.radius >= 12);
  });
});
