import * as THREE from 'three';

/**
 * Lightweight 512x512 offscreen dynamic snow-trail overlay canvas.
 * Records alternating boot footprints, dash skid grooves, and scorch marks in the snow
 * and gradually heals them under fresh drifting snow (~18s), throttled to ~10 Hz texture uploads!
 */
export class DynamicSnowCanvas {
  public readonly mesh: THREE.Mesh;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private mat: THREE.MeshBasicMaterial;
  private geo: THREE.PlaneGeometry;
  private centerX = 0;
  private centerZ = 0;
  private width = 26;
  private depth = 18;
  private dirty = false;
  private uploadTimer = 0;
  private fadeTimer = 0;
  private active = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 256;
    this.ctx = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.geo = new THREE.PlaneGeometry(1, 1);
    this.geo.rotateX(-Math.PI / 2);
    this.mat = new THREE.MeshBasicMaterial({
      map: this.tex,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.position.y = 0.031;
    this.mesh.visible = false;
  }

  configureRoom(centerX: number, centerZ: number, width: number, depth: number, enabled: boolean): void {
    this.active = enabled;
    this.centerX = centerX;
    this.centerZ = centerZ;
    this.width = Math.max(10, width);
    this.depth = Math.max(10, depth);
    this.mesh.position.set(centerX, 0.031, centerZ);
    this.mesh.scale.set(this.width, 1, this.depth);
    this.mesh.visible = enabled;
    this.ctx.clearRect(0, 0, 256, 256);
    this.tex.needsUpdate = true;
    this.dirty = false;
  }

  private toUv(wx: number, wz: number): [number, number] | null {
    const u = (wx - (this.centerX - this.width * 0.5)) / this.width;
    const v = (wz - (this.centerZ - this.depth * 0.5)) / this.depth;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    return [u * 256, v * 256];
  }

  stampPrint(wx: number, wz: number, yaw: number, radius = 2.6): void {
    if (!this.active) return;
    const p = this.toUv(wx, wz);
    if (!p) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(yaw);
    ctx.fillStyle = 'rgba(92, 118, 148, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    this.dirty = true;
  }

  stampSkid(wx: number, wz: number, dirX: number, dirZ: number): void {
    if (!this.active) return;
    const p = this.toUv(wx, wz);
    if (!p) return;
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(76, 102, 130, 0.38)';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p[0] - dirX * 10, p[1] - dirZ * 10);
    ctx.lineTo(p[0] + dirX * 5, p[1] + dirZ * 5);
    ctx.stroke();
    this.dirty = true;
  }

  stampScorch(wx: number, wz: number, radius = 9): void {
    if (!this.active) return;
    const p = this.toUv(wx, wz);
    if (!p) return;
    const g = this.ctx.createRadialGradient(p[0], p[1], 1, p[0], p[1], radius);
    g.addColorStop(0, 'rgba(30, 36, 46, 0.44)');
    g.addColorStop(1, 'rgba(30, 36, 46, 0)');
    this.ctx.fillStyle = g;
    this.ctx.fillRect(p[0] - radius, p[1] - radius, radius * 2, radius * 2);
    this.dirty = true;
  }

  update(dt: number): void {
    if (!this.active) return;
    this.fadeTimer += dt;
    // Gently drift fresh snow over prints (~18s total fade via destination-out erase!)
    if (this.fadeTimer >= 0.45) {
      this.fadeTimer = 0;
      this.ctx.save();
      this.ctx.globalCompositeOperation = 'destination-out';
      this.ctx.fillStyle = 'rgba(0,0,0,0.03)';
      this.ctx.fillRect(0, 0, 256, 256);
      this.ctx.restore();
      this.dirty = true;
    }
    this.uploadTimer += dt;
    if (this.dirty && this.uploadTimer >= 0.1) {
      this.uploadTimer = 0;
      this.dirty = false;
      this.tex.needsUpdate = true;
    }
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
    this.tex.dispose();
  }
}
