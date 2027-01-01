import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { BossId } from '../src/core/types';
import {
  createInitialNarrativeState,
  getBossLastStandBeat,
  getTacticalPingBeat,
} from '../src/gameplay/StoryEngine';

describe('v1.8.0 Last Signal (Boss Last-Stand Beats & Tactical Ping Replies)', () => {
  it('provides unique final-stand callouts for all 5 bosses including Volkov choice variants', () => {
    const bosses: BossId[] = [
      'relay_walker',
      'mimic_host',
      'gatekeeper_twins',
      'cryo_leviathan',
      'director_volkov',
    ];
    const st = createInitialNarrativeState();
    const lines = new Set<string>();
    for (const id of bosses) {
      const b = getBossLastStandBeat(id, st);
      assert.ok(b.line.length > 20, `missing last-stand beat for ${id}`);
      lines.add(b.line);
    }
    assert.equal(lines.size, 5);

    const stPromise = { ...createInitialNarrativeState(), choicesMade: ['c4_promise'] };
    const stVessel = { ...createInitialNarrativeState(), choicesMade: ['c4_vessel'] };
    assert.notEqual(
      getBossLastStandBeat('director_volkov', stPromise).line,
      getBossLastStandBeat('director_volkov', stVessel).line
    );
  });

  it('produces context-aware replies for all 5 tactical ping states with or without KESTREL-4', () => {
    const contexts: Array<'vent' | 'sniper' | 'boss' | 'clear' | 'contact'> = [
      'vent',
      'sniper',
      'boss',
      'clear',
      'contact',
    ];
    for (const ctx of contexts) {
      const bot = getTacticalPingBeat(ctx, true, 'vera');
      const partner = getTacticalPingBeat(ctx, false, 'vera');
      assert.equal(bot.speaker, 'kestrel');
      assert.equal(partner.speaker, 'kova');
      assert.notEqual(bot.line, partner.line);
    }
  });
});
