import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_DOSSIERS,
  computeMasteryRank,
  FIELD_LOGS,
  getComboStyleRank,
  pickCharacterBark,
  SUIT_SKINS,
  SWEEPER_BIOS,
} from '../src/gameplay/CharacterLore';
import { Persistence, type StorageLike } from '../src/gameplay/Persistence';
import {
  computeUpgradeModifiers,
  getActiveSynergies,
  SYNERGY_EVOLUTIONS,
  UPGRADE_POOL,
} from '../src/gameplay/Upgrades';
import { updateEnemy } from '../src/ai/EnemyAI';
import { generateSectorLayout, verifySectorLayout } from '../src/procedural/SectorGenerator';
import type { EnemyEntity, PlayerEntity } from '../src/gameplay/Entities';

function makeStore(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } };
}

describe('Character Development, Lore & Ranks', () => {
  it('defines Vera, Kova, 4 suit skins, 10 unique field logs, and all 5 boss dossiers', () => {
    assert.equal(SWEEPER_BIOS.length, 2);
    assert.equal(SUIT_SKINS.length, 4);
    assert.equal(FIELD_LOGS.length, 10);
    assert.equal(new Set(FIELD_LOGS.map((l) => l.id)).size, 10);
    assert.equal(BOSS_DOSSIERS.length, 5);
  });

  it('computes mastery rank progression and combo style ranks accurately', () => {
    const rookie = computeMasteryRank(
      { totalRuns: 0, totalKills: 0, totalPerfectDeflects: 0, totalCratesBroken: 0, victories: 0, maxChain: 0 },
      0
    );
    assert.equal(rookie.code, 'R01');
    const ace = computeMasteryRank(
      { totalRuns: 10, totalKills: 200, totalPerfectDeflects: 80, totalCratesBroken: 40, victories: 5, maxChain: 9 },
      10
    );
    assert.equal(ace.code, 'R10');
    assert.equal(getComboStyleRank(1).label, 'D');
    assert.equal(getComboStyleRank(6).label, 'A');
    assert.equal(getComboStyleRank(11).label, 'S+');
    assert.ok(pickCharacterBark('parry', 0.5).length > 0);
  });

  it('unlocks suit skins from logs, rank, and victory and clamps audio volumes', () => {
    const p = new Persistence(makeStore());
    assert.deepEqual(p.getUnlockedSkins(), ['ridge']);
    assert.equal(p.collectLog('log_01'), true);
    assert.equal(p.collectLog('log_01'), false);
    assert.equal(p.collectLog('log_02'), true);
    assert.ok(p.getUnlockedSkins().includes('recon'));
    p.addCareerStats({ kills: 60, perfectDeflects: 20, cratesBroken: 10, maxChain: 4, victory: true });
    assert.ok(p.getUnlockedSkins().includes('obsidian'));
    assert.ok(p.getUnlockedSkins().includes('whiteout'));
    p.setAudioVolumes(1.8, -0.5);
    assert.equal(p.state.musicVol, 1);
    assert.equal(p.state.sfxVol, 0);
  });
});

describe('Expanded 16 Upgrades & 8 Synergies', () => {
  it('activates all 8 synergy evolutions and computes new modifier fields', () => {
    assert.equal(UPGRADE_POOL.length, 16);
    assert.equal(SYNERGY_EVOLUTIONS.length, 8);
    const stacks = {
      vanguard_brace: 1,
      overclocked_bevel: 1,
      afterburn_cells: 1,
      phase_surge: 1,
      static_harpoon: 2,
      broadcast_jammer: 1,
      counter_spring: 1,
      thermal_battery: 1,
      ghost_stride: 1,
      phase_siphon: 2,
    };
    const syns = getActiveSynergies(stacks).map((s) => s.id);
    assert.ok(syns.includes('iron_front'));
    assert.ok(syns.includes('nova_step'));
    assert.ok(syns.includes('juggernaut'));
    assert.ok(syns.includes('chrono_blade'));
    const mods = computeUpgradeModifiers(stacks);
    assert.ok(mods.guardDrainMult < 0.7);
    assert.equal(mods.staticHarpoonLevel, 2);
    assert.equal(mods.afterburnLevel, 1);
    assert.equal(mods.jammerLevel, 1);
    assert.ok(mods.wallSlamMult > 1.4);
    assert.ok(mods.pulseChargeMult > 1.3);
    assert.ok(mods.dashCooldownMult < 0.85);
    assert.equal(mods.phaseSiphonLevel, 2);
  });
});

describe('AI Bugfix Regressions & Destructible Crates', () => {
  it('stops dasher attack on wall impact and triggers recover + onWallSlam', () => {
    let slammed = false;
    const dasher: EnemyEntity = {
      id: 'd1',
      archetype: 'dasher',
      roomIndex: 0,
      x: 0.4,
      z: 0,
      y: 0,
      vx: 0,
      vz: 0,
      radius: 0.42,
      facing: 0,
      hp: 40,
      maxHp: 40,
      shieldHp: 0,
      shieldArc: 0,
      elevated: false,
      alerted: true,
      alertTimer: 0,
      state: 'attack',
      stateTimer: 0.25,
      telegraphDuration: 0.5,
      fireCooldown: 0,
      flashTimer: 0,
      staggerTimer: 0,
      patrolA: { x: 0, z: 0 },
      patrolB: { x: 1, z: 0 },
      patrolToB: true,
      telegraphAngle: 0,
      dashDirX: 1,
      dashDirZ: 0,
      wallSlamCooldown: 0,
      paintedTimer: 0,
    };
    const player = { id: 0, x: 5, z: 0, hp: 100, downed: false } as PlayerEntity;
    updateEnemy(dasher, {
      dt: 0.05,
      sectorIndex: 0,
      players: [player],
      room: {
        index: 0, kind: 'combat', shape: 'rect', centerX: 0, centerZ: 0, width: 20, depth: 16,
        obstacles: [], vents: [], barrels: [], spawns: [], entryPoint: { x: 0, z: 5 }, exitPoint: { x: 0, z: -5 },
      },
      obstacles: [{ id: 'w', x: 1.4, z: 0, w: 1, d: 4, h: 2, kind: 'wall', blocksMovement: true, blocksProjectiles: true }],
      spawnProjectile: () => {},
      onMeleeHit: () => {},
      onWallSlam: () => { slammed = true; },
      onTelegraphTick: () => {},
      onFireSfx: () => {},
    });
    assert.equal(slammed, true);
    assert.equal(dasher.state, 'recover');
  });

  it('marks generated crates destructible with valid HP and zero layout errors', () => {
    const layout = generateSectorLayout(1337, 2);
    assert.equal(verifySectorLayout(layout).length, 0);
    const crates = layout.rooms.flatMap((r) => r.obstacles.filter((o) => o.kind === 'crate'));
    for (const c of crates) {
      assert.equal(c.destructible, true);
      assert.equal(c.hp, 45);
    }
  });
});
