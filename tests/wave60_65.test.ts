import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { StateMachine } from '../src/core/StateMachine';
import { updateKestrelBot } from '../src/ai/KestrelBotAI';
import { formatEmojiRunGrid } from '../src/ui/RunCardExporter';
import type { BotEntity, PlayerEntity } from '../src/gameplay/Entities';

function mkPlayer(): PlayerEntity {
  return {
    id: 0,
    label: 'P1',
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    aimAngle: 0,
    hp: 80,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    bleedStacks: 2,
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

describe('Wave 60-65 End-to-End Integration Checks', () => {
  it('renders Ascension tier and pact multiplier inside emoji share grids', () => {
    const grid = formatEmojiRunGrid({
      seedCode: 'APEX99',
      seedNumber: 99,
      score: 12345,
      sectorReached: 5,
      elapsedSeconds: 245,
      kills: 42,
      perfectDeflects: 15,
      maxDeflectChain: 6,
      damageTaken: 55,
      bleedPurged: 28,
      coopMode: '1P_BOT',
      runMode: 'STANDARD',
      peakStyleRank: 'S+',
      pactMultiplier: 2.72,
      ascension: 2,
      victory: true,
    });
    assert.ok(grid.includes('A2'));
    assert.ok(grid.includes('×2.72'));
    assert.ok(grid.includes('CLEAR'));
  });

  it('cycles GameStateMachine through full gameplay transitions safely', () => {
    const sm = new StateMachine();
    assert.equal(sm.state, 'TITLE');
    sm.transition('PLAYING');
    sm.transition('PAUSED');
    assert.equal(sm.resumeState, 'PLAYING');
    sm.transition(sm.resumeState);
    assert.equal(sm.state, 'PLAYING');
    sm.transition('UPGRADE');
    sm.transition('SECTOR_CLEAR');
    sm.transition('PLAYING');
    sm.force('VICTORY');
    assert.equal(sm.state, 'VICTORY');
    sm.force('TITLE');
    assert.equal(sm.state, 'TITLE');
  });

  it('drives KESTREL-4 spotter, interceptor, and siphon behaviors safely without NaN', () => {
    const player = mkPlayer();
    for (const behavior of ['spotter', 'interceptor', 'siphon'] as const) {
      let intercepted = 0;
      let siphoned = 0;
      const bot: BotEntity = {
        x: 1,
        z: 1,
        vx: 0,
        vz: 0,
        aimAngle: 0,
        hp: 50,
        maxHp: 50,
        state: 'follow',
        stateTimer: 0,
        disabledTimer: 0,
        fireCooldown: 0,
        interceptCooldown: 0,
        siphonCooldown: 0,
        calloutProjId: null,
        targetEnemyId: null,
        hoverPhase: 0,
        flashTimer: 0,
      };
      updateKestrelBot(bot, {
        dt: 0.05,
        behavior,
        player,
        enemies: [],
        projectiles: [
          {
            id: 'p_in',
            x: 1.5,
            z: 0,
            prevX: 2.5,
            prevZ: 0,
            vx: -10,
            vz: 0,
            radius: 0.2,
            kind: 'bullet',
            damage: 10,
            life: 2,
            maxLife: 2,
            owner: 'enemy',
            deflected: false,
            perfectDeflected: false,
            bouncesLeft: 0,
            chainLeft: 0,
            color: 0xf43f5e,
          },
        ],
        obstacles: [],
        spawnSuppressionPing: () => {},
        onInterceptProjectile: () => {
          intercepted++;
        },
        onSiphonPulse: () => {
          siphoned++;
        },
      });
      assert.ok(Number.isFinite(bot.x) && Number.isFinite(bot.z));
      assert.equal(intercepted, 1);
      if (behavior === 'siphon') assert.equal(siphoned, 1);
    }
  });
});
