export interface CompassBlip {
  angle: number; // screen angle in radians
  kind: 'sniper' | 'vent' | 'revive' | 'boss' | 'shrine' | 'beacon';
  distMeters?: number;
}

/**
 * Minimal translucent diegetic directional Motion Tracker bearing ring orbiting center.
 * Displays threat/vent/boss/revive chevrons with live distance tags on primary contacts.
 */
export class CompassRing {
  private root: HTMLDivElement;
  private pool: Array<{ el: HTMLDivElement; tag: HTMLSpanElement }> = [];

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'compass-ring hidden';
    parent.appendChild(this.root);
    for (let i = 0; i < 8; i++) {
      const pip = document.createElement('div');
      pip.className = 'cp-pip';
      pip.style.display = 'none';
      const tag = document.createElement('span');
      tag.className = 'cp-dist';
      tag.style.display = 'none';
      pip.appendChild(tag);
      this.root.appendChild(pip);
      this.pool.push({ el: pip, tag });
    }
  }

  update(blips: readonly CompassBlip[], visible: boolean): void {
    this.root.classList.toggle('hidden', !visible || blips.length === 0);
    if (!visible) return;
    const rx = Math.min(window.innerWidth * 0.36, 260);
    const ry = Math.min(window.innerHeight * 0.34, 195);
    for (let i = 0; i < this.pool.length; i++) {
      const { el, tag } = this.pool[i];
      const b = blips[i];
      if (!b) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = 'block';
      el.className = `cp-pip ${b.kind}`;
      const x = Math.cos(b.angle) * rx;
      const y = Math.sin(b.angle) * ry;
      const prox = b.distMeters !== undefined ? Math.max(0.55, Math.min(1.15, 1.25 - b.distMeters / 28)) : 1;
      el.style.opacity = Math.max(0.45, Math.min(1, prox)).toFixed(2);
      el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) rotate(${(b.angle + Math.PI / 2).toFixed(2)}rad) scale(${prox.toFixed(2)})`;
      if (b.distMeters !== undefined && (b.kind === 'boss' || b.kind === 'sniper' || b.kind === 'revive')) {
        tag.textContent = `${Math.round(b.distMeters)}M`;
        tag.style.display = 'block';
        tag.style.transform = `translate(-50%, 6px) rotate(${(-(b.angle + Math.PI / 2)).toFixed(2)}rad)`;
      } else {
        tag.style.display = 'none';
      }
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
