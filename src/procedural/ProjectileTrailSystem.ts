import * as THREE from 'three';

const TRAIL_SEGMENTS = 7;

interface TrailEntry {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  mat: THREE.MeshBasicMaterial;
  history: Array<{ x: number; z: number }>;
  halfWidth: number;
}

/**
 * Dynamic additive tapered ribbon trail system giving every projectile crisp kinetic velocity
 * streaks — super legible during both full-speed firefights and Kinematic Static slow-mo!
 */
export class ProjectileTrailSystem {
  public readonly group = new THREE.Group();
  private trails = new Map<string, TrailEntry>();
  private isDark = false;

  setDarkSector(dark: boolean): void {
    this.isDark = dark;
  }

  spawn(id: string, x: number, z: number, colorHex: number, halfWidth = 0.12): void {
    if (this.trails.has(id)) return;
    const history: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      history.push({ x, z });
    }
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array(TRAIL_SEGMENTS * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < TRAIL_SEGMENTS - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setIndex(indices);

    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: this.isDark ? 0.68 : 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: this.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.trails.set(id, { mesh, geo, mat, history, halfWidth });
  }

  recolor(id: string, colorHex: number, widthBoost = 1.0): void {
    const tr = this.trails.get(id);
    if (!tr) return;
    tr.mat.color.setHex(colorHex);
    tr.mat.opacity = 0.85;
    tr.halfWidth = Math.min(0.32, tr.halfWidth * widthBoost);
  }

  pushSample(id: string, x: number, z: number): void {
    const tr = this.trails.get(id);
    if (!tr) return;
    const h = tr.history;
    for (let i = TRAIL_SEGMENTS - 1; i > 0; i--) {
      h[i].x = h[i - 1].x;
      h[i].z = h[i - 1].z;
    }
    h[0].x = x;
    h[0].z = z;

    const pos = tr.geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const curr = h[i];
      const next = h[Math.min(TRAIL_SEGMENTS - 1, i + 1)];
      const dx = curr.x - next.x;
      const dz = curr.z - next.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const taper = (1 - i / (TRAIL_SEGMENTS - 1)) * tr.halfWidth;
      pos.setXYZ(i * 2, curr.x + nx * taper, 0.78, curr.z + nz * taper);
      pos.setXYZ(i * 2 + 1, curr.x - nx * taper, 0.78, curr.z - nz * taper);
    }
    pos.needsUpdate = true;
  }

  remove(id: string): void {
    const tr = this.trails.get(id);
    if (!tr) return;
    this.group.remove(tr.mesh);
    tr.geo.dispose();
    tr.mat.dispose();
    this.trails.delete(id);
  }

  clear(): void {
    for (const [, tr] of this.trails) {
      this.group.remove(tr.mesh);
      tr.geo.dispose();
      tr.mat.dispose();
    }
    this.trails.clear();
  }
}
