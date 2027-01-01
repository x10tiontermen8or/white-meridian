import type { UpgradeId } from '../gameplay/Upgrades';

const SVG_ATTR = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

export const UI_ICONS = {
  pause: `<svg ${SVG_ATTR}><line x1="8" y1="5" x2="8" y2="19"/><line x1="16" y1="5" x2="16" y2="19"/></svg>`,
  play: `<svg ${SVG_ATTR}><polygon points="6 4 20 12 6 20 6 4" fill="currentColor"/></svg>`,
  soundOn: `<svg ${SVG_ATTR}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.2a9 9 0 0 1 0 13.6"/></svg>`,
  soundOff: `<svg ${SVG_ATTR}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`,
  lock: `<svg ${SVG_ATTR}><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
  unlock: `<svg ${SVG_ATTR}><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/></svg>`,
  shield: `<svg ${SVG_ATTR}><path d="M12 3l8 4v5c0 5.2-3.4 8.5-8 10-4.6-1.5-8-4.8-8-10V7l8-4z"/></svg>`,
  dash: `<svg ${SVG_ATTR}><path d="M5 12h12"/><path d="M13 6l6 6-6 6"/><path d="M2 8h4M2 16h4"/></svg>`,
  strike: `<svg ${SVG_ATTR}><path d="M4 20L19 5"/><path d="M14 4h6v6"/><path d="M5 14l5 5"/></svg>`,
  trophy: `<svg ${SVG_ATTR}><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v2a3 3 0 0 0 3 3"/><path d="M17 6h3v2a3 3 0 0 1-3 3"/></svg>`,
  dossier: `<svg ${SVG_ATTR}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="9" y1="7" x2="16" y2="7"/><line x1="9" y1="11" x2="14" y2="11"/></svg>`,
  pulse: `<svg ${SVG_ATTR}><circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="10.5" stroke-dasharray="3 3"/></svg>`,
};

export function getUpgradeIcon(id: UpgradeId): string {
  switch (id) {
    case 'overclocked_bevel':
      return `<svg ${SVG_ATTR}><path d="M12 2l7 4v6c0 4.5-3 7.8-7 9.5-4-1.7-7-5-7-9.5V6l7-4z"/><path d="M9 12l2 2 4-5"/></svg>`;
    case 'phase_surge':
      return `<svg ${SVG_ATTR}><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7" stroke-dasharray="3 3"/><path d="M12 2v3M12 19v3"/></svg>`;
    case 'cryo_clot':
      return `<svg ${SVG_ATTR}><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/></svg>`;
    case 'ricochet_link':
      return `<svg ${SVG_ATTR}><polyline points="3 17 9 7 15 15 21 6"/><circle cx="21" cy="6" r="2"/></svg>`;
    case 'kinetic_capacitor':
      return `<svg ${SVG_ATTR}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;
    case 'acoustic_broadhead':
      return `<svg ${SVG_ATTR}><path d="M4 20l12-12"/><path d="M11 4l9 9"/><path d="M15 4h5v5"/></svg>`;
    case 'thermal_lattice':
      return `<svg ${SVG_ATTR}><path d="M12 3s4 4.2 4 8a4 4 0 0 1-8 0c0-1.6.7-3.3 1.8-4.8"/><path d="M12 14v7M9 18h6"/></svg>`;
    case 'counter_pulse':
      return `<svg ${SVG_ATTR}><circle cx="12" cy="12" r="4"/><path d="M5 12a7 7 0 0 1 7-7M19 12a7 7 0 0 1-7 7"/></svg>`;
    case 'vanguard_brace':
      return `<svg ${SVG_ATTR}><rect x="4" y="5" width="16" height="14" rx="3"/><line x1="12" y1="5" x2="12" y2="19"/></svg>`;
    case 'static_harpoon':
      return `<svg ${SVG_ATTR}><path d="M4 20L19 5"/><path d="M12 5h7v7"/><circle cx="6" cy="18" r="2"/></svg>`;
    case 'afterburn_cells':
      return `<svg ${SVG_ATTR}><path d="M13 2s3 4 3 7a4 4 0 0 1-8 0c0-2 1-4 2-5"/><path d="M4 20h16"/></svg>`;
    case 'broadcast_jammer':
      return `<svg ${SVG_ATTR}><circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7"/><line x1="3" y1="3" x2="21" y2="21"/></svg>`;
    case 'counter_spring':
      return `<svg ${SVG_ATTR}><path d="M4 12h4l2-5 4 10 2-5h4"/><path d="M18 8l4 4-4 4"/></svg>`;
    case 'thermal_battery':
      return `<svg ${SVG_ATTR}><rect x="5" y="7" width="13" height="10" rx="2"/><line x1="21" y1="10" x2="21" y2="14"/><path d="M11 9.5L9.5 12h3l-1.5 2.5"/></svg>`;
    case 'ghost_stride':
      return `<svg ${SVG_ATTR}><circle cx="16" cy="12" r="4"/><path d="M4 12h4M7 7l3 2M7 17l3-2" opacity="0.65"/></svg>`;
    case 'phase_siphon':
      return `<svg ${SVG_ATTR}><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 19h14"/></svg>`;
  }
}

