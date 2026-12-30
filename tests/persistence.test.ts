import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Persistence, type StorageLike } from '../src/gameplay/Persistence';
import { evaluateNewUnlocks } from '../src/gameplay/Unlocks';
import { StateMachine } from '../src/core/StateMachine';

function makeMemoryStore(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('Persistence & Leaderboards', () => {
  it('recovers gracefully from corrupt storage JSON', () => {
    const p = new Persistence(makeMemoryStore({ white_meridian_save_v1: '{broken' }));
    assert.equal(p.state.coopMode, '1P_BOT');
    assert.equal(p.state.runMode, 'STANDARD');
    assert.ok(p.hasUnlock('vane:standard'));
  });

  it('keeps Standard and Pure-Skill leaderboards strictly separate', () => {
    const p = new Persistence(makeMemoryStore());
    p.recordRun({
      seedCode: 'AAA222',
      seedNumber: 1,
      score: 3200,
      sectorReached: 3,
      elapsedSeconds: 400,
      kills: 20,
      perfectDeflects: 9,
      maxDeflectChain: 3,
      damageTaken: 50,
      bleedPurged: 5,
      coopMode: '1P_BOT',
      runMode: 'STANDARD',
      victory: false,
    });
    assert.equal(p.getBestScore('STANDARD'), 3200);
    assert.equal(p.getBestScore('PURE_SKILL'), 0);
  });

  it('evaluates permanent horizontal unlocks cleanly', () => {
    const unlocks = evaluateNewUnlocks(
      {
        seedCode: 'WIN999',
        seedNumber: 9,
        score: 9000,
        sectorReached: 5,
        elapsedSeconds: 900,
        kills: 60,
        perfectDeflects: 12,
        maxDeflectChain: 4,
        damageTaken: 80,
        bleedPurged: 6,
        coopMode: '1P_BOT',
        runMode: 'STANDARD',
        victory: true,
      },
      new Set(['vane:standard', 'bot:spotter', 'perk:none'])
    );
    const ids = unlocks.map((u) => u.unlockId);
    assert.ok(ids.includes('vane:bastion'));
    assert.ok(ids.includes('vane:razor'));
    assert.ok(ids.includes('bot:interceptor'));
    assert.ok(ids.includes('bot:siphon'));
    assert.ok(ids.includes('perk:acoustic_lens'));
  });
});

describe('StateMachine', () => {
  it('enforces valid state transitions and pause resume tracking', () => {
    const sm = new StateMachine();
    assert.equal(sm.state, 'TITLE');
    assert.equal(sm.transition('PAUSED'), false);
    assert.equal(sm.transition('PLAYING'), true);
    assert.equal(sm.transition('PAUSED'), true);
    assert.equal(sm.resumeState, 'PLAYING');
    assert.equal(sm.transition('PLAYING'), true);
    assert.equal(sm.transition('GAMEOVER'), true);
    assert.equal(sm.transition('PLAYING'), true);
  });
});
