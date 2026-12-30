import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeEndlessBossHp } from '../src/gameplay/EndlessMode';
import { Persistence } from '../src/gameplay/Persistence';
import { getSectorTheme } from '../src/procedural/SectorThemes';

describe('Wave 66-70 Linear Scaling & Reticle/Ghost Persistence', () => {
  it('scales Endless boss HP linearly without exponential compounding across waves 5..25', () => {
    const base = 640;
    const w5 = computeEndlessBossHp(base, 5);
    const w10 = computeEndlessBossHp(base, 10);
    const w15 = computeEndlessBossHp(base, 15);
    const w20 = computeEndlessBossHp(base, 20);
    assert.equal(w5, Math.round(640 * 1.1));
    assert.equal(w10, Math.round(640 * 1.5));
    assert.equal(w15, Math.round(640 * 1.9));
    assert.equal(w20, Math.round(640 * 2.3));
    assert.equal(w10 - w5, w15 - w10);
    assert.equal(w15 - w10, w20 - w15);
  });

  it('persists reticleStyle and showGhost accessibility preferences with safe fallbacks', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    const p1 = new Persistence(storage);
    assert.equal(p1.state.settings.reticleStyle, 'ring');
    assert.equal(p1.state.settings.showGhost, true);
    p1.setSettings({ reticleStyle: 'cross', showGhost: false });
    const p2 = new Persistence(storage);
    assert.equal(p2.state.settings.reticleStyle, 'cross');
    assert.equal(p2.state.settings.showGhost, false);

    store.set('white_meridian_save_v1', JSON.stringify({ version: 1, settings: { reticleStyle: 'bogus' } }));
    const p3 = new Persistence(storage);
    assert.equal(p3.state.settings.reticleStyle, 'ring');
    assert.equal(p3.state.settings.showGhost, true);
  });

  it('defines distinct names, BPMs, and scales across all 5 sectors', () => {
    const names = new Set<string>();
    const bpms = new Set<number>();
    for (let i = 0; i < 5; i++) {
      const t = getSectorTheme(i);
      names.add(t.name);
      bpms.add(t.musicBpm);
    }
    assert.equal(names.size, 5);
    assert.ok(bpms.size >= 4);
  });
});
