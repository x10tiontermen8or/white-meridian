import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateSectorLayout } from '../src/procedural/SectorGenerator';

describe('Wave 89-91 Exterior Prop Clearance', () => {
  it('keeps exterior decorative props safely clear of room outer walls across 250 layouts', () => {
    for (let s = 1; s <= 50; s++) {
      for (let sec = 0; sec < 5; sec++) {
        const layout = generateSectorLayout(s * 1237 + sec * 41, sec);
        for (const prop of layout.props) {
          for (const room of layout.rooms) {
            const dx = Math.abs(prop.x - room.centerX);
            const dz = Math.abs(prop.z - room.centerZ);
            if (dz < room.depth * 0.5 + 1.0) {
              assert.ok(
                dx >= room.width * 0.5 + 3.1,
                `prop clipped wall on seed ${s} sec ${sec}: dx=${dx.toFixed(2)} halfW=${(room.width * 0.5).toFixed(2)}`
              );
            }
          }
        }
        for (let i = 0; i < layout.props.length; i++) {
          for (let j = i + 1; j < layout.props.length; j++) {
            const d = Math.hypot(
              layout.props[i].x - layout.props[j].x,
              layout.props[i].z - layout.props[j].z
            );
            assert.ok(
              d >= 2.8,
              `props overlapped on seed ${s} sec ${sec}: dist=${d.toFixed(2)}`
            );
          }
        }
      }
    }
  });
});
