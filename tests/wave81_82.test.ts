import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { decodeSeedFromCode } from '../src/gameplay/DailyChallenge';
import { Persistence } from '../src/gameplay/Persistence';

describe('Wave 81-82 Save Integrity & Seed Safety', () => {
  it('round-trips valid JSON saves and safely rejects corrupt or wrong-version payloads', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    const p1 = new Persistence(storage);
    p1.setAscension(1);
    p1.setSettings({ reticleStyle: 'dot', showGhost: false, showFps: true });
    p1.recordEndlessResult(7, 5432);
    const json = p1.exportSaveJson();

    const store2 = new Map<string, string>();
    const p2 = new Persistence({
      getItem: (k) => store2.get(k) ?? null,
      setItem: (k, v) => void store2.set(k, v),
    });
    assert.equal(p2.importSaveJson('{not valid json'), false);
    assert.equal(p2.importSaveJson(JSON.stringify({ version: 99 })), false);
    assert.equal(p2.importSaveJson('null'), false);
    assert.equal(p2.importSaveJson(json), true);
    assert.equal(p2.state.ascension, 1);
    assert.equal(p2.state.settings.reticleStyle, 'dot');
    assert.equal(p2.state.settings.showGhost, false);
    assert.equal(p2.state.settings.showFps, true);
    assert.equal(p2.state.endlessBestWave, 7);
    assert.equal(p2.state.endlessBestScore, 5432);
  });

  it('decodes arbitrary user-entered seed strings deterministically without NaN', () => {
    const a = decodeSeedFromCode('AB12CD');
    const b = decodeSeedFromCode('ab12cd');
    assert.equal(a, b);
    assert.ok(Number.isFinite(a) && a > 0);
    const fallback = decodeSeedFromCode('!@#$%');
    assert.ok(Number.isFinite(fallback));
  });
});
