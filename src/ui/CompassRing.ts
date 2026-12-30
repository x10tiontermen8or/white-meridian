export interface CompassBlip {
  angle: number; // screen angle in radians
  kind: 'sniper' | 'vent' | 'revive' | 'boss' | 'shrine' | 'beacon';
}

/**
 * Minimal translucent diegetic directional threat/vent/revive compass ticks orbiting center.
 */
export class CompassRing {
  private root: HTMLDivElement;
  private pool: HTMLDivElement[] = [];

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'compass-ring hidden';
    parent.appendChild(this.root);
    for (let i = 0; i < 8; i++) {
      const pip = document.createElement('div');
      pip.className = 'cp-pip';
      pip.style.display = 'none';
      this.root.appendChild(pip);
      this.pool.push(pip);
    }
  }

  update(blips: readonly CompassBlip[], visible: boolean): void {
    this.root.classList.toggle('hidden', !visible || blips.length === 0);
    if (!visible) return;
    const rx = Math.min(window.innerWidth * 0.36, 260);
    const ry = Math.min(window.innerHeight * 0.34, 195);
    for (let i = 0; i < this.pool.length; i++) {
      const el = this.pool[i];
      const b = blips[i];
      if (!b) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = 'block';
      el.className = `cp-pip ${b.kind}`;
      const x = Math.cos(b.angle) * rx;
      const y = Math.sin(b.angle) * ry;
      el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) rotate(${(b.angle + Math.PI / 2).toFixed(2)}rad)`;
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
