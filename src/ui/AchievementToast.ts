import type { AchievementDef } from '../gameplay/Achievements';

/**
 * Crisp non-intrusive slide-in medal unlock notification docked cleanly below the top-right HUD.
 */
export class AchievementToast {
  private el: HTMLDivElement;
  private queue: AchievementDef[] = [];
  private timer = 0;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'ach-toast hidden';
    parent.appendChild(this.el);
  }

  enqueue(ach: AchievementDef): void {
    this.queue.push(ach);
    if (this.timer <= 0) this.showNext();
  }

  private showNext(): void {
    const next = this.queue.shift();
    if (!next) {
      this.el.classList.add('hidden');
      return;
    }
    this.el.style.setProperty('--ach-accent', next.accent);
    this.el.innerHTML = `
      <div class="ach-code">★ ${next.code} · MEDAL UNLOCKED</div>
      <div class="ach-title">${next.title}</div>
      <div class="ach-desc">${next.desc}</div>
    `;
    this.el.classList.remove('hidden');
    this.timer = 3.2;
  }

  update(realDt: number): void {
    if (this.timer <= 0) return;
    this.timer -= realDt;
    if (this.timer <= 0) {
      this.showNext();
    }
  }

  dispose(): void {
    this.el.remove();
  }
}
