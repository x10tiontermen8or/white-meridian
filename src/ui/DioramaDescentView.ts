import { SECTOR_THEMES } from '../procedural/SectorThemes';

/**
 * Interactive vertical cross-section ridge map showing your descent elevator plunging
 * between cleared Sectors 1 -> 5.
 */
export function buildDescentMapHtml(nextSectorIndex: number): string {
  const rows = SECTOR_THEMES.map((t, idx) => {
    const state =
      idx < nextSectorIndex ? 'cleared' : idx === nextSectorIndex ? 'target' : 'locked';
    const elev = [5420, 4810, 3920, 2180, -420][idx];
    return `
      <div class="dm-node ${state}">
        <span class="dm-dot"></span>
        <span class="dm-code">S0${idx + 1}</span>
        <span class="dm-name">${t.name}</span>
        <span class="dm-elev">${elev}M</span>
      </div>
    `;
  }).join('');

  return `<div class="descent-map">${rows}</div>`;
}
