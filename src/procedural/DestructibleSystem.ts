import * as THREE from 'three';

interface DebrisSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  rvx: number;
  rvy: number;
  rvz: number;
  sx: number;
  sy: number;
  sz: number;
  color: THREE.Color;
  life: number;
  maxLife: number;
  bounces: number;
}

const MAX_CASINGS = 40;
const MAX_RUBBLE = 64;

/**
 * Zero-allocation InstancedMesh physics rubble shards & spinning brass bullet casings.
 * Cuts up to ~90–160 individual draw calls down to strictly 2 draw calls total!
 */
export class DestructibleSystem {
  public readonly group = new THREE.Group();
  private casingGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.12, 6);
  private chunkGeo = new THREE.DodecahedronGeometry(0.16, 0);
  private casingMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.28,
    metalness: 0.88,
  });
  private rubbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    metalness: 0.15,
    flatShading: true,
  });
  private casingMesh: THREE.InstancedMesh;
  private rubbleMesh: THREE.InstancedMesh;
  private casings: DebrisSlot[] = [];
  private rubble: DebrisSlot[] = [];
  private casingCursor = 0;
  private rubbleCursor = 0;

  private tmpPos = new THREE.Vector3();
  private tmpEuler = new THREE.Euler();
  private tmpQuat = new THREE.Quaternion();
  private tmpScale = new THREE.Vector3();
  private tmpMat = new THREE.Matrix4();

  constructor() {
    this.casingGeo.rotateZ(Math.PI / 2);
    this.casingMesh = new THREE.InstancedMesh(this.casingGeo, this.casingMat, MAX_CASINGS);
    this.casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.casingMesh.frustumCulled = false;
    this.casingMesh.count = 0;

    this.rubbleMesh = new THREE.InstancedMesh(this.chunkGeo, this.rubbleMat, MAX_RUBBLE);
    this.rubbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rubbleMesh.frustumCulled = false;
    this.rubbleMesh.castShadow = false;
    this.rubbleMesh.count = 0;
    this.rubbleMesh.setColorAt(0, new THREE.Color(0xffffff));

    this.group.add(this.casingMesh, this.rubbleMesh);
    for (let i = 0; i < MAX_CASINGS; i++) this.casings.push(this.makeEmptySlot(0xfbbf24));
    for (let i = 0; i < MAX_RUBBLE; i++) this.rubble.push(this.makeEmptySlot(0xffffff));
  }

  private makeEmptySlot(hex: number): DebrisSlot {
    return {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      rvx: 0,
      rvy: 0,
      rvz: 0,
      sx: 1,
      sy: 1,
      sz: 1,
      color: new THREE.Color(hex),
      life: 0,
      maxLife: 1,
      bounces: 0,
    };
  }

  spawnCasing(x: number, y: number, z: number, ejectAngle: number): void {
    const s = this.casings[this.casingCursor];
    this.casingCursor = (this.casingCursor + 1) % MAX_CASINGS;
    const spd = 2.6 + Math.random() * 1.8;
    s.active = true;
    s.x = x;
    s.y = y;
    s.z = z;
    s.vx = Math.cos(ejectAngle) * spd;
    s.vy = 3.2 + Math.random() * 1.6;
    s.vz = Math.sin(ejectAngle) * spd;
    s.rx = 0;
    s.ry = 0;
    s.rz = 0;
    s.rvx = Math.random() * 18;
    s.rvy = Math.random() * 14;
    s.rvz = Math.random() * 16;
    s.sx = 1;
    s.sy = 1;
    s.sz = 1;
    s.life = 2.2;
    s.maxLife = 2.2;
    s.bounces = 2;
  }

  spawnRubble(x: number, y: number, z: number, colorHex: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      const s = this.rubble[this.rubbleCursor];
      this.rubbleCursor = (this.rubbleCursor + 1) % MAX_RUBBLE;
      const sc = 0.65 + Math.random() * 0.9;
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * 5.2;
      s.active = true;
      s.x = x + (Math.random() - 0.5) * 0.5;
      s.y = y;
      s.z = z + (Math.random() - 0.5) * 0.5;
      s.vx = Math.cos(ang) * spd;
      s.vy = 3.8 + Math.random() * 4.2;
      s.vz = Math.sin(ang) * spd;
      s.rx = Math.random() * Math.PI;
      s.ry = Math.random() * Math.PI;
      s.rz = Math.random() * Math.PI;
      s.rvx = (Math.random() - 0.5) * 14;
      s.rvy = (Math.random() - 0.5) * 14;
      s.rvz = (Math.random() - 0.5) * 14;
      s.sx = sc;
      s.sy = sc * 0.72;
      s.sz = sc;
      s.color.setHex(colorHex);
      s.life = 3.4 + Math.random() * 1.1;
      s.maxLife = 4.5;
      s.bounces = 3;
    }
  }

  private stepPool(slots: DebrisSlot[], mesh: THREE.InstancedMesh, dt: number, useColors: boolean): void {
    let write = 0;
    for (let i = 0; i < slots.length; i++) {
      const it = slots[i];
      if (!it.active) continue;
      it.life -= dt;
      if (it.life <= 0) {
        it.active = false;
        continue;
      }
      it.vy -= 18 * dt;
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.z += it.vz * dt;
      it.rx += it.rvx * dt;
      it.ry += it.rvy * dt;
      it.rz += it.rvz * dt;

      if (it.y <= 0.08) {
        it.y = 0.08;
        if (it.bounces > 0 && Math.abs(it.vy) > 1.2) {
          it.vy = -it.vy * 0.42;
          it.vx *= 0.65;
          it.vz *= 0.65;
          it.rvx *= 0.5;
          it.rvz *= 0.5;
          it.bounces--;
        } else {
          it.vy = 0;
          const damp = Math.exp(-9 * dt);
          it.vx *= damp;
          it.vz *= damp;
          it.rvx *= 0.8;
          it.rvy *= 0.8;
          it.rvz *= 0.8;
        }
      }

      const fade = it.life < 0.7 ? Math.max(0.01, it.life / 0.7) : 1;
      this.tmpPos.set(it.x, it.y, it.z);
      this.tmpEuler.set(it.rx, it.ry, it.rz);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(it.sx * fade, it.sy * fade, it.sz * fade);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      mesh.setMatrixAt(write, this.tmpMat);
      if (useColors) mesh.setColorAt(write, it.color);
      write++;
    }
    mesh.count = write;
    if (write > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      if (useColors && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  update(dt: number): void {
    this.stepPool(this.casings, this.casingMesh, dt, false);
    this.stepPool(this.rubble, this.rubbleMesh, dt, true);
  }

  clear(): void {
    for (const c of this.casings) c.active = false;
    for (const r of this.rubble) r.active = false;
    this.casingMesh.count = 0;
    this.rubbleMesh.count = 0;
    this.casingCursor = 0;
    this.rubbleCursor = 0;
  }

  dispose(): void {
    this.clear();
    this.casingMesh.dispose();
    this.rubbleMesh.dispose();
    this.casingGeo.dispose();
    this.chunkGeo.dispose();
    this.casingMat.dispose();
    this.rubbleMat.dispose();
  }
}
