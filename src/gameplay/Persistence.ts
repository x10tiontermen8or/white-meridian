import type {
  AccessibilitySettings,
  CoopMode,
  DailyMutatorId,
  GhostSample,
  LoadoutSelection,
  RunMode,
  RunStats,
} from '../core/types';
import { DEFAULT_UNLOCKS } from './Unlocks';
import { computeMasteryRank, type CareerStats, type SuitSkinId } from './CharacterLore';
import type { DailyBounty } from './Bounties';
import { sanitizeAscension, sanitizeMutators, type AscensionTier } from './CustomRun';
import type { CommsBeat } from './StoryEngine';

export interface LeaderboardEntry {
  score: number;
  sectorReached: number;
  elapsedSeconds: number;
  seedCode: string;
  coopMode: CoopMode;
  victory: boolean;
  timestamp: number;
}

export interface RunHistoryEntry {
  score: number;
  sectorReached: number;
  elapsedSeconds: number;
  seedCode: string;
  runMode: RunMode;
  peakStyleRank: string;
  pactMultiplier?: number;
  ascension?: AscensionTier;
  victory: boolean;
  timestamp: number;
}

export interface PersistedData {
  version: 1;
  muted: boolean;
  musicVol: number;
  sfxVol: number;
  coopMode: CoopMode;
  runMode: RunMode;
  suitSkin: SuitSkinId;
  leadSweeper?: 'vera' | 'kova';
  loadout: LoadoutSelection;
  unlocks: string[];
  achievements: string[];
  claimedBounties?: string[];
  collectedLogs: string[];
  career: CareerStats;
  settings: AccessibilitySettings;
  standardBest: LeaderboardEntry[];
  pureSkillBest: LeaderboardEntry[];
  bossRushBest?: number;
  endlessBestWave?: number;
  endlessBestScore?: number;
  customMutators?: DailyMutatorId[];
  ascension?: AscensionTier;
  bestSectorSplits?: number[];
  runHistory?: RunHistoryEntry[];
  bestGhost?: GhostSample[];
  endingsSeen?: string[];
  bestBond?: number;
  bestResolve?: number;
  maxDrift?: number;
  radioArchive?: CommsBeat[];
  lastChoices?: string[];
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
    musicVol: 0.72,
    sfxVol: 0.9,
    coopMode: '1P_BOT',
    runMode: 'STANDARD',
    suitSkin: 'ridge',
    leadSweeper: 'vera',
    loadout: {
      vane: 'standard',
      bot: 'spotter',
      perk: 'none',
    },
    unlocks: [...DEFAULT_UNLOCKS],
    achievements: [],
    claimedBounties: [],
    collectedLogs: [],
    career: {
      totalRuns: 0,
      totalKills: 0,
      totalPerfectDeflects: 0,
      totalCratesBroken: 0,
      victories: 0,
      maxChain: 0,
    },
    settings: {
      shakeScale: 1.0,
      reducedMotion: false,
      colorblindMode: false,
      graphicsQuality: 'high',
      showFps: false,
      reticleStyle: 'ring',
      showGhost: true,
    },
    standardBest: [],
    pureSkillBest: [],
    runHistory: [],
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

export function formatSplitDelta(
  currentSec: number,
  prevBestSec?: number
): { label: string; tone: 'faster' | 'slower' | 'new' } {
  const cur = Math.max(0, Math.round(currentSec));
  if (prevBestSec === undefined || !Number.isFinite(prevBestSec) || prevBestSec <= 0) {
    return { label: 'NEW PB', tone: 'new' };
  }
  const diff = cur - Math.round(prevBestSec);
  if (diff < 0) return { label: `${diff}s`, tone: 'faster' };
  if (diff === 0) return { label: 'EVEN', tone: 'faster' };
  return { label: `+${diff}s`, tone: 'slower' };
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

      const c = (parsed.career ?? {}) as Partial<CareerStats>;
      return {
        version: 1,
        muted: Boolean(parsed.muted),
        musicVol: typeof parsed.musicVol === 'number' ? Math.max(0, Math.min(1, parsed.musicVol)) : 0.72,
        sfxVol: typeof parsed.sfxVol === 'number' ? Math.max(0, Math.min(1, parsed.sfxVol)) : 0.9,
        coopMode,
        runMode,
        suitSkin:
          parsed.suitSkin === 'recon' ||
          parsed.suitSkin === 'obsidian' ||
          parsed.suitSkin === 'whiteout'
            ? parsed.suitSkin
            : 'ridge',
        leadSweeper: parsed.leadSweeper === 'kova' ? 'kova' : 'vera',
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
        achievements: Array.isArray(parsed.achievements)
          ? Array.from(new Set(parsed.achievements.filter((x): x is string => typeof x === 'string')))
          : [],
        claimedBounties: Array.isArray(parsed.claimedBounties)
          ? Array.from(new Set(parsed.claimedBounties.filter((x): x is string => typeof x === 'string'))).slice(-30)
          : [],
        collectedLogs: Array.isArray(parsed.collectedLogs)
          ? Array.from(new Set(parsed.collectedLogs.filter((x): x is string => typeof x === 'string')))
          : [],
        career: {
          totalRuns: typeof c.totalRuns === 'number' ? Math.max(0, c.totalRuns) : 0,
          totalKills: typeof c.totalKills === 'number' ? Math.max(0, c.totalKills) : 0,
          totalPerfectDeflects: typeof c.totalPerfectDeflects === 'number' ? Math.max(0, c.totalPerfectDeflects) : 0,
          totalCratesBroken: typeof c.totalCratesBroken === 'number' ? Math.max(0, c.totalCratesBroken) : 0,
          victories: typeof c.victories === 'number' ? Math.max(0, c.victories) : 0,
          maxChain: typeof c.maxChain === 'number' ? Math.max(0, c.maxChain) : 0,
          bonusXp: typeof c.bonusXp === 'number' ? Math.max(0, c.bonusXp) : 0,
        },
        settings: {
          shakeScale:
            typeof parsed.settings?.shakeScale === 'number'
              ? Math.max(0, Math.min(1, parsed.settings.shakeScale))
              : 1.0,
          reducedMotion: Boolean(parsed.settings?.reducedMotion),
          colorblindMode: Boolean(parsed.settings?.colorblindMode),
          graphicsQuality:
            parsed.settings?.graphicsQuality === 'fast' || parsed.settings?.graphicsQuality === 'balanced'
              ? parsed.settings.graphicsQuality
              : 'high',
          showFps: Boolean(parsed.settings?.showFps),
          reticleStyle:
            parsed.settings?.reticleStyle === 'cross' || parsed.settings?.reticleStyle === 'dot'
              ? parsed.settings.reticleStyle
              : 'ring',
          showGhost: parsed.settings?.showGhost !== false,
        },
        standardBest: sanitizeEntries(parsed.standardBest),
        pureSkillBest: sanitizeEntries(parsed.pureSkillBest),
        bossRushBest:
          typeof parsed.bossRushBest === 'number' && Number.isFinite(parsed.bossRushBest) && parsed.bossRushBest > 0
            ? parsed.bossRushBest
            : undefined,
        endlessBestWave:
          typeof parsed.endlessBestWave === 'number' && Number.isFinite(parsed.endlessBestWave)
            ? Math.max(0, Math.floor(parsed.endlessBestWave))
            : 0,
        endlessBestScore:
          typeof parsed.endlessBestScore === 'number' && Number.isFinite(parsed.endlessBestScore)
            ? Math.max(0, Math.round(parsed.endlessBestScore))
            : 0,
        customMutators: sanitizeMutators(parsed.customMutators),
        ascension: sanitizeAscension(parsed.ascension),
        bestSectorSplits: Array.isArray(parsed.bestSectorSplits)
          ? parsed.bestSectorSplits
              .slice(0, 5)
              .map((n) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.round(n) : 0))
          : [],
        runHistory: Array.isArray(parsed.runHistory)
          ? parsed.runHistory
              .filter((r): r is RunHistoryEntry => typeof r === 'object' && r !== null && typeof r.seedCode === 'string')
              .slice(0, 10)
          : [],
        bestGhost: Array.isArray(parsed.bestGhost) ? parsed.bestGhost.slice(0, 600) : [],
        endingsSeen: Array.isArray(parsed.endingsSeen)
          ? Array.from(new Set(parsed.endingsSeen.filter((x): x is string => typeof x === 'string')))
          : [],
        bestBond: typeof parsed.bestBond === 'number' && Number.isFinite(parsed.bestBond) ? Math.max(0, Math.min(100, Math.round(parsed.bestBond))) : 0,
        bestResolve: typeof parsed.bestResolve === 'number' && Number.isFinite(parsed.bestResolve) ? Math.max(0, Math.min(100, Math.round(parsed.bestResolve))) : 0,
        maxDrift: typeof parsed.maxDrift === 'number' && Number.isFinite(parsed.maxDrift) ? Math.max(0, Math.min(100, Math.round(parsed.maxDrift))) : 0,
        radioArchive: Array.isArray(parsed.radioArchive)
          ? parsed.radioArchive
              .filter(
                (b): b is CommsBeat =>
                  typeof b === 'object' &&
                  b !== null &&
                  typeof b.id === 'string' &&
                  typeof b.line === 'string' &&
                  (b.speaker === 'vera' || b.speaker === 'kova' || b.speaker === 'kestrel' || b.speaker === 'volkov')
              )
              .slice(-48)
          : [],
        lastChoices: Array.isArray(parsed.lastChoices)
          ? Array.from(new Set(parsed.lastChoices.filter((x): x is string => typeof x === 'string'))).slice(-8)
          : [],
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

  setAudioVolumes(musicVol: number, sfxVol: number): void {
    this.data.musicVol = Math.max(0, Math.min(1, musicVol));
    this.data.sfxVol = Math.max(0, Math.min(1, sfxVol));
    this.save();
  }

  setSuitSkin(skin: SuitSkinId): void {
    this.data.suitSkin = skin;
    this.save();
  }

  setLeadSweeper(id: 'vera' | 'kova'): void {
    this.data.leadSweeper = id;
    this.save();
  }

  setSettings(next: Partial<AccessibilitySettings>): void {
    this.data.settings = {
      shakeScale:
        next.shakeScale !== undefined
          ? Math.max(0, Math.min(1, next.shakeScale))
          : this.data.settings.shakeScale,
      reducedMotion: next.reducedMotion ?? this.data.settings.reducedMotion,
      colorblindMode: next.colorblindMode ?? this.data.settings.colorblindMode,
      graphicsQuality: next.graphicsQuality ?? this.data.settings.graphicsQuality ?? 'high',
      showFps: next.showFps ?? this.data.settings.showFps ?? false,
      reticleStyle:
        next.reticleStyle === 'cross' || next.reticleStyle === 'dot' || next.reticleStyle === 'ring'
          ? next.reticleStyle
          : this.data.settings.reticleStyle ?? 'ring',
      showGhost: next.showGhost ?? this.data.settings.showGhost ?? true,
    };
    this.save();
  }

  getUnlockedSkins(): SuitSkinId[] {
    const out: SuitSkinId[] = ['ridge'];
    if (this.data.collectedLogs.length >= 2) out.push('recon');
    const rank = computeMasteryRank(this.data.career, this.data.collectedLogs.length);
    if (rank.rank >= 3) out.push('obsidian');
    if (this.data.career.victories > 0) out.push('whiteout');
    return out;
  }

  collectLog(logId: string): boolean {
    if (this.data.collectedLogs.includes(logId)) return false;
    this.data.collectedLogs.push(logId);
    this.save();
    return true;
  }

  unlockAchievements(ids: readonly string[]): string[] {
    const added: string[] = [];
    for (const id of ids) {
      if (!this.data.achievements.includes(id)) {
        this.data.achievements.push(id);
        added.push(id);
      }
    }
    if (added.length > 0) this.save();
    return added;
  }

  claimBounties(bounties: readonly DailyBounty[]): DailyBounty[] {
    const arr = (this.data.claimedBounties ??= []);
    const claimed: DailyBounty[] = [];
    for (const b of bounties) {
      if (!arr.includes(b.id)) {
        arr.push(b.id);
        this.data.career.bonusXp = (this.data.career.bonusXp ?? 0) + b.xpReward;
        claimed.push(b);
      }
    }
    if (claimed.length > 0) {
      if (arr.length > 30) arr.splice(0, arr.length - 30);
      this.save();
    }
    return claimed;
  }

  addCareerStats(delta: {
    kills: number;
    perfectDeflects: number;
    cratesBroken: number;
    maxChain: number;
    victory: boolean;
  }): void {
    this.data.career.totalRuns += 1;
    this.data.career.totalKills += delta.kills;
    this.data.career.totalPerfectDeflects += delta.perfectDeflects;
    this.data.career.totalCratesBroken += delta.cratesBroken;
    this.data.career.maxChain = Math.max(this.data.career.maxChain, delta.maxChain);
    if (delta.victory) this.data.career.victories += 1;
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

  setCustomMutators(ids: readonly DailyMutatorId[]): void {
    this.data.customMutators = sanitizeMutators(ids);
    this.save();
  }

  setAscension(tier: AscensionTier): void {
    this.data.ascension = sanitizeAscension(tier);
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
    const hist = (this.data.runHistory ??= []);
    hist.unshift({
      score: entry.score,
      sectorReached: entry.sectorReached,
      elapsedSeconds: entry.elapsedSeconds,
      seedCode: entry.seedCode,
      runMode: stats.runMode,
      peakStyleRank: stats.peakStyleRank ?? 'D',
      pactMultiplier: stats.pactMultiplier,
      ascension: this.data.ascension,
      victory: entry.victory,
      timestamp: entry.timestamp,
    });
    if (hist.length > 10) hist.length = 10;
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

  recordEndlessResult(wave: number, score: number): void {
    let changed = false;
    if (wave > (this.data.endlessBestWave ?? 0)) {
      this.data.endlessBestWave = wave;
      changed = true;
    }
    const sc = Math.round(score);
    if (sc > (this.data.endlessBestScore ?? 0)) {
      this.data.endlessBestScore = sc;
      changed = true;
    }
    if (changed) this.save();
  }

  recordSectorSplit(
    sectorIndex: number,
    elapsedSeconds: number
  ): { label: string; tone: 'faster' | 'slower' | 'new' } {
    const idx = Math.max(0, Math.min(4, sectorIndex));
    const cur = Math.max(1, Math.round(elapsedSeconds));
    const arr = (this.data.bestSectorSplits ??= []);
    const prev = arr[idx] && arr[idx] > 0 ? arr[idx] : undefined;
    const res = formatSplitDelta(cur, prev);
    if (prev === undefined || cur < prev) {
      arr[idx] = cur;
      this.save();
    }
    return res;
  }

  recordNarrativeStats(bond: number, resolve: number, drift: number, endingId?: string): boolean {
    let changed = false;
    const b = Math.max(0, Math.min(100, Math.round(bond)));
    const r = Math.max(0, Math.min(100, Math.round(resolve)));
    const d = Math.max(0, Math.min(100, Math.round(drift)));
    if (b > (this.data.bestBond ?? 0)) {
      this.data.bestBond = b;
      changed = true;
    }
    if (r > (this.data.bestResolve ?? 0)) {
      this.data.bestResolve = r;
      changed = true;
    }
    if (d > (this.data.maxDrift ?? 0)) {
      this.data.maxDrift = d;
      changed = true;
    }
    let isNewEnding = false;
    if (endingId) {
      const seen = (this.data.endingsSeen ??= []);
      if (!seen.includes(endingId)) {
        seen.push(endingId);
        isNewEnding = true;
        changed = true;
      }
    }
    if (changed) this.save();
    return isNewEnding;
  }

  archiveCommsBeats(beats: readonly CommsBeat[]): number {
    if (beats.length === 0) return 0;
    const arch = (this.data.radioArchive ??= []);
    let added = 0;
    for (const b of beats) {
      if (!arch.some((x) => x.id === b.id)) {
        arch.push({ id: b.id, speaker: b.speaker, mood: b.mood, line: b.line });
        added++;
      }
    }
    if (arch.length > 48) {
      arch.splice(0, arch.length - 48);
    }
    if (added > 0) this.save();
    return added;
  }

  recordRunChoices(choices: readonly string[]): void {
    this.data.lastChoices = Array.from(new Set(choices)).slice(-8);
    this.save();
  }

  exportSaveJson(): string {
    return JSON.stringify(this.data, null, 2);
  }

  importSaveJson(raw: string): boolean {
    try {
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) return false;
      this.storage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      this.data = this.load();
      return true;
    } catch {
      return false;
    }
  }

  resetAll(): void {
    this.data = createDefaultData();
    this.save();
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
