/**
 * Subtle directional crimson arc flashes orbiting screen center on incoming player hits.
 */
export class HitDirectionRing {
  private root: HTMLDivElement;
  private arcs: Array<{ el: HTMLDivElement; life: number; angle: number }> = [];

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hit-dir-ring';
    parent.appendChild(this.root);
  }

  trigger(screenAngleRad: number): void {
    const el = document.createElement('div');
    el.className = 'hit-dir-arc';
    el.style.transform = `rotate(${(screenAngleRad + Math.PI * 0.5).toFixed(3)}rad)`;
    this.root.appendChild(el);
    this.arcs.push({ el, life: 0.45, angle: screenAngleRad });
    if (this.arcs.length > 4) {
      const old = this.arcs.shift()!;
      old.el.remove();
    }
  }

  update(realDt: number): void {
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i];
      a.life -= realDt;
      if (a.life <= 0) {
        a.el.remove();
        this.arcs.splice(i, 1);
      } else {
        a.el.style.opacity = Math.min(1, a.life * 2.5).toFixed(2);
      }
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
