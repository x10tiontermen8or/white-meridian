import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialNarrativeState,
  getBossIntroBeat,
  getBossMidBeat,
  getEventCommsBeat,
  getSectorEntryBanter,
  SPEAKER_META,
} from '../src/gameplay/StoryEngine';

describe('v1.3.0 Story Choice Ripples & Speaker Voices', () => {
  it('assigns strictly distinct vocal pitch frequencies across all 4 speakers', () => {
    assert.ok(SPEAKER_META.volkov.freqHz < SPEAKER_META.kova.freqHz);
    assert.ok(SPEAKER_META.kova.freqHz < SPEAKER_META.vera.freqHz);
    assert.ok(SPEAKER_META.vera.freqHz < SPEAKER_META.kestrel.freqHz);
  });

  it('branches Sector 2-5 entry banter based on prior directive choices and drift', () => {
    const stBox = createInitialNarrativeState();
    stBox.choicesMade.push('c1_blackbox', 'c2_purge', 'c3_forgive');
    assert.ok(getSectorEntryBanter(1, 'vera', true, stBox)[0].line.includes('laugh tape'));
    assert.ok(getSectorEntryBanter(2, 'vera', true, stBox)[0].line.includes('quiet'));
    assert.ok(getSectorEntryBanter(3, 'kova', true, stBox)[0].line.includes('clean'));
    assert.ok(getSectorEntryBanter(4, 'vera', true, stBox)[0].speaker === 'kestrel');

    const stDrift = createInitialNarrativeState();
    stDrift.choicesMade.push('c1_capacitor', 'c2_archive', 'c3_listen');
    stDrift.signalDrift = 62;
    assert.ok(getSectorEntryBanter(1, 'vera', true, stDrift)[0].line.includes('capacitor'));
    assert.ok(getSectorEntryBanter(2, 'vera', true, stDrift)[0].line.includes('whistle'));
    assert.ok(getSectorEntryBanter(3, 'vera', true, stDrift)[0].speaker === 'volkov');
    assert.ok(getSectorEntryBanter(4, 'vera', true, stDrift)[0].speaker === 'volkov');
  });

  it('produces choice-reactive boss intros and mid-boss Volkov lines', () => {
    const st = createInitialNarrativeState();
    for (const id of ['relay_walker', 'mimic_host', 'gatekeeper_twins', 'cryo_leviathan', 'director_volkov'] as const) {
      const intro = getBossIntroBeat(id, st);
      assert.ok(intro.line.length > 15);
    }
    st.choicesMade.push('c4_vessel');
    assert.ok(getBossIntroBeat('director_volkov', st).line.includes('offered your suit'));

    const stProm = createInitialNarrativeState();
    stProm.choicesMade.push('c4_promise');
    assert.ok(getBossMidBeat('director_volkov', stProm).line.includes('promised'));
  });

  it('returns crisp reactive lines for vent overload, backstab, and combo fever', () => {
    const st = createInitialNarrativeState();
    assert.ok(getEventCommsBeat('first_vent_overload', 'vera', st)?.line.includes('steam blast'));
    assert.ok(getEventCommsBeat('first_backstab', 'kova', st)?.line.includes('plate'));
    assert.ok(getEventCommsBeat('combo_fever', 'vera', st)?.line.includes('rhythm'));
  });
});
