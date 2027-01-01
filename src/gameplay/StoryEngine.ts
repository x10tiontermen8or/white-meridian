import type { BossId } from '../core/types';

export type SpeakerId = 'vera' | 'kova' | 'kestrel' | 'volkov';
export type MoodId = 'calm' | 'alert' | 'strained' | 'resolute' | 'corrupted';
export type EndingId = 'white_silence' | 'two_voices' | 'second_broadcast';

export interface CommsBeat {
  id: string;
  speaker: SpeakerId;
  mood: MoodId;
  line: string;
  durationSec?: number;
}

export interface StoryChoiceOption {
  id: string;
  label: string;
  hint: string;
  resolveDelta: number;
  bondDelta: number;
  driftDelta: number;
  bonus?: 'heal_15' | 'pulse_25' | 'chain_start';
  reply: CommsBeat;
}

export interface StoryChoiceDef {
  afterSector: number; // 0 = after S01, 1 = after S02, 2 = after S03, 3 = after S04
  prompt: string;
  options: [StoryChoiceOption, StoryChoiceOption];
}

export interface NarrativeState {
  resolve: number; // 0..100 human conviction
  bond: number; // 0..100 trust with partner & KESTREL-4
  signalDrift: number; // 0..100 attunement to The Signal
  choicesMade: string[];
  beatsSeen: string[];
}

export interface EndingDef {
  id: EndingId;
  code: string;
  title: string;
  speaker: SpeakerId;
  mood: MoodId;
  accent: string;
  epilogue: string;
}

export const SPEAKER_META: Record<
  SpeakerId,
  { name: string; role: string; accent: string; freqHz: number }
> = {
  vera: {
    name: 'VERA',
    role: 'ACOUSTIC LEAD',
    accent: '#38bdf8',
    freqHz: 460,
  },
  kova: {
    name: 'KOVA',
    role: 'BREACH ENG.',
    accent: '#fb7185',
    freqHz: 290,
  },
  kestrel: {
    name: 'KESTREL-4',
    role: 'DRONE UNIT',
    accent: '#34d399',
    freqHz: 780,
  },
  volkov: {
    name: 'VOLKOV',
    role: 'STATION DIR.',
    accent: '#f59e0b',
    freqHz: 185,
  },
};

export function createInitialNarrativeState(): NarrativeState {
  return {
    resolve: 35,
    bond: 30,
    signalDrift: 10,
    choicesMade: [],
    beatsSeen: [],
  };
}

