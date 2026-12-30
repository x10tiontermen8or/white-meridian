import {
  BOSS_DOSSIERS,
  computeMasteryRank,
  ENEMY_BESTIARY,
  FIELD_LOGS,
  SUIT_SKINS,
  SWEEPER_BIOS,
  type CareerStats,
  type SuitSkinId,
} from '../gameplay/CharacterLore';
import { ACHIEVEMENTS } from '../gameplay/Achievements';
import { UI_ICONS } from './SvgIcons';

export interface DossierCallbacks {
  onSelectSkin: (id: SuitSkinId) => void;
  onSelectLead?: (id: 'vera' | 'kova') => void;
  onClose: () => void;
}

export class DossierModal {
  private backdrop: HTMLDivElement;
  private panel: HTMLDivElement;
  private tab: 'crew' | 'suits' | 'logs' | 'bosses' | 'intel' | 'medals' = 'crew';
  private cb: DossierCallbacks;
  private handleEsc = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !this.backdrop.classList.contains('hidden')) {
      e.preventDefault();
      e.stopPropagation();
      this.hide();
      this.cb.onClose();
    }
  };

  constructor(parent: HTMLElement, cb: DossierCallbacks) {
    this.cb = cb;
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'loadout-backdrop hidden ui-interactive';
    this.backdrop.onclick = (e) => {
      if (e.target === this.backdrop) {
        this.hide();
        this.cb.onClose();
      }
    };
    this.panel = document.createElement('div');
    this.panel.className = 'loadout-modal dossier-modal ui-interactive';
    this.backdrop.appendChild(this.panel);
    parent.appendChild(this.backdrop);
  }

  show(data: {
    stats: CareerStats;
    collectedLogs: readonly string[];
    achievements?: readonly string[];
    currentSkin: SuitSkinId;
    leadSweeper?: 'vera' | 'kova';
    unlockedSkins: readonly string[];
    bossRushBest?: number;
  }): void {
    this.render(data);
    this.backdrop.classList.remove('hidden');
    window.addEventListener('keydown', this.handleEsc, true);
  }

  hide(): void {
    window.removeEventListener('keydown', this.handleEsc, true);
    this.backdrop.classList.add('hidden');
  }

  private render(data: {
    stats: CareerStats;
    collectedLogs: readonly string[];
    achievements?: readonly string[];
    currentSkin: SuitSkinId;
    leadSweeper?: 'vera' | 'kova';
    unlockedSkins: readonly string[];
    bossRushBest?: number;
  }): void {
    const rank = computeMasteryRank(data.stats, data.collectedLogs.length);
    const achList = data.achievements ?? [];
    const tabs: Array<{ id: 'crew' | 'logs' | 'bosses' | 'intel' | 'suits' | 'medals'; label: string }> = [
      { id: 'crew', label: 'CREW' },
      { id: 'suits', label: 'SUITS' },
      { id: 'logs', label: `LOGS ${data.collectedLogs.length}/10` },
      { id: 'bosses', label: 'TARGETS' },
      { id: 'intel', label: 'INTEL' },
      { id: 'medals', label: `MEDALS ${achList.length}/${ACHIEVEMENTS.length}` },
    ];

    let bodyHtml = '';
    if (this.tab === 'crew') {
      const leadId = data.leadSweeper ?? 'vera';
      const bios = SWEEPER_BIOS.map(
        (b) => `
        <button type="button" class="dos-card dos-bio-btn ${leadId === b.id ? 'selected' : ''}" data-lead="${b.id}" style="border-left:3px solid ${b.accent};text-align:left;cursor:pointer;">
          <div class="dos-head"><strong>${b.callsign}</strong><span>${leadId === b.id ? 'ACTIVE LEAD' : b.role}</span></div>
          <div class="dos-sub">${b.fullName}</div>
          <p class="dos-p">${b.bio}</p>
          <div class="dos-meta">SPECIALTY: ${b.specialty}</div>
        </button>
      `
      ).join('');
      const br = data.bossRushBest ? `${Math.floor(data.bossRushBest / 60)}:${String(data.bossRushBest % 60).padStart(2, '0')}` : '—';
      bodyHtml = `
        <div class="dos-rank-bar">
          <div><span class="dos-rank-code">${rank.code}</span> <strong>${rank.title}</strong></div>
          <span class="dos-meta">${rank.xp} XP</span>
        </div>
        <div class="dos-stats">
          <div><span>RUNS</span><strong>${data.stats.totalRuns}</strong></div>
          <div><span>KILLS</span><strong>${data.stats.totalKills}</strong></div>
          <div><span>PARRIES</span><strong>${data.stats.totalPerfectDeflects}</strong></div>
          <div><span>WINS</span><strong>${data.stats.victories}</strong></div>
          <div><span>CHAIN</span><strong>${data.stats.maxChain}×</strong></div>
          <div><span>RUSH</span><strong>${br}</strong></div>
        </div>
        <div class="dos-grid">${bios}</div>
      `;
    } else if (this.tab === 'suits') {
      bodyHtml = `<div class="dos-grid">` +
        SUIT_SKINS.map((s) => {
          const unlocked = data.unlockedSkins.includes(s.id);
          const hex = `#${s.trimHex.toString(16).padStart(6, '0')}`;
          const coat = `#${s.coatHex.toString(16).padStart(6, '0')}`;
          return `
            <button type="button" class="loadout-card suit-card ${data.currentSkin === s.id ? 'selected' : ''} ${!unlocked ? 'locked' : ''}" data-skin="${s.id}" ${!unlocked ? 'disabled' : ''}>
              <div class="suit-swatch" style="background:linear-gradient(135deg,${coat} 55%,${hex} 55%)"></div>
              <div class="lc-title">${unlocked ? '' : UI_ICONS.lock}${s.name}</div>
              <div class="lc-desc">${unlocked ? s.tagline : s.unlockHint}</div>
            </button>
          `;
        }).join('') +
        `</div>`;
    } else if (this.tab === 'logs') {
      bodyHtml = `<div class="dos-list">` +
        FIELD_LOGS.map((l) => {
          const found = data.collectedLogs.includes(l.id);
          return `
            <div class="dos-log ${found ? '' : 'locked'}">
              <div class="dos-head"><strong>${l.code} · S0${l.sectorIndex + 1}</strong><span>${found ? l.title : 'ENCRYPTED'}</span></div>
              <p class="dos-p">${found ? `“${l.line}”` : 'Recover terminal on Ridge 04 to decrypt.'}</p>
            </div>
          `;
        }).join('') +
        `</div>`;
    } else if (this.tab === 'intel') {
      bodyHtml = `<div class="dos-list">` +
        ENEMY_BESTIARY.map(
          (e) => `
          <div class="dos-log">
            <div class="dos-head"><strong>${e.code} · ${e.name}</strong><span>${e.threat}</span></div>
            <p class="dos-p">${e.counter}</p>
          </div>
        `
        ).join('') +
        `</div>`;
    } else if (this.tab === 'medals') {
      bodyHtml = `<div class="dos-list">` +
        ACHIEVEMENTS.map((a) => {
          const earned = achList.includes(a.id);
          return `
            <div class="dos-log ${earned ? '' : 'locked'}" style="${earned ? `border-left:3px solid ${a.accent}` : ''}">
              <div class="dos-head"><strong>${earned ? '★ ' : ''}${a.code} · ${a.title}</strong><span>${earned ? 'EARNED' : 'LOCKED'}</span></div>
              <p class="dos-p">${a.desc}</p>
            </div>
          `;
        }).join('') +
        `</div>`;
    } else {
      bodyHtml = `<div class="dos-list">` +
        BOSS_DOSSIERS.map(
          (b) => `
          <div class="dos-log">
            <div class="dos-head"><strong>${b.code} · ${b.name}</strong><span>${b.sectorLabel}</span></div>
            <p class="dos-p">${b.tip}</p>
            <div class="dos-meta">${b.defeatLog}</div>
          </div>
        `
        ).join('') +
        `</div>`;
    }

    this.panel.innerHTML = `
      <div class="loadout-header">
        <span>FIELD DOSSIER · RIDGE 04</span>
        <button type="button" class="pill-btn" id="dos-close">DONE</button>
      </div>
      <div class="pill-group dos-tabs">
        ${tabs.map((t) => `<button type="button" class="pill-btn ${this.tab === t.id ? 'selected' : ''}" data-tab="${t.id}">${t.label}</button>`).join('')}
      </div>
      <div class="dos-body">${bodyHtml}</div>
    `;

    this.panel.querySelector('#dos-close')?.addEventListener('click', () => {
      this.hide();
      this.cb.onClose();
    });
    this.panel.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.tab = btn.dataset.tab as typeof this.tab;
        this.render(data);
      });
    });
    this.panel.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.skin as SuitSkinId;
        this.cb.onSelectSkin(id);
        this.render({ ...data, currentSkin: id });
      });
    });
    this.panel.querySelectorAll<HTMLButtonElement>('[data-lead]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.lead as 'vera' | 'kova';
        this.cb.onSelectLead?.(id);
        this.render({ ...data, leadSweeper: id });
      });
    });
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleEsc, true);
    this.backdrop.remove();
  }
}
