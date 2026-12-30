import type { RoomDef } from '../core/types';

export interface MiniMapSnapshot {
  room: RoomDef;
  playerX: number;
  playerZ: number;
  playerAim?: number;
  p2X?: number;
  p2Z?: number;
  enemies: Array<{
    x: number;
    z: number;
    vx?: number;
    vz?: number;
    telegraphing?: boolean;
    kind: 'normal' | 'elite' | 'beacon' | 'boss';
  }>;
  vents: Array<{ x: number; z: number; ready: boolean }>;
  barrels?: Array<{ x: number; z: number; kind: 'fuel' | 'cryo' }>;
  shrine?: { x: number; z: number } | null;
  logs: Array<{ x: number; z: number }>;
  emps: Array<{ x: number; z: number }>;
  doorOpen: boolean;
  worldTimeScale?: number;
}

/**
 * Live Tactical Motion Tracker & Room Blueprint Scope (always on during PLAYING, toggleable via Tab).
 * Renders range rings, rotating phosphor sweep wedge, contact velocity vectors, telegraph ping ripples,
 * live closest-target meter readout, and proximity danger border strobe!
 */
export class MiniMapOverlay {
  private wrap: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private telemetryEl: HTMLDivElement;
  private lblEl: HTMLDivElement;
  private visible = true;

