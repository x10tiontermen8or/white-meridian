import type { RunStats } from '../core/types';

/**
 * Generates a single crisp, telemetry-driven tactical coaching line on Game Over or Victory.
 */
export function buildContextualRunTip(stats: RunStats): string {
  if (stats.victory) {
    if (stats.runMode === 'PURE_SKILL') {
      return 'Mastery confirmed — zero augments used. Share your seed to challenge Ridge Sweepers.';
    }
    if (stats.perfectDeflects >= 10) {
      return 'Clean acoustic rhythm. Try PURE SKILL or DAILY for a higher mastery ceiling.';
    }
    return 'First Broadcast silenced. Try BOSS RUSH to benchmark your split time across all 5 targets.';
  }

  if (stats.perfectDeflects === 0 && stats.elapsedSeconds > 15) {
    return 'Tip: Tap RMB / K right as shots glint gold — Perfect Deflects purge bleed & double speed.';
  }
  if (stats.bleedPurged < 10 && stats.damageTaken >= 60) {
    return 'Tip: Hiding lets Thermal-Static Bleed finish you. Push parries, clean kills, or glowing vents.';
  }
  if (stats.sectorReached === 3) {
    return 'Tip: Bounce the elevated sniper’s rail beam straight into the Aegis Twin’s rear armor.';
  }
  if (stats.sectorReached === 4) {
    return 'Tip: Keep moving off blinking outer plates in Cryo-Shaft while dashing through thermal arcs.';
  }
  if (stats.sectorReached === 5) {
    return 'Tip: In Volkov’s Phase 3 blackout, land a Perfect Deflect to flare the entire vault bright.';
  }
  if (stats.maxDeflectChain <= 1 && stats.sectorReached >= 2) {
    return 'Tip: Chaining 3+ Perfect Deflects triggers Overclock (+speed & +cleave DMG) and fills Pulse [Q].';
  }
  return 'Tip: Shove staggered foes into explosive barrels or ready Thermal Vents for bonus damage.';
}
