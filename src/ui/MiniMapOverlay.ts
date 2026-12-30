import type { RoomDef } from '../core/types';

export interface MiniMapSnapshot {
  room: RoomDef;
  playerX: number;
  playerZ: number;
  playerAim?: number;
  p2X?: number;
  p2Z?: number;
  enemies: Array<{ x: number; z: number; kind: 'normal' | 'elite' | 'beacon' | 'boss' }>;
  vents: Array<{ x: number; z: number; ready: boolean }>;
  barrels?: Array<{ x: number; z: number; kind: 'fuel' | 'cryo' }>;
  shrine?: { x: number; z: number } | null;
  logs: Array<{ x: number; z: number }>;
  emps: Array<{ x: number; z: number }>;
  doorOpen: boolean;
}

/**
 * Minimalist blueprint tactical minimap toggleable with Tab (zero visual clutter when hidden).
 */
export class MiniMapOverlay {
  private wrap: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private visible = false;

  constructor(parent: HTMLElement) {
    this.wrap = document.createElement('div');
    this.wrap.className = 'minimap-card hidden';
    this.canvas = document.createElement('canvas');
    this.canvas.width = 116;
    this.canvas.height = 116;
    this.ctx = this.canvas.getContext('2d');
    const lbl = document.createElement('div');
    lbl.className = 'minimap-lbl';
    lbl.textContent = 'MAP [TAB]';
    this.wrap.append(this.canvas, lbl);
    parent.appendChild(this.wrap);
  }

  toggle(): boolean {
    this.visible = !this.visible;
    this.wrap.classList.toggle('hidden', !this.visible);
    return this.visible;
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.wrap.classList.toggle('hidden', !v);
  }

  render(snap: MiniMapSnapshot | null, isPlaying: boolean): void {
    this.wrap.classList.toggle('hidden', !(this.visible && isPlaying && snap));
    if (!this.visible || !isPlaying || !snap || !this.ctx) return;

    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);

    const r = snap.room;
    const scale = Math.min((W - 16) / Math.max(12, r.width), (H - 16) / Math.max(12, r.depth));
    const tx = (wx: number) => W * 0.5 + (wx - r.centerX) * scale;
    const tz = (wz: number) => H * 0.5 + (wz - r.centerZ) * scale;

    // Room frame + Cold War blueprint corner calibration brackets
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 1.5;
    if (r.shape === 'circle' && r.radius) {
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.5, r.radius * scale, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeRect(
        W * 0.5 - r.width * 0.5 * scale,
        H * 0.5 - r.depth * 0.5 * scale,
        r.width * scale,
        r.depth * scale
      );
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1;
    for (const [cx, cy, dx, dy] of [[3, 3, 1, 1], [W - 3, 3, -1, 1], [3, H - 3, 1, -1], [W - 3, H - 3, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 6, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * 6);
      ctx.stroke();
    }

    // Open north door indicator
    if (snap.doorOpen && r.kind !== 'boss') {
      ctx.fillStyle = '#34d399';
      ctx.fillRect(W * 0.5 - 10, H * 0.5 - r.depth * 0.5 * scale - 2, 20, 4);
    }

    // Solid cover blocks
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    for (const o of r.obstacles) {
      if (o.kind === 'wall' || o.destroyed) continue;
      ctx.fillRect(tx(o.x) - (o.w * scale) * 0.5, tz(o.z) - (o.d * scale) * 0.5, o.w * scale, o.d * scale);
    }

    // Subtle rotating radar scan sweep wedge
    const sweepAng = (performance.now() * 0.0018) % (Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.beginPath();
    ctx.moveTo(W * 0.5, H * 0.5);
    ctx.arc(W * 0.5, H * 0.5, Math.min(W, H) * 0.45, sweepAng - 0.35, sweepAng);
    ctx.closePath();
    ctx.fill();

    // Thermal vents (emerald cross inside ring when ready)
    for (const v of snap.vents) {
      const vx = tx(v.x);
      const vz = tz(v.z);
      ctx.strokeStyle = v.ready ? '#34d399' : 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(vx, vz, 3.8, 0, Math.PI * 2);
      ctx.stroke();
      if (v.ready) {
        ctx.beginPath();
        ctx.moveTo(vx - 2, vz);
        ctx.lineTo(vx + 2, vz);
        ctx.moveTo(vx, vz - 2);
        ctx.lineTo(vx, vz + 2);
        ctx.stroke();
      }
    }

    // Hazard barrels
    for (const b of snap.barrels ?? []) {
      ctx.fillStyle = b.kind === 'cryo' ? '#38bdf8' : '#fb923c';
      ctx.beginPath();
      ctx.arc(tx(b.x), tz(b.z), 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Signal Cache Shrine (pulsing amber diamond!)
    if (snap.shrine) {
      const sx = tx(snap.shrine.x);
      const sz = tz(snap.shrine.z);
      const sPulse = 4.6 + 1.2 * Math.sin(performance.now() * 0.008);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sz - sPulse);
      ctx.lineTo(sx + sPulse, sz);
      ctx.lineTo(sx, sz + sPulse);
      ctx.lineTo(sx - sPulse, sz);
      ctx.closePath();
      ctx.stroke();
    }

    // Field logs & EMP consoles
    ctx.fillStyle = '#fef08a';
    for (const l of snap.logs) {
      ctx.fillRect(tx(l.x) - 2.5, tz(l.z) - 2.5, 5, 5);
    }
    ctx.fillStyle = '#38bdf8';
    for (const e of snap.emps) {
      ctx.fillRect(tx(e.x) - 3, tz(e.z) - 3, 6, 6);
    }

    // Enemies
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
    for (const e of snap.enemies) {
      if (e.kind === 'boss') {
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.4 + pulse * 0.5})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(tx(e.x), tz(e.z), 6.2 + pulse * 2.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle =
        e.kind === 'boss'
          ? '#f59e0b'
          : e.kind === 'beacon'
            ? '#2dd4bf'
            : e.kind === 'elite'
              ? '#fbbf24'
              : '#f43f5e';
      ctx.beginPath();
      ctx.arc(tx(e.x), tz(e.z), e.kind === 'boss' ? 4.8 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Players (P1 directional aim wedge!)
    const px = tx(snap.playerX);
    const pz = tz(snap.playerZ);
    if (snap.playerAim !== undefined) {
      ctx.fillStyle = 'rgba(96, 165, 250, 0.25)';
      ctx.beginPath();
      ctx.moveTo(px, pz);
      ctx.arc(px, pz, 11, snap.playerAim - 0.42, snap.playerAim + 0.42);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#60a5fa';
    ctx.beginPath();
    ctx.arc(px, pz, 3.6, 0, Math.PI * 2);
    ctx.fill();
    if (snap.p2X !== undefined && snap.p2Z !== undefined) {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(tx(snap.p2X), tz(snap.p2Z), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  dispose(): void {
    this.wrap.remove();
  }
}
