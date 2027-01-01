import * as THREE from 'three';

const TRAIL_SEGMENTS = 7;
const POOL_CAPACITY = 48;

interface TrailSlot {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  mat: THREE.MeshBasicMaterial;
  posAttr: THREE.BufferAttribute;
  history: Array<{ x: number; z: number }>;
  halfWidth: number;
  active: boolean;
}

/**
 * Zero-alloc pooled tapered ribbon trail system giving every projectile crisp kinetic velocity
 * streaks — zero per-shot BufferGeometry or Material allocations during intense firefights!
 */
export class ProjectileTrailSystem {
  public readonly group = new THREE.Group();
  private pool: TrailSlot[] = [];
  private activeById = new Map<string, TrailSlot>();
  private isDark = false;

  constructor(capacity = POOL_CAPACITY) {
    const indices: number[] = [];
    for (let i = 0; i < TRAIL_SEGMENTS - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }

    for (let i = 0; i < capacity; i++) {
      const geo = new THREE.BufferGeometry();
      const verts = new Float32Array(TRAIL_SEGMENTS * 2 * 3);
      const posAttr = new THREE.BufferAttribute(verts, 3);
      geo.setAttribute('position', posAttr);
      geo.setIndex(indices);

      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);

      const history: Array<{ x: number; z: number }> = [];
      for (let s = 0; s < TRAIL_SEGMENTS; s++) history.push({ x: 0, z: 0 });
      this.pool.push({ mesh, geo, mat, posAttr, history, halfWidth: 0.12, active: false });
    }
  }

  get activeCount(): number {
    return this.activeById.size;
  }

  get capacity(): number {
    return this.pool.length;
  }

  setDarkSector(dark: boolean): void {
    this.isDark = dark;
    const blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending;
    for (const slot of this.pool) {
      if (slot.mat.blending !== blending) {
        slot.mat.blending = blending;
        slot.mat.needsUpdate = true;
      }
    }
  }

  spawn(id: string, x: number, z: number, colorHex: number, halfWidth = 0.12): void {
    if (this.activeById.has(id)) return;
    const slot = this.pool.find((s) => !s.active);
    if (!slot) return;

    slot.active = true;
    slot.halfWidth = halfWidth;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = this.isDark ? 0.68 : 0.72;
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      slot.history[i].x = x;
      slot.history[i].z = z;
      slot.posAttr.setXYZ(i * 2, x, 0.78, z);
      slot.posAttr.setXYZ(i * 2 + 1, x, 0.78, z);
    }
    slot.posAttr.needsUpdate = true;
    slot.mesh.visible = true;
    this.activeById.set(id, slot);
  }

  recolor(id: string, colorHex: number, widthBoost = 1.0): void {
    const slot = this.activeById.get(id);
    if (!slot) return;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.85;
    slot.halfWidth = Math.min(0.32, slot.halfWidth * widthBoost);
  }

  pushSample(id: string, x: number, z: number): void {
    const slot = this.activeById.get(id);
    if (!slot) return;
    const h = slot.history;
    for (let i = TRAIL_SEGMENTS - 1; i > 0; i--) {
      h[i].x = h[i - 1].x;
      h[i].z = h[i - 1].z;
    }
    h[0].x = x;
    h[0].z = z;

    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const curr = h[i];
      const next = h[Math.min(TRAIL_SEGMENTS - 1, i + 1)];
      const dx = curr.x - next.x;
      const dz = curr.z - next.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const taper = (1 - i / (TRAIL_SEGMENTS - 1)) * slot.halfWidth;
      slot.posAttr.setXYZ(i * 2, curr.x + nx * taper, 0.78, curr.z + nz * taper);
      slot.posAttr.setXYZ(i * 2 + 1, curr.x - nx * taper, 0.78, curr.z - nz * taper);
    }
    slot.posAttr.needsUpdate = true;
  }

  remove(id: string): void {
    const slot = this.activeById.get(id);
    if (!slot) return;
    slot.active = false;
    slot.mesh.visible = false;
    this.activeById.delete(id);
  }

  clear(): void {
    for (const slot of this.pool) {
      slot.active = false;
      slot.mesh.visible = false;
    }
    this.activeById.clear();
  }

  dispose(): void {
    this.clear();
    for (const slot of this.pool) {
      this.group.remove(slot.mesh);
      slot.geo.dispose();
      slot.mat.dispose();
    }
    this.pool.length = 0;
  }
}
