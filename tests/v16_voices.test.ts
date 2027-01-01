import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_LOGS } from '../src/gameplay/CharacterLore';
import {
  createInitialNarrativeState,
  getFieldLogBeat,
  getRoomClearBeat,
} from '../src/gameplay/StoryEngine';

describe('v1.6.0 Voices of Ridge 04 (Field Log Reactions & Room Clear Banter)', () => {
  it('provides unique spoken voice reactions for all 10 Field Logs', () => {
    const ids = new Set<string>();
    for (const log of FIELD_LOGS) {
      const beat = getFieldLogBeat(log.id, 'vera', true);
      assert.ok(beat, `missing beat for ${log.id}`);
      assert.ok(beat.line.length > 20, `too short line for ${log.id}`);
      assert.ok(!ids.has(beat.id), `duplicate beat id ${beat.id}`);
      ids.add(beat.id);

      const soloBeat = getFieldLogBeat(log.id, 'kova', false);
      assert.ok(soloBeat);
    }
    assert.equal(getFieldLogBeat('missing_log', 'vera', true), null);
  });

  it('produces distinct mid-room and boss-gate clear lines across all 5 sectors', () => {
    const st = createInitialNarrativeState();
    const seen = new Set<string>();
    for (let s = 0; s < 5; s++) {
      const mid = getRoomClearBeat(s, false, 'vera', true, st);
      const gate = getRoomClearBeat(s, true, 'vera', true, st);
      assert.ok(mid && gate, `missing clear lines for sector ${s}`);
      assert.notEqual(mid.line, gate.line);
      seen.add(mid.line);
      seen.add(gate.line);
    }
    assert.equal(seen.size, 10);

    st.signalDrift = 70;
    const driftMid = getRoomClearBeat(1, false, 'vera', true, st);
    assert.equal(driftMid?.mood, 'corrupted');
  });
});
