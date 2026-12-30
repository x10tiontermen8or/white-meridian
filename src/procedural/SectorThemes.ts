import type { BossId } from '../core/types';

export interface SectorTheme {
  index: number;
  code: string;
  name: string;
  bossId: BossId;
  bossName: string;
  bossSubtitle: string;
  radioLog: string;
  floorKind: 'snow' | 'tile' | 'concrete' | 'cavern' | 'obsidian';
  background: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunOffset: [number, number, number];
  fillColor: number;
  fillIntensity: number;
  floorBase: string;
  floorAccent: string;
  plinthColor: number;
  wallColor: number;
  wallCapColor: number;
  coverColor: number;
  coverAccent: number;
  cabinColor: number;
  cabinRoofColor: number;
  propAccent: number;
  doorColor: number;
  doorGlow: number;
  hazardColor: number;
  ventColor: number;
  accentHex: string;
  musicBpm: number;
  musicScale: readonly number[];
  musicTimber: 'alpine' | 'conservatory' | 'silo' | 'cavern' | 'vault';
  ambientParticleKind: 'snow' | 'spore' | 'dust' | 'steam' | 'ember';
  ambientParticleColor: number;
  subVoidGlow?: number;
}

export const SECTOR_THEMES: readonly SectorTheme[] = [
  {
    index: 0,
    code: 'SECTOR 01',
    name: 'ALPINE RADIO VILLAGE',
    bossId: 'relay_walker',
    bossName: 'HELIPAD RELAY-WALKER',
    bossSubtitle: 'MK-II PERIMETER STRIDER',
    radioLog: 'Ridge line 04 clear. Cabin dishes still humming on the dead band.',
    floorKind: 'snow',
    background: 0xdce8f4,
    fogColor: 0xe3ecf5,
    fogNear: 48,
    fogFar: 98,
    hemiSky: 0xfff3ef,
    hemiGround: 0x8ea9c4,
    hemiIntensity: 1.05,
    sunColor: 0xffebd6,
    sunIntensity: 1.65,
    sunOffset: [18, 28, 16],
    fillColor: 0xaad4f5,
    fillIntensity: 0.45,
    floorBase: '#e8f0f7',
    floorAccent: '#c9dbee',
    plinthColor: 0x627387,
    wallColor: 0xd6dfe8,
    wallCapColor: 0xf4f8fc,
    coverColor: 0xc29a76,
    coverAccent: 0xe9713b,
    cabinColor: 0xc89d76,
    cabinRoofColor: 0xeff5fa,
    propAccent: 0xea6a34,
    doorColor: 0x5c6e80,
    doorGlow: 0x38bdf8,
    hazardColor: 0xf05a28,
    ventColor: 0xf59e0b,
    accentHex: '#38bdf8',
    musicBpm: 94,
    musicScale: [220, 261.63, 293.66, 329.63, 392, 440, 523.25], // A minor pent / airy
    musicTimber: 'alpine',
    ambientParticleKind: 'snow',
    ambientParticleColor: 0xffffff,
  },
  {
    index: 1,
    code: 'SECTOR 02',
    name: 'PREFAB CONSERVATORY',
    bossId: 'mimic_host',
    bossName: 'CONSERVATORY MIMIC-HOST',
    bossSubtitle: 'SPORE-BOUND BIO-RELAY',
    radioLog: 'Glass skylights unbroken, yet moss breathes inside the CRT housings.',
    floorKind: 'tile',
    background: 0xd4e8df,
    fogColor: 0xcfe4da,
    fogNear: 44,
    fogFar: 92,
    hemiSky: 0xf3fff8,
    hemiGround: 0x7ca294,
    hemiIntensity: 1.0,
    sunColor: 0xfff0d4,
    sunIntensity: 1.5,
    sunOffset: [20, 26, 12],
    fillColor: 0x99d9c8,
    fillIntensity: 0.45,
    floorBase: '#d6eadf',
    floorAccent: '#b9d8c8',
    plinthColor: 0x4f6d63,
    wallColor: 0xe4dfd3,
    wallCapColor: 0xf4f2ec,
    coverColor: 0xd8b88c,
    coverAccent: 0xe8836f,
    cabinColor: 0xccb085,
    cabinRoofColor: 0xe4f3ea,
    propAccent: 0xe77f6b,
    doorColor: 0x4e6e65,
    doorGlow: 0x34d399,
    hazardColor: 0xe97157,
    ventColor: 0xf59e0b,
    accentHex: '#34d399',
    musicBpm: 100,
    musicScale: [246.94, 277.18, 329.63, 369.99, 440, 493.88, 554.37], // B Dorian-ish warm
    musicTimber: 'conservatory',
    ambientParticleKind: 'spore',
    ambientParticleColor: 0xf9a89b,
  },
  {
    index: 2,
    code: 'SECTOR 03',
    name: 'LISTENING SILO RING',
    bossId: 'gatekeeper_twins',
    bossName: 'DAM GATEKEEPER TWINS',
    bossSubtitle: 'AEGIS UNIT + HIGH-RAIL SPOTTER',
    radioLog: 'Dusk drops fast over the spillway. Someone rotated the dish after sunset.',
    floorKind: 'concrete',
    background: 0x6f7f94,
    fogColor: 0x76859b,
    fogNear: 40,
    fogFar: 86,
    hemiSky: 0xe6b8ab,
    hemiGround: 0x3e4c5e,
    hemiIntensity: 0.85,
    sunColor: 0xffc69d,
    sunIntensity: 1.45,
    sunOffset: [-22, 18, 16],
    fillColor: 0x7da4cc,
    fillIntensity: 0.5,
    floorBase: '#8a97a8',
    floorAccent: '#717f92',
    plinthColor: 0x3b4654,
    wallColor: 0x9aa6b4,
    wallCapColor: 0xc2cbd6,
    coverColor: 0x667487,
    coverAccent: 0xe2725b,
    cabinColor: 0x778394,
    cabinRoofColor: 0x95a1b0,
    propAccent: 0xe2725b,
    doorColor: 0xc8644f,
    doorGlow: 0xffb347,
    hazardColor: 0xf46c44,
    ventColor: 0xf59e0b,
    accentHex: '#fb923c',
    musicBpm: 108,
    musicScale: [196, 220, 233.08, 293.66, 311.13, 392, 440], // G minor dusk
    musicTimber: 'silo',
    ambientParticleKind: 'dust',
    ambientParticleColor: 0xffdfd1,
  },
  {
    index: 3,
    code: 'SECTOR 04',
    name: 'GEOTHERMAL BORE-SHAFTS',
    bossId: 'cryo_leviathan',
    bossName: 'CRYO-SHAFT LEVIATHAN',
    bossSubtitle: 'SUB-GLACIAL THERMAL BORER',
    radioLog: 'Bedrock temperature spiked twelve degrees. The floor plates are unseating.',
    floorKind: 'cavern',
    background: 0x1b2336,
    fogColor: 0x202a40,
    fogNear: 34,
    fogFar: 74,
    hemiSky: 0x7e97c4,
    hemiGround: 0x2d2940,
    hemiIntensity: 1.05,
    sunColor: 0xffc88a,
    sunIntensity: 1.45,
    sunOffset: [12, 24, 14],
    fillColor: 0x62b7e8,
    fillIntensity: 0.92,
    floorBase: '#3c475e',
    floorAccent: '#2b3549',
    plinthColor: 0x222a3c,
    wallColor: 0x4b5770,
    wallCapColor: 0x6e7e9c,
    coverColor: 0x525e78,
    coverAccent: 0xf59e0b,
    cabinColor: 0x485063,
    cabinRoofColor: 0x5b677f,
    propAccent: 0xf59e0b,
    doorColor: 0x3a4357,
    doorGlow: 0xf59e0b,
    hazardColor: 0xf59e0b,
    ventColor: 0xfb923c,
    accentHex: '#f59e0b',
    musicBpm: 116,
    musicScale: [146.83, 164.81, 174.61, 220, 233.08, 293.66, 329.63], // D Phrygian-ish
    musicTimber: 'cavern',
    ambientParticleKind: 'steam',
    ambientParticleColor: 0xd0e2f7,
    subVoidGlow: 0x243b6b,
  },
  {
    index: 4,
    code: 'SECTOR 05',
    name: 'THE SIGNAL VAULT',
    bossId: 'director_volkov',
    bossName: 'DIRECTOR VOLKOV',
    bossSubtitle: 'THE FIRST BROADCAST',
    radioLog: 'The ridge was never listening. It was waiting for an echo.',
    floorKind: 'obsidian',
    background: 0x16141a,
    fogColor: 0x1c1721,
    fogNear: 36,
    fogFar: 76,
    hemiSky: 0x8a6d68,
    hemiGround: 0x5a2d1d,
    hemiIntensity: 0.95,
    sunColor: 0xffbd75,
    sunIntensity: 1.65,
    sunOffset: [16, 26, 12],
    fillColor: 0xd97352,
    fillIntensity: 0.85,
    floorBase: '#36303d',
    floorAccent: '#282330',
    plinthColor: 0x221d29,
    wallColor: 0x4a4154,
    wallCapColor: 0x73667f,
    coverColor: 0x52485e,
    coverAccent: 0xf5b942,
    cabinColor: 0x383240,
    cabinRoofColor: 0x544a5c,
    propAccent: 0xf5b942,
    doorColor: 0x453b4a,
    doorGlow: 0xf43f5e,
    hazardColor: 0xf43f5e,
    ventColor: 0xfbbf24,
    accentHex: '#f5b942',
    musicBpm: 124,
    musicScale: [130.81, 138.59, 164.81, 196, 207.65, 261.63, 311.13], // C dramatic harmonic
    musicTimber: 'vault',
    ambientParticleKind: 'ember',
    ambientParticleColor: 0xffa852,
    subVoidGlow: 0xe65c2e,
  },
];

export function getSectorTheme(index: number): SectorTheme {
  const clamped = Math.max(0, Math.min(SECTOR_THEMES.length - 1, index));
  return SECTOR_THEMES[clamped];
}
