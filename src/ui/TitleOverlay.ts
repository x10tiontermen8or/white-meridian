import type { CoopMode, LoadoutSelection, RunMode, SessionMode } from '../core/types';
import { DAILY_MUTATORS, getDailyChallenge } from '../gameplay/DailyChallenge';
import {
  ASCENSION_TIERS,
  computePactScoreMultiplier,
  getAscensionDef,
  PACT_BONUS,
  togglePactMutator,
} from '../gameplay/CustomRun';
import { getDailyBounties } from '../gameplay/Bounties';
import { getSectorInterceptWhisper } from '../gameplay/StoryEngine';
import {
  BOT_BEHAVIORS,
  STARTING_PERKS,
  VANE_VARIANTS,
} from '../gameplay/Unlocks';
import type { Persistence } from '../gameplay/Persistence';
import { UI_ICONS } from './SvgIcons';

export interface TitleOverlayCallbacks {
  onDeploy: (session: SessionMode) => void;
  onCoopChange: (mode: CoopMode) => void;
  onRunModeChange: (mode: RunMode) => void;
  onLoadoutChange: (loadout: LoadoutSelection) => void;
  onPreviewSector?: (sectorIndex: number) => void;
  onOpenDossier: () => void;
  onToggleMute: () => void;
}

export class TitleOverlay {
  private root: HTMLDivElement;
  private loadoutBackdrop: HTMLDivElement;
  private loadoutPanel: HTMLDivElement;
  private muteBtn: HTMLButtonElement;
  private persistence: Persistence;
  private cb: TitleOverlayCallbacks;
  private loadoutOpen = false;
  private previewSector = 0;
  private handleKey = (e: KeyboardEvent): void => {
    const tgt = e.target as HTMLElement | null;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA')) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (this.root.classList.contains('hidden')) return;
    if (document.querySelector('.dossier-backdrop:not(.hidden)')) return;
    if (this.loadoutOpen) {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.loadoutOpen = false;
        this.loadoutBackdrop.classList.add('hidden');
        this.render();
      }
      return;
    }
    if (e.key >= '1' && e.key <= '5') {
      const idx = parseInt(e.key, 10) - 1;
      if (idx !== this.previewSector) {
        this.previewSector = idx;
        this.cb.onPreviewSector?.(idx);
        this.render();
      }
    } else if (e.key === 'Enter' && !e.repeat && document.activeElement?.tagName !== 'BUTTON') {
      e.preventDefault();
      this.cb.onDeploy('CAMPAIGN');
    } else if ((e.key === 'l' || e.key === 'L') && !e.repeat) {
      e.preventDefault();
      this.loadoutOpen = true;
      this.renderLoadout();
      this.loadoutBackdrop.classList.remove('hidden');
    } else if ((e.key === 'd' || e.key === 'D') && !e.repeat) {
      e.preventDefault();
      this.cb.onOpenDossier();
    } else if ((e.key === 's' || e.key === 'S') && !e.repeat) {
      e.preventDefault();
      const next: RunMode = this.persistence.state.runMode === 'STANDARD' ? 'PURE_SKILL' : 'STANDARD';
      this.cb.onRunModeChange(next);
      this.render();
    } else if ((e.key === 'c' || e.key === 'C') && !e.repeat) {
      e.preventDefault();
      const order: CoopMode[] = ['1P_BOT', '1P_SOLO', '2P_COOP'];
      const idx = (order.indexOf(this.persistence.state.coopMode) + 1) % order.length;
      this.cb.onCoopChange(order[idx]);
      this.render();
    }
  };

  constructor(parent: HTMLElement, persistence: Persistence, cb: TitleOverlayCallbacks) {
    this.persistence = persistence;
    this.cb = cb;

    this.root = document.createElement('div');
    this.root.className = 'title-overlay';

    this.loadoutBackdrop = document.createElement('div');
    this.loadoutBackdrop.className = 'loadout-backdrop hidden ui-interactive';
    this.loadoutBackdrop.onclick = (e) => {
      if (e.target === this.loadoutBackdrop) {
        this.loadoutOpen = false;
        this.loadoutBackdrop.classList.add('hidden');
        this.render();
      }
    };
    this.loadoutPanel = document.createElement('div');
    this.loadoutPanel.className = 'loadout-modal ui-interactive';

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'icon-btn ui-interactive';
    this.muteBtn.setAttribute('aria-label', 'Toggle audio mute');

    this.render();
    parent.appendChild(this.root);
    window.addEventListener('keydown', this.handleKey);
  }

  setVisible(visible: boolean): void {
    this.root.classList.toggle('hidden', !visible);
    if (visible) {
      this.loadoutOpen = false;
      this.render();
    }
  }

  updateMuteIcon(): void {
    const muted = this.persistence.state.muted;
    this.muteBtn.innerHTML = muted ? UI_ICONS.soundOff : UI_ICONS.soundOn;
    this.muteBtn.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
    this.muteBtn.setAttribute('aria-pressed', String(muted));
  }

  private render(): void {
    const state = this.persistence.state;
    const best = this.persistence.getBestScore(state.runMode);

    this.root.innerHTML = '';
    this.root.classList.toggle('dark-preview', this.previewSector >= 2);

    const topBar = document.createElement('div');
    topBar.className = 'title-top-bar';

    const topLeftWrap = document.createElement('div');
    topLeftWrap.className = 'title-top-actions';
    const bestPill = document.createElement('div');
    bestPill.className = 'best-pill';
    const previewNames = ['ALPINE VILLAGE', 'CONSERVATORY', 'SILO RING', 'BORE-SHAFTS', 'SIGNAL VAULT'];
    bestPill.innerHTML =
      best > 0
        ? `${UI_ICONS.trophy}<span>${best.toLocaleString()}</span>`
        : `<span>SECTOR 0${this.previewSector + 1} · ${previewNames[this.previewSector] ?? 'RIDGE 04'}</span>`;
    const previewDots = document.createElement('div');
    previewDots.className = 'sector-dots ui-interactive';
    for (let s = 0; s < 5; s++) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = `s-dot ${this.previewSector === s ? 'active' : ''}`;
      dot.title = `Preview Sector 0${s + 1}`;
      dot.textContent = `${s + 1}`;
      dot.onclick = () => {
        this.previewSector = s;
        this.cb.onPreviewSector?.(s);
        this.render();
      };
      previewDots.appendChild(dot);
    }
    topLeftWrap.append(bestPill, previewDots);
    const activePacts = state.customMutators ?? [];
    const ascDef = getAscensionDef(state.ascension);
    if (activePacts.length > 0 || ascDef.tier > 0) {
      const pactBadge = document.createElement('button');
      pactBadge.type = 'button';
      pactBadge.className = 'best-pill pact-pill ui-interactive';
      pactBadge.title = 'Click to configure Threat & Challenge Pacts';
      const totalM = (computePactScoreMultiplier(activePacts) * ascDef.scoreMult).toFixed(2);
      const parts: string[] = [];
      if (ascDef.tier > 0) parts.push(ascDef.code);
      if (activePacts.length > 0) parts.push(`${activePacts.length}P`);
      pactBadge.textContent = `${parts.join(' · ')} ×${totalM}`;
      pactBadge.onclick = () => {
        this.loadoutOpen = true;
        this.renderLoadout();
        this.loadoutBackdrop.classList.remove('hidden');
      };
      topLeftWrap.appendChild(pactBadge);
    }

    const topActions = document.createElement('div');
    topActions.className = 'title-top-actions';

    const dossierBtn = document.createElement('button');
    dossierBtn.type = 'button';
    dossierBtn.className = 'icon-btn ui-interactive';
    dossierBtn.setAttribute('aria-label', 'Open field dossier');
    const dailyLeft = getDailyBounties().filter(
      (b) => !(state.claimedBounties ?? []).includes(b.id)
    ).length;
    dossierBtn.title =
      dailyLeft > 0 ? `Field Dossier · ${dailyLeft} Daily Contract${dailyLeft > 1 ? 's' : ''} open` : 'Field Dossier & Suits';
    dossierBtn.innerHTML = UI_ICONS.dossier;
    if (dailyLeft > 0) {
      const pip = document.createElement('span');
      pip.style.cssText =
        'position:absolute;top:5px;right:5px;width:7px;height:7px;border-radius:999px;background:#f59e0b;box-shadow:0 0 6px #f59e0b;';
      dossierBtn.style.position = 'relative';
      dossierBtn.appendChild(pip);
    }
    dossierBtn.onclick = () => this.cb.onOpenDossier();

    const unlockBtn = document.createElement('button');
    unlockBtn.type = 'button';
    unlockBtn.className = 'icon-btn ui-interactive';
    unlockBtn.setAttribute('aria-label', 'Loadout and unlocks');
    unlockBtn.title = 'Loadout & Unlocks';
    unlockBtn.innerHTML = UI_ICONS.unlock;
    unlockBtn.onclick = () => {
      this.loadoutOpen = !this.loadoutOpen;
      this.renderLoadout();
      this.loadoutBackdrop.classList.toggle('hidden', !this.loadoutOpen);
    };

    this.updateMuteIcon();
    this.muteBtn.onclick = () => {
      this.cb.onToggleMute();
      this.updateMuteIcon();
    };

    topActions.append(dossierBtn, unlockBtn, this.muteBtn);
    topBar.append(topLeftWrap, topActions);

    const hero = document.createElement('div');
    hero.className = 'title-hero';
    hero.innerHTML = `
      <div class="title-eyebrow">DECOMMISSIONED LISTENING STATION</div>
      <h1 class="title-wordmark">WHITE<br/><span>MERIDIAN</span></h1>
      <div class="title-intercept">${getSectorInterceptWhisper(this.previewSector)}</div>
    `;

    const dock = document.createElement('div');
    dock.className = 'title-dock ui-interactive';

    const coopRow = document.createElement('div');
    coopRow.className = 'pill-group';
    const coopOpts: Array<{ id: CoopMode; label: string }> = [
      { id: '1P_BOT', label: '1P + BOT' },
      { id: '1P_SOLO', label: '1P SOLO' },
      { id: '2P_COOP', label: '2P CO-OP' },
    ];
    for (const opt of coopOpts) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pill-btn ${state.coopMode === opt.id ? 'selected' : ''}`;
      btn.textContent = opt.label;
      btn.onclick = () => {
        this.cb.onCoopChange(opt.id);
        this.render();
      };
      coopRow.appendChild(btn);
    }

    const modeRow = document.createElement('div');
    modeRow.className = 'pill-group';
    const runOpts: Array<{ id: RunMode; label: string }> = [
      { id: 'STANDARD', label: 'STANDARD' },
      { id: 'PURE_SKILL', label: 'PURE SKILL' },
    ];
    for (const opt of runOpts) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pill-btn ${state.runMode === opt.id ? 'selected' : ''}`;
      btn.textContent = opt.label;
      btn.onclick = () => {
        this.cb.onRunModeChange(opt.id);
        this.render();
      };
      modeRow.appendChild(btn);
    }

    const deployBtn = document.createElement('button');
    deployBtn.type = 'button';
    deployBtn.className = 'deploy-btn';
    const dMult = Number(
      (
        computePactScoreMultiplier(state.customMutators ?? []) *
        getAscensionDef(state.ascension).scoreMult
      ).toFixed(2)
    );
    deployBtn.innerHTML = `<span>${dMult > 1 ? `DEPLOY ×${dMult.toFixed(2)}` : 'DEPLOY'}</span>${UI_ICONS.play}`;
    deployBtn.onclick = () => this.cb.onDeploy('CAMPAIGN');

    const extraModes = document.createElement('div');
    extraModes.className = 'pill-group extra-modes';
    const daily = getDailyChallenge();
    const brBest = state.bossRushBest;
    const brLabel = brBest
      ? `BOSS RUSH · ${Math.floor(brBest / 60)}:${String(brBest % 60).padStart(2, '0')}`
      : 'BOSS RUSH';
    const endWave = state.endlessBestWave ?? 0;
    const endLabel = endWave > 0 ? `ENDLESS · W${String(endWave).padStart(2, '0')}` : 'ENDLESS';
    const specials: Array<{ mode: SessionMode; label: string; title: string }> = [
      { mode: 'DAILY', label: `DAILY · ${daily.mutator.label}`, title: daily.mutator.description },
      { mode: 'BOSS_RUSH', label: brLabel, title: 'Fight all 5 bosses back-to-back' },
      { mode: 'ENDLESS', label: endLabel, title: 'Survive escalating arena waves with upgrades every 2 waves' },
      { mode: 'TRAINING', label: 'RANGE 00', title: 'Practice Perfect Deflect chains' },
    ];
    for (const s of specials) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pill-btn';
      b.title = s.title;
      b.textContent = s.label;
      b.onclick = () => this.cb.onDeploy(s.mode);
      extraModes.appendChild(b);
    }

    dock.append(coopRow, modeRow, deployBtn, extraModes);

    const hint = document.createElement('div');
    hint.className = 'title-hint';
    hint.textContent = 'WASD MOVE · LMB STRIKE · RMB DEFLECT · SPACE DASH · Q PULSE · N COMMS · F3 FPS · M MUTE';

    this.renderLoadout();
    this.loadoutBackdrop.classList.toggle('hidden', !this.loadoutOpen);

    this.root.append(topBar, hero, dock, hint);
    this.loadoutBackdrop.appendChild(this.loadoutPanel);
    this.root.appendChild(this.loadoutBackdrop);
  }

  private renderLoadout(): void {
    const state = this.persistence.state;
    const isPure = state.runMode === 'PURE_SKILL';
    this.loadoutPanel.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'loadout-header';
    header.innerHTML = `<span>FIELD LOADOUT${isPure ? ' · LOCKED IN PURE SKILL' : ''}</span>`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'pill-btn';
    closeBtn.textContent = 'DONE';
    closeBtn.onclick = () => {
      this.loadoutOpen = false;
      this.loadoutBackdrop.classList.add('hidden');
      this.render();
    };
    header.appendChild(closeBtn);
    this.loadoutPanel.appendChild(header);

    const makeSection = <T extends string>(
      title: string,
      items: readonly { id: T; name: string; tagline: string; unlockHint: string }[],
      prefix: string,
      currentId: T,
      onPick: (id: T) => void
    ) => {
      const sec = document.createElement('div');
      sec.className = 'loadout-section';
      sec.innerHTML = `<div class="loadout-label">${title}</div>`;
      const row = document.createElement('div');
      row.className = `loadout-cards ${items.length === 4 ? 'grid-2' : 'grid-3'}`;
      for (const item of items) {
        const unlocked = this.persistence.hasUnlock(`${prefix}:${item.id}`);
        const card = document.createElement('button');
        card.type = 'button';
        card.disabled = !unlocked || isPure;
        card.className = `loadout-card ${currentId === item.id ? 'selected' : ''} ${!unlocked ? 'locked' : ''}`;
        card.innerHTML = `
          <div class="lc-title">${unlocked ? '' : UI_ICONS.lock}${item.name}</div>
          <div class="lc-desc">${unlocked ? item.tagline : item.unlockHint}</div>
        `;
        card.onclick = () => {
          onPick(item.id);
          this.renderLoadout();
        };
        row.appendChild(card);
      }
      sec.appendChild(row);
      this.loadoutPanel.appendChild(sec);
    };

    makeSection('RESONANCE VANE', VANE_VARIANTS, 'vane', state.loadout.vane, (id) => {
      this.cb.onLoadoutChange({ ...state.loadout, vane: id });
    });
    makeSection('KESTREL-4 AI', BOT_BEHAVIORS, 'bot', state.loadout.bot, (id) => {
      this.cb.onLoadoutChange({ ...state.loadout, bot: id });
    });
    makeSection('UTILITY PERK', STARTING_PERKS, 'perk', state.loadout.perk, (id) => {
      this.cb.onLoadoutChange({ ...state.loadout, perk: id });
    });

    const activePacts = state.customMutators ?? [];
    const pactMult = computePactScoreMultiplier(activePacts);
    const pactSec = document.createElement('div');
    pactSec.className = 'loadout-section';
    pactSec.innerHTML = `<div class="loadout-label">CHALLENGE PACTS · SCORE ×${pactMult.toFixed(2)}</div>`;
    const pactRow = document.createElement('div');
    pactRow.className = 'pill-group';
    pactRow.style.flexWrap = 'wrap';
    pactRow.style.gap = '6px';
    for (const m of DAILY_MUTATORS) {
      const sel = activePacts.includes(m.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pill-btn ${sel ? 'selected' : ''}`;
      b.title = m.description;
      b.textContent = `${m.label} +${Math.round(PACT_BONUS[m.id] * 100)}%`;
      b.onclick = () => {
        this.persistence.setCustomMutators(togglePactMutator(this.persistence.state.customMutators ?? [], m.id));
        const dMult = Number(
          (
            computePactScoreMultiplier(this.persistence.state.customMutators ?? []) *
            getAscensionDef(this.persistence.state.ascension).scoreMult
          ).toFixed(2)
        );
        const span = this.root.querySelector('.deploy-btn span');
        if (span) span.textContent = dMult > 1 ? `DEPLOY ×${dMult.toFixed(2)}` : 'DEPLOY';
        this.renderLoadout();
      };
      pactRow.appendChild(b);
    }
    pactSec.appendChild(pactRow);
    this.loadoutPanel.appendChild(pactSec);

    const ascSec = document.createElement('div');
    ascSec.className = 'loadout-section';
    const curAsc = getAscensionDef(state.ascension);
    ascSec.innerHTML = `<div class="loadout-label">THREAT ASCENSION · ${curAsc.code} (×${curAsc.scoreMult.toFixed(2)} SCORE)</div>`;
    const ascRow = document.createElement('div');
    ascRow.className = 'pill-group';
    ascRow.style.gap = '6px';
    for (const a of ASCENSION_TIERS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pill-btn ${curAsc.tier === a.tier ? 'selected' : ''}`;
      b.textContent = `${a.code} · ${a.label}`;
      b.onclick = () => {
        this.persistence.setAscension(a.tier);
        const dMult = Number(
          (
            computePactScoreMultiplier(this.persistence.state.customMutators ?? []) *
            a.scoreMult
          ).toFixed(2)
        );
        const span = this.root.querySelector('.deploy-btn span');
        if (span) span.textContent = dMult > 1 ? `DEPLOY ×${dMult.toFixed(2)}` : 'DEPLOY';
        this.renderLoadout();
      };
      ascRow.appendChild(b);
    }
    ascSec.appendChild(ascRow);
    this.loadoutPanel.appendChild(ascSec);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKey);
    this.root.remove();
  }
}
