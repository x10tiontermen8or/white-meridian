import type { AccessibilitySettings, GameState, RunMode, RunStats, SessionMode } from '../core/types';
import type { UnlockEvaluation } from '../gameplay/Unlocks';
import type { UpgradeDef } from '../gameplay/Upgrades';
import { getPotentialSynergiesForUpgrade } from '../gameplay/Upgrades';
import type { LeaderboardEntry } from '../gameplay/Persistence';
import { getComboStyleRank } from '../gameplay/CharacterLore';
import { formatRushTimer } from '../gameplay/EndlessMode';
import { getUpgradeIcon, UI_ICONS } from './SvgIcons';
import { buildDescentMapHtml } from './DioramaDescentView';
import { copyChallengeLink, copyEmojiShareGrid, exportRunCardPng } from './RunCardExporter';
import { buildContextualRunTip } from '../gameplay/RunTips';
import {
  getChoiceLoreNote,
  getKestrelBondStage,
  getStoryArcSummary,
  SPEAKER_META,
  type CommsBeat,
  type EndingDef,
  type NarrativeState,
  type StoryChoiceDef,
} from '../gameplay/StoryEngine';
import { renderCharacterPortraitSvg } from './CharacterPortraits';

export interface HudCallbacks {
  onPauseToggle: () => void;
  onMuteToggle: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onSelectUpgrade: (id: UpgradeDef['id']) => void;
  onNextSector: () => void;
  onStoryChoice?: (optionId: string) => void;
  onVolumeChange?: (musicVol: number, sfxVol: number) => void;
  onSettingsChange?: (next: Partial<AccessibilitySettings>) => void;
  onOpenDossier?: () => void;
}

export class HudController {
  private root: HTMLDivElement;
  private topHud: HTMLDivElement;
  private sectorBadge: HTMLDivElement;
  private roomPipsEl: HTMLDivElement;
  private kestrelDot: HTMLSpanElement;
  private vitalStrip: HTMLDivElement;
  private lastVitalKey = '';
  private scoreText: HTMLSpanElement;
  private comboText: HTMLSpanElement;
  private rankText: HTMLSpanElement;
  private bestLblEl: HTMLSpanElement;
  private bestText: HTMLSpanElement;
  private fpsPill: HTMLSpanElement;
  private photoHint: HTMLDivElement;
  private photoMode = false;
  private muteBtn: HTMLButtonElement;
  private seedPauseLabel: HTMLSpanElement;

  private bossBarWrap: HTMLDivElement;
  private bossNameEl: HTMLDivElement;
  private bossSubEl: HTMLDivElement;
  private bossFillEl: HTMLDivElement;
  private bossLagEl: HTMLDivElement;
  private bossLagRatio = 1;
  private bossTicksEl: HTMLDivElement;

  private radioToast: HTMLDivElement;
  private radioTimer = 0;

  private modalLayer: HTMLDivElement;
  private modalState: GameState | null = null;
  private modalKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  private cb: HudCallbacks;

  constructor(parent: HTMLElement, cb: HudCallbacks) {
    this.cb = cb;
    this.root = document.createElement('div');
    this.root.className = 'hud-root';

    // Top minimal screen-edge HUD
    this.topHud = document.createElement('div');
    this.topHud.className = 'hud-top hidden';

    const left = document.createElement('div');
    left.className = 'hud-corner left';
    this.sectorBadge = document.createElement('div');
    this.sectorBadge.className = 'hud-sector';
    this.sectorBadge.textContent = 'S01';

    this.roomPipsEl = document.createElement('div');
    this.roomPipsEl.className = 'room-pips';
    this.kestrelDot = document.createElement('span');
    this.kestrelDot.className = 'kestrel-pill';
    this.kestrelDot.title = 'KESTREL-4 status';
    this.kestrelDot.style.display = 'none';

    this.vitalStrip = document.createElement('div');
    this.vitalStrip.className = 'hud-vital-strip';

    const scoreWrap = document.createElement('div');
    scoreWrap.className = 'hud-score-wrap';
    this.scoreText = document.createElement('span');
    this.scoreText.className = 'hud-score';
    this.scoreText.textContent = '0';
    this.comboText = document.createElement('span');
    this.comboText.className = 'hud-combo';
    this.comboText.textContent = '';
    this.rankText = document.createElement('span');
    this.rankText.className = 'hud-rank';
    this.rankText.textContent = 'D';
    scoreWrap.append(this.scoreText, this.comboText, this.rankText);
    left.append(this.sectorBadge, this.roomPipsEl, this.kestrelDot, this.vitalStrip, scoreWrap);

    const right = document.createElement('div');
    right.className = 'hud-corner right';
    const bestPill = document.createElement('div');
    bestPill.className = 'hud-best';
    const bestLbl = document.createElement('span');
    bestLbl.className = 'lbl';
    bestLbl.textContent = 'BEST';
    this.bestLblEl = bestLbl;
    this.bestText = document.createElement('span');
    this.bestText.textContent = '0';
    bestPill.append(bestLbl, this.bestText);

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'icon-btn sm ui-interactive';
    this.muteBtn.setAttribute('aria-label', 'Mute audio');
    this.muteBtn.innerHTML = UI_ICONS.soundOn;
    this.muteBtn.onclick = () => this.cb.onMuteToggle();

    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'icon-btn sm ui-interactive';
    pauseBtn.setAttribute('aria-label', 'Pause game');
    pauseBtn.innerHTML = UI_ICONS.pause;
    pauseBtn.onclick = () => this.cb.onPauseToggle();

    this.fpsPill = document.createElement('span');
    this.fpsPill.className = 'fps-pill hidden';
    this.fpsPill.textContent = '60 FPS';
    right.append(this.fpsPill, bestPill, this.muteBtn, pauseBtn);
    this.topHud.append(left, right);

    // Razor-thin bottom center boss HP bar
    this.bossBarWrap = document.createElement('div');
    this.bossBarWrap.className = 'boss-bar hidden';
    this.bossNameEl = document.createElement('div');
    this.bossNameEl.className = 'boss-name';
    this.bossSubEl = document.createElement('div');
    this.bossSubEl.className = 'boss-sub';
    const track = document.createElement('div');
    track.className = 'boss-track';
    this.bossFillEl = document.createElement('div');
    this.bossFillEl.className = 'boss-fill';
    this.bossLagEl = document.createElement('div');
    this.bossLagEl.className = 'boss-lag';
    this.bossTicksEl = document.createElement('div');
    this.bossTicksEl.className = 'boss-ticks';
    track.append(this.bossLagEl, this.bossFillEl, this.bossTicksEl);
    this.bossBarWrap.append(this.bossNameEl, track, this.bossSubEl);

    // Concise 1-line radio log toast
    this.radioToast = document.createElement('div');
    this.radioToast.className = 'radio-toast hidden';

    // Modal overlay container (Pause / Upgrade / Sector Clear / Game Over / Victory)
    this.modalLayer = document.createElement('div');
    this.modalLayer.className = 'modal-layer hidden';

    this.seedPauseLabel = document.createElement('span');
    this.photoHint = document.createElement('div');
    this.photoHint.className = 'photo-hint hidden';
    this.photoHint.textContent = 'PHOTO MODE · PRESS [H] TO EXIT';

    this.root.append(this.topHud, this.bossBarWrap, this.radioToast, this.modalLayer, this.photoHint);
    parent.appendChild(this.root);
  }

