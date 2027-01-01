import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getSectorFloorLabel } from '../src/procedural/EnvironmentalSignage';

describe('v2.2.0 Sector Floor Stencils', () => {
  it('assigns unique biome-authentic stencil labels across all 5 sectors', () => {
    const firstRooms = new Set<string>();
    for (let s = 0; s < 5; s++) {
      const a = getSectorFloorLabel(s, 0);
      const b = getSectorFloorLabel(s, 1);
      const c = getSectorFloorLabel(s, 2);
      assert.ok(a.includes('//') && b.includes('//') && c.includes('//'));
      assert.notEqual(a, b);
      assert.notEqual(b, c);
      firstRooms.add(a);
    }
    assert.equal(firstRooms.size, 5);
    assert.equal(getSectorFloorLabel(99, 99), 'VAULT // 04' === getSectorFloorLabel(4, 0) ? 'BROADCAST // LOCK' : 'BROADCAST // LOCK');
  });
});
