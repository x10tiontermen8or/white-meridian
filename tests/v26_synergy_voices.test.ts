import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SYNERGY_EVOLUTIONS } from '../src/gameplay/Upgrades';
import {
  getClutchBleedPurgeBeat,
  getDeflectStreakBeat,
  getSynergyEvolutionBeat,
} from '../src/gameplay/StoryEngine';

describe('v2.6.0 Synergy Voices, Clutch Purges & Deflect Streak Callouts', () => {
  it('provides unique spoken radio reactions for all 8 synergy evolutions', () => {
    const lines = new Set<string>();
    for (const syn of SYNERGY_EVOLUTIONS) {
      const b = getSynergyEvolutionBeat(syn.id, 'vera', true);
      assert.ok(b, `missing synergy beat for ${syn.id}`);
      assert.ok(b.line.length > 20);
      lines.add(b.line);
    }
    assert.equal(lines.size, 8);
    assert.equal(getSynergyEvolutionBeat('nonexistent', 'vera', true), null);
  });

  it('triggers clutch bleed-purge lines only when purging >= 2 bleed stacks', () => {
    assert.equal(getClutchBleedPurgeBeat('vera', true, 0), null);
    assert.equal(getClutchBleedPurgeBeat('vera', true, 1), null);
    assert.ok(getClutchBleedPurgeBeat('vera', true, 2));
    assert.ok(getClutchBleedPurgeBeat('kova', false, 3));
  });

  it('triggers escalating deflect streak beats at 3x, 5x, and 8x chains', () => {
    assert.equal(getDeflectStreakBeat(1, 'vera', true), null);
    assert.equal(getDeflectStreakBeat(2, 'vera', true), null);
    assert.ok(getDeflectStreakBeat(3, 'vera', true));
    assert.ok(getDeflectStreakBeat(5, 'vera', true));
    const b8 = getDeflectStreakBeat(8, 'vera', true);
    assert.equal(b8?.speaker, 'volkov');
  });
});
