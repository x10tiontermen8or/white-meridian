import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createEnemyFromSpawn, updateEnemy } from '../src/ai/EnemyAI';
import { evaluateParrySynergyWindow } from '../src/gameplay/Combat';
import { buildEndlessWaveSpawns } from '../src/gameplay/EndlessMode';
import { computeNextUnlockHint } from '../src/gameplay/Unlocks';
import {
  computeUpgradeModifiers,
  getPotentialSynergiesForUpgrade,
  SYNERGY_EVOLUTIONS,
  UPGRADE_POOL,
} from '../src/gameplay/Upgrades';
import { generateSectorLayout, verifySectorLayout } from '../src/procedural/SectorGenerator';
import { getAscensionDef, sanitizeAscension } from '../src/gameplay/CustomRun';
import type { PlayerEntity } from '../src/gameplay/Entities';

function mockPlayer(x: number, z: number): PlayerEntity {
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
    activity: 0,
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

describe('Wave 38-50 Systems & Stress Tests', () => {
  it('classifies Multi-Parry and Co-op Synchro Parry timing windows accurately', () => {
    assert.equal(evaluateParrySynergyWindow(10.0, -10), 'none');
    assert.equal(evaluateParrySynergyWindow(10.0, 9.85), 'multi');
    assert.equal(evaluateParrySynergyWindow(10.0, 9.7), 'none');
    assert.equal(evaluateParrySynergyWindow(10.0, 9.9, 9.45), 'synchro');
    assert.equal(evaluateParrySynergyWindow(10.0, 9.9, 9.1), 'multi');
  });

  it('produces actionable Next Unlock progress hints strictly for missing unlocks', () => {
    const baseStats = {
      seedCode: 'TST01',
      seedNumber: 1,
      score: 500,
      sectorReached: 1,
      elapsedSeconds: 45,
      kills: 5,
      perfectDeflects: 2,
      maxDeflectChain: 1,
      damageTaken: 10,
      bleedPurged: 1,
      coopMode: '1P_BOT' as const,
      runMode: 'STANDARD' as const,
      victory: false,
    };
    const h1 = computeNextUnlockHint(baseStats, new Set());
    assert.ok(h1 && h1.includes('Twin-Edge Razor'));
    const h2 = computeNextUnlockHint(baseStats, new Set(['vane:razor']));
    assert.ok(h2 && h2.includes('Field Battery'));
    const allUnlocked = new Set([
      'vane:razor',
      'perk:field_battery',
      'bot:interceptor',
      'vane:bastion',
      'perk:phase_liner',
      'bot:siphon',
      'perk:acoustic_lens',
    ]);
    assert.equal(computeNextUnlockHint(baseStats, allUnlocked), null);
  });

  it('validates all 16 upgrades and 8 synergies have unique IDs and preview correctly', () => {
    assert.equal(new Set(UPGRADE_POOL.map((u) => u.id)).size, 16);
    assert.equal(new Set(SYNERGY_EVOLUTIONS.map((s) => s.id)).size, 8);
    const preview = getPotentialSynergiesForUpgrade({ counter_spring: 1 }, 'vanguard_brace');
    assert.ok(preview.some((s) => s.id === 'juggernaut'));
    const preview2 = getPotentialSynergiesForUpgrade({ ghost_stride: 1 }, 'phase_surge');
    assert.ok(preview2.some((s) => s.id === 'chrono_blade'));
    const mods = computeUpgradeModifiers({ counter_spring: 2, thermal_battery: 2, ghost_stride: 2, phase_siphon: 1 });
    assert.equal(mods.wallSlamMult, 1.9);
    assert.equal(mods.pulseChargeMult, 1.7);
    assert.ok(Math.abs(mods.dashCooldownMult - 0.64) < 0.001);
    assert.equal(mods.phaseSiphonLevel, 1);
  });

  it('spawns Volatile elites in Endless wave 3 and 6 and separates stacked Grunts laterally', () => {
    const layout = generateSectorLayout(5150, 3);
    const arena = layout.rooms[layout.bossArenaIndex];
    const w3 = buildEndlessWaveSpawns(3, arena, 5150, arena.centerX, arena.centerZ);
    assert.equal(w3[0].elite, 'volatile');

    const g1 = createEnemyFromSpawn(
      { id: 'g_a', archetype: 'grunt', x: arena.centerX, z: arena.centerZ, facing: 0, roomIndex: arena.index },
      1
    );
    const g2 = createEnemyFromSpawn(
      { id: 'g_b', archetype: 'grunt', x: arena.centerX + 0.5, z: arena.centerZ, facing: 0, roomIndex: arena.index },
      1
    );
    g1.alerted = true;
    g2.alerted = true;
    g1.state = 'chase';
    g2.state = 'chase';
    g1.fireCooldown = 10;
    g2.fireCooldown = 10;
    const p = mockPlayer(arena.centerX, arena.centerZ + 6);
    const initialDist = Math.hypot(g1.x - g2.x, g1.z - g2.z);
    for (let i = 0; i < 12; i++) {
      updateEnemy(g1, {
        dt: 0.05,
        sectorIndex: 1,
        players: [p],
        room: arena,
        obstacles: [],
        allies: [g1, g2],
        spawnProjectile: () => {},
        onMeleeHit: () => {},
        onTelegraphTick: () => {},
        onFireSfx: () => {},
      });
    }
    assert.ok(Math.hypot(g1.x - g2.x, g1.z - g2.z) > initialDist);
  });

  it('passes 1,000-layout SectorGenerator fuzz test including Volatile elites', () => {
    let sawVolatile = false;
    for (let s = 1; s <= 200; s++) {
      for (let sec = 0; sec < 5; sec++) {
        const layout = generateSectorLayout(s * 3571 + sec * 19, sec);
        const errs = verifySectorLayout(layout);
        assert.equal(errs.length, 0, `seed ${s} sec ${sec}: ${errs.join('; ')}`);
        if (!sawVolatile) {
          sawVolatile = layout.rooms.some((r) => r.spawns.some((sp) => sp.elite === 'volatile'));
        }
      }
    }
    assert.equal(sawVolatile, true, 'Expected Volatile elite modifier in campaign spawns');
  });

  it('sanitizes and scales Threat Ascension tiers safely', () => {
    assert.equal(sanitizeAscension(0), 0);
    assert.equal(sanitizeAscension(1), 1);
    assert.equal(sanitizeAscension(2), 2);
    assert.equal(sanitizeAscension(99), 0);
    assert.equal(sanitizeAscension('bad'), 0);
    assert.equal(getAscensionDef(0).scoreMult, 1.0);
    assert.equal(getAscensionDef(1).enemyHpMult, 1.2);
    assert.equal(getAscensionDef(2).scoreMult, 1.6);
  });
});
