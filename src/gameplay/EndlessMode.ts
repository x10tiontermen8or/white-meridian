import { SeededRng, hashCombine } from '../core/Prng';
import type { EnemyArchetype, EnemySpawnDef, RoomDef } from '../core/types';

export function isEndlessUpgradeWave(wave: number): boolean {
  return wave > 0 && wave % 2 === 0;
}

export function isEndlessBossWave(wave: number): boolean {
  return wave > 0 && wave % 5 === 0;
}

const ENDLESS_THEME_CYCLE = [3, 4, 2] as const;

export function getEndlessThemeSectorIndex(wave: number): number {
  const safeWave = Math.max(1, Math.floor(wave));
  const tier = Math.floor((safeWave - 1) / 5) % ENDLESS_THEME_CYCLE.length;
  return ENDLESS_THEME_CYCLE[tier];
}

export function formatRushTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function clampOverclockTimer(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  return Math.max(0, Math.min(4.0, seconds));
}

export function computeEndlessBossHp(baseHp: number, wave: number): number {
  const safeBase = Math.max(100, Number.isFinite(baseHp) ? baseHp : 640);
  const safeWave = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1));
  return Math.round(safeBase * (0.7 + safeWave * 0.08));
}

export function buildEndlessWaveSpawns(
  wave: number,
  arena: RoomDef,
  seed: number,
  playerX: number,
  playerZ: number
): EnemySpawnDef[] {
  const rng = new SeededRng(hashCombine(seed, wave * 977));
  const count = Math.min(12, 3 + Math.floor(wave * 1.15));
  const pool: EnemyArchetype[] = ['grunt', 'grunt', 'dasher'];
  if (wave >= 2) pool.push('sniper', 'parasite');
  if (wave >= 3) pool.push('breacher', 'mortar_trooper');
  if (wave >= 4) pool.push('shield_beacon', 'sniper');

  const maxR = Math.max(5.5, (arena.radius ?? 11.5) - 2.4);
  const spawns: EnemySpawnDef[] = [];

  for (let i = 0; i < count; i++) {
    const archetype = rng.pick(pool);
    let sx = arena.centerX;
    let sz = arena.centerZ;
    for (let attempt = 0; attempt < 12; attempt++) {
      const ang = (i / count) * Math.PI * 2 + rng.range(-0.35, 0.35);
      const rad = rng.range(maxR * 0.55, maxR);
      const cx = arena.centerX + Math.cos(ang) * rad;
      const cz = arena.centerZ + Math.sin(ang) * rad;
      if (Math.hypot(cx - playerX, cz - playerZ) < 4.2) continue;
      const blocked = arena.obstacles.some(
        (o) =>
          o.blocksMovement &&
          Math.abs(cx - o.x) < o.w * 0.5 + 0.9 &&
          Math.abs(cz - o.z) < o.d * 0.5 + 0.9
      );
      if (!blocked) {
        sx = cx;
        sz = cz;
        break;
      }
    }
    const isElite = wave >= 3 && i === 0;
    const eliteKind: 'overcharged' | 'cryo' | 'volatile' | undefined = isElite
      ? wave % 3 === 0
        ? 'volatile'
        : wave % 2 === 0
          ? 'cryo'
          : 'overcharged'
      : undefined;

    spawns.push({
      id: `end_w${wave}_${i}`,
      archetype,
      x: sx,
      z: sz,
      facing: Math.atan2(playerZ - sz, playerX - sx),
      roomIndex: arena.index,
      elite: eliteKind,
    });
  }
  return spawns;
}
