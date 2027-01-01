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
import { getDailyBounties } from '../gameplay/Bounties';
import { SYNERGY_EVOLUTIONS, UPGRADE_POOL } from '../gameplay/Upgrades';
import type { RunHistoryEntry } from '../gameplay/Persistence';
import type { RunMode } from '../core/types';
import {
  getBossThreatTier,
  getEnemyThreatTier,
  renderBossSilhouetteSvg,
  renderEnemySilhouetteSvg,
  UI_ICONS,
} from './SvgIcons';
import {
  countTranscriptsBySpeaker,
  ENDINGS,
  getBondMemoryLine,
  getChoiceLoreNote,
  getKestrelBondStage,
  SPEAKER_META,
  type CommsBeat,
} from '../gameplay/StoryEngine';
import { renderCharacterPortraitSvg } from './CharacterPortraits';

export interface DossierCallbacks {
  onSelectSkin: (id: SuitSkinId) => void;
  onSelectLead?: (id: 'vera' | 'kova') => void;
  onReplaySeed?: (seedCode: string, mode: RunMode) => void;
  onExportSave?: () => void;
  onImportSave?: (raw: string) => boolean;
  onResetSave?: () => void;
  onClose: () => void;
}

type DossierTab = 'crew' | 'suits' | 'synergy' | 'logs' | 'radio' | 'bosses' | 'intel' | 'history' | 'medals';

