import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  countTranscriptsBySpeaker,
  getSessionIntroBeat,
  type CommsBeat,
} from '../src/gameplay/StoryEngine';

describe('v2.0.0 The Complete Signal (Mode Intros & Speaker Archive Counts)', () => {
  it('generates distinct spoken intros for Boss Rush, Endless, and Training modes', () => {
    const rush = getSessionIntroBeat('BOSS_RUSH', 'vera', true);
    const endlessBot = getSessionIntroBeat('ENDLESS', 'vera', true);
    const endlessSolo = getSessionIntroBeat('ENDLESS', 'vera', false);
    const training = getSessionIntroBeat('TRAINING', 'kova', true);

    assert.equal(rush.speaker, 'volkov');
    assert.equal(endlessBot.speaker, 'kestrel');
    assert.equal(endlessSolo.speaker, 'kova');
    assert.equal(training.speaker, 'kova');
    assert.equal(new Set([rush.line, endlessBot.line, endlessSolo.line, training.line]).size, 4);
  });

  it('tallies archived radio transmissions cleanly per speaker', () => {
    const sample: CommsBeat[] = [
      { id: '1', speaker: 'vera', mood: 'calm', line: 'a' },
      { id: '2', speaker: 'kestrel', mood: 'alert', line: 'b' },
      { id: '3', speaker: 'kestrel', mood: 'resolute', line: 'c' },
      { id: '4', speaker: 'volkov', mood: 'corrupted', line: 'd' },
    ];
    assert.deepEqual(countTranscriptsBySpeaker(sample), {
      all: 4,
      vera: 1,
      kova: 0,
      kestrel: 2,
      volkov: 1,
    });
    assert.deepEqual(countTranscriptsBySpeaker([]), {
      all: 0,
      vera: 0,
      kova: 0,
      kestrel: 0,
      volkov: 0,
    });
  });
});
