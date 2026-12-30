import type {
  BotBehaviorId,
  RunStats,
  StartingPerkId,
  VaneVariantId,
} from '../core/types';

export interface VaneVariantDef {
  id: VaneVariantId;
  name: string;
  tagline: string;
  unlockHint: string;
  strikeDamageMult: number;
  strikeArcMult: number;
  strikeReachMult: number;
  doubleCleave: boolean;
  guardArcMult: number;
  perfectWindowDelta: number;
  deflectDamageMult: number;
  dashSpeedMult: number;
  bladeColor: number;
}

export const VANE_VARIANTS: readonly VaneVariantDef[] = [
  {
    id: 'standard',
    name: 'MERIDIAN VANE',
    tagline: 'Balanced tungsten slab · crisp parry arc',
    unlockHint: 'Default issue',
    strikeDamageMult: 1.0,
    strikeArcMult: 1.0,
    strikeReachMult: 1.0,
    doubleCleave: false,
    guardArcMult: 1.0,
    perfectWindowDelta: 0,
    deflectDamageMult: 1.0,
    dashSpeedMult: 1.0,
    bladeColor: 0x38bdf8,
  },
  {
    id: 'bastion',
    name: 'HEAVY BASTION',
    tagline: 'Wide shield arc · heavy shove · slower dash',
    unlockHint: 'Reach Sector 2 Boss',
    strikeDamageMult: 1.15,
    strikeArcMult: 1.24,
    strikeReachMult: 1.08,
    doubleCleave: false,
    guardArcMult: 1.28,
    perfectWindowDelta: 0.04,
    deflectDamageMult: 1.1,
    dashSpeedMult: 0.88,
    bladeColor: 0xf59e0b,
  },
  {
    id: 'razor',
    name: 'TWIN-EDGE RAZOR',
    tagline: 'Tight parry · double cleave · brisk dash',
    unlockHint: 'Score a 3x Perfect Deflect chain',
    strikeDamageMult: 0.78,
    strikeArcMult: 0.92,
    strikeReachMult: 1.12,
    doubleCleave: true,
    guardArcMult: 0.8,
    perfectWindowDelta: -0.04,
    deflectDamageMult: 1.4,
    dashSpeedMult: 1.1,
    bladeColor: 0xfb7185,
  },
];

export interface BotBehaviorDef {
  id: BotBehaviorId;
  name: string;
  tagline: string;
  unlockHint: string;
  lensColor: number;
}

export const BOT_BEHAVIORS: readonly BotBehaviorDef[] = [
  {
    id: 'spotter',
    name: 'SPOTTER',
    tagline: 'Paints snipers · flags deflectable fire',
    unlockHint: 'Default issue',
    lensColor: 0x38bdf8,
  },
  {
    id: 'interceptor',
    name: 'INTERCEPTOR',
    tagline: 'Intercepts stray shots · brisk suppression',
    unlockHint: 'Clear Sector 1 Boss',
    lensColor: 0xfbbf24,
  },
  {
    id: 'siphon',
    name: 'SIPHON-RELAY',
    tagline: 'Pulses faint bleed-purge near player',
    unlockHint: 'Clear Sector 3',
    lensColor: 0x34d399,
  },
];

export interface StartingPerkDef {
  id: StartingPerkId;
  name: string;
  tagline: string;
  unlockHint: string;
}

export const STARTING_PERKS: readonly StartingPerkDef[] = [
  {
    id: 'none',
    name: 'STANDARD KIT',
    tagline: 'Unmodified field loadout',
    unlockHint: 'Default issue',
  },
  {
    id: 'field_battery',
    name: 'FIELD BATTERY',
    tagline: '+20% stamina recharge rate',
    unlockHint: 'Deflect 8 shots in one run',
  },
  {
    id: 'phase_liner',
    name: 'PHASE LINER',
    tagline: '-15% bleed drain speed',
    unlockHint: 'Purge bleed 4 times in one run',
  },
  {
    id: 'acoustic_lens',
    name: 'ACOUSTIC LENS',
    tagline: '+15% deflected shot damage',
    unlockHint: 'Clear the Signal Vault (Victory)',
  },
];

export interface UnlockEvaluation {
  unlockId: string;
  label: string;
}

export const DEFAULT_UNLOCKS: readonly string[] = [
  'vane:standard',
  'bot:spotter',
  'perk:none',
];

export function evaluateNewUnlocks(
  stats: RunStats,
  existing: Set<string>
): UnlockEvaluation[] {
  const earned: UnlockEvaluation[] = [];
  const check = (id: string, label: string, cond: boolean) => {
    if (cond && !existing.has(id)) {
      earned.push({ unlockId: id, label });
    }
  };

  check('bot:interceptor', 'KESTREL: INTERCEPTOR', stats.sectorReached >= 2 || stats.victory);
  check('vane:bastion', 'VANE: HEAVY BASTION', stats.sectorReached >= 2 || stats.victory);
  check('vane:razor', 'VANE: TWIN-EDGE RAZOR', stats.maxDeflectChain >= 3);
  check('bot:siphon', 'KESTREL: SIPHON-RELAY', stats.sectorReached >= 4 || stats.victory);
  check('perk:field_battery', 'PERK: FIELD BATTERY', stats.perfectDeflects >= 8);
  check('perk:phase_liner', 'PERK: PHASE LINER', stats.bleedPurged >= 4);
  check('perk:acoustic_lens', 'PERK: ACOUSTIC LENS', stats.victory);

  return earned;
}

export function getVaneVariant(id: VaneVariantId): VaneVariantDef {
  return VANE_VARIANTS.find((v) => v.id === id) ?? VANE_VARIANTS[0];
}

export function getBotBehavior(id: BotBehaviorId): BotBehaviorDef {
  return BOT_BEHAVIORS.find((b) => b.id === id) ?? BOT_BEHAVIORS[0];
}

export function computeNextUnlockHint(
  stats: RunStats,
  existing: Set<string>
): string | null {
  if (!existing.has('vane:razor')) {
    const need = Math.max(1, 3 - stats.maxDeflectChain);
    return `NEXT UNLOCK: ${need} more chained deflect${need > 1 ? 's' : ''} → Twin-Edge Razor`;
  }
  if (!existing.has('perk:field_battery')) {
    const need = Math.max(1, 8 - stats.perfectDeflects);
    return `NEXT UNLOCK: ${need} more deflect${need > 1 ? 's' : ''} in 1 run → Field Battery`;
  }
  if (!existing.has('bot:interceptor') || !existing.has('vane:bastion')) {
    return 'NEXT UNLOCK: Clear Sector 01 Boss → Heavy Bastion & Interceptor';
  }
  if (!existing.has('perk:phase_liner')) {
    const need = Math.max(1, 4 - stats.bleedPurged);
    return `NEXT UNLOCK: Purge ${need} more bleed HP → Phase Liner`;
  }
  if (!existing.has('bot:siphon')) {
    return 'NEXT UNLOCK: Reach Sector 04 → KESTREL Siphon-Relay';
  }
  if (!existing.has('perk:acoustic_lens')) {
    return 'NEXT UNLOCK: Terminate Volkov in Sector 05 → Acoustic Lens';
  }
  return null;
}
