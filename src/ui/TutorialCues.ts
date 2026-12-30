export interface TutorialCueStatus {
  moved: boolean;
  dashed: boolean;
  struck: boolean;
  deflected: boolean;
}

/**
 * Diegetic floating minimal glyph cues near P1 during the first 10 seconds of Sector 1.
 * Automatically fade permanently once each verb is performed.
 */
export class TutorialCues {
  private root: HTMLDivElement;
  private moveEl: HTMLDivElement;
  private dashEl: HTMLDivElement;
  private strikeEl: HTMLDivElement;
  private deflectEl: HTMLDivElement;
  private p2Chip: HTMLDivElement;
  private visible = false;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'tutorial-cues hidden';
    this.moveEl = this.createChip('WASD', 'MOVE');
    this.dashEl = this.createChip('SPACE', 'DASH');
    this.strikeEl = this.createChip('LMB / J', 'STRIKE');
    this.deflectEl = this.createChip('RMB / K', 'DEFLECT');
    this.p2Chip = this.createChip('P2', 'ARROWS · / · . · M');
    this.p2Chip.classList.add('p2-cue', 'hidden');
    this.root.append(this.moveEl, this.dashEl, this.strikeEl, this.deflectEl, this.p2Chip);
    parent.appendChild(this.root);
  }

  private createChip(key: string, label: string): HTMLDivElement {
    const el = document.createElement('div');
    el.className = 'cue-chip';
    el.innerHTML = `<span class="cue-key">${key}</span><span class="cue-label">${label}</span>`;
    return el;
  }

  update(
    status: TutorialCueStatus,
    sectorIndex: number,
    elapsedInSector: number,
    isPlaying: boolean,
    isTouch: boolean,
    isCoop = false
  ): void {
    const shouldShow =
      isPlaying &&
      !isTouch &&
      sectorIndex === 0 &&
      elapsedInSector < 14 &&
      (!status.moved || !status.dashed || !status.struck || !status.deflected);

    if (shouldShow !== this.visible) {
      this.visible = shouldShow;
      this.root.classList.toggle('hidden', !shouldShow);
    }
    if (!shouldShow) return;

    this.moveEl.classList.toggle('done', status.moved);
    this.dashEl.classList.toggle('done', status.dashed);
    this.strikeEl.classList.toggle('done', status.struck);
    this.deflectEl.classList.toggle('done', status.deflected);
    this.p2Chip.classList.toggle('hidden', !isCoop);
  }

  dispose(): void {
    this.root.remove();
  }
}