  setMuteIcon(muted: boolean): void {
    this.muteBtn.innerHTML = muted ? UI_ICONS.soundOff : UI_ICONS.soundOn;
    this.muteBtn.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
    this.muteBtn.setAttribute('aria-pressed', String(muted));
  }

  updateHud(opts: {
    state: GameState;
    sectorIndex: number;
    roomIndex?: number;
    score: number;
    combo: number;
    bestScore: number;
    isDarkSector: boolean;
    realDt: number;
    sessionMode?: SessionMode;
    endlessWave?: number;
    endlessBestWave?: number;
    rushElapsedSeconds?: number;
    perfectDeflects?: number;
    pactMultiplier?: number;
    botStatus?: 'offline' | 'active' | 'intercept' | 'disabled';
    players?: Array<{
      label: string;
      hpRatio: number;
      bleedStacks: number;
      dashCharges: number;
      maxDashCharges: number;
      dashRechargeFrac?: number;
      resonanceCharge?: number;
      isP2: boolean;
    }>;
    boss?: { active: boolean; name: string; subtitle: string; hpRatio: number; phase: number; isVolkov?: boolean };
  }): void {
    const showTop = opts.state !== 'TITLE';
    this.topHud.classList.toggle('hidden', !showTop);
    this.topHud.classList.toggle('dark-theme', opts.isDarkSector);

    const modeTag =
      opts.sessionMode === 'DAILY'
        ? ' · DAILY'
        : opts.sessionMode === 'BOSS_RUSH'
          ? ` · RUSH ${formatRushTimer(opts.rushElapsedSeconds ?? 0)}`
          : '';
    this.sectorBadge.textContent =
      opts.sessionMode === 'TRAINING'
        ? 'RNG 00'
        : opts.sessionMode === 'ENDLESS'
          ? `W${String(opts.endlessWave ?? 1).padStart(2, '0')}`
          : `S0${opts.sectorIndex + 1}${modeTag}${opts.pactMultiplier && opts.pactMultiplier > 1 ? ` ×${opts.pactMultiplier.toFixed(2)}` : ''}`;
    const rIdx = opts.roomIndex ?? 0;
    const hidePips = opts.sessionMode === 'ENDLESS' || opts.sessionMode === 'TRAINING';
    this.roomPipsEl.style.display = hidePips ? 'none' : '';
    if (!hidePips) {
      this.roomPipsEl.innerHTML = [0, 1, 2, 3]
        .map(
          (idx) =>
            `<span class="rm-pip ${idx === 3 ? 'boss' : ''} ${idx < rIdx ? 'done' : idx === rIdx ? 'active' : ''}"></span>`
        )
        .join('');
    }
    this.scoreText.textContent = Math.round(opts.score).toLocaleString();
    this.comboText.textContent = opts.combo > 1 ? `×${opts.combo}` : '';
    const rk = getComboStyleRank(opts.combo);
    this.rankText.textContent = rk.label;
    this.rankText.style.color = rk.color;
    this.rankText.classList.toggle('fever', opts.combo >= 8);
    if (!opts.botStatus || opts.botStatus === 'offline') {
      this.kestrelDot.style.display = 'none';
    } else {
      this.kestrelDot.style.display = 'inline-block';
      const c =
        opts.botStatus === 'disabled'
          ? '#64748b'
          : opts.botStatus === 'intercept'
            ? '#fbbf24'
            : '#38bdf8';
      this.kestrelDot.style.background = c;
      this.kestrelDot.style.color = c;
    }
    if (opts.sessionMode === 'TRAINING') {
      this.bestLblEl.textContent = 'PARRIES';
      this.bestText.textContent = String(opts.perfectDeflects ?? 0);
    } else if (opts.sessionMode === 'ENDLESS') {
      this.bestLblEl.textContent = 'BEST W';
      this.bestText.textContent = String(Math.max(opts.endlessBestWave ?? 0, opts.endlessWave ?? 1));
    } else {
      this.bestLblEl.textContent = 'BEST';
      this.bestText.textContent = Math.round(Math.max(opts.bestScore, opts.score)).toLocaleString();
    }

    if (opts.players && opts.players.length > 0 && showTop) {
      const key = opts.players
        .map(
          (pl) =>
            `${pl.label}:${Math.round(pl.hpRatio * 100)}:${pl.bleedStacks}:${pl.dashCharges}:${pl.maxDashCharges}:${Math.floor((pl.dashRechargeFrac ?? 0) * 10)}:${Math.floor((pl.resonanceCharge ?? 0) / 5)}`
        )
        .join('|');
      if (key !== this.lastVitalKey) {
        this.lastVitalKey = key;
        this.vitalStrip.innerHTML = opts.players
          .map((pl) => {
            const pct = Math.max(0, Math.min(100, pl.hpRatio * 100)).toFixed(0);
            const res = Math.max(0, Math.min(100, pl.resonanceCharge ?? 0));
            const pips = Array.from({ length: pl.maxDashCharges })
              .map((_, idx) => {
                if (idx < pl.dashCharges) return `<span class="dash-pip filled"></span>`;
                if (idx === pl.dashCharges && (pl.dashRechargeFrac ?? 0) > 0.04) {
                  return `<span class="dash-pip"><span class="dash-pip-fill" style="width:${Math.min(100, Math.round((pl.dashRechargeFrac ?? 0) * 100))}%"></span></span>`;
                }
                return `<span class="dash-pip"></span>`;
              })
              .join('');
            const fillCls = `vital-fill ${pl.isP2 ? 'p2' : ''} ${pl.bleedStacks > 0 ? 'bleed' : ''}`;
            const resHtml = !pl.isP2
              ? `<div class="res-row"><div class="res-bar"><div class="res-fill ${res >= 100 ? 'ready' : ''}" style="width:${res.toFixed(0)}%"></div></div>${res >= 100 ? '<span class="res-q">Q</span>' : ''}</div>`
              : '';
            return `
              <div class="vital-row">
                <span class="vital-tag">${pl.label}</span>
                <div class="vital-bar"><div class="${fillCls}" style="width:${pct}%"></div></div>
              </div>
              <div class="dash-pip-row">${pips}</div>
              ${resHtml}
            `;
          })
          .join('');
      }
      this.vitalStrip.classList.remove('hidden');
    } else {
      this.vitalStrip.classList.add('hidden');
    }

    if (opts.state === 'PLAYING' && opts.boss?.active) {
      this.bossBarWrap.classList.remove('hidden');
      this.bossBarWrap.classList.toggle('phase-2', opts.boss.phase === 2);
      this.bossBarWrap.classList.toggle('phase-3', opts.boss.phase >= 3);
      this.bossNameEl.textContent = `${opts.boss.name}${opts.boss.phase > 1 ? ` · P${opts.boss.phase}` : ''}`;
      this.bossSubEl.textContent = opts.boss.subtitle;
      const ratio = Math.max(0, Math.min(1, opts.boss.hpRatio));
      if (ratio >= this.bossLagRatio || Math.abs(this.bossLagRatio - ratio) > 0.45 && ratio > 0.95) {
        this.bossLagRatio = ratio;
      } else {
        this.bossLagRatio = Math.max(ratio, this.bossLagRatio - opts.realDt * 0.28);
      }
      this.bossFillEl.style.width = `${(ratio * 100).toFixed(1)}%`;
      this.bossLagEl.style.width = `${(this.bossLagRatio * 100).toFixed(1)}%`;
      this.bossTicksEl.innerHTML = opts.boss.isVolkov
        ? `<span class="b-tick" style="left:36%"></span><span class="b-tick" style="left:68%"></span>`
        : `<span class="b-tick" style="left:50%"></span>`;
    } else {
      this.bossLagRatio = 1;
      this.bossBarWrap.classList.add('hidden');
    }

    if (this.radioTimer > 0) {
      this.radioTimer -= opts.realDt;
      if (this.radioTimer <= 0) {
        this.radioToast.classList.add('hidden');
      }
    }
  }

