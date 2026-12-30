import type { BossId } from '../core/types';

export type SuitSkinId = 'ridge' | 'recon' | 'obsidian' | 'whiteout';

export interface SweeperBio {
  id: 'vera' | 'kova';
  callsign: string;
  fullName: string;
  role: string;
  accent: string;
  bio: string;
  specialty: string;
}

export const SWEEPER_BIOS: readonly SweeperBio[] = [
  {
    id: 'vera',
    callsign: 'VERA // P1',
    fullName: 'Vera Lindholm',
    role: 'Acoustic Field Sweeper',
    accent: '#2563eb',
    bio: 'Former ridge seismographer trained to read dead radio towers by echo alone. She tuned the first Tungsten Vane after Station 04 went dark.',
    specialty: 'Precision deflect chains & signal calibration',
  },
  {
    id: 'kova',
    callsign: 'KOVA // P2',
    fullName: 'Tomasz Kova',
    role: 'Structural Breach Engineer',
    accent: '#f4685b',
    bio: 'Worked the lower spillway reinforcing blast doors during the winter closure. Came back up the shaft carrying the only working thermal seal kit.',
    specialty: 'Flank containment, cover clearing & co-op revive',
  },
];

export interface SuitSkinDef {
  id: SuitSkinId;
  name: string;
  tagline: string;
  unlockHint: string;
  coatHex: number;
  trimHex: number;
  visorHex: number;
  scarfHex: number;
}

export const SUIT_SKINS: readonly SuitSkinDef[] = [
  {
    id: 'ridge',
    name: 'RIDGE PARKA',
    tagline: 'Standard Cold-War alpine shell',
    unlockHint: 'Default issue',
    coatHex: 0xf1f5f9,
    trimHex: 0x2563eb,
    visorHex: 0x7dd3fc,
    scarfHex: 0x2563eb,
  },
  {
    id: 'recon',
    name: 'SIGNAL RECON',
    tagline: 'Muted sage-slate listening rig',
    unlockHint: 'Collect 2 Field Logs',
    coatHex: 0xd9e3dc,
    trimHex: 0x0d9488,
    visorHex: 0x5eead4,
    scarfHex: 0xea6a34,
  },
  {
    id: 'obsidian',
    name: 'VAULT THERMAL',
    tagline: 'Deep-shaft sodium-trimmed carapace',
    unlockHint: 'Reach Mastery Rank R03',
    coatHex: 0x334155,
    trimHex: 0xf59e0b,
    visorHex: 0xfef08a,
    scarfHex: 0xf59e0b,
  },
  {
    id: 'whiteout',
    name: 'WHITEOUT ZERO',
    tagline: 'Ceramic ghost suit for clear runs',
    unlockHint: 'Achieve Victory (Clear Sector 5)',
    coatHex: 0xffffff,
    trimHex: 0xf43f5e,
    visorHex: 0xfda4af,
    scarfHex: 0xf43f5e,
  },
];

export function getSuitSkin(id: SuitSkinId): SuitSkinDef {
  return SUIT_SKINS.find((s) => s.id === id) ?? SUIT_SKINS[0];
}

export interface FieldLogEntry {
  id: string;
  code: string;
  sectorIndex: number;
  title: string;
  line: string;
}

