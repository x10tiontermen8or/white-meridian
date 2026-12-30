import { SeededRng } from '../core/Prng';

export type UpgradeId =
  | 'overclocked_bevel'
  | 'phase_surge'
  | 'cryo_clot'
  | 'ricochet_link'
  | 'kinetic_capacitor'
  | 'acoustic_broadhead'
  | 'thermal_lattice'
  | 'counter_pulse';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  tagline: string;
  icon: UpgradeId;
  accent: string;
  maxStacks: number;
}

export const UPGRADE_POOL: readonly UpgradeDef[] = [
  {
    id: 'overclocked_bevel',
    name: 'OVERCLOCKED BEVEL',
    tagline: '+0.06s parry window · +35% bounce DMG',
    icon: 'overclocked_bevel',
    accent: '#38bdf8',
    maxStacks: 2,
  },
  {
    id: 'phase_surge',
    name: 'PHASE SURGE',
    tagline: 'Dash emits staggering acoustic shockwave',
    icon: 'phase_surge',
    accent: '#f59e0b',
    maxStacks: 2,
  },
  {
    id: 'cryo_clot',
    name: 'CRYO-CLOT',
    tagline: '-30% bleed drain · +4 kill siphon HP',
    icon: 'cryo_clot',
    accent: '#34d399',
    maxStacks: 2,
  },
  {
    id: 'ricochet_link',
    name: 'RICOCHET LINK',
    tagline: 'Deflected shots chain to nearby foe',
    icon: 'ricochet_link',
    accent: '#fbbf24',
    maxStacks: 2,
  },
  {
    id: 'kinetic_capacitor',
    name: 'KINETIC CAPACITOR',
    tagline: '+1 Dash charge · faster stamina regen',
    icon: 'kinetic_capacitor',
    accent: '#60a5fa',
    maxStacks: 2,
  },
  {
    id: 'acoustic_broadhead',
    name: 'ACOUSTIC BROADHEAD',
    tagline: '+28% cleave DMG · stronger shove',
    icon: 'acoustic_broadhead',
    accent: '#fb7185',
    maxStacks: 2,
  },
  {
    id: 'thermal_lattice',
    name: 'THERMAL LATTICE',
    tagline: '+25 max HP · faster vent stabilization',
    icon: 'thermal_lattice',
    accent: '#f97316',
    maxStacks: 2,
  },
  {
    id: 'counter_pulse',
    name: 'COUNTER-PULSE',
    tagline: 'Perfect parry blasts nearby enemies back',
    icon: 'counter_pulse',
    accent: '#2dd4bf',
    maxStacks: 2,
  },
];

export interface SynergyDef {
  id: 'resonant_wake' | 'prism_volley' | 'absolute_zero' | 'sonic_lance';
  name: string;
  tagline: string;
  requires: readonly [UpgradeId, UpgradeId];
  accent: string;
}

export const SYNERGY_EVOLUTIONS: readonly SynergyDef[] = [
  {
    id: 'resonant_wake',
    name: 'RESONANT WAKE',
    tagline: 'Dash leaves crackling stasis traps behind',
    requires: ['phase_surge', 'counter_pulse'],
    accent: '#2dd4bf',
  },
  {
    id: 'prism_volley',
    name: 'PRISM VOLLEY',
    tagline: 'Perfect parries split projectiles into 3',
    requires: ['ricochet_link', 'overclocked_bevel'],
    accent: '#fde047',
  },
  {
    id: 'absolute_zero',
    name: 'ABSOLUTE ZERO',
    tagline: 'Thermal vents erupt in frost shatter nova',
    requires: ['cryo_clot', 'thermal_lattice'],
    accent: '#38bdf8',
  },
  {
    id: 'sonic_lance',
    name: 'SONIC LANCE',
    tagline: 'Cleaves launch forward acoustic wave blades',
    requires: ['acoustic_broadhead', 'kinetic_capacitor'],
    accent: '#fb7185',
  },
];

export function getActiveSynergies(stacks: Record<string, number>): SynergyDef[] {
  return SYNERGY_EVOLUTIONS.filter(
    (s) => (stacks[s.requires[0]] ?? 0) > 0 && (stacks[s.requires[1]] ?? 0) > 0
  );
}

export interface UpgradeModifiers {
  perfectWindowBonus: number;
  deflectDamageMult: number;
  phaseSurgeLevel: number;
  bleedDrainMult: number;
  killSiphonBonus: number;
  perfectHealBonus: number;
  ricochetChains: number;
  extraDashCharges: number;
  staminaRegenMult: number;
  strikeDamageMult: number;
  strikeShoveMult: number;
  maxHpBonus: number;
  ventSpeedMult: number;
  counterPulseLevel: number;
  synergies: Set<SynergyDef['id']>;
}

export function computeUpgradeModifiers(stacks: Record<string, number>): UpgradeModifiers {
  const get = (id: UpgradeId) => stacks[id] ?? 0;
  const synergies = new Set(getActiveSynergies(stacks).map((s) => s.id));
  return {
    perfectWindowBonus: get('overclocked_bevel') * 0.06,
    deflectDamageMult: 1 + get('overclocked_bevel') * 0.35,
    phaseSurgeLevel: get('phase_surge'),
    bleedDrainMult: Math.pow(0.7, get('cryo_clot')),
    killSiphonBonus: get('cryo_clot') * 4,
    perfectHealBonus: get('cryo_clot') * 4,
    ricochetChains: get('ricochet_link'),
    extraDashCharges: get('kinetic_capacitor'),
    staminaRegenMult: 1 + get('kinetic_capacitor') * 0.25,
    strikeDamageMult: 1 + get('acoustic_broadhead') * 0.28,
    strikeShoveMult: 1 + get('acoustic_broadhead') * 0.25,
    maxHpBonus: get('thermal_lattice') * 25,
    ventSpeedMult: 1 + get('thermal_lattice') * 0.35,
    counterPulseLevel: get('counter_pulse'),
    synergies,
  };
}

export function rollUpgradeChoices(
  currentStacks: Record<string, number>,
  rng: SeededRng,
  count = 3
): UpgradeDef[] {
  const eligible = UPGRADE_POOL.filter((u) => (currentStacks[u.id] ?? 0) < u.maxStacks);
  const pool = [...eligible];
  rng.shuffle(pool);
  return pool.slice(0, Math.min(count, pool.length));
}
