import { encodeSeedCode, hashCombine } from '../core/Prng';
import type { DailyMutatorDef, DailyMutatorId, RunMode } from '../core/types';

export const DAILY_MUTATORS: readonly DailyMutatorDef[] = [
  {
    id: 'zero_vents',
    label: 'ZERO VENTS',
    description: 'Thermal vents offline — purge bleed via parries & kills',
  },
  {
    id: 'double_snipers',
    label: 'HIGH-RAIL DRILL',
    description: 'Extra rail-snipers guard every combat room',
  },
  {
    id: 'perma_dusk',
    label: 'PERMA-DUSK',
    description: 'Twilight storm atmosphere across every sector',
  },
  {
    id: 'glass_cannon',
    label: 'GLASS CANNON',
    description: 'Deal +45% DMG but suffer +35% incoming DMG',
  },
  {
    id: 'speed_creep',
    label: 'HYPER BALLISTICS',
    description: 'Enemy shots move +22% faster · parries give +18% Pulse',
  },
  {
    id: 'heavy_fog',
    label: 'WHITE-OUT FOG',
    description: 'Low-visibility ridge mist · +20% score bonus',
  },
];

export interface DailyChallengeInfo {
  dateKey: string;
  seedNumber: number;
  seedCode: string;
  mutator: DailyMutatorDef;
}

export function getDailyChallenge(date = new Date()): DailyChallengeInfo {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const dateKey = `${y}-${m}-${d}`;
  const numeric = y * 10000 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
  const seedNumber = hashCombine(numeric, 0x51a72026);
  const mutator = DAILY_MUTATORS[seedNumber % DAILY_MUTATORS.length];
  return {
    dateKey,
    seedNumber,
    seedCode: encodeSeedCode(seedNumber),
    mutator,
  };
}

export function getMutatorDef(id?: DailyMutatorId): DailyMutatorDef | null {
  if (!id) return null;
  return DAILY_MUTATORS.find((m) => m.id === id) ?? null;
}

const SEED_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function decodeSeedFromCode(code: string): number {
  const clean = code.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
  if (!clean) return 0x1a2b3c4d;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < clean.length; i++) {
    const idx = SEED_ALPHABET.indexOf(clean[i]);
    h ^= idx >= 0 ? idx + 1 : clean.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0 || 0x1a2b3c4d;
}

export function buildChallengeUrl(seedCode: string, mode: RunMode): string {
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://white-meridian.local/';
  const params = new URLSearchParams();
  params.set('seed', seedCode);
  params.set('mode', mode === 'PURE_SKILL' ? 'pure' : 'std');
  return `${base}?${params.toString()}`;
}

export function parseChallengeParams(): { seedCode: string; seedNumber: number; runMode?: RunMode } | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const seed = params.get('seed');
  if (!seed) return null;
  const m = params.get('mode');
  return {
    seedCode: seed.toUpperCase().slice(0, 6),
    seedNumber: decodeSeedFromCode(seed),
    runMode: m === 'pure' ? 'PURE_SKILL' : m === 'std' ? 'STANDARD' : undefined,
  };
}
