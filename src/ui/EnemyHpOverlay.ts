export interface EnemyBarEntry {
  x: number;
  y: number;
  hpRatio: number;
  shieldRatio: number;
  elite: boolean;
  chilled: boolean;
  staggered: boolean;
  painted: boolean;
}

interface BarSlot {
  wrap: HTMLDivElement;
  hp: HTMLDivElement;
  shield: HTMLDivElement;
  tag: HTMLSpanElement;
}

/**
 * Diegetic, ultra-minimal world-projected HP / Shield / Posture bars shown strictly
 * over damaged, shielded, staggered, painted, or elite enemies (zero clutter on idle grunts).
 */
export class EnemyHpOverlay {
  private root: HTMLDivElement;
  private slots: BarSlot[] = [];
  private readonly maxSlots = 20;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'enemy-hp-layer';
    parent.appendChild(this.root);
  }

  private acquire(idx: number): BarSlot {
    while (this.slots.length <= idx) {
      const wrap = document.createElement('div');
      wrap.className = 'ehp-wrap';
      const hp = document.createElement('div');
      hp.className = 'ehp-fill';
      const shield = document.createElement('div');
      shield.className = 'ehp-shield';
      const tag = document.createElement('span');
      tag.className = 'ehp-tag';
      wrap.append(hp, shield, tag);
      this.root.appendChild(wrap);
      this.slots.push({ wrap, hp, shield, tag });
    }
    return this.slots[idx];
  }

  render(entries: readonly EnemyBarEntry[], visible: boolean): void {
    const count = visible ? Math.min(this.maxSlots, entries.length) : 0;
    for (let i = 0; i < count; i++) {
      const e = entries[i];
      const s = this.acquire(i);
      s.wrap.style.display = 'block';
      s.wrap.style.transform = `translate3d(${e.x.toFixed(1)}px, ${e.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      s.wrap.classList.toggle('chilled', e.chilled);
      s.wrap.classList.toggle('staggered', e.staggered);
      s.wrap.classList.toggle('elite', e.elite);
      s.hp.style.width = `${Math.max(0, Math.min(100, e.hpRatio * 100)).toFixed(0)}%`;
      if (e.shieldRatio > 0) {
        s.shield.style.display = 'block';
        s.shield.style.width = `${Math.max(0, Math.min(100, e.shieldRatio * 100)).toFixed(0)}%`;
      } else {
        s.shield.style.display = 'none';
      }
      if (e.staggered) {
        s.tag.textContent = '✦';
        s.tag.style.display = 'inline';
        s.tag.style.color = '#fde047';
      } else if (e.painted) {
        s.tag.textContent = '◈';
        s.tag.style.display = 'inline';
        s.tag.style.color = '#38bdf8';
      } else if (e.elite) {
        s.tag.textContent = '◆';
        s.tag.style.display = 'inline';
        s.tag.style.color = '#f59e0b';
      } else {
        s.tag.style.display = 'none';
      }
    }
    for (let i = count; i < this.slots.length; i++) {
      this.slots[i].wrap.style.display = 'none';
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
