import * as THREE from 'three';

interface BoltSlot {
  line: THREE.Line;
  pos: Float32Array;
  mat: THREE.LineBasicMaterial;
  life: number;
  maxLife: number;
  active: boolean;
}

const SEGMENTS = 10;

/**
 * Pooled zero-allocation fractal lightning arc system for Ricochet Link chain deflections
 * and Boss Phase Break discharges.
 */
export class ChainBoltFX {
  public readonly group = new THREE.Group();
  private slots: BoltSlot[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private readonly poolSize = 6;

  constructor() {
    for (let i = 0; i < this.poolSize; i++) {
      const pos = new Float32Array((SEGMENTS + 1) * 3);
      const geo = new THREE.BufferGeometry();
      const attr = new THREE.BufferAttribute(pos, 3);
      attr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', attr);
      const mat = new THREE.LineBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      this.group.add(line);
      this.geos.push(geo);
      this.slots.push({ line, pos, mat, life: 0, maxLife: 0.24, active: false });
    }
  }

  spawn(x1: number, z1: number, x2: number, z2: number, colorHex = 0xfef08a, y = 0.88): void {
    const slot = this.slots.find((s) => !s.active) ?? this.slots[0];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const amp = Math.min(0.85, len * 0.12);

    const p = slot.pos;
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS;
      const env = Math.sin(t * Math.PI);
      const jitter = i === 0 || i === SEGMENTS ? 0 : (Math.sin(i * 19.7 + x1 * 3.1 + z2 * 2.3) * 0.65 + (Math.random() - 0.5) * 0.7) * amp * env;
      const vy = i === 0 || i === SEGMENTS ? y : y + Math.sin(t * Math.PI) * 0.35 + (Math.random() - 0.5) * 0.22;
      p[i * 3] = x1 + dx * t + nx * jitter;
      p[i * 3 + 1] = vy;
      p[i * 3 + 2] = z1 + dz * t + nz * jitter;
    }
    (slot.line.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 1;
    slot.maxLife = 0.26;
    slot.life = slot.maxLife;
    slot.active = true;
    slot.line.visible = true;
  }

  update(realDt: number): void {
    for (const s of this.slots) {
      if (!s.active) continue;
      s.life -= realDt;
      if (s.life <= 0) {
        s.active = false;
        s.line.visible = false;
        s.mat.opacity = 0;
      } else {
        s.mat.opacity = s.life / s.maxLife;
      }
    }
  }

  clear(): void {
    for (const s of this.slots) {
      s.active = false;
      s.life = 0;
      s.line.visible = false;
      s.mat.opacity = 0;
    }
  }

  dispose(): void {
    this.clear();
    for (const g of this.geos) g.dispose();
    for (const s of this.slots) s.mat.dispose();
    this.geos.length = 0;
    this.slots.length = 0;
  }
}