export const FIELD_LOGS: readonly FieldLogEntry[] = [
  {
    id: 'log_01',
    code: 'REC-01',
    sectorIndex: 0,
    title: 'Dead-Band Wake',
    line: 'At 04:12 the snowcats started by themselves. Every antenna rotated toward the floor.',
  },
  {
    id: 'log_02',
    code: 'REC-02',
    sectorIndex: 0,
    title: 'Vane Prototype',
    line: 'Tungsten beveled at 14 degrees throws a rail spike back at twice its exit speed.',
  },
  {
    id: 'log_03',
    code: 'REC-03',
    sectorIndex: 1,
    title: 'Glasshouse Echo',
    line: 'Spore mats grew along the CRT ribbon cables overnight. They hum in B Dorian.',
  },
  {
    id: 'log_04',
    code: 'REC-04',
    sectorIndex: 1,
    title: 'Mimic Protocol',
    line: 'Do not shoot it while it blooms. Throw its own dart back down its throat.',
  },
  {
    id: 'log_05',
    code: 'REC-05',
    sectorIndex: 2,
    title: 'Spillway Order',
    line: 'Volkov sealed the dam ring from inside. Said the wind carried a second voice.',
  },
  {
    id: 'log_06',
    code: 'REC-06',
    sectorIndex: 2,
    title: 'Twin Interlock',
    line: 'Aegis frontal plating stops rifle fire cold. Its rear cooling bay drinks sniper rails.',
  },
  {
    id: 'log_07',
    code: 'REC-07',
    sectorIndex: 3,
    title: 'Thermal Breach',
    line: 'Below 280 meters the steel plates float on rising steam. Keep moving or drop.',
  },
  {
    id: 'log_08',
    code: 'REC-08',
    sectorIndex: 3,
    title: 'Phase-Seal Warning',
    line: 'Cracked armor leaks warmth into the static. Hiding only lets the cold finish you.',
  },
  {
    id: 'log_09',
    code: 'REC-09',
    sectorIndex: 4,
    title: 'The First Broadcast',
    line: 'Station 04 was built to catch a signal from orbit. We dug down and found the mouth.',
  },
  {
    id: 'log_10',
    code: 'REC-10',
    sectorIndex: 4,
    title: 'Volkov Last Tape',
    line: 'When the vault goes dark, parry into the black. The spark shows where I stand.',
  },
];

export interface BossDossier {
  id: BossId;
  code: string;
  name: string;
  sectorLabel: string;
  defeatLog: string;
  tip: string;
}

export const BOSS_DOSSIERS: readonly BossDossier[] = [
  {
    id: 'relay_walker',
    code: 'ARC-01',
    name: 'HELIPAD RELAY-WALKER',
    sectorLabel: 'S01 · ALPINE VILLAGE',
    defeatLog: 'Perimeter strider offline. Lower conservatory seal releasing.',
    tip: 'Dash across mortar rings and parry sweeping orange bursts.',
  },
  {
    id: 'mimic_host',
    code: 'ARC-02',
    name: 'CONSERVATORY MIMIC-HOST',
    sectorLabel: 'S02 · CONSERVATORY',
    defeatLog: 'Bio-relay severed. Spore hum dropping below audible floor.',
    tip: 'Reflect bouncing spore darts to shatter its regen window.',
  },
  {
    id: 'gatekeeper_twins',
    code: 'ARC-03',
    name: 'DAM GATEKEEPER TWINS',
    sectorLabel: 'S03 · SILO RING',
    defeatLog: 'Spillway gatekeepers silenced. Shaft elevator unlocked.',
    tip: 'Bounce the elevated sniper rail into the Aegis unit’s armor.',
  },
  {
    id: 'cryo_leviathan',
    code: 'ARC-04',
    name: 'CRYO-SHAFT LEVIATHAN',
    sectorLabel: 'S04 · BORE-SHAFTS',
    defeatLog: 'Thermal borer stalled. Obsidian vault fissure exposed below.',
    tip: 'Stay off blinking outer floor tiles while weaving sweeping arcs.',
  },
  {
    id: 'director_volkov',
    code: 'ARC-05',
    name: 'DIRECTOR VOLKOV',
    sectorLabel: 'S05 · SIGNAL VAULT',
    defeatLog: 'First Broadcast terminated. Ridge 04 returns to white silence.',
    tip: 'In Phase 3 blackout, Perfect Deflects flare the arena bright.',
  },
];

export function getBossDossier(id: BossId): BossDossier {
  return BOSS_DOSSIERS.find((b) => b.id === id) ?? BOSS_DOSSIERS[0];
}

export interface EnemyIntel {
  code: string;
  name: string;
  threat: string;
  counter: string;
}

