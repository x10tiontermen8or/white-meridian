import * as THREE from 'three';
import type { RoomDef } from '../core/types';
import type { SectorTheme } from './SectorThemes';

function makeStencilTexture(text: string, subText: string, ink: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, 480, 160);

  ctx.fillStyle = ink;
  ctx.font = '900 84px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 78);

  ctx.fillStyle = accent;
  ctx.font = '700 26px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(subText, 256, 140);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const SECTOR_STENCIL_LABELS: readonly [string, string, string][] = [
  ['ALPINE // ENTRY', 'SNOWCAT // YARD', 'PAD // APPROACH'],
  ['HYDRO // ENTRY', 'SPORE // WING', 'GLASS // LOCK'],
  ['DAM // ENTRY', 'SPILLWAY // RING', 'SLUICE // GATE'],
  ['BORE // 280M', 'STEAM // DECK', 'SHAFT // RIM'],
  ['VAULT // 04', 'SIGNAL // NAVE', 'BROADCAST // LOCK'],
];

export function getSectorFloorLabel(sectorIndex: number, roomIndex: number): string {
  const row = SECTOR_STENCIL_LABELS[Math.max(0, Math.min(4, sectorIndex))];
  return row[Math.max(0, Math.min(2, roomIndex))];
}

/**
 * Adds Cold-War architectural stenciled floor numbers, warning markings & gently swaying cables.
 */
export class EnvironmentalSignage {
  public readonly group = new THREE.Group();
  private textures: THREE.Texture[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private cables: THREE.Mesh[] = [];
  private time = 0;

  build(rooms: readonly RoomDef[], theme: SectorTheme): void {
    this.clear();
    const ink = theme.index >= 3 ? 'rgba(241,245,249,0.22)' : 'rgba(22,36,54,0.18)';
    const accent = theme.index >= 3 ? 'rgba(245,185,66,0.34)' : 'rgba(234,106,52,0.28)';

    for (const room of rooms) {
      if (room.kind === 'boss') continue;
      const code = `0${room.index + 1}`;
      const sub = getSectorFloorLabel(theme.index, room.index);
      const tex = makeStencilTexture(code, sub, ink, accent);
      this.textures.push(tex);
      const geo = new THREE.PlaneGeometry(5.6, 2.1);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
      this.geometries.push(geo);
      this.materials.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(room.centerX, 0.036, room.centerZ + (room.index === 0 ? 3.2 : 0.4));
      this.group.add(mesh);
    }

    // Subtle catenary drooping signal cables mounted tightly along exterior north wall stanchions
    const cableMat = new THREE.MeshStandardMaterial({
      color: theme.index >= 3 ? 0x334155 : 0x475569,
      roughness: 0.78,
      transparent: true,
      opacity: 0.72,
    });
    const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.05, 6);
    this.geometries.push(postGeo);
    this.materials.push(cableMat);
    for (let i = 0; i < Math.min(3, rooms.length); i++) {
      const r = rooms[i];
      if (r.shape === 'circle') continue;
      const zPos = r.centerZ - r.depth * 0.5 - 0.15;
      const span = Math.max(8, r.width * 0.76);
      const yTop = 2.68;
      const sag = 0.55;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-span * 0.5, 0, 0),
        new THREE.Vector3(-span * 0.18, -sag * 0.78, 0),
        new THREE.Vector3(span * 0.18, -sag * 0.78, 0),
        new THREE.Vector3(span * 0.5, 0, 0),
      ]);
      const tubeGeo = new THREE.TubeGeometry(curve, 16, 0.032, 5, false);
      this.geometries.push(tubeGeo);
      const cableMesh = new THREE.Mesh(tubeGeo, cableMat);
      cableMesh.position.set(r.centerX, yTop, zPos);
      this.group.add(cableMesh);
      this.cables.push(cableMesh);

      const pL = new THREE.Mesh(postGeo, cableMat);
      pL.position.set(r.centerX - span * 0.5, yTop - 0.5, zPos);
      const pR = new THREE.Mesh(postGeo, cableMat);
      pR.position.set(r.centerX + span * 0.5, yTop - 0.5, zPos);
      this.group.add(pL, pR);
    }
  }

  update(dt: number, shakeBoost = 0): void {
    this.time += dt;
    for (let i = 0; i < this.cables.length; i++) {
      this.cables[i].rotation.x = Math.sin(this.time * (1.2 + i * 0.3)) * (0.014 + shakeBoost * 0.035);
    }
  }

  clear(): void {
    while (this.group.children.length > 0) this.group.remove(this.group.children[0]);
    for (const t of this.textures) t.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.textures.length = 0;
    this.geometries.length = 0;
    this.materials.length = 0;
    this.cables.length = 0;
  }
}
