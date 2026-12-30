import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChallengeUrl,
  decodeSeedFromCode,
  getDailyChallenge,
} from '../src/gameplay/DailyChallenge';
import {
  computeUpgradeModifiers,
  getActiveSynergies,
} from '../src/gameplay/Upgrades';
import { Persistence, type StorageLike } from '../src/gameplay/Persistence';

function makeMemoryStore(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('DailyChallenge', () => {
  it('computes identical UTC daily challenge for the same day and varies across days', () => {
    const a = getDailyChallenge(new Date('2026-12-30T01:00:00Z'));
    const b = getDailyChallenge(new Date('2026-12-30T23:55:00Z'));
    const c = getDailyChallenge(new Date('2026-12-31T00:05:00Z'));
    assert.equal(a.dateKey, '2026-12-30');
    assert.equal(a.seedNumber, b.seedNumber);
    assert.equal(a.seedCode, b.seedCode);
    assert.equal(a.mutator.id, b.mutator.id);
    assert.notEqual(a.seedNumber, c.seedNumber);
  });

  it('decodes seed codes deterministically and builds challenge URLs', () => {
    const s1 = decodeSeedFromCode('ab23cd');
    const s2 = decodeSeedFromCode('AB-23-CD');
    assert.equal(s1, s2);
    const url = buildChallengeUrl('AB23CD', 'PURE_SKILL');
    assert.ok(url.includes('seed=AB23CD'));
    assert.ok(url.includes('mode=pure'));
  });
});

describe('Synergy Evolutions', () => {
  it('activates evolved synergies when paired upgrades are stacked', () => {
    assert.equal(getActiveSynergies({ phase_surge: 1 }).length, 0);
    const syn = getActiveSynergies({
      phase_surge: 1,
      counter_pulse: 1,
      ricochet_link: 1,
      overclocked_bevel: 1,
      cryo_clot: 1,
      thermal_lattice: 1,
      acoustic_broadhead: 1,
      kinetic_capacitor: 1,
    });
    assert.equal(syn.length, 4);
    const mods = computeUpgradeModifiers({ acoustic_broadhead: 1, kinetic_capacitor: 1 });
    assert.ok(mods.synergies.has('sonic_lance'));
    assert.ok(!mods.synergies.has('prism_volley'));
  });
});

describe('Ghost Replay, Boss Rush & Optional Online Sync', () => {
  it('saves ghost only when matching or beating best score and tracks lowest Boss Rush time', async () => {
    const p = new Persistence(makeMemoryStore());
    const samples = [
      { t: 0.4, x: 1, z: 2, s: 0 },
      { t: 0.8, x: 2, z: 3, s: 0 },
      { t: 1.2, x: 3, z: 4, s: 0 },
    ];
    p.saveGhost(samples, 500);
    assert.equal(p.state.bestGhost?.length, 3);

    p.recordRun({
      seedCode: 'TST111',
      seedNumber: 42,
      score: 1200,
      sectorReached: 2,
      elapsedSeconds: 180,
      kills: 10,
      perfectDeflects: 4,
      maxDeflectChain: 2,
      damageTaken: 20,
      bleedPurged: 2,
      coopMode: '1P_BOT',
      runMode: 'STANDARD',
      victory: false,
    });
    // Lower score must NOT overwrite best ghost
    p.saveGhost([{ t: 0, x: 0, z: 0, s: 0 }, { t: 1, x: 0, z: 0, s: 0 }, { t: 2, x: 0, z: 0, s: 0 }, { t: 3, x: 0, z: 0, s: 0 }], 800);
    assert.equal(p.state.bestGhost?.length, 3);

    p.recordBossRushTime(210);
    assert.equal(p.state.bossRushBest, 210);
    p.recordBossRushTime(290);
    assert.equal(p.state.bossRushBest, 210);
    p.recordBossRushTime(175);
    assert.equal(p.state.bossRushBest, 175);

    const synced = await p.syncOptionalOnlineLeaderboard({
      seedCode: 'TST111',
      seedNumber: 42,
      score: 1200,
      sectorReached: 2,
      elapsedSeconds: 180,
      kills: 10,
      perfectDeflects: 4,
      maxDeflectChain: 2,
      damageTaken: 20,
      bleedPurged: 2,
      coopMode: '1P_BOT',
      runMode: 'STANDARD',
      victory: false,
    });
    assert.equal(synced, false);
  });
});