  showRadioLog(code: string, title: string, line: string): void {
    this.radioToast.innerHTML = `
      <div class="rt-head">
        <span class="rt-code">${code} — ${title}</span>
        <svg class="rt-wave" viewBox="0 0 44 12" width="44" height="12" aria-hidden="true">
          <polyline fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" points="1,6 7,6 10,2 14,10 18,3 22,9 26,1 30,11 34,4 37,6 43,6"/>
        </svg>
      </div>
      <div class="rt-line">“${line}”</div>
    `;
    this.radioToast.classList.remove('hidden');
    this.radioTimer = 4.6;
  }

  setFpsReadout(show: boolean, fps: number, drawCalls?: number): void {
    this.fpsPill.classList.toggle('hidden', !show);
    if (show) {
      const r = Math.round(fps);
      this.fpsPill.textContent = drawCalls !== undefined ? `${r} FPS · ${drawCalls} DC` : `${r} FPS`;
      this.fpsPill.style.color = r >= 52 ? '#34d399' : r >= 32 ? '#fbbf24' : '#f43f5e';
    }
  }

  togglePhotoMode(): boolean {
    this.photoMode = !this.photoMode;
    this.topHud.classList.toggle('photo-hide', this.photoMode);
    this.modalLayer.classList.toggle('photo-hide', this.photoMode);
    this.bossBarWrap.classList.toggle('photo-hide', this.photoMode);
    this.photoHint.classList.toggle('hidden', !this.photoMode);
    return this.photoMode;
  }