export interface ThreatBadgeInfo {
  tier: 'LOW' | 'MED' | 'HIGH' | 'APEX';
  accent: string;
}

export function getEnemyThreatTier(code: string): ThreatBadgeInfo {
  switch (code) {
    case 'E-01':
    case 'E-06':
      return { tier: 'LOW', accent: '#0369a1' };
    case 'E-04':
    case 'E-05':
      return { tier: 'MED', accent: '#b45309' };
    case 'E-02':
    case 'E-07':
    case 'E-08':
      return { tier: 'HIGH', accent: '#c2410c' };
    case 'E-03':
    default:
      return { tier: 'APEX', accent: '#be123c' };
  }
}

export function getBossThreatTier(id: string): ThreatBadgeInfo {
  switch (id) {
    case 'relay_walker':
      return { tier: 'LOW', accent: '#0284c7' };
    case 'mimic_host':
      return { tier: 'MED', accent: '#059669' };
    case 'gatekeeper_twins':
      return { tier: 'HIGH', accent: '#d97706' };
    case 'cryo_leviathan':
      return { tier: 'APEX', accent: '#ea580c' };
    case 'director_volkov':
    default:
      return { tier: 'APEX', accent: '#e11d48' };
  }
}

export function renderEnemySilhouetteSvg(code: string, accent: string): string {
  let shape = '';
  switch (code) {
    case 'E-01': // Patrol Grunt
      shape = `<circle cx="12" cy="7" r="3.2" fill="${accent}"/><path d="M7 18v-4a5 5 0 0 1 10 0v4" fill="${accent}" opacity="0.85"/><line x1="12" y1="12" x2="21" y2="11" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>`;
      break;
    case 'E-02': // Shield Breacher
      shape = `<rect x="5" y="7" width="9" height="12" rx="2" fill="${accent}" opacity="0.85"/><circle cx="9.5" cy="5.5" r="2.6" fill="#0f172a"/><path d="M15.5 5v14" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/><path d="M18 7v10" stroke="${accent}" stroke-width="1.6"/>`;
      break;
    case 'E-03': // Rail Sniper
      shape = `<polygon points="8,19 10,8 14,19" fill="${accent}" opacity="0.88"/><circle cx="10.2" cy="6.2" r="2.4" fill="#0f172a"/><line x1="11" y1="10" x2="22" y2="8.5" stroke="#be123c" stroke-width="1.8" stroke-linecap="round"/><circle cx="20.5" cy="8.7" r="1.4" fill="#fb7185"/>`;
      break;
    case 'E-04': // Spore Dasher
      shape = `<polygon points="4,16 14,7 20,12 11,18" fill="${accent}" opacity="0.9"/><path d="M4 9l4 1M3 13l4 0" stroke="#0f172a" stroke-width="1.8" stroke-linecap="round"/>`;
      break;
    case 'E-05': // Auto-Turret
      shape = `<path d="M5 19h14M8 19l2-6h4l2 6" stroke="#0f172a" stroke-width="2" fill="none"/><rect x="8" y="8" width="8" height="5" rx="1.5" fill="${accent}"/><line x1="16" y1="10.5" x2="22" y2="10.5" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>`;
      break;
    case 'E-06': // Cryo Parasite
      shape = `<ellipse cx="12" cy="12" rx="5.2" ry="4" fill="${accent}" opacity="0.9"/><path d="M7 11L3 8M7 14L3 17M17 11l4-3M17 14l4 3" stroke="#0f172a" stroke-width="1.8" stroke-linecap="round"/>`;
      break;
    case 'E-07': // Mortar Trooper
      shape = `<circle cx="9" cy="7" r="2.8" fill="#0f172a"/><path d="M5 19v-5a4 4 0 0 1 8 0v5" fill="${accent}" opacity="0.88"/><path d="M14 19l5-10" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/><circle cx="20" cy="7" r="1.8" fill="${accent}"/>`;
      break;
    case 'E-08': // Shield Beacon
    default:
      shape = `<polygon points="12,3 17,10 12,17 7,10" fill="${accent}" opacity="0.88"/><circle cx="12" cy="10" r="2" fill="#f8fafc"/><path d="M5 10a7 7 0 0 1 14 0M6 19h12" stroke="#0f172a" stroke-width="1.6" fill="none" stroke-dasharray="2 2"/>`;
      break;
  }
  return `<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true">${shape}</svg>`;
}