  constructor(parent: HTMLElement) {
    this.wrap = document.createElement('div');
    this.wrap.className = 'minimap-card hidden';

    const head = document.createElement('div');
    head.className = 'mt-head';
    head.innerHTML = `<span class="mt-dot"></span><span>MOTION TRACKER</span>`;

    this.canvas = document.createElement('canvas');
    this.canvas.width = 132;
    this.canvas.height = 132;
    this.ctx = this.canvas.getContext('2d');

    this.telemetryEl = document.createElement('div');
    this.telemetryEl.className = 'mt-telemetry';
    this.telemetryEl.textContent = 'CLEAR · 00 TGT';

    this.lblEl = document.createElement('div');
    this.lblEl.className = 'minimap-lbl';
    this.lblEl.textContent = 'SCAN ACTIVE · [TAB] HIDE';

    this.wrap.append(head, this.canvas, this.telemetryEl, this.lblEl);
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
    const show = this.visible && isPlaying && Boolean(snap);
    this.wrap.classList.toggle('hidden', !show);
    if (!show || !snap || !this.ctx) return;

    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const now = performance.now();

    ctx.clearRect(0, 0, W, H);

    // Subtle radar screen phosphor radial backdrop
    const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, W * 0.52);
    bgGrad.addColorStop(0, 'rgba(14, 42, 58, 0.55)');
    bgGrad.addColorStop(1, 'rgba(6, 14, 24, 0.25)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const r = snap.room;
    const scale = Math.min((W - 22) / Math.max(12, r.width), (H - 22) / Math.max(12, r.depth));
    const tx = (wx: number) => cx + (wx - r.centerX) * scale;
    const tz = (wz: number) => cy + (wz - r.centerZ) * scale;

    // Concentric range rings (5m / 10m / 15m) + subtle cartesian crosshair grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 0.8;
    for (const meters of [5, 10, 15]) {
      const rr = meters * scale;
      if (rr < W * 0.49) {
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.moveTo(8, cy);
    ctx.lineTo(W - 8, cy);
    ctx.moveTo(cx, 8);
    ctx.lineTo(cx, H - 8);
    ctx.stroke();

    // Room frame + Cold War blueprint corner calibration brackets
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
    ctx.lineWidth = 1.4;
    if (r.shape === 'circle' && r.radius) {
      ctx.beginPath();
      ctx.arc(cx, cy, r.radius * scale, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeRect(
        cx - r.width * 0.5 * scale,
        cy - r.depth * 0.5 * scale,
        r.width * scale,
        r.depth * scale
      );
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 1.2;
    for (const [bx, by, dx, dy] of [
      [3, 3, 1, 1],
      [W - 3, 3, -1, 1],
      [3, H - 3, 1, -1],
      [W - 3, H - 3, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(bx + dx * 7, by);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx, by + dy * 7);
      ctx.stroke();
    }

    // Compass bearing ticks (N/E/S/W)
    ctx.fillStyle = 'rgba(186, 230, 253, 0.62)';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, 10);
    ctx.fillText('S', cx, H - 4);
    ctx.fillText('W', 7, cy + 2.5);
    ctx.fillText('E', W - 7, cy + 2.5);

    // Open north door indicator
    if (snap.doorOpen && r.kind !== 'boss') {
      ctx.fillStyle = '#34d399';
      ctx.fillRect(cx - 12, cy - r.depth * 0.5 * scale - 2, 24, 4);
    }

    // Solid cover blocks
    ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
    for (const o of r.obstacles) {
      if (o.kind === 'wall' || o.destroyed) continue;
      ctx.fillRect(
        tx(o.x) - o.w * scale * 0.5,
        tz(o.z) - o.d * scale * 0.5,
        o.w * scale,
        o.d * scale
      );
    }

    // Rotating phosphor radar scan sweep wedge + leading beam line
    const sweepSpeed = snap.worldTimeScale !== undefined && snap.worldTimeScale < 0.25 ? 0.0012 : 0.0026;
    const sweepAng = (now * sweepSpeed) % (Math.PI * 2);
    const sweepR = Math.min(W, H) * 0.46;
    for (let s = 0; s < 5; s++) {
      const a0 = sweepAng - (s + 1) * 0.14;
      const a1 = sweepAng - s * 0.14;
      ctx.fillStyle = `rgba(56, 189, 248, ${(0.18 - s * 0.032).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, sweepR, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(sweepAng) * sweepR, cy + Math.sin(sweepAng) * sweepR);
    ctx.stroke();

    // Expanding origin acoustic ping ring centered on player!
    const px = tx(snap.playerX);
    const pz = tz(snap.playerZ);
    const pPing = (now * 0.00075) % 1;
    ctx.strokeStyle = `rgba(56, 189, 248, ${((1 - pPing) * 0.42).toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, pz, 4 + pPing * 44, 0, Math.PI * 2);
    ctx.stroke();

    // Thermal vents (emerald cross inside ring when ready)
    for (const v of snap.vents) {
      const vx = tx(v.x);
      const vz = tz(v.z);
      ctx.strokeStyle = v.ready ? '#34d399' : 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 1.3;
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
      const sPulse = 4.6 + 1.2 * Math.sin(now * 0.008);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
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
    for (const ec of snap.emps) {
      ctx.fillRect(tx(ec.x) - 3, tz(ec.z) - 3, 6, 6);
    }

    // Hostile motion contacts + live velocity vector streaks + telegraphing ping ripples!
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.01);
    let nearestDist = Infinity;
    for (const e of snap.enemies) {
      const ex = tx(e.x);
      const ez = tz(e.z);
      const dMeters = Math.hypot(e.x - snap.playerX, e.z - snap.playerZ);
      if (dMeters < nearestDist) nearestDist = dMeters;

      if (e.vx !== undefined && e.vz !== undefined) {
        const spd = Math.hypot(e.vx, e.vz);
        if (spd > 0.35) {
          const vecLen = Math.min(11, spd * 1.45);
          ctx.strokeStyle = e.kind === 'boss' ? 'rgba(251, 191, 36, 0.72)' : 'rgba(251, 113, 133, 0.65)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(ex, ez);
          ctx.lineTo(ex + (e.vx / spd) * vecLen, ez + (e.vz / spd) * vecLen);
          ctx.stroke();
        }
      }

      if (e.kind === 'boss' || e.telegraphing) {
        const ringCol = e.kind === 'boss' ? '245, 158, 11' : '244, 63, 94';
        ctx.strokeStyle = `rgba(${ringCol}, ${(0.35 + pulse * 0.55).toFixed(2)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(ex, ez, (e.kind === 'boss' ? 6.0 : 4.2) + pulse * 3.8, 0, Math.PI * 2);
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
      ctx.arc(ex, ez, e.kind === 'boss' ? 4.4 : 2.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // P1 aim sightline wedge + crisp cobalt marker
    if (snap.playerAim !== undefined) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.22)';
      ctx.beginPath();
      ctx.moveTo(px, pz);
      ctx.arc(px, pz, 18, snap.playerAim - 0.36, snap.playerAim + 0.36);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(px, pz, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (snap.p2X !== undefined && snap.p2Z !== undefined) {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(tx(snap.p2X), tz(snap.p2Z), 3.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Live distance/contact count readout & danger proximity border pulse (< 5.5m)
    const danger = nearestDist < 5.5 && snap.enemies.length > 0;
    this.wrap.classList.toggle('danger', danger);
    const tgtStr = String(snap.enemies.length).padStart(2, '0');
    this.telemetryEl.textContent =
      snap.enemies.length > 0
        ? `${tgtStr} TGT · ${nearestDist.toFixed(1)}M`
        : 'CLEAR · 00 TGT';
    this.lblEl.textContent =
      snap.worldTimeScale !== undefined && snap.worldTimeScale < 0.25
        ? 'STATIC LOCK · [TAB]'
        : danger
          ? 'PROXIMITY ALERT · [TAB]'
          : 'SCAN ACTIVE · [TAB]';
  }

  dispose(): void {
    this.wrap.remove();
  }
}
