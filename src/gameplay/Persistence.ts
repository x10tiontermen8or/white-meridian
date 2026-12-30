import type { CoopMode, GhostSample, LoadoutSelection, RunMode, RunStats } from '../core/types';
import { DEFAULT_UNLOCKS } from './Unlocks';

export interface LeaderboardEntry {
  score: number;
  sectorReached: number;
  elapsedSeconds: number;
  seedCode: string;
  coopMode: CoopMode;
  victory: boolean;
  timestamp: number;
}

export interface PersistedData {
  version: 1;
  muted: boolean;
  coopMode: CoopMode;
  runMode: RunMode;
  loadout: LoadoutSelection;
  unlocks: string[];
  standardBest: LeaderboardEntry[];
  pureSkillBest: LeaderboardEntry[];
  bossRushBest?: number;
  bestGhost?: GhostSample[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const STORAGE_KEY = 'white_meridian_save_v1';
const MAX_LEADERBOARD_ENTRIES = 8;

const memoryFallbackMap = new Map<string, string>();
const memoryStorage: StorageLike = {
  getItem: (key) => memoryFallbackMap.get(key) ?? null,
  setItem: (key, value) => {
    memoryFallbackMap.set(key, value);
  },
};

function createDefaultData(): PersistedData {
  return {
    version: 1,
    muted: false,
    coopMode: '1P_BOT',
    runMode: 'STANDARD',
    loadout: {
      vane: 'standard',
      bot: 'spotter',
      perk: 'none',
    },
    unlocks: [...DEFAULT_UNLOCKS],
    standardBest: [],
    pureSkillBest: [],
  };
}

function getSafeStorage(override?: StorageLike): StorageLike {
  if (override) return override;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = '__wm_probe__';
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    }
  } catch {
    return memoryStorage;
  }
  return memoryStorage;
}

function sanitizeEntries(raw: unknown): LeaderboardEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is LeaderboardEntry => {
      return (
        typeof entry === 'object' &&
        entry !== null &&
        typeof (entry as LeaderboardEntry).score === 'number' &&
        Number.isFinite((entry as LeaderboardEntry).score)
      );
    })
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

export class Persistence {
  private storage: StorageLike;
  private data: PersistedData;

  constructor(storage?: StorageLike) {
    this.storage = getSafeStorage(storage);
    this.data = this.load();
  }

  get state(): PersistedData {
    return this.data;
  }

  private load(): PersistedData {
    const fallback = createDefaultData();
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      if (!parsed || typeof parsed !== 'object') return fallback;

      const unlocks = new Set<string>(DEFAULT_UNLOCKS);
      if (Array.isArray(parsed.unlocks)) {
        for (const id of parsed.unlocks) {
          if (typeof id === 'string') unlocks.add(id);
        }
      }

      const coopMode: CoopMode =
        parsed.coopMode === '1P_SOLO' || parsed.coopMode === '2P_COOP' ? parsed.coopMode : '1P_BOT';
      const runMode: RunMode = parsed.runMode === 'PURE_SKILL' ? 'PURE_SKILL' : 'STANDARD';

      return {
        version: 1,
        muted: Boolean(parsed.muted),
        coopMode,
        runMode,
        loadout: {
          vane:
            parsed.loadout?.vane === 'bastion' || parsed.loadout?.vane === 'razor'
              ? parsed.loadout.vane
              : 'standard',
          bot:
            parsed.loadout?.bot === 'interceptor' || parsed.loadout?.bot === 'siphon'
              ? parsed.loadout.bot
              : 'spotter',
          perk:
            parsed.loadout?.perk === 'field_battery' ||
            parsed.loadout?.perk === 'phase_liner' ||
            parsed.loadout?.perk === 'acoustic_lens'
              ? parsed.loadout.perk
              : 'none',
        },
        unlocks: Array.from(unlocks),
        standardBest: sanitizeEntries(parsed.standardBest),
        pureSkillBest: sanitizeEntries(parsed.pureSkillBest),
        bossRushBest: typeof parsed.bossRushBest === 'number' ? parsed.bossRushBest : undefined,
        bestGhost: Array.isArray(parsed.bestGhost) ? parsed.bestGhost.slice(0, 600) : [],
      };
    } catch {
      return fallback;
    }
  }

  save(): void {
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Storage quota or privacy mode fallback — ignore cleanly.
    }
  }

  setMuted(muted: boolean): void {
    this.data.muted = muted;
    this.save();
  }

  setCoopMode(mode: CoopMode): void {
    this.data.coopMode = mode;
    this.save();
  }

  setRunMode(mode: RunMode): void {
    this.data.runMode = mode;
    this.save();
  }

  setLoadout(loadout: LoadoutSelection): void {
    this.data.loadout = { ...loadout };
    this.save();
  }

  addUnlocks(ids: string[]): void {
    let changed = false;
    for (const id of ids) {
      if (!this.data.unlocks.includes(id)) {
        this.data.unlocks.push(id);
        changed = true;
      }
    }
    if (changed) this.save();
  }

  hasUnlock(id: string): boolean {
    return this.data.unlocks.includes(id);
  }

  recordRun(stats: RunStats): LeaderboardEntry[] {
    const entry: LeaderboardEntry = {
      score: Math.round(stats.score),
      sectorReached: stats.sectorReached,
      elapsedSeconds: Math.round(stats.elapsedSeconds),
      seedCode: stats.seedCode,
      coopMode: stats.coopMode,
      victory: stats.victory,
      timestamp: Date.now(),
    };
    const board =
      stats.runMode === 'PURE_SKILL' ? this.data.pureSkillBest : this.data.standardBest;
    board.push(entry);
    board.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.sectorReached !== a.sectorReached) return b.sectorReached - a.sectorReached;
      return a.elapsedSeconds - b.elapsedSeconds;
    });
    if (board.length > MAX_LEADERBOARD_ENTRIES) {
      board.length = MAX_LEADERBOARD_ENTRIES;
    }
    this.save();
    return board;
  }

  getBestScore(mode: RunMode): number {
    const board = mode === 'PURE_SKILL' ? this.data.pureSkillBest : this.data.standardBest;
    return board.length > 0 ? board[0].score : 0;
  }

  saveGhost(samples: GhostSample[], score: number): void {
    const prevBest = this.getBestScore(this.data.runMode);
    if (score >= prevBest && samples.length > 2) {
      this.data.bestGhost = samples.slice(0, 600);
      this.save();
    }
  }

  recordBossRushTime(elapsedSeconds: number): void {
    const t = Math.round(elapsedSeconds);
    if (!this.data.bossRushBest || t < this.data.bossRushBest) {
      this.data.bossRushBest = t;
      this.save();
    }
  }

  async syncOptionalOnlineLeaderboard(stats: RunStats): Promise<boolean> {
    // Optional Supabase leaderboard hook — safe local no-op unless explicitly configured via global config.
    const cfg = (
      globalThis as unknown as {
        __WM_SUPABASE__?: { url?: string; anonKey?: string };
      }
    ).__WM_SUPABASE__;
    if (!cfg?.url || !cfg.anonKey || typeof fetch === 'undefined') return false;
    try {
      const res = await fetch(`${cfg.url}/rest/v1/leaderboard`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.anonKey,
          Authorization: `Bearer ${cfg.anonKey}`,
        },
        body: JSON.stringify({
          seed_code: stats.seedCode,
          score: Math.round(stats.score),
          sector: stats.sectorReached,
          mode: stats.runMode,
          victory: stats.victory,
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}
