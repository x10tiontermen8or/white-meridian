import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Persistence, type StorageLike } from '../src/gameplay/Persistence';
import {
  getChoiceLoreNote,
  getKestrelBondStage,
  SECTOR_CHOICES,
  type CommsBeat,
} from '../src/gameplay/StoryEngine';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('v1.5.0 Resonant Signal (Radio Archive, Choices & KESTREL Bond Stages)', () => {
  it('progresses KESTREL-4 bond stages accurately across all thresholds', () => {
    assert.equal(getKestrelBondStage(0).label, 'DIAGNOSTIC');
    assert.equal(getKestrelBondStage(24).label, 'DIAGNOSTIC');
    assert.equal(getKestrelBondStage(25).label, 'CURIOUS');
    assert.equal(getKestrelBondStage(54).label, 'CURIOUS');
    assert.equal(getKestrelBondStage(55).label, 'SYNCED');
    assert.equal(getKestrelBondStage(79).label, 'SYNCED');
    assert.equal(getKestrelBondStage(80).label, 'DEVOTED');
    assert.equal(getKestrelBondStage(120).label, 'DEVOTED');
    assert.equal(getKestrelBondStage(-10).code, 'STAGE 01');
  });

  it('provides concise lore notes for every sector directive choice', () => {
    for (const choice of SECTOR_CHOICES) {
      for (const opt of choice.options) {
        const note = getChoiceLoreNote(opt.id);
        assert.ok(note.length > 16, `missing lore note for ${opt.id}`);
        assert.notEqual(note, opt.id.toUpperCase());
      }
    }
  });

  it('persists, deduplicates, sanitizes, and caps radioArchive at 48 beats', () => {
    const store = createMemoryStorage();
    const p = new Persistence(store);
    const beats: CommsBeat[] = [];
    for (let i = 0; i < 60; i++) {
      beats.push({
        id: `beat_${i}`,
        speaker: i % 2 === 0 ? 'vera' : 'kestrel',
        mood: 'calm',
        line: `Test line ${i}`,
      });
    }
    const added1 = p.archiveCommsBeats(beats);
    assert.equal(added1, 60);
    assert.equal(p.state.radioArchive?.length, 48);
    assert.equal(p.state.radioArchive?.[0].id, 'beat_12');

    // Duplicate IDs must not increase count
    const added2 = p.archiveCommsBeats([beats[55]]);
    assert.equal(added2, 0);
    assert.equal(p.state.radioArchive?.length, 48);

    // Last run choices deduplicate and survive reload
    p.recordRunChoices(['c1_blackbox', 'c2_purge', 'c1_blackbox', 'c3_forgive']);
    const p2 = new Persistence(store);
    assert.deepEqual(p2.state.lastChoices, ['c1_blackbox', 'c2_purge', 'c3_forgive']);
    assert.equal(p2.state.radioArchive?.length, 48);
  });

  it('safely strips malformed radioArchive entries from corrupted saves', () => {
    const store = createMemoryStorage();
    store.setItem(
      'white_meridian_save_v1',
      JSON.stringify({
        version: 1,
        radioArchive: [
          { id: 'ok', speaker: 'kova', mood: 'alert', line: 'Holding line.' },
          { id: 'bad_spk', speaker: 'ghost', mood: 'calm', line: 'Invalid' },
          null,
          42,
        ],
        lastChoices: ['c1_blackbox', 999, null],
      })
    );
    const p = new Persistence(store);
    assert.equal(p.state.radioArchive?.length, 1);
    assert.equal(p.state.radioArchive?.[0].id, 'ok');
    assert.deepEqual(p.state.lastChoices, ['c1_blackbox']);
  });
});
