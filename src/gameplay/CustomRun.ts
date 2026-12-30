import type { DailyMutatorId } from '../core/types';
import { DAILY_MUTATORS } from './DailyChallenge';

export const PACT_BONUS: Record<DailyMutatorId, number> = {
  zero_vents: 0.35,
  double_snipers: 0.3,
  perma_dusk: 0.15,
  glass_cannon: 0.4,
  speed_creep: 0.35,
  heavy_fog: 0.25,
};

export function sanitizeMutators(raw: unknown): DailyMutatorId[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set<string>(DAILY_MUTATORS.map((m) => m.id));
  return Array.from(
    new Set(raw.filter((x): x is DailyMutatorId => typeof x === 'string' && valid.has(x)))
  );
}

export function computePactScoreMultiplier(mutators: readonly DailyMutatorId[]): number {
  let mult = 1.0;
  for (const id of new Set(mutators)) {
    mult += PACT_BONUS[id] ?? 0;
  }
  return Number(mult.toFixed(2));
}

export function togglePactMutator(
  current: readonly DailyMutatorId[],
  id: DailyMutatorId
): DailyMutatorId[] {
  const set = new Set(current);
  if (set.has(id)) set.delete(id);
  else set.add(id);
  return Array.from(set);
}

export type AscensionTier = 0 | 1 | 2;

export const ASCENSION_TIERS: readonly {
  tier: AscensionTier;
  code: string;
  label: string;
  enemyHpMult: number;
  scoreMult: number;
}[] = [
  { tier: 0, code: 'A0', label: 'STANDARD', enemyHpMult: 1.0, scoreMult: 1.0 },
  { tier: 1, code: 'A1', label: 'VETERAN +20% HP', enemyHpMult: 1.2, scoreMult: 1.25 },
  { tier: 2, code: 'A2', label: 'APEX +45% HP', enemyHpMult: 1.45, scoreMult: 1.6 },
];

export function sanitizeAscension(raw: unknown): AscensionTier {
  return raw === 1 || raw === 2 ? raw : 0;
}

export function getAscensionDef(tier: AscensionTier | undefined) {
  return ASCENSION_TIERS[tier === 1 || tier === 2 ? tier : 0];
}
