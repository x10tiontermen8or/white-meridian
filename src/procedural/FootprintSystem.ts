import * as THREE from 'three';

interface PrintSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

/**
 * Sector-aware directional footprint ring buffer for Sweepers and Bosses.
 * Zero memory leaks: capped at 64 recycled planes disposed cleanly on sector reload or engine teardown.
 */
export class FootprintSystem {
  public readonly group = new THREE.Group();
  private geo: THREE.PlaneGeometry;
  private slots: PrintSlot[] = [];
  private cursor = 0;
  private readonly capacity = 64;
  private lastPos = new Map<string, { x: number; z: number; foot: number }>();
  private colorHex = 0x7c97b3;
  private baseOpacity = 0.28;

  constructor() {
    this.geo = new THREE.PlaneGeometry(0.18, 0.34);
    this.geo.rotateX(-Math.PI / 2);
  }

  setSector(sectorIndex: number): void {
    const colors = [0x6e8aa8, 0x4d7368, 0x2f3b4c, 0x94c5e8, 0x5c3628];
    const opacities = [0.28, 0.2, 0.24, 0.26, 0.3];
    this.colorHex = colors[Math.max(0, Math.min(4, sectorIndex))];
    this.baseOpacity = opacities[Math.max(0, Math.min(4, sectorIndex))];
    this.clear();
  }

  trackEntity(id: string, x: number, z: number, vx: number, vz: number, scale = 1, stride = 0.72): void {
    const speed = Math.hypot(vx, vz);
    if (speed < 0.8) return;
    const prev = this.lastPos.get(id);
    if (!prev) {
      this.lastPos.set(id, { x, z, foot: 1 });
      return;
    }
    const dist = Math.hypot(x - prev.x, z - prev.z);
    if (dist < stride) return;
    const foot = -prev.foot;
    this.lastPos.set(id, { x, z, foot });

    const dirX = vx / speed;
    const dirZ = vz / speed;
    const perpX = -dirZ;
    const perpZ = dirX;
    const lat = 0.14 * scale * foot;
    this.stamp(x + perpX * lat, z + perpZ * lat, Math.atan2(dirX, dirZ), scale);
  }

  stamp(x: number, z: number, yaw: number, scale = 1): void {
    let slot: PrintSlot;
    if (this.slots.length < this.capacity) {
      const mat = new THREE.MeshBasicMaterial({
        color: this.colorHex,
        transparent: true,
        opacity: this.baseOpacity,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      this.group.add(mesh);
      slot = { mesh, mat, life: 6.5, maxLife: 6.5 };
      this.slots.push(slot);
    } else {
      slot = this.slots[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;
      slot.mat.color.setHex(this.colorHex);
    }
    slot.life = scale > 1.3 ? 8.5 : 6.2;
    slot.maxLife = slot.life;
    slot.mesh.position.set(x, 0.036, z);
    slot.mesh.rotation.set(0, yaw, 0);
    slot.mesh.scale.set(scale, 1, scale);
    slot.mesh.visible = true;
    slot.mat.opacity = this.baseOpacity;
  }

  update(dt: number): void {
    for (const s of this.slots) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
      } else {
        s.mat.opacity = (s.life / s.maxLife) * this.baseOpacity;
      }
    }
  }

  clear(): void {
    this.lastPos.clear();
    for (const s of this.slots) {
      s.life = 0;
      s.mesh.visible = false;
    }
  }

  dispose(): void {
    for (const s of this.slots) {
      this.group.remove(s.mesh);
      s.mat.dispose();
    }
    this.slots.length = 0;
    this.lastPos.clear();
    this.geo.dispose();
  }
}
