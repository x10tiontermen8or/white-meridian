import * as THREE from 'three';

interface PhysicsDebris {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rvx: number;
  rvy: number;
  rvz: number;
  life: number;
  maxLife: number;
  bounces: number;
}

const MAX_DEBRIS = 90;

/**
 * Lightweight physics rubble shards & spinning brass bullet casings.
 */
export class DestructibleSystem {
  public readonly group = new THREE.Group();
  private items: PhysicsDebris[] = [];
  private casingGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.12, 6);
  private chunkGeo = new THREE.DodecahedronGeometry(0.16, 0);

  constructor() {
    this.casingGeo.rotateZ(Math.PI / 2);
  }

  spawnCasing(x: number, y: number, z: number, ejectAngle: number): void {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.28,
      metalness: 0.88,
    });
    const mesh = new THREE.Mesh(this.casingGeo, mat);
    mesh.position.set(x, y, z);
    const spd = 2.6 + Math.random() * 1.8;
    this.pushItem({
      mesh,
      vx: Math.cos(ejectAngle) * spd,
      vy: 3.2 + Math.random() * 1.6,
      vz: Math.sin(ejectAngle) * spd,
      rvx: Math.random() * 18,
      rvy: Math.random() * 14,
      rvz: Math.random() * 16,
      life: 2.2,
      maxLife: 2.2,
      bounces: 2,
    });
  }

  spawnRubble(x: number, y: number, z: number, colorHex: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.8,
        metalness: 0.15,
        flatShading: true,
      });
      const mesh = new THREE.Mesh(this.chunkGeo, mat);
      const s = 0.65 + Math.random() * 0.9;
      mesh.scale.set(s, s * 0.72, s);
      mesh.position.set(x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5);
      mesh.castShadow = true;
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * 5.2;
      this.pushItem({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 3.8 + Math.random() * 4.2,
        vz: Math.sin(ang) * spd,
        rvx: (Math.random() - 0.5) * 14,
        rvy: (Math.random() - 0.5) * 14,
        rvz: (Math.random() - 0.5) * 14,
        life: 3.6 + Math.random() * 1.2,
        maxLife: 4.8,
        bounces: 3,
      });
    }
  }

  private pushItem(item: PhysicsDebris): void {
    if (this.items.length >= MAX_DEBRIS) {
      const old = this.items.shift()!;
      this.group.remove(old.mesh);
      (old.mesh.material as THREE.Material).dispose();
    }
    this.group.add(item.mesh);
    this.items.push(item);
  }

  update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      if (it.life <= 0) {
        this.group.remove(it.mesh);
        (it.mesh.material as THREE.Material).dispose();
        this.items.splice(i, 1);
        continue;
      }

      it.vy -= 18 * dt;
      it.mesh.position.x += it.vx * dt;
      it.mesh.position.y += it.vy * dt;
      it.mesh.position.z += it.vz * dt;
      it.mesh.rotation.x += it.rvx * dt;
      it.mesh.rotation.y += it.rvy * dt;
      it.mesh.rotation.z += it.rvz * dt;

      if (it.mesh.position.y <= 0.08) {
        it.mesh.position.y = 0.08;
        if (it.bounces > 0 && Math.abs(it.vy) > 1.2) {
          it.vy = -it.vy * 0.42;
          it.vx *= 0.65;
          it.vz *= 0.65;
          it.rvx *= 0.5;
          it.rvz *= 0.5;
          it.bounces--;
        } else {
          it.vy = 0;
          it.vx *= Math.exp(-9 * dt);
          it.vz *= Math.exp(-9 * dt);
          it.rvx *= 0.8;
          it.rvy *= 0.8;
          it.rvz *= 0.8;
        }
      }

      if (it.life < 0.7) {
        const s = Math.max(0.01, it.life / 0.7);
        it.mesh.scale.multiplyScalar(0.985 + s * 0.015);
      }
    }
  }

  clear(): void {
    for (const it of this.items) {
      this.group.remove(it.mesh);
      (it.mesh.material as THREE.Material).dispose();
    }
    this.items.length = 0;
  }

  dispose(): void {
    this.clear();
    this.casingGeo.dispose();
    this.chunkGeo.dispose();
  }
}
