import { hashCombine } from '../core/Prng';

export type BountyMetric = 'perfectDeflects' | 'kills' | 'cratesBroken' | 'elitesSlain' | 'empOverrides';

export interface DailyBounty {
  id: string;
  code: string;
  label: string;
  metric: BountyMetric;
  target: number;
  xpReward: number;
}

const BOUNTY_TEMPLATES: readonly Omit<DailyBounty, 'id'>[] = [
  { code: 'CT-01', label: 'Land 4 Perfect Deflects', metric: 'perfectDeflects', target: 4, xpReward: 220 },
  { code: 'CT-02', label: 'Eliminate 10 Hostiles', metric: 'kills', target: 10, xpReward: 200 },
  { code: 'CT-03', label: 'Break 3 Supply Crates', metric: 'cratesBroken', target: 3, xpReward: 160 },
  { code: 'CT-04', label: 'Slay 1 Elite Hostile', metric: 'elitesSlain', target: 1, xpReward: 260 },
  { code: 'CT-05', label: 'Trigger 1 EMP Override', metric: 'empOverrides', target: 1, xpReward: 240 },
  { code: 'CT-06', label: 'Chain 8 Perfect Deflects', metric: 'perfectDeflects', target: 8, xpReward: 340 },
  { code: 'CT-07', label: 'Eliminate 20 Hostiles', metric: 'kills', target: 20, xpReward: 320 },
];

export function getDailyDateKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyBounties(date = new Date()): DailyBounty[] {
  const key = getDailyDateKey(date);
  const numeric =
    date.getUTCFullYear() * 10000 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
  const seed = hashCombine(numeric, 0xb0171e5);
  const pool = [...BOUNTY_TEMPLATES];
  const out: DailyBounty[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = Math.abs(hashCombine(seed, i + 7)) % pool.length;
    const picked = pool.splice(idx, 1)[0];
    out.push({ ...picked, id: `${key}:${picked.code}` });
  }
  return out;
}

export function evaluateDailyBounties(
  bounties: readonly DailyBounty[],
  progress: Record<BountyMetric, number>,
  alreadyClaimed: readonly string[]
): DailyBounty[] {
  const done = new Set(alreadyClaimed);
  return bounties.filter((b) => !done.has(b.id) && (progress[b.metric] ?? 0) >= b.target);
}
