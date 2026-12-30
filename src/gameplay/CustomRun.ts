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