  clearPhotoMode(): void {
    if (!this.photoMode) return;
    this.photoMode = false;
    this.topHud.classList.remove('photo-hide');
    this.modalLayer.classList.remove('photo-hide');
    this.bossBarWrap.classList.remove('photo-hide');
    this.photoHint.classList.add('hidden');
  }

  hideModal(): void {
    this.clearModalKeyHandler();
    this.clearPhotoMode();
    this.modalState = null;
    this.modalLayer.classList.add('hidden');
    this.modalLayer.innerHTML = '';
  }

  private clearModalKeyHandler(): void {
    if (this.modalKeyHandler) {
      window.removeEventListener('keydown', this.modalKeyHandler);
      this.modalKeyHandler = null;
    }
  }

  showPauseModal(
    seedCode: string,
    runMode: RunMode,
    musicVol = 0.72,
    sfxVol = 0.9,
    buildItems: Array<{ label: string; stacks: number; accent: string }> = [],
    synergies: Array<{ name: string; accent: string }> = [],
    settings: AccessibilitySettings = { shakeScale: 1, reducedMotion: false, colorblindMode: false },
    nearSynergies: Array<{ name: string; missingLabel: string; accent: string }> = [],
    narrative?: NarrativeState
  ): void {
    this.clearModalKeyHandler();
    this.modalState = 'PAUSED';
    this.modalLayer.classList.remove('hidden');
    this.seedPauseLabel.textContent = seedCode;
    const arcStrip = narrative
      ? (() => {
          const arc = getStoryArcSummary(narrative);
          const ks = getKestrelBondStage(narrative.bond);
          return `<div class="pause-build" style="flex-direction:column;align-items:stretch;gap:6px;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.06);border:1px solid rgba(15,23,42,0.08)">
            <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:9px;font-weight:800;letter-spacing:0.1em">
              <span style="color:${arc.accent}">${arc.label}</span>
              <span style="color:${ks.accent}">KESTREL · ${ks.label}</span>
            </div>
            <div class="arc-meters compact" style="margin:0;justify-content:space-between">
              <span><i>RESOLVE</i><b style="width:${narrative.resolve}%;background:#38bdf8"></b><em>${narrative.resolve}</em></span>
              <span><i>BOND</i><b style="width:${narrative.bond}%;background:#34d399"></b><em>${narrative.bond}</em></span>
              <span><i>DRIFT</i><b style="width:${narrative.signalDrift}%;background:#f59e0b"></b><em>${narrative.signalDrift}</em></span>
            </div>
          </div>`;
        })()
      : '';
    const buildHtml =
      buildItems.length > 0 || synergies.length > 0 || nearSynergies.length > 0
        ? `<div class="pause-build">
            ${synergies.map((s) => `<span class="syn-badge" style="--syn:${s.accent}">◆ ${s.name}</span>`).join('')}
            ${buildItems.map((u) => `<span class="pb-chip" style="border-color:${u.accent}">${u.label}${u.stacks > 1 ? ` ×${u.stacks}` : ''}</span>`).join('')}
            ${nearSynergies.slice(0, 2).map((n) => `<span class="pb-chip" style="border-style:dashed;border-color:${n.accent};opacity:0.85">NEXT: ${n.name} (+${n.missingLabel})</span>`).join('')}
          </div>`
        : '';
    this.modalLayer.innerHTML = `
      <div class="modal-card compact ui-interactive">
        <div class="modal-eyebrow">${runMode === 'PURE_SKILL' ? 'PURE SKILL' : 'STANDARD'} · SEED ${seedCode}</div>
        <h2 class="modal-title">PAUSED</h2>
        ${arcStrip}
        ${buildHtml}
        <div class="vol-sliders">
          <label><span>MUSIC</span><input type="range" id="vol-music" min="0" max="100" value="${Math.round(musicVol * 100)}" /></label>
          <label><span>SFX</span><input type="range" id="vol-sfx" min="0" max="100" value="${Math.round(sfxVol * 100)}" /></label>
        </div>
        <div class="a11y-row">
          <button type="button" class="pill-btn ${settings.shakeScale === 0 ? '' : 'selected'}" id="opt-shake">SHAKE ${Math.round(settings.shakeScale * 100)}%</button>
          <button type="button" class="pill-btn ${settings.reducedMotion ? 'selected' : ''}" id="opt-motion">REDUCED FX</button>
          <button type="button" class="pill-btn ${settings.colorblindMode ? 'selected' : ''}" id="opt-cb">HI-CONTRAST</button>
          <button type="button" class="pill-btn selected" id="opt-gfx">GFX ${(settings.graphicsQuality ?? 'high').toUpperCase()}</button>
          <button type="button" class="pill-btn selected" id="opt-reticle">AIM ${(settings.reticleStyle ?? 'ring').toUpperCase()}</button>
          <button type="button" class="pill-btn ${settings.showGhost !== false ? 'selected' : ''}" id="opt-ghost">PB GHOST</button>
          <button type="button" class="pill-btn ${settings.showFps ? 'selected' : ''}" id="opt-fps">FPS</button>
          <button type="button" class="pill-btn" id="opt-photo">PHOTO [H]</button>
        </div>
        <div class="pause-keys">WASD Move · LMB/J Strike · RMB/K Deflect · Space Dash · Q/E Pulse · C Ping · N Comms · M Mute · F3 Stats · H Photo</div>
        <div class="modal-actions">
          <button type="button" class="primary-btn" id="btn-resume">RESUME</button>
          <button type="button" class="ghost-btn" id="btn-dos-p">DOSSIER</button>
          <button type="button" class="ghost-btn" id="btn-restart-p">RESTART</button>
          <button type="button" class="ghost-btn" id="btn-title-p">TITLE</button>
        </div>
      </div>
    `;
    const mv = this.modalLayer.querySelector<HTMLInputElement>('#vol-music');
    const sv = this.modalLayer.querySelector<HTMLInputElement>('#vol-sfx');
    const emitVol = () => this.cb.onVolumeChange?.((Number(mv?.value ?? 72)) / 100, (Number(sv?.value ?? 90)) / 100);
    mv?.addEventListener('input', emitVol);
    sv?.addEventListener('input', emitVol);
    this.modalLayer.querySelector('#opt-shake')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      const next = settings.shakeScale > 0.75 ? 0.5 : settings.shakeScale > 0.1 ? 0 : 1.0;
      settings.shakeScale = next;
      btn.textContent = `SHAKE ${Math.round(next * 100)}%`;
      btn.classList.toggle('selected', next > 0);
      this.cb.onSettingsChange?.({ shakeScale: next });
    });
    this.modalLayer.querySelector('#opt-motion')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      settings.reducedMotion = !settings.reducedMotion;
      btn.classList.toggle('selected', settings.reducedMotion);
      this.cb.onSettingsChange?.({ reducedMotion: settings.reducedMotion });
    });
    this.modalLayer.querySelector('#opt-cb')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      settings.colorblindMode = !settings.colorblindMode;
      btn.classList.toggle('selected', settings.colorblindMode);
      this.cb.onSettingsChange?.({ colorblindMode: settings.colorblindMode });
    });
    this.modalLayer.querySelector('#opt-gfx')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      const cur = settings.graphicsQuality ?? 'high';
      const next = cur === 'high' ? 'balanced' : cur === 'balanced' ? 'fast' : 'high';
      settings.graphicsQuality = next;
      btn.textContent = `GFX ${next.toUpperCase()}`;
      this.cb.onSettingsChange?.({ graphicsQuality: next });
    });
    this.modalLayer.querySelector('#opt-reticle')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      const cur = settings.reticleStyle ?? 'ring';
      const next = cur === 'ring' ? 'cross' : cur === 'cross' ? 'dot' : 'ring';
      settings.reticleStyle = next;
      btn.textContent = `AIM ${next.toUpperCase()}`;
      this.cb.onSettingsChange?.({ reticleStyle: next });
    });
    this.modalLayer.querySelector('#opt-ghost')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      settings.showGhost = !(settings.showGhost !== false);
      btn.classList.toggle('selected', settings.showGhost);
      this.cb.onSettingsChange?.({ showGhost: settings.showGhost });
    });
    this.modalLayer.querySelector('#opt-fps')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      settings.showFps = !settings.showFps;
      btn.classList.toggle('selected', settings.showFps);
      this.cb.onSettingsChange?.({ showFps: settings.showFps });
    });
    this.modalLayer.querySelector('#opt-photo')?.addEventListener('click', () => {
      this.togglePhotoMode();
    });
    this.modalLayer.querySelector('#btn-resume')?.addEventListener('click', () => this.cb.onPauseToggle());
    this.modalLayer.querySelector('#btn-dos-p')?.addEventListener('click', () => this.cb.onOpenDossier?.());
    this.modalLayer.querySelector('#btn-restart-p')?.addEventListener('click', () => this.cb.onRestart());
    this.modalLayer.querySelector('#btn-title-p')?.addEventListener('click', () => this.cb.onReturnTitle());
  }

  showUpgradeModal(
    choices: UpgradeDef[],
    sectorCleared: number,
    activeSynergies: Array<{ name: string; accent: string }> = [],
    currentStacks: Record<string, number> = {},
    unit: 'SECTOR' | 'WAVE' = 'SECTOR'
  ): void {
    this.clearModalKeyHandler();
    this.modalState = 'UPGRADE';
    this.modalLayer.classList.remove('hidden');
    const synHtml =
      activeSynergies.length > 0
        ? `<div class="synergy-strip">${activeSynergies
            .map((s) => `<span class="syn-badge" style="--syn:${s.accent}">◆ ${s.name}</span>`)
            .join('')}</div>`
        : '';
    const cardsHtml = choices
      .map((c, idx) => {
        const curLv = currentStacks[c.id] ?? 0;
        const lvHtml = curLv > 0 ? `<span class="upg-lv">LV ${curLv}→${curLv + 1}</span>` : '';
        const evolves = getPotentialSynergiesForUpgrade(currentStacks, c.id);
        const evolveHtml =
          evolves.length > 0
            ? `<div class="upg-evolve" style="color:${evolves[0].accent};border-color:${evolves[0].accent}">◆ EVOLVES: ${evolves[0].name}</div>`
            : '';
        return `
      <button type="button" class="upgrade-card" data-upg="${c.id}" style="--accent:${c.accent}">
        ${lvHtml}
        <span class="upg-key">${idx + 1}</span>
        <div class="upg-icon">${getUpgradeIcon(c.icon)}</div>
        <div class="upg-name">${c.name}</div>
        <div class="upg-tag">${c.tagline}</div>
        ${evolveHtml}
      </button>
    `;
      })
      .join('');
    this.modalLayer.innerHTML = `
      <div class="modal-card wide ui-interactive">
        <div class="modal-eyebrow">${unit} ${String(sectorCleared).padStart(2, '0')} CLEARED · SELECT AUGMENT [1–3]</div>
        <h2 class="modal-title">SIGNAL SALVAGE</h2>
        ${synHtml}
        <div class="upgrade-grid">${cardsHtml}</div>
      </div>
    `;
    this.modalLayer.querySelectorAll<HTMLButtonElement>('[data-upg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upg as UpgradeDef['id'];
        this.cb.onSelectUpgrade(id);
      });
    });
    this.modalKeyHandler = (e: KeyboardEvent) => {
      if (e.repeat || this.modalState !== 'UPGRADE') return;
      const idx = e.key === '1' ? 0 : e.key === '2' ? 1 : e.key === '3' ? 2 : -1;
      if (idx >= 0 && choices[idx]) {
        e.preventDefault();
        this.cb.onSelectUpgrade(choices[idx].id);
      }
    };
    window.addEventListener('keydown', this.modalKeyHandler);
  }

  showSectorClearModal(
    sectorCleared: number,
    nextSectorName: string,
    radioLog: string,
    storyChoice: StoryChoiceDef | null = null,
    narrative?: NarrativeState
  ): void {
    this.clearModalKeyHandler();
    this.modalState = 'SECTOR_CLEAR';
    this.modalLayer.classList.remove('hidden');
    const arcHtml = narrative
      ? `<div class="arc-meters">
          <span><i>RESOLVE</i><b style="width:${narrative.resolve}%;background:#38bdf8"></b><em>${narrative.resolve}</em></span>
          <span><i>BOND</i><b style="width:${narrative.bond}%;background:#34d399"></b><em>${narrative.bond}</em></span>
          <span><i>DRIFT</i><b style="width:${narrative.signalDrift}%;background:#f59e0b"></b><em>${narrative.signalDrift}</em></span>
        </div>`
      : '';
    const choiceHtml = storyChoice
      ? `<div class="choice-prompt">${storyChoice.prompt}</div>
         <div class="choice-grid">
           ${storyChoice.options
             .map(
               (opt, idx) => {
                 const sm = SPEAKER_META[opt.reply.speaker];
                 return `
             <button type="button" class="choice-card ${idx === 1 ? 'drift' : ''}" data-choice="${opt.id}">
               <div class="choice-portrait" style="border-color:${sm.accent}">${renderCharacterPortraitSvg(opt.reply.speaker, opt.reply.mood)}</div>
               <div class="choice-body">
                 <span class="choice-key">${idx === 0 ? 'A / 1' : 'B / 2'} · ${sm.name}</span>
                 <div class="choice-lbl">${opt.label}</div>
                 <div class="choice-hint">${opt.hint}</div>
               </div>
             </button>`;
               }
             )
             .join('')}
         </div>`
      : `<div class="modal-actions"><button type="button" class="primary-btn" id="btn-next-sector">DESCEND [ENTER]</button></div>`;
    this.modalLayer.innerHTML = `
      <div class="modal-card wide ui-interactive">
        <div class="modal-eyebrow">SECTOR 0${sectorCleared} SECURED · DESCENDING</div>
        <h2 class="modal-title">${nextSectorName}</h2>
        ${buildDescentMapHtml(sectorCleared)}
        ${arcHtml}
        <div class="modal-log">“${radioLog}”</div>
        ${choiceHtml}
      </div>
    `;
    if (storyChoice) {
      this.modalLayer.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cid = btn.dataset.choice!;
          this.cb.onStoryChoice?.(cid);
          this.cb.onNextSector();
        });
      });
      this.modalKeyHandler = (e: KeyboardEvent) => {
        if (e.repeat || this.modalState !== 'SECTOR_CLEAR') return;
        const pick = e.key === '1' || e.key === 'a' || e.key === 'A' ? 0 : e.key === '2' || e.key === 'b' || e.key === 'B' ? 1 : null;
        if (pick !== null) {
          e.preventDefault();
          this.cb.onStoryChoice?.(storyChoice.options[pick].id);
          this.cb.onNextSector();
        }
      };
    } else {
      this.modalLayer.querySelector('#btn-next-sector')?.addEventListener('click', () => this.cb.onNextSector());
      this.modalKeyHandler = (e: KeyboardEvent) => {
        if (e.repeat || this.modalState !== 'SECTOR_CLEAR') return;
        if (e.key === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          this.cb.onNextSector();
        }
      };
    }
    window.addEventListener('keydown', this.modalKeyHandler);
  }

  showEndModal(
    stats: RunStats,
    newUnlocks: UnlockEvaluation[],
    board: LeaderboardEntry[],
    synergies: Array<{ name: string; accent: string }> = [],
    splitBadges: Array<{ sector: number; timeLabel: string; deltaLabel: string; tone: 'faster' | 'slower' | 'new' }> = [],
    nextUnlockHint: string | null = null,
    storyOutcome?: { ending?: EndingDef; defeatBeat?: CommsBeat; narrative: NarrativeState; isNewEnding?: boolean }
  ): void {
    this.clearModalKeyHandler();
    this.modalState = stats.victory ? 'VICTORY' : 'GAMEOVER';
    this.modalLayer.classList.remove('hidden');
    const mins = Math.floor(stats.elapsedSeconds / 60);
    const secs = Math.floor(stats.elapsedSeconds % 60).toString().padStart(2, '0');

    const unlockHtml =
      newUnlocks.length > 0
        ? `<div class="unlock-strip">${newUnlocks.map((u) => `<span>★ ${u.label}</span>`).join('')}</div>`
        : '';
    const synHtml =
      synergies.length > 0
        ? `<div class="synergy-strip">${synergies
            .map((s) => `<span class="syn-badge" style="--syn:${s.accent}">◆ ${s.name}</span>`)
            .join('')}</div>`
        : '';

    const boardRows = board
      .slice(0, 4)
      .map(
        (e, i) => `
      <div class="lb-row">
        <span>#${i + 1}</span>
        <span>${e.victory ? 'CLEAR' : `S0${e.sectorReached}`}</span>
        <span>${e.seedCode}</span>
        <span>${e.score.toLocaleString()}</span>
      </div>
    `
      )
      .join('');

    const isNewBest =
      stats.score > 0 && board.length > 0 && Math.round(stats.score) >= board[0].score;
    const newBestHtml = isNewBest ? `<div class="new-best-pill">★ NEW BEST SCORE</div>` : '';
    const epilogueHtml = storyOutcome
      ? storyOutcome.ending
        ? `<div class="epilogue-card" style="--ep-accent:${storyOutcome.ending.accent}">
            <div class="comms-portrait">${renderCharacterPortraitSvg(storyOutcome.ending.speaker, storyOutcome.ending.mood)}</div>
            <div class="ep-body">
              <div class="ep-eye">${storyOutcome.ending.code}${storyOutcome.isNewEnding ? ' · NEW' : ''} — ${storyOutcome.ending.title}</div>
              <p class="ep-text">“${storyOutcome.ending.epilogue}”</p>
              <div class="arc-meters compact">
                <span><i>RESOLVE</i><b style="width:${storyOutcome.narrative.resolve}%;background:#38bdf8"></b><em>${storyOutcome.narrative.resolve}</em></span>
                <span><i>BOND</i><b style="width:${storyOutcome.narrative.bond}%;background:#34d399"></b><em>${storyOutcome.narrative.bond}</em></span>
                <span><i>DRIFT</i><b style="width:${storyOutcome.narrative.signalDrift}%;background:#f59e0b"></b><em>${storyOutcome.narrative.signalDrift}</em></span>
              </div>
            </div>
          </div>`
        : storyOutcome.defeatBeat
          ? `<div class="epilogue-card" style="--ep-accent:${SPEAKER_META[storyOutcome.defeatBeat.speaker].accent}">
              <div class="comms-portrait">${renderCharacterPortraitSvg(storyOutcome.defeatBeat.speaker, storyOutcome.defeatBeat.mood)}</div>
              <div class="ep-body">
                <div class="ep-eye">${SPEAKER_META[storyOutcome.defeatBeat.speaker].name} // LAST TRANSMISSION</div>
                <p class="ep-text">“${storyOutcome.defeatBeat.line}”</p>
              </div>
            </div>`
          : ''
      : '';

    const endingId = stats.victory ? storyOutcome?.ending?.id ?? '' : '';
    const endingClass = endingId ? `ending-${endingId}` : '';
    const endingCrest =
      endingId === 'white_silence'
        ? '<svg class="ending-crest" viewBox="0 0 64 64" width="38" height="38" aria-hidden="true"><path d="M32 6 L52 32 L32 58 L12 32 Z" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="32" r="5" fill="currentColor"/></svg>'
        : endingId === 'two_voices'
          ? '<svg class="ending-crest" viewBox="0 0 64 64" width="38" height="38" aria-hidden="true"><circle cx="24" cy="32" r="14" fill="none" stroke="#38bdf8" stroke-width="3"/><circle cx="40" cy="32" r="14" fill="none" stroke="#fb7185" stroke-width="3"/></svg>'
          : endingId === 'second_broadcast'
            ? '<svg class="ending-crest" viewBox="0 0 64 64" width="38" height="38" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="none" stroke="#f59e0b" stroke-width="2.5"/><circle cx="32" cy="32" r="14" fill="none" stroke="#f43f5e" stroke-width="3"/><circle cx="32" cy="32" r="5" fill="#fef08a"/></svg>'
            : '';

    const choicesRunHtml =
      storyOutcome && storyOutcome.narrative.choicesMade.length > 0
        ? `<div class="ending-chips" style="justify-content:center;margin:6px 0 2px">${storyOutcome.narrative.choicesMade
            .map((cid) => `<span class="end-chip seen" style="border-color:#64748b;color:#334155;font-size:9px">${getChoiceLoreNote(cid)}</span>`)
            .join('')}</div>`
        : '';

    this.modalLayer.innerHTML = `
      <div class="modal-card wide ui-interactive ${endingClass}">
        ${endingCrest}
        <div class="modal-eyebrow">${stats.runMode === 'PURE_SKILL' ? 'PURE SKILL' : 'STANDARD'} · SEED ${stats.seedCode}</div>
        <h2 class="modal-title ${stats.victory ? 'victory-tint' : ''}">${stats.victory ? (storyOutcome?.ending?.title ?? 'BROADCAST TERMINATED') : 'SIGNAL LOST'}</h2>
        ${newBestHtml}
        ${epilogueHtml}
        ${choicesRunHtml}
        <div class="stats-grid">
          <div class="stat"><span>SCORE</span><strong>${Math.round(stats.score).toLocaleString()}</strong></div>
          <div class="stat"><span>${stats.sessionMode === 'ENDLESS' ? 'WAVE' : 'SECTOR'}</span><strong>${stats.sessionMode === 'ENDLESS' ? `W${String(stats.sectorReached).padStart(2, '0')}` : `0${stats.sectorReached}/05`}</strong></div>
          <div class="stat"><span>TIME</span><strong>${mins}:${secs}</strong></div>
          <div class="stat"><span>PARRIES</span><strong>${stats.perfectDeflects} (${stats.maxDeflectChain}×)</strong></div>
          ${stats.rankCode ? `<div class="stat"><span>RANK</span><strong>${stats.rankCode}</strong></div>` : ''}
          ${stats.logsCollected !== undefined ? `<div class="stat"><span>LOGS</span><strong>${stats.logsCollected}/10</strong></div>` : ''}
          ${stats.elitesSlain !== undefined ? `<div class="stat"><span>ELITES</span><strong>${stats.elitesSlain}</strong></div>` : ''}
          ${stats.peakStyleRank ? `<div class="stat"><span>STYLE</span><strong>${stats.peakStyleRank}</strong></div>` : ''}
        </div>
        ${stats.sessionMode === 'ENDLESS' ? '' : `<div class="end-sector-track">${[1, 2, 3, 4, 5]
          .map(
            (n) =>
              `<span class="est-seg ${n < stats.sectorReached || stats.victory ? 'cleared' : n === stats.sectorReached ? 'reached' : ''}">S0${n}</span>`
          )
          .join('')}</div>`}
        ${
          splitBadges.length > 0
            ? `<div class="split-row">${splitBadges
                .map(
                  (sb) =>
                    `<span class="split-chip ${sb.tone}">S0${sb.sector} ${sb.timeLabel} · ${sb.deltaLabel}</span>`
                )
                .join('')}</div>`
            : ''
        }
        <div class="modal-log">${buildContextualRunTip(stats)}</div>
        ${nextUnlockHint ? `<div class="next-unlock-pill">${nextUnlockHint}</div>` : ''}
        <div class="breakdown-row">
          <span class="bd-item"><i>KILLS</i><b style="width:${Math.min(100, stats.kills * 2.5).toFixed(0)}%;background:#f43f5e"></b><em>${stats.kills}</em></span>
          <span class="bd-item"><i>DEFLECTS</i><b style="width:${Math.min(100, stats.perfectDeflects * 8).toFixed(0)}%;background:#fbbf24"></b><em>${stats.perfectDeflects}</em></span>
          <span class="bd-item"><i>PURGED</i><b style="width:${Math.min(100, stats.bleedPurged * 4).toFixed(0)}%;background:#34d399"></b><em>${Math.round(stats.bleedPurged)}</em></span>
          <span class="bd-item"><i>DMG IN</i><b style="width:${Math.min(100, stats.damageTaken * 0.6).toFixed(0)}%;background:#60a5fa"></b><em>${Math.round(stats.damageTaken)}</em></span>
        </div>
        ${synHtml}
        ${unlockHtml}
        ${board.length > 0 ? `<div class="modal-eyebrow" style="margin-top:8px">${stats.runMode === 'PURE_SKILL' ? 'PURE SKILL LEADERBOARD' : 'STANDARD LEADERBOARD'}</div><div class="lb-list">${boardRows}</div>` : ''}
        <div class="modal-actions">
          <button type="button" class="primary-btn" id="btn-retry">${stats.victory ? 'PLAY AGAIN' : 'RETRY [R]'}</button>
          <button type="button" class="ghost-btn" id="btn-png-card">SAVE CARD</button>
          <button type="button" class="ghost-btn" id="btn-share-grid">SHARE GRID</button>
          <button type="button" class="ghost-btn" id="btn-copy-link">COPY SEED</button>
          <button type="button" class="ghost-btn" id="btn-end-title">TITLE</button>
        </div>
      </div>
    `;
    this.modalLayer.querySelector('#btn-retry')?.addEventListener('click', () => this.cb.onRestart());
    this.modalLayer.querySelector('#btn-png-card')?.addEventListener('click', () => exportRunCardPng(stats));
    this.modalLayer.querySelector('#btn-share-grid')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      const ok = await copyEmojiShareGrid(stats);
      btn.textContent = ok ? 'COPIED!' : 'SHARE GRID';
    });
    this.modalLayer.querySelector('#btn-copy-link')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      const ok = await copyChallengeLink(stats);
      btn.textContent = ok ? 'LINK COPIED!' : `SEED: ${stats.seedCode}`;
    });
    this.modalLayer.querySelector('#btn-end-title')?.addEventListener('click', () => this.cb.onReturnTitle());
  }

  get activeModal(): GameState | null {
    return this.modalState;
  }

  dispose(): void {
    this.clearModalKeyHandler();
    this.root.remove();
  }
}
