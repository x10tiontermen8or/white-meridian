import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ProjectileTrailSystem } from '../src/procedural/ProjectileTrailSystem';

describe('v2.11.0 Zero-Alloc ProjectileTrailSystem Pool', () => {
  it('reuses pre-allocated pool slots across hundreds of spawn/remove cycles', () => {
    const trails = new ProjectileTrailSystem(8);
    assert.equal(trails.capacity, 8);
    assert.equal(trails.activeCount, 0);

    for (let i = 0; i < 120; i++) {
      const id = `p_${i}`;
      trails.spawn(id, i * 0.2, -i * 0.1, 0xfbbf24, 0.14);
      assert.equal(trails.activeCount, 1);
      trails.pushSample(id, i * 0.2 + 0.5, -i * 0.1 + 0.3);
      trails.recolor(id, 0x38bdf8, 1.4);
      trails.remove(id);
      assert.equal(trails.activeCount, 0);
    }
    assert.equal(trails.group.children.length, 8);
    trails.dispose();
    assert.equal(trails.capacity, 0);
    assert.equal(trails.group.children.length, 0);
  });

  it('caps safely at capacity and toggles dark-sector blending cleanly', () => {
    const trails = new ProjectileTrailSystem(4);
    trails.setDarkSector(true);
    for (let i = 0; i < 7; i++) trails.spawn(`b_${i}`, 0, 0, 0xf43f5e);
    assert.equal(trails.activeCount, 4);
    trails.clear();
    assert.equal(trails.activeCount, 0);
    trails.dispose();
  });
});