export function renderBossSilhouetteSvg(id: string, accent: string): string {
  let shape = '';
  switch (id) {
    case 'relay_walker':
      shape = `<rect x="7" y="5" width="10" height="7" rx="2" fill="${accent}"/><path d="M9 12l-3 9M15 12l3 9M12 12v7" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="8.5" r="1.8" fill="#fef08a"/>`;
      break;
    case 'mimic_host':
      shape = `<path d="M12 4l4 5 5 2-4 4 1 6-6-3-6 3 1-6-4-4 5-2z" fill="${accent}" opacity="0.88"/><circle cx="12" cy="12" r="2.6" fill="#0f172a"/><circle cx="12" cy="12" r="1.1" fill="#a7f3d0"/>`;
      break;
    case 'gatekeeper_twins':
      shape = `<rect x="4" y="6" width="8" height="13" rx="1.5" fill="${accent}"/><rect x="14" y="8" width="5" height="11" rx="1" fill="#0f172a"/><line x1="16.5" y1="8" x2="21" y2="3" stroke="${accent}" stroke-width="2" stroke-linecap="round"/><circle cx="8" cy="11" r="1.5" fill="#fef08a"/>`;
      break;
    case 'cryo_leviathan':
      shape = `<circle cx="12" cy="12" r="8" fill="none" stroke="#0f172a" stroke-width="2.4"/><polygon points="12,3 14.5,8 9.5,8" fill="${accent}"/><polygon points="12,21 14.5,16 9.5,16" fill="${accent}"/><polygon points="3,12 8,9.5 8,14.5" fill="${accent}"/><polygon points="21,12 16,9.5 16,14.5" fill="${accent}"/><circle cx="12" cy="12" r="3.2" fill="#38bdf8"/>`;
      break;
    case 'director_volkov':
    default:
      shape = `<polygon points="12,2 19,8 17,20 7,20 5,8" fill="#0f172a"/><polygon points="12,5 16,10 12,15 8,10" fill="${accent}"/><circle cx="12" cy="10" r="1.6" fill="#fef08a"/><path d="M2 12h4M18 12h4" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>`;
      break;
  }
  return `<svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true">${shape}</svg>`;
}
