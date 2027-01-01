import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getCoopReviveBeat, getKestrelStatusBeat } from '../src/gameplay/StoryEngine';

describe('v3.2.0 KESTREL-4 Status & Co-op Revive Comms Beats', () => {
  it('returns distinct worried and recovery beats for KESTREL-4', () => {
    const downV = getKestrelStatusBeat('disabled', 'vera');
    const downK = getKestrelStatusBeat('disabled', 'kova');
    const up = getKestrelStatusBeat('recovered', 'vera');

    assert.equal(downV.speaker, 'vera');
    assert.equal(downK.speaker, 'kova');
    assert.notEqual(downV.line, downK.line);
    assert.equal(up.speaker, 'kestrel');
    assert.ok(up.line.length > 10);
  });

  it('returns reciprocal revive lines for Vera and Kova', () => {
    const rV = getCoopReviveBeat('vera');
    const rK = getCoopReviveBeat('kova');
    assert.equal(rV.speaker, 'vera');
    assert.equal(rK.speaker, 'kova');
    assert.ok(rV.line.includes('Tomasz'));
    assert.ok(rK.line.includes('Vera'));
  });
});
