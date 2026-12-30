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
