import { SeededRng, hashCombine } from '../core/Prng';
import type { EnemyArchetype, EnemySpawnDef, RoomDef } from '../core/types';

export function isEndlessUpgradeWave(wave: number): boolean {
  return wave > 0 && wave % 2 === 0;
}

export function isEndlessBossWave(wave: number): boolean {
  return wave > 0 && wave % 5 === 0;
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
    const eliteKind: 'overcharged' | 'cryo' | undefined = isElite
      ? wave % 2 === 0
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
