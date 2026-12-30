import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createEnemyFromSpawn, updateEnemy } from '../src/ai/EnemyAI';
import { getComboStyleRank } from '../src/gameplay/CharacterLore';
import { generateSectorLayout } from '../src/procedural/SectorGenerator';
import type { EnemyArchetype } from '../src/core/types';
import type { PlayerEntity } from '../src/gameplay/Entities';

function mkPlayer(x: number, z: number): PlayerEntity {
  return {
    id: 0,
    label: 'P1',
    x,
    z,
    vx: 0,
    vz: 0,
    aimAngle: 0,
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    bleedStacks: 0,
    bleedTimer: 0,
    dashCharges: 2,
    maxDashCharges: 2,
    dashRechargeTimer: 0,
    dashActiveTimer: 0,
    dashDirX: 0,
    dashDirZ: -1,
    dashIframeTimer: 0,
    strikeTimer: 0,
    strikeCooldown: 0,
    strikeSwingDir: 1,
    strikeComboStep: 0,
    strikeFollowupTimer: 0,
    strikeHitIds: new Set(),
    guarding: false,
    guardTimer: 0,
    perfectWindowTimer: 0,
    guardBreakTimer: 0,
    deflectChain: 0,
    deflectChainTimer: 0,
    invulnTimer: 0,
    flashTimer: 0,
    activity: 1,
    actionImpulse: 0,
    squash: 0,
    downed: false,
    reviveProgress: 0,
    ventProgress: 0,
    onVentId: null,
    lastMoveDirX: 0,
    lastMoveDirZ: -1,
    resonanceCharge: 0,
    stealthShieldTimer: 0,
    thermalFootTimer: 0,
  };
}

describe('Wave 83-85 All-Archetype 20s AI Fuzz & Fever Rank', () => {
  it('simulates all 8 enemy archetypes across 20s with zero NaN or runaway positions', () => {
    const archetypes: EnemyArchetype[] = [
      'grunt',
      'breacher',
      'sniper',
      'dasher',
      'turret',
      'parasite',
      'mortar_trooper',
      'shield_beacon',
    ];
    const layout = generateSectorLayout(9001, 2);
    const room = layout.rooms[1];
    const player = mkPlayer(room.centerX + 4, room.centerZ + 4);
    const woundedAlly = createEnemyFromSpawn(
      { id: 'ally_w', archetype: 'grunt', x: room.centerX - 1, z: room.centerZ, facing: 0, roomIndex: room.index },
      2
    );
    woundedAlly.hp = 10;

    for (const arch of archetypes) {
      const en = createEnemyFromSpawn(
        { id: `fz_${arch}`, archetype: arch, x: room.centerX, z: room.centerZ, facing: 0, roomIndex: room.index },
        2
      );
      en.alerted = true;
      en.state = 'chase';
      let actions = 0;
      for (let i = 0; i < 400; i++) {
        updateEnemy(en, {
          dt: 0.05,
          sectorIndex: 2,
          players: [player],
          room,
          obstacles: [],
          allies: [en, woundedAlly],
          spawnProjectile: () => { actions++; },
          onMeleeHit: () => { actions++; },
          onTelegraphTick: () => {},
          onFireSfx: () => {},
          onSpawnHazard: () => { actions++; },
          onHealPulse: () => { actions++; },
        });
        assert.ok(Number.isFinite(en.x) && Number.isFinite(en.z), `NaN on ${arch} step ${i}`);
        assert.ok(Math.hypot(en.x - room.centerX, en.z - room.centerZ) < 26, `Runaway on ${arch}`);
      }
      assert.ok(actions > 0, `Expected ${arch} to act during 20s simulation`);
    }
  });

  it('activates S/S+ ranks cleanly at Combo Fever thresholds', () => {
    assert.equal(getComboStyleRank(8).label, 'S');
    assert.equal(getComboStyleRank(11).label, 'S+');
    assert.notEqual(getComboStyleRank(7).label, 'S');
  });
});