function clamp100(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function applyNarrativeDelta(
  state: NarrativeState,
  resolveDelta: number,
  bondDelta: number,
  driftDelta: number
): void {
  state.resolve = clamp100(state.resolve + resolveDelta);
  state.bond = clamp100(state.bond + bondDelta);
  state.signalDrift = clamp100(state.signalDrift + driftDelta);
}

export function getPrologueBeats(lead: 'vera' | 'kova', hasBot: boolean): CommsBeat[] {
  const partner: SpeakerId = lead === 'vera' ? 'kova' : 'vera';
  if (lead === 'vera') {
    return [
      {
        id: 'pro_vera_1',
        speaker: 'vera',
        mood: 'calm',
        line: 'Ridge 04 is awake. Seven years dark, and every dish points straight down.',
        durationSec: 4.4,
      },
      {
        id: 'pro_kestrel_1',
        speaker: hasBot ? 'kestrel' : partner,
        mood: 'alert',
        line: hasBot
          ? 'Acoustic sweep nominal. Warning: carrier matches the 2019 distress loop.'
          : 'Try not to let the static chew through your seal again, Vera.',
        durationSec: 4.2,
      },
      {
        id: 'pro_volkov_1',
        speaker: 'volkov',
        mood: 'corrupted',
        line: 'Still carrying that tungsten tuning slab? Come down. Hear who stayed.',
        durationSec: 4.6,
      },
    ];
  }
  return [
    {
      id: 'pro_kova_1',
      speaker: 'kova',
      mood: 'strained',
      line: 'I welded the spillway shut in 2019. Something inside just unlatched it.',
      durationSec: 4.4,
    },
    {
      id: 'pro_kova_2',
      speaker: hasBot ? 'kestrel' : partner,
      mood: 'calm',
      line: hasBot
        ? 'Structural seal integrity dropping. I will mark hostile sightlines, Tomasz.'
        : 'Keep your shoulders square, Kova. We finish the lock together.',
      durationSec: 4.2,
    },
    {
      id: 'pro_volkov_1',
      speaker: 'volkov',
      mood: 'corrupted',
      line: 'Ah, the engineer returns. You sealed the concrete—never the voices.',
      durationSec: 4.6,
    },
  ];
}

export const SECTOR_CHOICES: readonly StoryChoiceDef[] = [
  {
    afterSector: 0,
    prompt: 'A half-frozen 2019 blackbox hums beside the helipad hatch.',
    options: [
      {
        id: 'c1_blackbox',
        label: 'SYNC BLACKBOX TO KESTREL',
        hint: '+15 RESOLVE · +15 BOND · +15 HP',
        resolveDelta: 15,
        bondDelta: 15,
        driftDelta: 0,
        bonus: 'heal_15',
        reply: {
          id: 'r_c1_a',
          speaker: 'kestrel',
          mood: 'calm',
          line: 'Memory indexed. There is a laugh at the end of the tape. I saved it.',
        },
      },
      {
        id: 'c1_capacitor',
        label: 'SIPHON THE RELAY CAPACITOR',
        hint: '+18 DRIFT · +25% PULSE CHARGE',
        resolveDelta: -5,
        bondDelta: 0,
        driftDelta: 18,
        bonus: 'pulse_25',
        reply: {
          id: 'r_c1_b',
          speaker: 'volkov',
          mood: 'corrupted',
          line: 'Good. Feel how warm the wire is when you stop fighting it.',
        },
      },
    ],
  },
  {
    afterSector: 1,
    prompt: 'The conservatory spores mimic the crew’s last shift whistle in B Dorian.',
    options: [
      {
        id: 'c2_purge',
        label: 'BURN THE SPORE RELAY',
        hint: '+18 RESOLVE · +10 BOND · +15 HP',
        resolveDelta: 18,
        bondDelta: 10,
        driftDelta: -5,
        bonus: 'heal_15',
        reply: {
          id: 'r_c2_a',
          speaker: 'vera',
          mood: 'resolute',
          line: 'Let them rest quiet. Nobody deserves to sing forever in a glass box.',
        },
      },
      {
        id: 'c2_archive',
        label: 'LET KESTREL KEEP THE SONG',
        hint: '+20 BOND · +20 DRIFT · +25% PULSE',
        resolveDelta: -5,
        bondDelta: 20,
        driftDelta: 20,
        bonus: 'pulse_25',
        reply: {
          id: 'r_c2_b',
          speaker: 'kestrel',
          mood: 'corrupted',
          line: 'Archived. For 0.4 seconds I understood why humans miss each other.',
        },
      },
    ],
  },
  {
    afterSector: 2,
    prompt: 'Chalk marks on the spillway bulkhead still read KOVA — SEALED.',
    options: [
      {
        id: 'c3_forgive',
        label: 'SCRATCH OUT THE FAULT LINE',
        hint: '+20 RESOLVE · +18 BOND · +15 HP',
        resolveDelta: 20,
        bondDelta: 18,
        driftDelta: -5,
        bonus: 'heal_15',
        reply: {
          id: 'r_c3_a',
          speaker: 'kova',
          mood: 'resolute',
          line: 'I did what kept the valley standing. Now I finish what I started.',
        },
      },
      {
        id: 'c3_listen',
        label: 'OPEN VOLKOV’S PRIVATE BAND',
        hint: '+25 DRIFT · START WITH PARRY CHARGE',
        resolveDelta: -8,
        bondDelta: 0,
        driftDelta: 25,
        bonus: 'chain_start',
        reply: {
          id: 'r_c3_b',
          speaker: 'volkov',
          mood: 'alert',
          line: 'Listen closely: I wasn’t locking a monster in. I was keeping winter out.',
        },
      },
    ],
  },
  {
    afterSector: 3,
    prompt: 'The elevator drops past 300 meters into the obsidian vault.',
    options: [
      {
        id: 'c4_promise',
        label: 'VOW TO END THE BROADCAST',
        hint: '+25 RESOLVE · +15 BOND · +15 HP',
        resolveDelta: 25,
        bondDelta: 15,
        driftDelta: -8,
        bonus: 'heal_15',
        reply: {
          id: 'r_c4_a',
          speaker: 'kestrel',
          mood: 'resolute',
          line: 'Promise logged. Whatever waits below, my lens stays on your six.',
        },
      },
      {
        id: 'c4_vessel',
        label: 'OFFER YOUR SUIT AS CARRIER',
        hint: '+28 DRIFT · +25% PULSE CHARGE',
        resolveDelta: -10,
        bondDelta: 10,
        driftDelta: 28,
        bonus: 'pulse_25',
        reply: {
          id: 'r_c4_b',
          speaker: 'volkov',
          mood: 'corrupted',
          line: 'Then step into the dark. Let us see how brightly a new beacon rings.',
        },
      },
    ],
  },
];

export function getChoiceAfterSector(sectorIndex: number): StoryChoiceDef | null {
  return SECTOR_CHOICES.find((c) => c.afterSector === sectorIndex) ?? null;
}

/**
 * Choice-reactive 2-beat crew banter triggered when descending into Sectors 2–5.
 * Ensures earlier directive choices echo naturally across the entire run!
 */
export function getSectorEntryBanter(
  sectorIndex: number,
  lead: 'vera' | 'kova',
  hasBot: boolean,
  state: NarrativeState
): CommsBeat[] {
  const partner: SpeakerId = lead === 'vera' ? 'kova' : 'vera';
  const side: SpeakerId = hasBot ? 'kestrel' : partner;
  const made = (id: string) => state.choicesMade.includes(id);

  if (sectorIndex === 1) {
    if (made('c1_capacitor')) {
      return [
        {
          id: 'ent_s2_cap_1',
          speaker: side,
          mood: 'strained',
          line: hasBot
            ? 'Suit telemetry reads A-flat harmonic hum. You kept Volkov’s capacitor.'
            : 'I can hear that stolen current buzzing in your pack from here.',
        },
        {
          id: 'ent_s2_cap_2',
          speaker: lead,
          mood: 'resolute',
          line: 'If it opens the conservatory faster, let it hum.',
        },
      ];
    }
    return [
      {
        id: 'ent_s2_box_1',
        speaker: lead,
        mood: 'calm',
        line: 'Still spinning that 2019 laugh tape, Kestrel?',
      },
      {
        id: 'ent_s2_box_2',
        speaker: side,
        mood: 'calm',
        line: hasBot
          ? 'Loop buffered at 4% volume. Helps stabilize my lens drift.'
          : 'Glad you saved something human out of that ice.',
      },
    ];
  }

  if (sectorIndex === 2) {
    if (made('c2_archive')) {
      return [
        {
          id: 'ent_s3_arc_1',
          speaker: 'kestrel',
          mood: 'corrupted',
          line: 'The dam concrete echoes the conservatory whistle in exact pitch.',
        },
        {
          id: 'ent_s3_arc_2',
          speaker: lead,
          mood: 'alert',
          line: 'Stay on my shoulder, little box. Do not answer back.',
        },
      ];
    }
    return [
      {
        id: 'ent_s3_prg_1',
        speaker: lead,
        mood: 'calm',
        line: 'Glasshouse behind us is finally quiet. Sunset hits hard over the spillway.',
      },
      {
        id: 'ent_s3_prg_2',
        speaker: side,
        mood: 'alert',
        line: 'Radar dish up top is tracking our boots. Watch the sniper ridge.',
      },
    ];
  }

  if (sectorIndex === 3) {
    if (made('c3_listen')) {
      return [
        {
          id: 'ent_s4_lis_1',
          speaker: 'volkov',
          mood: 'alert',
          line: 'Look past the steam, sweeper. See how thin the seal between frost and root is?',
        },
        {
          id: 'ent_s4_lis_2',
          speaker: side,
          mood: 'strained',
          line: 'Get off that band! The bore-shaft plates are starting to drop!',
        },
      ];
    }
    return [
      {
        id: 'ent_s4_frg_1',
        speaker: lead,
        mood: 'resolute',
        line: lead === 'kova' ? 'Chalk wall’s clean now. No more excuses—down we go.' : 'Tomasz sounded lighter on that last check-in. Almost at bedrock.',
      },
      {
        id: 'ent_s4_frg_2',
        speaker: side,
        mood: 'calm',
        line: hasBot ? 'Ambient heat spiking. Thermal vents will recharge twice as vivid here.' : 'Stick together—the edges drop straight into the void.',
      },
    ];
  }

  if (sectorIndex === 4) {
    const highDrift = state.signalDrift >= 50;
    return [
      {
        id: highDrift ? 'ent_s5_drift_1' : 'ent_s5_res_1',
        speaker: highDrift ? 'volkov' : side,
        mood: highDrift ? 'corrupted' : 'resolute',
        line: highDrift
          ? 'Welcome home, carrier. Three hundred meters of obsidian just for your voice.'
          : hasBot
            ? 'Core vault ahead. Whatever happens in the dark, thank you for syncing with me.'
            : 'End of the line. You deflect—I keep the blindside clean.',
      },
      {
        id: highDrift ? 'ent_s5_drift_2' : 'ent_s5_res_2',
        speaker: lead,
        mood: 'resolute',
        line: highDrift
          ? 'I’m not here to inherit your choir, Volkov.'
          : 'Time to give the mountain its silence back.',
      },
    ];
  }

  return [];
}

/**
 * Encounter opener fired when a player enters a Sector Boss Arena.
 */
export function getBossIntroBeat(bossId: BossId, state: NarrativeState): CommsBeat {
  switch (bossId) {
    case 'relay_walker':
      return {
        id: 'intro_relay',
        speaker: 'kestrel',
        mood: 'alert',
        line: 'Perimeter strider online. Time the tungsten bevel to bounce its mortar sweeps.',
      };
    case 'mimic_host':
      return {
        id: 'intro_mimic',
        speaker: 'vera',
        mood: 'strained',
        line: 'Spore host is regenerating—reflect a dart straight into its jaw to break the loop!',
      };
    case 'gatekeeper_twins':
      return {
        id: 'intro_twins',
        speaker: 'kova',
        mood: 'alert',
        line: 'Aegis slab in front, sniper on the ledge. Deflect the rail beam into the bruiser’s back!',
      };
    case 'cryo_leviathan':
      return {
        id: 'intro_cryo',
        speaker: 'kestrel',
        mood: 'alert',
        line: 'Floor clamps releasing around the pit. Keep dashing and stay off amber tiles!',
      };
    case 'director_volkov':
      return {
        id: 'intro_volkov',
        speaker: 'volkov',
        mood: state.signalDrift >= 50 ? 'corrupted' : 'resolute',
        line: state.choicesMade.includes('c4_vessel')
          ? 'You offered your suit at the lift. Let’s see if your hands still agree.'
          : 'No more doors between us, sweeper. Step into the first note.',
      };
  }
}

export function getBossMidBeat(bossId: BossId, state: NarrativeState): CommsBeat {
  const highDrift = state.signalDrift >= 45;
  switch (bossId) {
    case 'relay_walker':
      return {
        id: 'boss_relay_mid',
        speaker: 'volkov',
        mood: 'alert',
        line: 'Good reflexes. Every volley you deflect writes your pulse into the dish.',
      };
    case 'mimic_host':
      return {
        id: 'boss_mimic_mid',
        speaker: 'kestrel',
        mood: highDrift ? 'corrupted' : 'strained',
        line: highDrift
          ? 'It is using the station doctors’ cadence. I almost answered back.'
          : 'Biomass matches the greenhouse crew manifest. Keep the vane raised.',
      };
    case 'gatekeeper_twins':
      return {
        id: 'boss_twins_mid',
        speaker: 'volkov',
        mood: 'strained',
        line: 'We locked those doors with bare hands. You break them with echoes.',
      };
    case 'cryo_leviathan':
      return {
        id: 'boss_cryo_mid',
        speaker: 'vera',
        mood: 'resolute',
        line: 'The floor is breathing! Stay off the blinking plates and break its core.',
      };
    case 'director_volkov':
      if (state.choicesMade.includes('c4_promise') && !highDrift) {
        return {
          id: 'boss_volkov_mid_p',
          speaker: 'volkov',
          mood: 'strained',
          line: 'You promised the quiet up top. Go on—tell me how silent grief sounds!',
        };
      }
      return highDrift
        ? {
            id: 'boss_volkov_mid_d',
            speaker: 'volkov',
            mood: 'corrupted',
            line: 'You already hear them humming in your ribs! Strike me and take the mic!',
          }
        : {
            id: 'boss_volkov_mid_r',
            speaker: 'volkov',
            mood: 'strained',
            line: 'If you silence this room, their last sunrise dies with me!',
          };
  }
}

export function getEventCommsBeat(
  event:
    | 'first_bleed'
    | 'first_overclock'
    | 'first_log'
    | 'volkov_blackout'
    | 'first_vent_overload'
    | 'first_backstab'
    | 'combo_fever',
  lead: 'vera' | 'kova',
  state: NarrativeState
): CommsBeat | null {
  switch (event) {
    case 'first_bleed':
      return {
        id: 'evt_bleed',
        speaker: lead === 'vera' ? 'kestrel' : 'vera',
        mood: 'strained',
        line: 'Phase-seal cracked! Hiding feeds the cold—parry or hit a Thermal Vent now.',
      };
    case 'first_overclock':
      return {
        id: 'evt_oc',
        speaker: lead,
        mood: 'resolute',
        line: lead === 'vera' ? 'Right on the resonant crest. I can hear every shot coming.' : 'Ha! Steel sings when you time it clean!',
      };
    case 'first_log':
      return {
        id: 'evt_log',
        speaker: 'kestrel',
        mood: state.signalDrift >= 35 ? 'corrupted' : 'calm',
        line: state.signalDrift >= 35
          ? 'Tape recovered. Funny… the voice on this reel sounds a little like you.'
          : 'Old reel decrypted. Storing in the ridge dossier—the crew deserved witnesses.',
      };
    case 'volkov_blackout':
      return {
        id: 'evt_blackout',
        speaker: 'kestrel',
        mood: 'alert',
        line: 'Optics blind! Deflect into the dark—the spark flares Volkov wide open!',
      };
    case 'first_vent_overload':
      return {
        id: 'evt_vent_ov',
        speaker: lead === 'vera' ? 'kestrel' : 'vera',
        mood: 'resolute',
        line: 'Thermal purge hit peak pressure—that steam blast cleared our whole flank!',
      };
    case 'first_backstab':
      return {
        id: 'evt_backstab',
        speaker: lead,
        mood: 'resolute',
        line: lead === 'kova' ? 'Right behind the plate. Clean work.' : 'Dead angle. Never heard the boot drop.',
      };
    case 'combo_fever':
      return {
        id: 'evt_fever',
        speaker: 'kestrel',
        mood: 'resolute',
        line: 'Heart-rate and vane tempo locked. Hold this rhythm—nothing can pin you!',
      };
  }
}

export const ENDINGS: Record<EndingId, EndingDef> = {
  white_silence: {
    id: 'white_silence',
    code: 'ENDING I / III',
    title: 'WHITE SILENCE',
    speaker: 'vera',
    mood: 'resolute',
    accent: '#38bdf8',
    epilogue:
      'The First Broadcast flattens to pure alpine wind. At dawn, Vera and Kova walk back out onto clean snow with KESTREL-4 tucked quiet under one arm—and every 2019 name inked back on the tower plaque.',
  },
  two_voices: {
    id: 'two_voices',
    code: 'ENDING II / III',
    title: 'TWO VOICES',
    speaker: 'kestrel',
    mood: 'calm',
    accent: '#34d399',
    epilogue:
      'KESTREL-4 bridges the tungsten vane to the core ring, turning the screaming signal into a soft single-note lullaby. Station 04 stays silent to the world below—yet every night, the dish answers in peace.',
  },
  second_broadcast: {
    id: 'second_broadcast',
    code: 'ENDING III / III',
    title: 'THE SECOND BROADCAST',
    speaker: 'volkov',
    mood: 'corrupted',
    accent: '#f59e0b',
    epilogue:
      'You never ride the elevator back to the snow. Volkov smiles as the obsidian ring warms around your collar—and high above, a fresh rescue beacon starts pinging another pair of sweepers down.',
  },
};

export function resolveEnding(state: NarrativeState): EndingDef {
  if (state.signalDrift >= 65 && state.signalDrift > state.resolve) {
    return ENDINGS.second_broadcast;
  }
  if (state.bond >= 75) {
    return ENDINGS.two_voices;
  }
  return ENDINGS.white_silence;
}

export function getDefeatLine(sectorIndex: number, state: NarrativeState): CommsBeat {
  if (state.signalDrift >= 55) {
    return {
      id: 'def_drift',
      speaker: 'volkov',
      mood: 'corrupted',
      line: 'Rest easy. The static keeps warm seats for everyone who comes this far.',
    };
  }
  if (sectorIndex >= 3) {
    return {
      id: 'def_deep',
      speaker: 'kestrel',
      mood: 'strained',
      line: 'So close to the vault floor. Re-routing emergency rewind… try once more.',
    };
  }
  return {
    id: 'def_early',
    speaker: 'vera',
    mood: 'alert',
    line: 'Ridge 04 doesn’t forgive stillness. Time the parry and keep your blood moving.',
  };
}

export function getBondMemoryLine(bond: number, victories: number): string {
  if (victories >= 1 && bond >= 70) {
    return 'KESTREL-4 hums a tiny B-Dorian chord whenever you step near the edge.';
  }
  if (bond >= 50) {
    return 'KESTREL-4 trusts your timing—it now syncs lens flickers to your breathing.';
  }
  return 'Recover tapes and stand beside your crew to deepen their field bond.';
}

/**
 * Emotional aftermath beat fired during the ease-out kill-cam when each boss goes offline.
 */
export function getBossVictoryBeat(bossId: BossId, state: NarrativeState): CommsBeat {
  const highDrift = state.signalDrift >= 50;
  const highBond = state.bond >= 60;
  switch (bossId) {
    case 'relay_walker':
      return {
        id: 'vic_relay',
        speaker: 'kestrel',
        mood: highBond ? 'resolute' : 'calm',
        line: 'Dish servo stopped. The stairwell under the helipad is warm—down we go.',
      };
    case 'mimic_host':
      return {
        id: 'vic_mimic',
        speaker: 'vera',
        mood: highDrift ? 'strained' : 'resolute',
        line: highDrift
          ? 'It stopped breathing in B-Dorian. Why can I still hear it in my teeth?'
          : 'Conservatory clear. Whoever sang down here is quiet now.',
      };
    case 'gatekeeper_twins':
      return {
        id: 'vic_twins',
        speaker: 'kova',
        mood: 'resolute',
        line: 'Spillway locks released. My hands aren’t shaking anymore.',
      };
    case 'cryo_leviathan':
      return {
        id: 'vic_cryo',
        speaker: 'kestrel',
        mood: highBond ? 'resolute' : 'alert',
        line: 'Bore-shaft stabilized. One floor left—Volkov’s broadcast fills the vault below.',
      };
    case 'director_volkov':
      return {
        id: 'vic_volkov',
        speaker: highDrift ? 'volkov' : 'vera',
        mood: highDrift ? 'corrupted' : 'calm',
        line: highDrift
          ? 'Keep the note warm for me, sweeper. I only ever wanted someone to listen.'
          : 'Carrier flatlined. Listen to that… just clean snow and wind.',
      };
  }
}

/**
 * Dramatic final-stand radio beat triggered once per boss below 24% HP.
 */
export function getBossLastStandBeat(bossId: BossId, state: NarrativeState): CommsBeat {
  const promiseMade = state.choicesMade.includes('c4_promise');
  const vesselMade = state.choicesMade.includes('c4_vessel');
  switch (bossId) {
    case 'relay_walker':
      return {
        id: 'ls_relay',
        speaker: 'kestrel',
        mood: 'alert',
        line: 'Leg servos sparking red! One more clean parry breaks the dish array!',
      };
    case 'mimic_host':
      return {
        id: 'ls_mimic',
        speaker: 'vera',
        mood: 'strained',
        line: 'Its choir is cracking—don’t give it room to bloom again!',
      };
    case 'gatekeeper_twins':
      return {
        id: 'ls_twins',
        speaker: 'kova',
        mood: 'resolute',
        line: 'Core plating wide open! Finish the interlock right now!',
      };
    case 'cryo_leviathan':
      return {
        id: 'ls_cryo',
        speaker: 'kestrel',
        mood: 'alert',
        line: 'Thermal core destabilizing! Watch the rim tiles and strike through!',
      };
    case 'director_volkov':
      return {
        id: 'ls_volkov',
        speaker: 'volkov',
        mood: vesselMade ? 'corrupted' : 'strained',
        line: promiseMade
          ? 'So you mean to keep that vow? Then end the song—if you can bear the quiet.'
          : vesselMade
            ? 'Almost tuned! Let the last chord finish inside your armor!'
            : 'No! Seven winters in the dark—I will not go back to silence alone!',
      };
  }
}

/**
 * Context-aware KESTREL-4 / partner spoken reply on tactical ping ([C] / [V]).
 */
export function getTacticalPingBeat(
  ctx: 'vent' | 'sniper' | 'boss' | 'clear' | 'contact',
  hasBot: boolean,
  lead: 'vera' | 'kova'
): CommsBeat {
  const speaker: SpeakerId = hasBot ? 'kestrel' : lead === 'vera' ? 'kova' : 'vera';
  if (ctx === 'vent') {
    return {
      id: `ping_vent_${speaker}`,
      speaker,
      mood: 'alert',
      line: hasBot
        ? 'Green vent marked on floor. Purge your phase-seal before the drain spikes!'
        : 'Thermal vent’s live! Get over there and burn off that bleed!',
      durationSec: 3.1,
    };
  }
  if (ctx === 'sniper') {
    return {
      id: `ping_sniper_${speaker}`,
      speaker,
      mood: 'alert',
      line: hasBot
        ? 'Laser post painted. Wait for the glint and turn that rail back on them.'
        : 'Sniper locked. Catch the beam with the Vane!',
      durationSec: 3.1,
    };
  }
  if (ctx === 'boss') {
    return {
      id: `ping_boss_${speaker}`,
      speaker,
      mood: 'resolute',
      line: hasBot
        ? 'Tracking primary target harmonic. Watch for the ring expansion before parrying.'
        : 'Eyes on the big one. Don’t blink when the beat drops.',
      durationSec: 3.1,
    };
  }
  if (ctx === 'clear') {
    return {
      id: `ping_clear_${speaker}`,
      speaker,
      mood: 'calm',
      line: hasBot
        ? 'Sector quiet. Open blast gate is pulsing ahead when you’re ready.'
        : 'All quiet. Let’s move before the ridge shifts again.',
      durationSec: 3.0,
    };
  }
  return {
    id: `ping_contact_${speaker}`,
    speaker,
    mood: 'alert',
    line: hasBot
      ? 'Covering your flank. Keep moving to stay ahead of the bleed clock.'
      : 'Right behind you. Break their line!',
    durationSec: 2.9,
  };
}

export function getStoryArcSummary(state: NarrativeState): {
  label: string;
  accent: string;
  summary: string;
} {
  if (state.signalDrift >= 65 && state.signalDrift > state.resolve) {
    return {
      label: 'RESONANT // DRIFT',
      accent: '#b45309',
      summary: 'The carrier is tuning to your pulse. Heading toward The Second Broadcast.',
    };
  }
  if (state.bond >= 75) {
    return {
      label: 'HARMONIC // BOND',
      accent: '#047857',
      summary: 'Your crew and KESTREL-4 move as one voice. Heading toward Two Voices.',
    };
  }
  if (state.resolve >= 55) {
    return {
      label: 'UNBROKEN // RESOLVE',
      accent: '#0369a1',
      summary: 'Clear mind, steady bevel. Heading toward White Silence.',
    };
  }
  return {
    label: 'STATIC // UNDECIDED',
    accent: '#475569',
    summary: 'Ridge 04 watches every choice you log between sectors.',
  };
}

export function getKestrelBondStage(bond: number): {
  code: string;
  label: string;
  accent: string;
  note: string;
} {
  const b = Math.max(0, Math.min(100, Math.round(bond)));
  if (b >= 80) {
    return {
      code: 'STAGE 04',
      label: 'DEVOTED',
      accent: '#047857',
      note: 'Protective wing-lock enabled in memory. Refuses to abandon the ridge.',
    };
  }
  if (b >= 55) {
    return {
      code: 'STAGE 03',
      label: 'SYNCED',
      accent: '#0369a1',
      note: 'Shares predictive telemetry before the lead even raises the Vane.',
    };
  }
  if (b >= 25) {
    return {
      code: 'STAGE 02',
      label: 'CURIOUS',
      accent: '#b45309',
      note: 'Replays crew laughs and whistling between combat sectors.',
    };
  }
  return {
    code: 'STAGE 01',
    label: 'DIAGNOSTIC',
    accent: '#475569',
    note: 'Factory tactical subroutine active. Emotional cache unindexed.',
  };
}

const CHOICE_LORE_NOTES: Record<string, string> = {
  c1_blackbox: 'Indexed the 2019 blackbox laughter into KESTREL-4.',
  c1_capacitor: 'Siphoned Volkov’s capacitor into the Vane pack.',
  c2_purge: 'Burned the spore relay to quiet the conservatory choir.',
  c2_archive: 'Let KESTREL-4 preserve the crew’s B-Dorian whistle.',
  c3_forgive: 'Cleared Kova’s chalked fault line on the spillway.',
  c3_listen: 'Opened Volkov’s private ridge broadcast band.',
  c4_promise: 'Logged a vow to silence The First Broadcast below.',
  c4_vessel: 'Offered the sweeper suit as a live carrier vessel.',
};

export function getChoiceLoreNote(choiceId: string): string {
  return CHOICE_LORE_NOTES[choiceId] ?? choiceId.toUpperCase();
}

export function getFieldLogBeat(
  logId: string,
  lead: 'vera' | 'kova',
  hasBot: boolean
): CommsBeat | null {
  const side: SpeakerId = hasBot ? 'kestrel' : lead === 'vera' ? 'kova' : 'vera';
  const lines: Record<string, { speaker: SpeakerId; mood: MoodId; line: string }> = {
    log_01: {
      speaker: lead,
      mood: 'alert',
      line: 'The snowcats started themselves before we touched the ridge. Somebody left the ignition warm.',
    },
    log_02: {
      speaker: side,
      mood: 'resolute',
      line: hasBot
        ? '14-degree bevel matches your Vane schematic. Return velocity verified at 2.0×.'
        : 'Fourteen degrees. No wonder the rail spikes sing when you throw them back.',
    },
    log_03: {
      speaker: 'kestrel',
      mood: 'corrupted',
      line: 'B Dorian harmonic matches the spore tape. Adjusting my lens filter to ignore the hum.',
    },
    log_04: {
      speaker: lead,
      mood: 'calm',
      line: 'Wait for the bloom, catch the dart, send it straight home. Clean and merciful.',
    },
    log_05: {
      speaker: 'kova',
      mood: 'strained',
      line: 'Volkov sealed us out from the inside. He always knew what lived in the wind.',
    },
    log_06: {
      speaker: side,
      mood: 'alert',
      line: hasBot
        ? 'Aegis rear vent exposed to sniper rails. Line up the reflection angle.'
        : 'Don’t waste steel on the shield face. Bounce the sniper’s shot into its back.',
    },
    log_07: {
      speaker: lead,
      mood: 'alert',
      line: 'These catwalks are floating on raw steam pressure. Watch the bolts before you plant.',
    },
    log_08: {
      speaker: 'kestrel',
      mood: 'strained',
      line: 'Thermal-static bleed accelerates during stillness. Stay kinetic to keep the seal alive.',
    },
    log_09: {
      speaker: 'volkov',
      mood: 'corrupted',
      line: 'We pointed every dish at the stars… and heard an answer under our boots.',
    },
    log_10: {
      speaker: 'volkov',
      mood: 'calm',
      line: 'When the vault goes dark, parry into the black. The spark will tell you where I wait.',
    },
  };
  const found = lines[logId];
  if (!found) return null;
  return {
    id: `log_react_${logId}`,
    speaker: found.speaker,
    mood: found.mood,
    line: found.line,
    durationSec: 4.5,
  };
}

export function getRoomClearBeat(
  sectorIndex: number,
  isBossGate: boolean,
  lead: 'vera' | 'kova',
  hasBot: boolean,
  state: NarrativeState
): CommsBeat | null {
  const side: SpeakerId = hasBot ? 'kestrel' : lead === 'vera' ? 'kova' : 'vera';
  if (isBossGate) {
    const bossGateLines = [
      'Helipad hatch unbolting. Keep the Vane angled for sweeping fire.',
      'Conservatory skylight ahead. Whatever is humming in there is awake.',
      'Spillway bulkhead clear. Watch the high ridge for rail glare.',
      'Main bore-shaft pit open. Check your footing before stepping onto steel.',
      'Obsidian door unlatched. This is where Volkov’s tape ends.',
    ];
    return {
      id: `rc_boss_${sectorIndex}`,
      speaker: side,
      mood: sectorIndex >= 3 ? 'alert' : 'resolute',
      line: bossGateLines[Math.max(0, Math.min(4, sectorIndex))],
      durationSec: 3.8,
    };
  }
  const highDrift = state.signalDrift >= 55;
  const midLines: Record<number, { speaker: SpeakerId; mood: MoodId; line: string }> = {
    0: {
      speaker: lead,
      mood: 'calm',
      line: 'Yard quiet. Check the cabin eaves before moving through the blast gate.',
    },
    1: {
      speaker: side,
      mood: highDrift ? 'corrupted' : 'calm',
      line: highDrift
        ? 'The glass panes are resonating with your shield. Keep breathing steady.'
        : 'Hallway swept. Spores recoil from the Vane edge.',
    },
    2: {
      speaker: lead,
      mood: 'alert',
      line: 'Dusk’s dropping fast. Every radar shadow out here moves like a rifle barrel.',
    },
    3: {
      speaker: side,
      mood: 'strained',
      line: hasBot
        ? 'Thermal vent pressure holding. Stay near steel struts if mortar alarms sound.'
        : 'Heat’s rising off the floor. Don’t linger where the ice cracked.',
    },
    4: {
      speaker: 'volkov',
      mood: 'corrupted',
      line: 'Closer now. Do you hear how clear the silence gets beneath the rock?',
    },
  };
  const m = midLines[sectorIndex];
  if (!m) return null;
  return {
    id: `rc_mid_${sectorIndex}`,
    speaker: m.speaker,
    mood: m.mood,
    line: m.line,
    durationSec: 3.6,
  };
}

export function getSessionIntroBeat(
  mode: 'BOSS_RUSH' | 'ENDLESS' | 'TRAINING',
  lead: 'vera' | 'kova',
  hasBot: boolean
): CommsBeat {
  const side: SpeakerId = hasBot ? 'kestrel' : lead === 'vera' ? 'kova' : 'vera';
  if (mode === 'BOSS_RUSH') {
    return {
      id: 'intro_boss_rush',
      speaker: 'volkov',
      mood: 'alert',
      line: 'No hallways. No shelter. Let’s see how long that tuning slab rings against all five of us.',
      durationSec: 4.3,
    };
  }
  if (mode === 'ENDLESS') {
    return {
      id: 'intro_endless',
      speaker: side,
      mood: 'strained',
      line: hasBot
        ? 'Bore-shaft hatch jammed open. Hostile waves ascending—salvage every second clear.'
        : 'Elevator’s dead. Hold the shaft ring as long as your seal stays intact.',
      durationSec: 4.2,
    };
  }
  return {
    id: 'intro_training',
    speaker: lead,
    mood: 'calm',
    line: 'Calibrating the fourteen-degree bevel. Catch the pulse, throw it back twice as fast.',
    durationSec: 4.0,
  };
}

export function countTranscriptsBySpeaker(
  transcripts: readonly CommsBeat[]
): Record<'all' | SpeakerId, number> {
  const counts: Record<'all' | SpeakerId, number> = {
    all: transcripts.length,
    vera: 0,
    kova: 0,
    kestrel: 0,
    volkov: 0,
  };
  for (const b of transcripts) {
    if (b.speaker in counts) counts[b.speaker]++;
  }
  return counts;
}

export function getSynergyEvolutionBeat(
  synergyId: string,
  lead: 'vera' | 'kova',
  hasBot: boolean
): CommsBeat | null {
  const side: SpeakerId = hasBot ? 'kestrel' : lead === 'vera' ? 'kova' : 'vera';
  const map: Record<string, { speaker: SpeakerId; mood: MoodId; line: string }> = {
    resonant_wake: { speaker: 'kestrel', mood: 'resolute', line: 'Resonant Wake online. Every dash now leaves a live stasis trap.' },
    prism_volley: { speaker: lead, mood: 'resolute', line: 'Prism Volley engaged—one clean parry splits their shot into three!' },
    absolute_zero: { speaker: 'kestrel', mood: 'calm', line: 'Absolute Zero tuned. Thermal vents will flash-freeze surrounding hostiles.' },
    sonic_lance: { speaker: 'kova', mood: 'resolute', line: 'Sonic Lance singing. Every swing throws an edge clear across the room.' },
    iron_front: { speaker: 'kova', mood: 'resolute', line: 'Iron Front locked. Deflects refill your breath and crack front lines.' },
    nova_step: { speaker: lead, mood: 'alert', line: 'Nova Step hot! Mind the blast—your dash lights the floor amber.' },
    juggernaut: { speaker: 'kova', mood: 'resolute', line: 'Juggernaut armed. Shove them into concrete and watch the shock ring.' },
    chrono_blade: { speaker: side, mood: 'corrupted', line: 'Chrono Blade synced. You can slice straight through live fire now.' },
  };
  const found = map[synergyId];
  if (!found) return null;
  return { id: `syn_${synergyId}`, speaker: found.speaker, mood: found.mood, line: found.line, durationSec: 4.1 };
}

export function getClutchBleedPurgeBeat(
  lead: 'vera' | 'kova',
  hasBot: boolean,
  bleedBefore: number
): CommsBeat | null {
  if (bleedBefore < 2) return null;
  return {
    id: `clutch_purge_${hasBot ? 'bot' : lead}`,
    speaker: hasBot ? 'kestrel' : lead,
    mood: 'resolute',
    line: hasBot
      ? 'Phase-seal snapped shut! High bleed purged cleanly on that parry.'
      : 'Seal held! Thought the cold had me—keep pushing!',
    durationSec: 3.3,
  };
}

export function getDeflectStreakBeat(
  chain: number,
  lead: 'vera' | 'kova',
  hasBot: boolean
): CommsBeat | null {
  if (chain !== 3 && chain !== 5 && chain !== 8) return null;
  const side: SpeakerId = hasBot ? 'kestrel' : lead === 'vera' ? 'kova' : 'vera';
  if (chain === 3) {
    return { id: 'streak_3', speaker: side, mood: 'resolute', line: 'Three in a row—Resonance Overclock climbing!', durationSec: 2.9 };
  }
  if (chain === 5) {
    return { id: 'streak_5', speaker: lead, mood: 'resolute', line: 'Five straight deflections. I can hear the whole ridge humming.', durationSec: 3.1 };
  }
  return { id: 'streak_8', speaker: 'volkov', mood: 'corrupted', line: 'Eight?! Impossible… no tuning slab survives that pitch!', durationSec: 3.6 };
}

export const SECTOR_INTERCEPT_WHISPERS: readonly string[] = [
  '104.7 MHz // “SNOWCAT IGNITION ACTIVE — NO PILOT LOGGED”',
  '118.2 MHz // “SPORES HUMMING IN B DORIAN — SKYLIGHTS INTACT”',
  '132.4 MHz // “SPILLWAY SEALED 2019 — DO NOT ANSWER THE DISH”',
  '087.1 MHz // “BELOW 280M — STEEL PLATES DRIFTING ON STEAM”',
  '000.0 MHz // “COME DOWN. HEAR WHO STAYED.”',
];

export function getSectorInterceptWhisper(sectorIndex: number): string {
  return SECTOR_INTERCEPT_WHISPERS[Math.max(0, Math.min(4, sectorIndex))];
}

export function getKestrelStatusBeat(
  status: 'disabled' | 'recovered',
  lead: 'vera' | 'kova'
): CommsBeat {
  if (status === 'disabled') {
    return {
      id: `kestrel_down_${lead}`,
      speaker: lead,
      mood: 'strained',
      line:
        lead === 'kova'
          ? 'Kestrel’s overloaded! Stay close—its capacitor resets faster on our shoulder.'
          : 'Kestrel took a hard spike—hold the line till its acoustic core restarts!',
      durationSec: 3.4,
    };
  }
  return {
    id: 'kestrel_up',
    speaker: 'kestrel',
    mood: 'resolute',
    line: 'Ring oscillator green. Sorry for blinking out—I am back on your six.',
    durationSec: 3.1,
  };
}

export function getCoopReviveBeat(reviver: 'vera' | 'kova'): CommsBeat {
  return {
    id: `coop_rev_${reviver}`,
    speaker: reviver,
    mood: 'resolute',
    line:
      reviver === 'vera'
        ? 'Got you, Tomasz—seal is patched. Back on your feet!'
        : 'Up you get, Vera. Nobody climbs off this ridge alone.',
    durationSec: 3.2,
  };
}