export const ENEMY_BESTIARY: readonly EnemyIntel[] = [
  { code: 'E-01', name: 'PATROL GRUNT', threat: 'BURST RIFLE', counter: 'Single cleave staggers; parry burst rounds back for clean siphons.' },
  { code: 'E-02', name: 'SHIELD BREACHER', threat: 'FRONTAL ARMOR', counter: 'Heavy strike cracks guard or flank behind; rail bounces shatter plates.' },
  { code: 'E-03', name: 'RAIL SNIPER', threat: 'LASER LOCK', counter: 'Listen for the charge tick; Perfect Deflect turns the rail beam lethal.' },
  { code: 'E-04', name: 'SPORE DASHER', threat: 'LUNGE CHARGE', counter: 'Sidestep or cleave to slam them into cover for bonus wall-slam damage.' },
  { code: 'E-05', name: 'AUTO-TURRET', threat: 'ELEVATED FIRE', counter: 'Use low cover for sightlines; return steady bolts from distance.' },
  { code: 'E-06', name: 'CRYO PARASITE', threat: 'SWARM RUSH', counter: 'Wide cleaves sweep packs cleanly; dash i-frames break surround rings.' },
  { code: 'E-07', name: 'MORTAR TROOPER', threat: 'ARCING SHELLS', counter: 'Watch shrinking ring telegraphs and stay moving off splash zones.' },
  { code: 'E-08', name: 'SHIELD BEACON', threat: 'ALLY TETHER', counter: 'Break teal repair beams first; kill grants +25% Meridian Pulse charge.' },
];

export interface CareerStats {
  totalRuns: number;
  totalKills: number;
  totalPerfectDeflects: number;
  totalCratesBroken: number;
  victories: number;
  maxChain: number;
  bonusXp?: number;
}

export interface MasteryRank {
  rank: number;
  code: string;
  title: string;
  xp: number;
  nextXp: number;
}

const RANK_TITLES = [
  'LISTENER',
  'SCOUT',
  'SWEEPER',
  'TUNER',
  'BREACHER',
  'WARDEN',
  'INTERCEPTOR',
  'SIGNALIST',
  'VANGUARD',
  'MERIDIAN ACE',
];

export function computeMasteryRank(stats: CareerStats, logsFound: number): MasteryRank {
  const xp =
    stats.totalRuns * 80 +
    stats.totalKills * 12 +
    stats.totalPerfectDeflects * 24 +
    stats.totalCratesBroken * 6 +
    stats.victories * 600 +
    stats.maxChain * 65 +
    logsFound * 150 +
    (stats.bonusXp ?? 0);
  const step = 450;
  const rawIdx = Math.floor(xp / step);
  const idx = Math.max(0, Math.min(RANK_TITLES.length - 1, rawIdx));
  const rank = idx + 1;
  return {
    rank,
    code: `R0${rank > 9 ? rank : rank}`.replace('R010', 'R10'),
    title: RANK_TITLES[idx],
    xp,
    nextXp: idx >= RANK_TITLES.length - 1 ? xp : (idx + 1) * step,
  };
}

export type BarkEvent =
  | 'parry'
  | 'chain'
  | 'stealth'
  | 'bleed'
  | 'vent'
  | 'revive'
  | 'overdrive'
  | 'victory'
  | 'boss'
  | 'crate'
  | 'emote_push';

const BARKS: Record<BarkEvent, readonly string[]> = {
  parry: ['PING!', 'CLEAN!', 'RETURNED!'],
  chain: ['LOCKED IN!', 'RESONANT!', 'ON BEAT!'],
  stealth: ['QUIET.', 'BACKDOOR.', 'SILENCED.'],
  bleed: ['SEAL CRACKED!', 'NEED VENT!'],
  vent: ['STABLE.', 'BREATHING.'],
  revive: ['UP, KOVA!', 'ON YOUR FEET!'],
  overdrive: ['PULSE OUT!', 'CLEAR!'],
  victory: ['SILENCE.', 'MERIDIAN CLEAR.'],
  boss: ['CONTACT!', 'EYES UP.'],
  crate: ['OPEN.', 'SUPPLIES.'],
  emote_push: ['PUSHING!', 'MOVE!'],
};

export function pickCharacterBark(event: BarkEvent, seed = Math.random()): string {
  const list = BARKS[event];
  const idx = Math.floor(Math.abs(seed) * list.length) % list.length;
  return list[idx];
}

export function getComboStyleRank(combo: number): { label: string; color: string } {
  if (combo >= 11) return { label: 'S+', color: '#fef08a' };
  if (combo >= 8) return { label: 'S', color: '#f59e0b' };
  if (combo >= 6) return { label: 'A', color: '#38bdf8' };
  if (combo >= 4) return { label: 'B', color: '#34d399' };
  if (combo >= 2) return { label: 'C', color: '#cbd5e1' };
  return { label: 'D', color: '#94a3b8' };
}
