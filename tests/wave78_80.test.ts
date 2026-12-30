import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createBossEntity, updateBoss } from '../src/ai/BossAI';
import { generateSectorLayout } from '../src/procedural/SectorGenerator';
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

describe('Wave 78-80 Full 5-Boss 30-Second Headless Simulation Fuzz', () => {
  it('simulates all 5 bosses across Phase 1 and Phase 2 for 30s with zero NaN or runaway positions', () => {
    for (let sector = 0; sector < 5; sector++) {
      const layout = generateSectorLayout(1000 + sector * 37, sector);
      const room = layout.rooms[layout.bossArenaIndex];
      const boss = createBossEntity(layout.bossId, layout.bossSpawn.x, layout.bossSpawn.z, room);
      boss.active = true;

      let projectilesSpawned = 0;
      let hazardsSpawned = 0;
      const p = mkPlayer(room.centerX, room.centerZ + 5.5);

      for (let step = 0; step < 600; step++) {
        // Orbit player around arena so boss tracks live moving targets across both phases
        const t = step * 0.05;
        p.x = room.centerX + Math.cos(t * 0.8) * 5.0;
        p.z = room.centerZ + Math.sin(t * 0.8) * 5.0;
        if (step === 250) {
          boss.hp = Math.round(boss.maxHp * 0.45); // Force Phase 2 escalation
        }
        if (step === 420 && boss.id === 'director_volkov') {
          boss.hp = Math.round(boss.maxHp * 0.25); // Force Volkov Phase 3 blackout
        }

        updateBoss(boss, {
          dt: 0.05,
          room,
          players: [p],
          obstacles: room.obstacles,
          spawnProjectile: () => {
            projectilesSpawned++;
          },
          spawnHazard: () => {
            hazardsSpawned++;
          },
          spawnParasite: () => {},
          onBossSfx: () => {},
          onShake: () => {},
          onPlayerMeleeHit: () => {},
          onFloatingText: () => {},
        });

        assert.ok(Number.isFinite(boss.x) && Number.isFinite(boss.z), `NaN pos on ${boss.id} step ${step}`);
        assert.ok(
          Math.hypot(boss.x - room.centerX, boss.z - room.centerZ) < 28,
          `Runaway pos on ${boss.id}: (${boss.x}, ${boss.z})`
        );
      }

      assert.ok(
        projectilesSpawned + hazardsSpawned > 0,
        `Expected boss ${boss.id} to execute attacks during 30s simulation`
      );
    }
  });
});
