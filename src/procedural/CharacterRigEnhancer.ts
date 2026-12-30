import * as THREE from 'three';
import type { VaneVariantId } from '../core/types';

export interface VerletScarfNode {
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
}

/**
 * Lightweight Verlet-physics trailing field scarf attached to each Sweeper collar.
 * Flows organically behind movement, dashes, and alpine wind!
 */
export class VerletScarf {
  public readonly mesh: THREE.Mesh;
  private nodes: VerletScarfNode[] = [];
  private segCount = 6;
  private segLen = 0.19;
  private geo: THREE.PlaneGeometry;
  private mat: THREE.MeshStandardMaterial;

  constructor(colorHex: number) {
    this.geo = new THREE.PlaneGeometry(0.28, this.segLen * (this.segCount - 1), 1, this.segCount - 1);
    this.mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.72,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.castShadow = true;
    for (let i = 0; i < this.segCount; i++) {
      this.nodes.push({ x: 0, y: 1.0, z: i * this.segLen, px: 0, py: 1.0, pz: i * this.segLen });
    }
  }

  reset(anchorX: number, anchorY: number, anchorZ: number): void {
    for (let i = 0; i < this.segCount; i++) {
      const n = this.nodes[i];
      n.x = anchorX;
      n.y = anchorY - i * 0.05;
      n.z = anchorZ + i * this.segLen;
      n.px = n.x;
      n.py = n.y;
      n.pz = n.z;
    }
  }

  update(
    anchorX: number,
    anchorY: number,
    anchorZ: number,
    windX: number,
    windZ: number,
    dt: number
  ): void {
    const step = Math.min(0.033, Math.max(0.004, dt));
    const n0 = this.nodes[0];
    n0.x = anchorX;
    n0.y = anchorY;
    n0.z = anchorZ;
    n0.px = anchorX;
    n0.py = anchorY;
    n0.pz = anchorZ;

    for (let i = 1; i < this.segCount; i++) {
      const n = this.nodes[i];
      const vx = (n.x - n.px) * 0.85;
      const vy = (n.y - n.py) * 0.85;
      const vz = (n.z - n.pz) * 0.85;
      n.px = n.x;
      n.py = n.y;
      n.pz = n.z;
      n.x += vx + windX * step * 1.15;
      n.y += vy - 6.8 * step * step;
      n.z += vz + windZ * step * 1.15;
    }

    // Distance constraints (2 iterations keeps scarf silky and taut)
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < this.segCount - 1; i++) {
        const a = this.nodes[i];
        const b = this.nodes[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dy, dz) || 0.0001;
        const diff = (d - this.segLen) / d;
        if (i === 0) {
          b.x -= dx * diff;
          b.y -= dy * diff;
          b.z -= dz * diff;
        } else {
          a.x += dx * diff * 0.5;
          a.y += dy * diff * 0.5;
          a.z += dz * diff * 0.5;
          b.x -= dx * diff * 0.5;
          b.y -= dy * diff * 0.5;
          b.z -= dz * diff * 0.5;
        }
      }
    }

    const pos = this.geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.segCount; i++) {
      const n = this.nodes[i];
      const halfW = 0.11 * (1 - i * 0.1);
      pos.setXYZ(i * 2, n.x - halfW, n.y, n.z);
      pos.setXYZ(i * 2 + 1, n.x + halfW, n.y, n.z);
    }
    pos.needsUpdate = true;
    this.geo.computeVertexNormals();
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}

/**
 * Adds bespoke visual silhouette attachments to the Resonance Vane pivot for each variant.
 */
export function buildVariantVaneExtras(
  vaneId: VaneVariantId,
  colorHex: number
): { group: THREE.Group; geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.7,
    roughness: 0.25,
    metalness: 0.72,
  });

  if (vaneId === 'bastion') {
    // Wide armored side-wing riot plates!
    const wingGeo = new THREE.BoxGeometry(0.16, 1.05, 0.22);
    geometries.push(wingGeo);
    materials.push(mat);
    const wL = new THREE.Mesh(wingGeo, mat);
    wL.position.set(0.46, 0.02, -0.45);
    const wR = new THREE.Mesh(wingGeo, mat);
    wR.position.set(0.46, 0.02, 0.45);
    group.add(wL, wR);
  } else if (vaneId === 'razor') {
    // Split twin tuning prongs projecting forward!
    const prongGeo = new THREE.BoxGeometry(0.38, 0.14, 0.09);
    geometries.push(prongGeo);
    materials.push(mat);
    const pTop = new THREE.Mesh(prongGeo, mat);
    pTop.position.set(0.72, 0.42, 0);
    const pBot = new THREE.Mesh(prongGeo, mat);
    pBot.position.set(0.72, -0.32, 0);
    group.add(pTop, pBot);
  } else {
    mat.dispose();
  }
  return { group, geometries, materials };
}
