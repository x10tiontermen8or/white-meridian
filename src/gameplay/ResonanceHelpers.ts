export type ComboMilestone = 0 | 5 | 8 | 12;

export function getComboMilestone(prevCombo: number, nextCombo: number): ComboMilestone {
  const milestones: readonly ComboMilestone[] = [12, 8, 5];
  for (const m of milestones) {
    if (prevCombo < m && nextCombo >= m) return m;
  }
  return 0;
}

/**
 * Smooth ease-out time scale for cinematic boss defeat slow-mo beat (0.22x -> 1.0x).
 */
export function computeBossSlowMoScale(remainingSec: number, durationSec = 0.68): number {
  if (remainingSec <= 0 || durationSec <= 0) return 1.0;
  const elapsed = Math.max(0, Math.min(1, 1 - remainingSec / durationSec));
  const smooth = elapsed * elapsed * (3 - 2 * elapsed);
  return 0.22 + smooth * 0.78;
}

/**
 * Defensive knockback wave fired when a Field Sweeper finishes purging at a Thermal Vent.
 */
export function computeVentOverloadKnockback(
  ventX: number,
  ventZ: number,
  enemyX: number,
  enemyZ: number,
  radius = 4.4
): { hit: boolean; vx: number; vz: number; dmg: number } {
  const dx = enemyX - ventX;
  const dz = enemyZ - ventZ;
  const dist = Math.hypot(dx, dz);
  if (dist > radius) return { hit: false, vx: 0, vz: 0, dmg: 0 };
  const nx = dist > 0.001 ? dx / dist : 1;
  const nz = dist > 0.001 ? dz / dist : 0;
  const falloff = 1 - (dist / radius) * 0.45;
  return {
    hit: true,
    vx: nx * 13.5 * falloff,
    vz: nz * 13.5 * falloff,
    dmg: Math.round(18 * falloff),
  };
}