export class DossierModal {
  private backdrop: HTMLDivElement;
  private panel: HTMLDivElement;
  private tab: DossierTab = 'crew';
  private radioFilter: 'all' | 'vera' | 'kova' | 'kestrel' | 'volkov' = 'all';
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
    this.backdrop.className = 'loadout-backdrop dossier-backdrop hidden ui-interactive';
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
    claimedBounties?: readonly string[];
    currentSkin: SuitSkinId;
    leadSweeper?: 'vera' | 'kova';
    unlockedSkins: readonly string[];
    bossRushBest?: number;
    endlessBestWave?: number;
    runHistory?: readonly RunHistoryEntry[];
    endingsSeen?: readonly string[];
    transcripts?: readonly CommsBeat[];
    arcSummary?: { label: string; accent: string; summary: string };
    choicesMade?: readonly string[];
    bestBond?: number;
    bestResolve?: number;
    maxDrift?: number;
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
    claimedBounties?: readonly string[];
    currentSkin: SuitSkinId;
    leadSweeper?: 'vera' | 'kova';
    unlockedSkins: readonly string[];
    bossRushBest?: number;
    endlessBestWave?: number;
    runHistory?: readonly RunHistoryEntry[];
    endingsSeen?: readonly string[];
    transcripts?: readonly CommsBeat[];
    arcSummary?: { label: string; accent: string; summary: string };
    choicesMade?: readonly string[];
    bestBond?: number;
    bestResolve?: number;
    maxDrift?: number;
  }): void {
    const rank = computeMasteryRank(data.stats, data.collectedLogs.length);
    const achList = data.achievements ?? [];
    const tabs: Array<{ id: DossierTab; label: string }> = [
      { id: 'crew', label: 'CREW' },
      { id: 'suits', label: 'SUITS' },
      { id: 'synergy', label: 'CODEX' },
      { id: 'logs', label: `LOGS ${data.collectedLogs.length}/10` },
      { id: 'radio', label: `RADIO ${(data.transcripts ?? []).length}` },
      { id: 'bosses', label: 'TARGETS' },
      { id: 'intel', label: 'INTEL' },
      { id: 'history', label: 'HISTORY' },
      { id: 'medals', label: `MEDALS ${achList.length}/${ACHIEVEMENTS.length}` },
    ];

    let bodyHtml = '';
    if (this.tab === 'crew') {
      const leadId = data.leadSweeper ?? 'vera';
      const bios = SWEEPER_BIOS.map(
        (b) => `
        <button type="button" class="dos-card dos-bio-btn ${leadId === b.id ? 'selected' : ''}" data-lead="${b.id}" style="border-left:3px solid ${b.accent};text-align:left;cursor:pointer;display:flex;gap:10px;align-items:flex-start;">
          <div style="width:46px;height:46px;flex-shrink:0">${renderCharacterPortraitSvg(b.id, leadId === b.id ? 'resolute' : 'calm')}</div>
          <div>
            <div class="dos-head"><strong>${b.callsign}</strong><span>${leadId === b.id ? 'ACTIVE LEAD' : b.role}</span></div>
            <div class="dos-sub">${b.fullName}</div>
            <p class="dos-p">${b.bio}</p>
            <div class="dos-meta">SPECIALTY: ${b.specialty}</div>
          </div>
        </button>
      `
      ).join('');
      const seenEnds = data.endingsSeen ?? [];
      const bBond = data.bestBond ?? 0;
      const bRes = data.bestResolve ?? 0;
      const mDrift = data.maxDrift ?? 0;
      const kStage = getKestrelBondStage(bBond);
      const choiceList = data.choicesMade ?? [];
      const choicesHtml =
        choiceList.length > 0
          ? `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:5px">${choiceList
              .map(
                (cid) =>
                  `<span class="end-chip seen" style="border-color:#475569;color:#1e293b;font-size:9px">${getChoiceLoreNote(cid)}</span>`
              )
              .join('')}</div>`
          : '';
      const endingsHtml = Object.values(ENDINGS)
        .map((ed) => {
          const got = seenEnds.includes(ed.id);
          return `<span class="end-chip ${got ? 'seen' : ''}" style="${got ? `border-color:${ed.accent};color:${ed.accent}` : ''}">${got ? '★ ' : '○ '}${ed.title}</span>`;
        })
        .join('');
      const discoveredEpilogues = Object.values(ENDINGS)
        .filter((ed) => seenEnds.includes(ed.id))
        .map(
          (ed) =>
            `<div style="margin-top:6px;padding:6px 9px;border-left:2px solid ${ed.accent};background:rgba(15,23,42,0.04);font-size:10px;color:#334155"><strong style="color:${ed.accent}">${ed.title}:</strong> “${ed.epilogue}”</div>`
        )
        .join('');
      const arcBox = `
        <div class="dos-log" style="margin-top:10px;display:flex;gap:10px;align-items:flex-start">
          <div style="width:42px;height:42px;flex-shrink:0">${renderCharacterPortraitSvg('kestrel', mDrift >= 60 ? 'corrupted' : bBond >= 50 ? 'resolute' : 'calm')}</div>
          <div style="flex:1">
            <div class="dos-head"><strong>KESTREL-4 · ${kStage.code} <span style="color:${kStage.accent}">${kStage.label}</span></strong><span>${seenEnds.length}/3 ENDINGS</span></div>
            <div class="dos-meta" style="margin-bottom:4px">PEAK RESOLVE ${bRes} · KESTREL BOND ${bBond} · MAX DRIFT ${mDrift}</div>
            <p class="dos-p" style="margin:0 0 6px">${kStage.note} ${getBondMemoryLine(bBond, data.stats.victories)}</p>
            <div class="ending-chips">${endingsHtml}</div>
            ${discoveredEpilogues}
            ${choicesHtml}
          </div>
        </div>
      `;
      const br = data.bossRushBest ? `${Math.floor(data.bossRushBest / 60)}:${String(data.bossRushBest % 60).padStart(2, '0')}` : '—';
      const ew = data.endlessBestWave && data.endlessBestWave > 0 ? `W${String(data.endlessBestWave).padStart(2, '0')}` : '—';
      const winRate = data.stats.totalRuns > 0 ? `${Math.round((data.stats.victories / data.stats.totalRuns) * 100)}%` : '—';
      const parryAvg = data.stats.totalRuns > 0 ? (data.stats.totalPerfectDeflects / data.stats.totalRuns).toFixed(1) : '—';
      const kdr = data.stats.totalRuns > 0 ? (data.stats.totalKills / data.stats.totalRuns).toFixed(1) : '—';
      bodyHtml = `
        <div class="dos-rank-bar">
          <div><span class="dos-rank-code">${rank.code}</span> <strong>${rank.title}</strong></div>
          <span class="dos-meta">${rank.xp} XP · WIN ${winRate} · ${parryAvg} PARRY/RUN · ${kdr} KILLS/RUN</span>
        </div>
        <div class="dos-stats" style="grid-template-columns:repeat(7,1fr)">
          <div><span>RUNS</span><strong>${data.stats.totalRuns}</strong></div>
          <div><span>KILLS</span><strong>${data.stats.totalKills}</strong></div>
          <div><span>PARRIES</span><strong>${data.stats.totalPerfectDeflects}</strong></div>
          <div><span>WINS</span><strong>${data.stats.victories}</strong></div>
          <div><span>CHAIN</span><strong>${data.stats.maxChain}×</strong></div>
          <div><span>RUSH</span><strong>${br}</strong></div>
          <div><span>ENDLESS</span><strong>${ew}</strong></div>
        </div>
        <div class="dos-grid">${bios}</div>
        ${arcBox}
        <div class="dos-log" style="margin-top:10px">
          <div class="dos-head"><strong>CONTROLS MATRIX</strong><span>KBM · CO-OP · PAD</span></div>
          <div class="dos-meta" style="line-height:1.55">
            P1: WASD Move · Mouse Aim · LMB/J Strike · RMB/K Deflect · Space Dash · Q/E Pulse · C Ping · N Next Comms · F3 Metrics · M Mute<br/>
            P2: Arrows Move · Enter or / Strike · ./RShift Deflect · RCtrl/M Dash · Gamepad: Sticks + RT/X + LT/B + A + Start<br/>
            Title: 1–5 Preview · C Crew · S Mode · L Loadout · D Dossier · M Mute · Enter Deploy · Pause: Esc/P · Photo: H · Augments: 1–3
          </div>
        </div>
        <div class="dos-save-row">
          <button type="button" class="pill-btn" id="btn-export-save">EXPORT SAVE</button>
          <button type="button" class="pill-btn" id="btn-import-save">IMPORT SAVE</button>
          <button type="button" class="pill-btn" id="btn-reset-save">RESET</button>
          <span class="dos-meta" id="dos-save-msg"></span>
        </div>
      `;
    } else if (this.tab === 'suits') {
      const unlockedCount = SUIT_SKINS.filter((s) => data.unlockedSkins.includes(s.id)).length;
      const suitPct = Math.round((unlockedCount / Math.max(1, SUIT_SKINS.length)) * 100);
      const suitBar = `<div class="dos-log" style="margin-bottom:8px;padding:8px 10px">
        <div class="dos-head" style="margin-bottom:4px"><strong>PHASE-SEAL SUIT LOCKER</strong><span>${unlockedCount} / ${SUIT_SKINS.length} UNLOCKED (${suitPct}%)</span></div>
        <div style="height:5px;border-radius:999px;background:rgba(15,23,42,0.1);overflow:hidden"><div style="width:${suitPct}%;height:100%;background:linear-gradient(90deg,#2563eb,#38bdf8)"></div></div>
      </div>`;
      bodyHtml = suitBar + `<div class="dos-grid">` +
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
      const logPct = Math.round((data.collectedLogs.length / Math.max(1, FIELD_LOGS.length)) * 100);
      const logBar = `<div class="dos-log" style="margin-bottom:8px;padding:8px 10px">
        <div class="dos-head" style="margin-bottom:4px"><strong>FIELD LOG ARCHIVE</strong><span>${data.collectedLogs.length} / ${FIELD_LOGS.length} DECRYPTED (${logPct}%)</span></div>
        <div style="height:5px;border-radius:999px;background:rgba(15,23,42,0.1);overflow:hidden"><div style="width:${logPct}%;height:100%;background:linear-gradient(90deg,#0284c7,#38bdf8)"></div></div>
      </div>`;
      bodyHtml = logBar + `<div class="dos-list">` +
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
    } else if (this.tab === 'radio') {
      const txs = data.transcripts ?? [];
      const filtered =
        this.radioFilter === 'all' ? txs : txs.filter((b) => b.speaker === this.radioFilter);
      const spCounts = countTranscriptsBySpeaker(txs);
      const filterOpts: Array<{ id: 'all' | 'vera' | 'kova' | 'kestrel' | 'volkov'; label: string }> = [
        { id: 'all', label: `ALL ${spCounts.all}` },
        { id: 'vera', label: `VERA ${spCounts.vera}` },
        { id: 'kova', label: `KOVA ${spCounts.kova}` },
        { id: 'kestrel', label: `KESTREL ${spCounts.kestrel}` },
        { id: 'volkov', label: `VOLKOV ${spCounts.volkov}` },
      ];
      const filterBar = `<div class="pill-group" style="margin-bottom:10px;gap:6px;flex-wrap:wrap">${filterOpts
        .map(
          (f) =>
            `<button type="button" class="pill-btn ${this.radioFilter === f.id ? 'selected' : ''}" data-rfilter="${f.id}" style="padding:4px 10px;font-size:9.5px">${f.label}</button>`
        )
        .join('')}</div>`;
      const arcBanner = data.arcSummary
        ? `<div class="dos-log" style="border-left:3px solid ${data.arcSummary.accent};margin-bottom:10px">
            <div class="dos-head"><strong style="color:${data.arcSummary.accent}">SIGNAL TRAJECTORY · ${data.arcSummary.label}</strong><span>LIVE ARC</span></div>
            <p class="dos-p" style="margin:0">${data.arcSummary.summary}</p>
          </div>`
        : '';
      bodyHtml =
        arcBanner +
        filterBar +
        (filtered.length === 0
          ? `<div class="dos-card"><p class="dos-p">${txs.length === 0 ? 'No radio transmissions archived yet. Deploy to intercept Ridge 04 comms.' : 'No transmissions logged for this speaker yet.'}</p></div>`
          : `<div class="dos-list">${filtered
              .slice()
              .reverse()
              .map((b) => {
                const m = SPEAKER_META[b.speaker];
                return `<div class="dos-card" style="border-left:3px solid ${m.accent};display:flex;gap:10px;align-items:flex-start;">
                  <div style="width:38px;height:38px;flex-shrink:0">${renderCharacterPortraitSvg(b.speaker, b.mood)}</div>
                  <div>
                    <div class="dos-head"><strong>${m.name}</strong><span>${m.role}</span></div>
                    <p class="dos-p">“${b.line}”</p>
                  </div>
                </div>`;
              })
              .join('')}</div>`);
    } else if (this.tab === 'synergy') {
      const nameOf = (id: string) => UPGRADE_POOL.find((u) => u.id === id)?.name ?? id.toUpperCase();
      bodyHtml = `<div class="dos-head" style="margin-bottom:8px;opacity:0.75"><strong>${UPGRADE_POOL.length} AUGMENTS · ${SYNERGY_EVOLUTIONS.length} EVOLUTIONS</strong><span>CODEX</span></div><div class="dos-list">` +
        SYNERGY_EVOLUTIONS.map(
          (syn) => `
          <div class="dos-log" style="border-left:3px solid ${syn.accent}">
            <div class="dos-head"><strong style="color:${syn.accent}">◆ ${syn.name}</strong><span>EVOLUTION</span></div>
            <p class="dos-p">${syn.tagline}</p>
            <div class="dos-meta">${nameOf(syn.requires[0])} + ${nameOf(syn.requires[1])}</div>
          </div>
        `
        ).join('') +
        `</div>`;
    } else if (this.tab === 'history') {
      const hist = data.runHistory ?? [];
      const launcher = `
        <div class="dos-seed-bar">
          <input type="text" id="dos-seed-inp" maxlength="6" placeholder="ENTER 6-CHAR SEED" spellcheck="false" autocomplete="off" />
          <button type="button" class="pill-btn" id="dos-seed-roll">ROLL</button>
          <button type="button" class="pill-btn selected" id="dos-seed-go">LAUNCH</button>
        </div>
      `;
      const anyScored = hist.some((h) => h.score > 0);
      const maxSc = Math.max(1, ...hist.map((h) => h.score));
      const sparkline =
        hist.length >= 2
          ? `<div class="dos-log" style="margin-bottom:8px;padding:8px 10px">
              <div class="dos-head" style="margin-bottom:5px"><strong>SCORE TREND</strong><span>${anyScored ? `LAST ${hist.length} RUNS` : 'NO SCORED RUNS YET'}</span></div>
              <div style="display:flex;align-items:flex-end;gap:5px;height:36px">
                ${hist
                  .slice()
                  .reverse()
                  .map((h) => {
                    const pct = h.score > 0 ? Math.max(14, Math.round((h.score / maxSc) * 100)) : 8;
                    const bg = h.victory ? '#059669' : h.score > 0 ? '#0284c7' : '#cbd5e1';
                    return `<div title="S0${h.sectorReached} · ${h.score.toLocaleString()}" style="flex:1;height:${pct}%;background:${bg};border-radius:3px 3px 0 0;opacity:0.9"></div>`;
                  })
                  .join('')}
              </div>
            </div>`
          : '';
      bodyHtml =
        launcher +
        sparkline +
        (hist.length === 0
          ? `<div class="dos-log locked"><p class="dos-p">No recorded deployments yet. Finish a run to archive seeds and replay them anytime.</p></div>`
          : `<div class="dos-list">` +
            hist
              .map((h) => {
                const m = Math.floor(h.elapsedSeconds / 60);
                const s = String(h.elapsedSeconds % 60).padStart(2, '0');
                return `
                  <div class="dos-log" style="display:flex;justify-content:space-between;align-items:center;gap:10px;${h.victory ? 'border-left:3px solid #34d399' : ''}">
                    <div>
                      <div class="dos-head"><strong>${h.victory ? 'CLEAR' : `S0${h.sectorReached}`} · ${h.score.toLocaleString()}</strong><span>${h.peakStyleRank} · ${m}:${s}</span></div>
                      <div class="dos-meta">${h.runMode === 'PURE_SKILL' ? 'PURE SKILL' : 'STANDARD'}${h.ascension ? ` · A${h.ascension}` : ''}${h.pactMultiplier && h.pactMultiplier > 1 ? ` · ×${h.pactMultiplier.toFixed(2)}` : ''} · SEED ${h.seedCode}</div>
                    </div>
                    <button type="button" class="pill-btn" data-replay-seed="${h.seedCode}" data-replay-mode="${h.runMode}">REPLAY</button>
                  </div>
                `;
              })
              .join('') +
            `</div>`);
    } else if (this.tab === 'intel') {
      bodyHtml = `<div class="dos-list">` +
        ENEMY_BESTIARY.map((e) => {
          const badge = getEnemyThreatTier(e.code);
          return `
          <div class="dos-log" style="border-left:3px solid ${badge.accent};display:flex;gap:10px;align-items:center">
            <div style="width:38px;height:38px;border-radius:8px;background:rgba(15,23,42,0.06);display:grid;place-items:center;flex-shrink:0">${renderEnemySilhouetteSvg(e.code, badge.accent)}</div>
            <div style="flex:1">
              <div class="dos-head" style="align-items:center"><strong>${e.code} · ${e.name}</strong><span style="display:flex;gap:6px;align-items:center"><span>${e.threat}</span><em style="font-style:normal;padding:1px 6px;border-radius:4px;background:${badge.accent};color:#f8fafc;font-size:8.5px;font-weight:800;letter-spacing:0.06em">${badge.tier}</em></span></div>
              <p class="dos-p" style="margin:0">${e.counter}</p>
            </div>
          </div>
        `;
        }).join('') +
        `</div>`;
    } else if (this.tab === 'medals') {
      const daily = getDailyBounties();
      const claimed = data.claimedBounties ?? [];
      const bountyHtml =
        `<div class="dos-log" style="border-left:3px solid #38bdf8;margin-bottom:8px">` +
        `<div class="dos-head"><strong>DAILY CONTRACTS</strong><span>UTC ROTATION</span></div>` +
        daily
          .map((b) => {
            const done = claimed.includes(b.id);
            return `<div class="dos-meta" style="display:flex;justify-content:space-between;margin-top:4px;color:${done ? '#059669' : '#334155'}"><span>${done ? '✓ ' : '○ '}${b.code} · ${b.label}</span><strong>+${b.xpReward} XP</strong></div>`;
          })
          .join('') +
        `</div>`;
      const medPct = Math.round((achList.length / Math.max(1, ACHIEVEMENTS.length)) * 100);
      const medBar = `<div class="dos-log" style="margin-bottom:8px;padding:8px 10px">
        <div class="dos-head" style="margin-bottom:4px"><strong>COMMENDATIONS</strong><span>${achList.length} / ${ACHIEVEMENTS.length} EARNED (${medPct}%)</span></div>
        <div style="height:5px;border-radius:999px;background:rgba(15,23,42,0.1);overflow:hidden"><div style="width:${medPct}%;height:100%;background:linear-gradient(90deg,#d97706,#fbbf24)"></div></div>
      </div>`;
      bodyHtml =
        medBar +
        bountyHtml +
        `<div class="dos-list">` +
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
        BOSS_DOSSIERS.map((b) => {
          const badge = getBossThreatTier(b.id);
          return `
          <div class="dos-log" style="border-left:3px solid ${badge.accent};display:flex;gap:11px;align-items:center">
            <div style="width:44px;height:44px;border-radius:9px;background:rgba(15,23,42,0.07);display:grid;place-items:center;flex-shrink:0">${renderBossSilhouetteSvg(b.id, badge.accent)}</div>
            <div style="flex:1">
              <div class="dos-head" style="align-items:center"><strong>${b.code} · ${b.name}</strong><span style="display:flex;gap:6px;align-items:center"><span>${b.sectorLabel}</span><em style="font-style:normal;padding:1px 6px;border-radius:4px;background:${badge.accent};color:#f8fafc;font-size:8.5px;font-weight:800;letter-spacing:0.06em">${badge.tier}</em></span></div>
              <p class="dos-p">${b.tip}</p>
              <div class="dos-meta">${b.defeatLog}</div>
            </div>
          </div>
        `;
        }).join('') +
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
    this.panel.querySelectorAll<HTMLButtonElement>('[data-rfilter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.radioFilter = btn.dataset.rfilter as typeof this.radioFilter;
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
    const seedInp = this.panel.querySelector<HTMLInputElement>('#dos-seed-inp');
    const SEED_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    this.panel.querySelector('#dos-seed-roll')?.addEventListener('click', () => {
      if (!seedInp) return;
      let code = '';
      for (let i = 0; i < 6; i++) code += SEED_ALPHA[Math.floor(Math.random() * SEED_ALPHA.length)];
      seedInp.value = code;
      seedInp.focus();
    });
    const launchSeed = () => {
      const raw = (seedInp?.value ?? '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
      if (!raw) return;
      this.hide();
      this.cb.onReplaySeed?.(raw, 'STANDARD');
    };
    this.panel.querySelector('#dos-seed-go')?.addEventListener('click', launchSeed);
    seedInp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        launchSeed();
      }
    });
    this.panel.querySelectorAll<HTMLButtonElement>('[data-replay-seed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const seed = btn.dataset.replaySeed!;
        const mode = (btn.dataset.replayMode === 'PURE_SKILL' ? 'PURE_SKILL' : 'STANDARD') as RunMode;
        this.hide();
        this.cb.onReplaySeed?.(seed, mode);
      });
    });
    const saveMsg = this.panel.querySelector<HTMLSpanElement>('#dos-save-msg');
    this.panel.querySelector('#btn-export-save')?.addEventListener('click', () => {
      this.cb.onExportSave?.();
      if (saveMsg) saveMsg.textContent = 'Backup downloaded';
    });
    this.panel.querySelector('#btn-import-save')?.addEventListener('click', () => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'application/json';
      inp.onchange = () => {
        const file = inp.files?.[0];
        if (!file) return;
        void file.text().then((txt) => {
          const ok = this.cb.onImportSave?.(txt);
          if (saveMsg) saveMsg.textContent = ok ? 'Save restored!' : 'Invalid backup';
        });
      };
      inp.click();
    });
    let armedReset = false;
    this.panel.querySelector('#btn-reset-save')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      if (!armedReset) {
        armedReset = true;
        btn.textContent = 'CONFIRM RESET?';
        if (saveMsg) saveMsg.textContent = 'Click again to wipe progress';
      } else {
        this.cb.onResetSave?.();
        armedReset = false;
        btn.textContent = 'RESET';
        if (saveMsg) saveMsg.textContent = 'Progress cleared';
      }
    });
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleEsc, true);
    this.backdrop.remove();
  }
}
