import type { RunStats } from '../core/types';
import { buildChallengeUrl } from '../gameplay/DailyChallenge';

/**
 * Generates and downloads a procedural 900x500 PNG run certificate / victory card with zero external assets.
 */
export function exportRunCardPng(stats: RunStats): void {
  const c = document.createElement('canvas');
  c.width = 900;
  c.height = 500;
  const ctx = c.getContext('2d');
  if (!ctx) return;

  // Background gradient matching game mood
  const grad = ctx.createLinearGradient(0, 0, 900, 500);
  if (stats.victory) {
    grad.addColorStop(0, '#141d2e');
    grad.addColorStop(0.55, '#202b40');
    grad.addColorStop(1, '#4a2618');
  } else {
    grad.addColorStop(0, '#d8e6f4');
    grad.addColorStop(1, '#b8cde0');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 900, 500);

  // Subtle architectural grid
  ctx.strokeStyle = stats.victory ? 'rgba(245,185,66,0.12)' : 'rgba(22,36,54,0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 900; x += 60) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 500); ctx.stroke();
  }
  for (let y = 0; y < 500; y += 60) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(900, y); ctx.stroke();
  }

  // Framing border
  ctx.strokeStyle = stats.victory ? '#f5b942' : '#ea6a34';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 844, 444);

  const ink = stats.victory ? '#f8fafc' : '#142235';
  const accent = stats.victory ? '#f5b942' : '#ea6a34';

  ctx.fillStyle = accent;
  ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    stats.victory ? 'WHITE MERIDIAN // BROADCAST TERMINATED' : 'WHITE MERIDIAN // SIGNAL LOG',
    62,
    84
  );

  ctx.fillStyle = ink;
  ctx.font = '900 72px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(Math.round(stats.score).toLocaleString(), 60, 178);

  ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  const mins = Math.floor(stats.elapsedSeconds / 60);
  const secs = String(Math.floor(stats.elapsedSeconds % 60)).padStart(2, '0');
  const splits = (stats.sectorSplits ?? [])
    .map((sec, idx) => (sec > 0 ? `S${idx + 1} ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : ''))
    .filter(Boolean)
    .join(' · ');
  const mutLabel = stats.mutator ? ` · ${stats.mutator.toUpperCase().replace('_', ' ')}` : '';
  const ascTag = stats.ascension && stats.ascension > 0 ? ` · A${stats.ascension}` : '';
  const stageLabel =
    stats.sessionMode === 'ENDLESS'
      ? `ENDLESS · WAVE ${String(stats.sectorReached).padStart(2, '0')}`
      : stats.sessionMode === 'BOSS_RUSH'
        ? `BOSS RUSH · 0${stats.sectorReached}/05`
        : `0${stats.sectorReached}/05${mutLabel}`;
  const rows: Array<[string, string]> = [
    [stats.sessionMode === 'ENDLESS' ? 'MODE / WAVE' : 'SECTOR', stageLabel],
    ['TIME', `${mins}:${secs}${splits ? `  (${splits})` : ''}`],
    ['PARRIES / STYLE', `${stats.perfectDeflects} (×${stats.maxDeflectChain}) · PEAK ${stats.peakStyleRank ?? 'D'}`],
    ['ELITES / EMP', `${stats.elitesSlain ?? 0} ELITES · ${stats.empOverrides ?? 0} EMP · ${stats.logsCollected ?? 0}/10 LOGS`],
    ['RANK / SEED', `${stats.rankCode ?? 'R01'} · ${stats.seedCode} · ${stats.runMode === 'PURE_SKILL' ? 'PURE' : 'STD'}${ascTag}${stats.pactMultiplier && stats.pactMultiplier > 1 ? ` · ×${stats.pactMultiplier.toFixed(2)}` : ''}`],
  ];
  rows.forEach(([k, v], i) => {
    ctx.fillStyle = stats.victory ? 'rgba(241,245,249,0.62)' : 'rgba(20,34,53,0.58)';
    ctx.fillText(k, 62, 250 + i * 42);
    ctx.fillStyle = ink;
    ctx.fillText(v, 310, 250 + i * 42);
  });

  // Visual 5-segment sector progress bar at bottom right of card
  for (let n = 1; n <= 5; n++) {
    ctx.fillStyle =
      n < stats.sectorReached || stats.victory
        ? '#34d399'
        : n === stats.sectorReached
          ? '#fbbf24'
          : stats.victory
            ? 'rgba(255,255,255,0.18)'
            : 'rgba(20,34,53,0.18)';
    ctx.fillRect(640 + (n - 1) * 40, 128, 32, 12);
  }

  const a = document.createElement('a');
  a.download = `white-meridian-${stats.seedCode}.png`;
  a.href = c.toDataURL('image/png');
  a.click();
}

export function formatEmojiRunGrid(stats: RunStats): string {
  const blocks = [1, 2, 3, 4, 5]
    .map((n) => (n < stats.sectorReached || stats.victory ? '🟩' : n === stats.sectorReached ? '🟨' : '⬛'))
    .join('');
  const outcome = stats.victory ? 'CLEAR' : `S0${stats.sectorReached}`;
  const mins = Math.floor(stats.elapsedSeconds / 60);
  const secs = String(stats.elapsedSeconds % 60).padStart(2, '0');
  const mode = stats.runMode === 'PURE_SKILL' ? 'PURE' : 'STD';
  const asc = stats.ascension && stats.ascension > 0 ? ` A${stats.ascension}` : '';
  const pact = stats.pactMultiplier && stats.pactMultiplier > 1 ? ` ×${stats.pactMultiplier.toFixed(2)}` : '';
  return [
    `WHITE MERIDIAN · ${outcome} · ${Math.round(stats.score).toLocaleString()} (${mode}${asc}${pact})`,
    `${blocks} ${stats.peakStyleRank ?? 'D'} · ${stats.perfectDeflects} PARRIES · ${mins}:${secs}`,
    `SEED ${stats.seedCode}`,
  ].join('\n');
}

export async function copyEmojiShareGrid(stats: RunStats): Promise<boolean> {
  const text = formatEmojiRunGrid(stats);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback cleanly
  }
  return false;
}

export async function copyChallengeLink(stats: RunStats): Promise<boolean> {
  const url = buildChallengeUrl(stats.seedCode, stats.runMode);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return true;
    }
  } catch {
    // Fallback cleanly
  }
  return false;
}
