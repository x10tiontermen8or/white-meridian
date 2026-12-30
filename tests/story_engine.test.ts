import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyNarrativeDelta,
  createInitialNarrativeState,
  getBondMemoryLine,
  getBossMidBeat,
  getChoiceAfterSector,
  getDefeatLine,
  getPrologueBeats,
  resolveEnding,
} from '../src/gameplay/StoryEngine';
import { Persistence } from '../src/gameplay/Persistence';

describe('StoryEngine & Character Arcs', () => {
  it('generates distinct 3-beat prologues for Vera and Kova with KESTREL-4 or partner', () => {
    const pvBot = getPrologueBeats('vera', true);
    const pvCoop = getPrologueBeats('vera', false);
    const pkBot = getPrologueBeats('kova', true);
    assert.equal(pvBot.length, 3);
    assert.equal(pvBot[0].speaker, 'vera');
    assert.equal(pvBot[1].speaker, 'kestrel');
    assert.equal(pvCoop[1].speaker, 'kova');
    assert.equal(pkBot[0].speaker, 'kova');
    assert.equal(pvBot[2].speaker, 'volkov');
  });

  it('defines 4 branching sector directive choices and clamps character meters 0..100', () => {
    for (let s = 0; s < 4; s++) {
      const ch = getChoiceAfterSector(s);
      assert.ok(ch, `missing choice after sector ${s}`);
      assert.equal(ch.options.length, 2);
      assert.ok(ch.options[0].reply.line.length > 10);
      assert.ok(ch.options[1].reply.line.length > 10);
    }
    const st = createInitialNarrativeState();
    applyNarrativeDelta(st, 200, -100, 150);
    assert.equal(st.resolve, 100);
    assert.equal(st.bond, 0);
    assert.equal(st.signalDrift, 100);
  });

  it('resolves all 3 distinct endings cleanly based on Resolve, Bond, and Signal Drift', () => {
    const s1 = createInitialNarrativeState();
    s1.resolve = 80;
    s1.bond = 55;
    s1.signalDrift = 20;
    assert.equal(resolveEnding(s1).id, 'white_silence');

    const s2 = createInitialNarrativeState();
    s2.resolve = 60;
    s2.bond = 82;
    s2.signalDrift = 30;
    assert.equal(resolveEnding(s2).id, 'two_voices');

    const s3 = createInitialNarrativeState();
    s3.resolve = 25;
    s3.bond = 40;
    s3.signalDrift = 78;
    assert.equal(resolveEnding(s3).id, 'second_broadcast');
  });

  it('produces mid-boss beats, personalized defeat lines, and bond memories', () => {
    const st = createInitialNarrativeState();
    st.signalDrift = 60;
    assert.ok(getBossMidBeat('director_volkov', st).line.includes('ribs'));
    assert.equal(getDefeatLine(4, st).speaker, 'volkov');
    st.signalDrift = 10;
    assert.equal(getDefeatLine(4, st).speaker, 'kestrel');
    assert.ok(getBondMemoryLine(75, 1).includes('B-Dorian'));
  });

  it('persists narrative peaks and endingsSeen without duplicates', () => {
    const map = new Map<string, string>();
    const store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
    const p = new Persistence(store);
    assert.equal(p.recordNarrativeStats(68, 72, 24, 'white_silence'), true);
    assert.equal(p.recordNarrativeStats(40, 50, 10, 'white_silence'), false);
    const p2 = new Persistence(store);
    assert.equal(p2.state.bestBond, 68);
    assert.equal(p2.state.bestResolve, 72);
    assert.equal(p2.state.maxDrift, 24);
    assert.deepEqual(p2.state.endingsSeen, ['white_silence']);
  });
});
