import {
  SPEAKER_META,
  type CommsBeat,
} from '../gameplay/StoryEngine';
import { renderCharacterPortraitSvg } from './CharacterPortraits';

/**
 * Live graphic-novel tactical Radio Comms portrait bar during gameplay.
 * Queues beats cleanly, reveals text briskly, lets players click to advance/skip,
 * and never obstructs combat sightlines or the Boss HP bar!
 */
export class CommsOverlay {
  private root: HTMLDivElement;
  private queue: CommsBeat[] = [];
  private active: CommsBeat | null = null;
  private timer = 0;
  private revealIdx = 0;
  private revealAcc = 0;
  private lineEl: HTMLDivElement | null = null;
  private history: CommsBeat[] = [];
  private onBeatStart?: (freqHz: number, corrupted: boolean, speaker: CommsBeat['speaker']) => void;

  constructor(
    parent: HTMLElement,
    onBeatStart?: (freqHz: number, corrupted: boolean, speaker: CommsBeat['speaker']) => void
  ) {
    this.onBeatStart = onBeatStart;
    this.root = document.createElement('div');
    this.root.className = 'comms-overlay hidden';
    this.root.title = 'Click or press [N] to advance transmission';
    this.root.addEventListener('click', () => this.skipCurrent());
    parent.appendChild(this.root);
  }

  enqueue(beats: CommsBeat | CommsBeat[]): void {
    const arr = Array.isArray(beats) ? beats : [beats];
    for (const b of arr) {
      if (this.active?.id === b.id || this.queue.some((q) => q.id === b.id)) continue;
      this.queue.push(b);
    }
    if (!this.active) {
      this.startNext();
    }
  }

  clear(): void {
    this.queue.length = 0;
    this.active = null;
    this.timer = 0;
    this.lineEl = null;
    this.root.classList.add('hidden');
  }

  skipCurrent(): void {
    if (!this.active) return;
    if (this.revealIdx < this.active.line.length) {
      this.revealIdx = this.active.line.length;
      if (this.lineEl) this.lineEl.textContent = `“${this.active.line}”`;
      this.timer = Math.min(this.timer, 1.4);
      return;
    }
    this.startNext();
  }

  getHistory(): readonly CommsBeat[] {
    return this.history;
  }

  clearHistory(): void {
    this.history.length = 0;
  }

  private startNext(): void {
    const next = this.queue.shift() ?? null;
    this.active = next;
    if (!next) {
      this.lineEl = null;
      this.root.classList.add('hidden');
      return;
    }
    if (!this.history.some((h) => h.id === next.id)) {
      this.history.push(next);
      if (this.history.length > 48) this.history.shift();
    }
    const meta = SPEAKER_META[next.speaker];
    this.timer = next.durationSec ?? 4.1;
    this.revealIdx = 0;
    this.revealAcc = 0;
    this.root.style.setProperty('--comms-accent', meta.accent);
    this.root.classList.toggle('corrupted', next.mood === 'corrupted');
    this.root.innerHTML = `
      <div class="comms-portrait">${renderCharacterPortraitSvg(next.speaker, next.mood)}</div>
      <div class="comms-body">
        <div class="comms-head">
          <span class="comms-name">${meta.name}</span>
          <span class="comms-role">${meta.role}</span>
          <span class="comms-wave"><i></i><i></i><i></i><i></i><i></i></span>
        </div>
        <div class="comms-line">“”</div>
      </div>
    `;
    this.lineEl = this.root.querySelector('.comms-line');
    this.root.classList.remove('hidden', 'in');
    void this.root.offsetWidth;
    this.root.classList.add('in');
    this.onBeatStart?.(meta.freqHz, next.mood === 'corrupted', next.speaker);
  }

  update(realDt: number, visible: boolean): void {
    if (!visible) {
      this.root.classList.add('hidden');
      return;
    }
    if (!this.active) return;
    this.root.classList.remove('hidden');

    if (this.revealIdx < this.active.line.length) {
      this.revealAcc += realDt * 48; // brisk, responsive typewriter (~0.02s/char)
      const step = Math.floor(this.revealAcc);
      if (step > 0) {
        this.revealAcc -= step;
        this.revealIdx = Math.min(this.active.line.length, this.revealIdx + step);
        if (this.lineEl) {
          this.lineEl.textContent = `“${this.active.line.slice(0, this.revealIdx)}”`;
        }
      }
    }

    this.timer -= realDt;
    if (this.timer <= 0) {
      this.startNext();
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
