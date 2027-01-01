import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialNarrativeState,
  getBossVictoryBeat,
  getStoryArcSummary,
} from '../src/gameplay/StoryEngine';
import { BOSS_DOSSIERS, ENEMY_BESTIARY, FIELD_LOGS, SUIT_SKINS } from '../src/gameplay/CharacterLore';

describe('v1.4.0 Echo Archive — Boss Epilogues, Arc Summary & Lore Integrity', () => {
  it('delivers unique victory epilogue lines across all 5 bosses and high-drift Volkov variant', () => {
    const st = createInitialNarrativeState();
    const seen = new Set<string>();
    for (const d of BOSS_DOSSIERS) {
      const beat = getBossVictoryBeat(d.id, st);
      assert.ok(beat.line.length > 15);
      seen.add(beat.id);
    }
    assert.equal(seen.size, 5);

    st.signalDrift = 70;
    const vDrift = getBossVictoryBeat('director_volkov', st);
    assert.equal(vDrift.speaker, 'volkov');
    assert.ok(vDrift.line.includes('listen'));
  });

  it('classifies narrative arc summary accurately for all 3 endings plus undecided state', () => {
    const sUndecided = createInitialNarrativeState();
    assert.ok(getStoryArcSummary(sUndecided).label.includes('STATIC'));

    const sRes = createInitialNarrativeState();
    sRes.resolve = 70;
    assert.ok(getStoryArcSummary(sRes).label.includes('UNBROKEN'));

    const sBond = createInitialNarrativeState();
    sBond.bond = 82;
    assert.ok(getStoryArcSummary(sBond).label.includes('HARMONIC'));

    const sDrift = createInitialNarrativeState();
    sDrift.signalDrift = 80;
    sDrift.resolve = 30;
    assert.ok(getStoryArcSummary(sDrift).label.includes('RESONANT'));
  });

  it('keeps CharacterLore collections uniquely keyed with zero empty strings', () => {
    assert.equal(FIELD_LOGS.length, 10);
    assert.equal(new Set(FIELD_LOGS.map((l) => l.id)).size, 10);
    assert.equal(BOSS_DOSSIERS.length, 5);
    assert.equal(ENEMY_BESTIARY.length, 8);
    assert.equal(SUIT_SKINS.length, 4);
    for (const l of FIELD_LOGS) assert.ok(l.line.length > 20 && l.title.length > 3);
  });
});
