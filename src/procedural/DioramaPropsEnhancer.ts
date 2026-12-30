import * as THREE from 'three';
import type { RoomDef } from '../core/types';
import type { SectorTheme } from './SectorThemes';

function makeHelipadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Dashed outer safety circle
  ctx.strokeStyle = 'rgba(234, 106, 52, 0.55)';
  ctx.lineWidth = 14;
  ctx.setLineDash([28, 18]);
  ctx.beginPath();
  ctx.arc(256, 256, 212, 0, Math.PI * 2);
  ctx.stroke();

  // Solid inner circle
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(256, 256, 178, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp H emblem
  ctx.fillStyle = 'rgba(248, 250, 252, 0.74)';
  ctx.fillRect(156, 128, 42, 256);
  ctx.fillRect(314, 128, 42, 256);
  ctx.fillRect(156, 234, 200, 44);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeChevronStripTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(24, 32, 44, 0.6)';
  ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.75)';
  for (let x = -64; x < 576; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 28, 0);
    ctx.lineTo(x + 56, 0);
    ctx.lineTo(x + 28, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Adds bespoke sector-specific hero diorama micro-props and architectural storytelling details.
 */
export class DioramaPropsEnhancer {
  public readonly group = new THREE.Group();
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private spinners: Array<{ obj: THREE.Object3D; speed: number; axis: 'y' | 'z' }> = [];
  private pulsingMats: Array<{ mat: THREE.MeshBasicMaterial; base: number; phase: number }> = [];
  private steamRings: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }> = [];
  private signalRings: Array<{ mesh: THREE.Mesh; phase: number; maxScale: number }> = [];
  private time = 0;

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  build(rooms: readonly RoomDef[], theme: SectorTheme): void {
    this.clear();
    const bossRoom = rooms[rooms.length - 1];
    if (!bossRoom) return;

    if (theme.index === 0) {
      // Sector 1: Helipad painted 'H' emblem in boss arena + spinning anemometer masts
      const tex = makeHelipadTexture();
      this.textures.push(tex);
      const padGeo = this.tg(new THREE.PlaneGeometry(11.5, 11.5));
      padGeo.rotateX(-Math.PI / 2);
      const padMat = this.tm(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(bossRoom.centerX, 0.032, bossRoom.centerZ - 1.2);
      this.group.add(pad);

      // Rotating anemometer wind-vanes mounted outside staging room walls
      const poleMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.5 }));
      const cupMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xea6a34, roughness: 0.42 }));
      for (const side of [-1, 1]) {
        const r0 = rooms[0];
        const base = new THREE.Group();
        base.position.set(r0.centerX + side * (r0.width * 0.5 + 0.5), 2.1, r0.centerZ - r0.depth * 0.35);
        const pole = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 6)), poleMat);
        pole.position.y = 0.75;
        base.add(pole);

        const rotor = new THREE.Group();
        rotor.position.y = 1.52;
        const bar = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.95, 0.05, 0.05)), poleMat);
        const c1 = new THREE.Mesh(this.tg(new THREE.SphereGeometry(0.11, 8, 8)), cupMat);
        c1.position.x = 0.48;
        const c2 = new THREE.Mesh(this.tg(new THREE.SphereGeometry(0.11, 8, 8)), cupMat);
        c2.position.x = -0.48;
        rotor.add(bar, c1, c2);
        base.add(rotor);
        this.group.add(base);
        this.spinners.push({ obj: rotor, speed: 3.4 * side, axis: 'y' });
      }

      // Live expanding concentric Radio Signal wave rings over Sector 1 staging ridge
      const sigGeo = this.tg(new THREE.RingGeometry(0.9, 1.05, 48));
      sigGeo.rotateX(-Math.PI / 2);
      const r0 = rooms[0];
      for (let i = 0; i < 3; i++) {
        const sMat = this.tm(
          new THREE.MeshBasicMaterial({
            color: i === 1 ? 0xea6a34 : 0x2563eb,
            transparent: true,
            opacity: 0.22,
            depthWrite: false,
          })
        );
        const sm = new THREE.Mesh(sigGeo, sMat);
        sm.position.set(r0.centerX + 3.2, 3.6, r0.centerZ - 4.4);
        this.group.add(sm);
        this.signalRings.push({ mesh: sm, phase: i / 3, maxScale: 10.5 });
      }
    } else if (theme.index === 1) {
      // Sector 2: Conservatory potted bioluminescent fern planters flanking boss room edges
      const potMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 }));
      const leafMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.52 }));
      const sporeMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xfca5a5, transparent: true, opacity: 0.78 }));
      this.pulsingMats.push({ mat: sporeMat, base: 0.75, phase: 0.4 });
      for (const side of [-1, 1]) {
        for (const zOff of [-5.8, 5.2]) {
          const g = new THREE.Group();
          g.position.set(bossRoom.centerX + side * 11.4, 0, bossRoom.centerZ + zOff);
          const pot = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.68, 0.5, 0.65, 8)), potMat);
          pot.position.y = 0.32;
          pot.castShadow = true;
          g.add(pot);
          for (let i = 0; i < 4; i++) {
            const ang = (i / 4) * Math.PI * 2;
            const frond = new THREE.Mesh(this.tg(new THREE.ConeGeometry(0.32, 1.35, 5)), leafMat);
            frond.position.set(Math.cos(ang) * 0.25, 0.95, Math.sin(ang) * 0.25);
            frond.rotation.z = -Math.cos(ang) * 0.45;
            frond.rotation.x = Math.sin(ang) * 0.45;
            g.add(frond);
          }
          const bud = new THREE.Mesh(this.tg(new THREE.SphereGeometry(0.14, 8, 8)), sporeMat);
          bud.position.y = 1.48;
          g.add(bud);
          this.group.add(g);
        }
      }
    } else if (theme.index === 2) {
      // Sector 3: Industrial hazard chevron deck strips + rotating gantry warning beacon
      const tex = makeChevronStripTexture();
      this.textures.push(tex);
      const stripGeo = this.tg(new THREE.PlaneGeometry(bossRoom.width * 0.86, 0.65));
      stripGeo.rotateX(-Math.PI / 2);
      const stripMat = this.tm(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      for (const zSign of [-1, 1]) {
        const s = new THREE.Mesh(stripGeo, stripMat);
        s.position.set(bossRoom.centerX, 0.036, bossRoom.centerZ + zSign * (bossRoom.depth * 0.5 - 0.8));
        this.group.add(s);
      }
    } else if (theme.index === 3) {
      // Sector 4: Sub-glacial glowing blue ice crystals ringing outer pit + rising steam rings
      const crysMat = this.tm(
        new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          emissive: 0x0284c7,
          emissiveIntensity: 0.75,
          roughness: 0.18,
          metalness: 0.15,
          flatShading: true,
        })
      );
      const rPit = (bossRoom.radius ?? 12.5) + 0.7;
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2;
        // Leave south-east camera corridor low/open!
        const n = Math.atan2(Math.sin(ang), Math.cos(ang));
        if (n > 0.25 && n < 2.15) continue;
        const h = 1.4 + (i % 3) * 0.8;
        const c = new THREE.Mesh(this.tg(new THREE.ConeGeometry(0.42 + (i % 2) * 0.2, h, 5)), crysMat);
        c.position.set(bossRoom.centerX + Math.cos(ang) * rPit, h * 0.35 - 0.3, bossRoom.centerZ + Math.sin(ang) * rPit);
        c.rotation.z = -Math.cos(ang) * 0.35;
        c.rotation.x = Math.sin(ang) * 0.35;
        this.group.add(c);
      }

      const ringGeo = this.tg(new THREE.RingGeometry(0.65, 0.92, 18));
      ringGeo.rotateX(-Math.PI / 2);
      for (let i = 0; i < 4; i++) {
        const rMat = this.tm(
          new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.16, depthWrite: false })
        );
        const rm = new THREE.Mesh(ringGeo, rMat);
        const bx = bossRoom.centerX + (i % 2 === 0 ? -1 : 1) * 6.0;
        const bz = bossRoom.centerZ + (i < 2 ? -5.0 : 3.2);
        rm.position.set(bx, 0.4, bz);
        this.group.add(rm);
        this.steamRings.push({ mesh: rm, baseX: bx, baseZ: bz, phase: i * 0.78 });
      }
    } else {
      // Sector 5: Signal Vault floating gold rune halo rings + pulsing acoustic pylons!
      const goldMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.45 }));
      const redMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.65 }));
      this.pulsingMats.push({ mat: redMat, base: 0.68, phase: 0 });
      for (let k = 0; k < 2; k++) {
        const ring = new THREE.Mesh(this.tg(new THREE.TorusGeometry(15.2 + k * 2.2, 0.08, 6, 64)), k === 0 ? goldMat : redMat);
        ring.position.set(bossRoom.centerX, 0.8 + k * 2.6, bossRoom.centerZ);
        ring.rotation.x = Math.PI * 0.5;
        this.group.add(ring);
        this.spinners.push({ obj: ring, speed: k === 0 ? 0.16 : -0.22, axis: 'z' });
      }

      const pylonMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x262030, roughness: 0.45, metalness: 0.6 }));
      for (const [px, pz] of [[-12.2, -9.2], [12.2, -9.2], [-12.2, 9.2], [12.2, 9.2]]) {
        const p = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.9, 4.4, 0.9)), pylonMat);
        p.position.set(bossRoom.centerX + px, 2.2, bossRoom.centerZ + pz);
        p.castShadow = true;
        const cap = new THREE.Mesh(this.tg(new THREE.OctahedronGeometry(0.45, 0)), redMat);
        cap.position.set(bossRoom.centerX + px, 4.85, bossRoom.centerZ + pz);
        this.group.add(p, cap);
      }
    }
  }

  update(realDt: number, intensity = 0.5): void {
    this.time += realDt;
    const boost = 1 + intensity * 0.8;
    for (const s of this.spinners) {
      if (s.axis === 'y') s.obj.rotation.y += s.speed * realDt * boost;
      else s.obj.rotation.z += s.speed * realDt * boost;
    }
    for (const pm of this.pulsingMats) {
      pm.mat.opacity = Math.max(0.15, pm.base + Math.sin(this.time * (3.2 + intensity * 4) + pm.phase) * 0.24);
    }
    for (const sr of this.steamRings) {
      const cyc = (this.time * 0.5 + sr.phase) % 1;
      sr.mesh.position.set(sr.baseX, 0.25 + cyc * 4.2, sr.baseZ);
      sr.mesh.scale.setScalar(0.6 + cyc * 1.45);
      (sr.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - cyc) * 0.18;
    }
    for (const sig of this.signalRings) {
      const cyc = (this.time * 0.22 + sig.phase) % 1;
      sig.mesh.scale.setScalar(0.4 + cyc * sig.maxScale);
      (sig.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - cyc) * (1 - cyc) * 0.24;
    }
  }

  clear(): void {
    while (this.group.children.length > 0) this.group.remove(this.group.children[0]);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
    this.spinners.length = 0;
    this.pulsingMats.length = 0;
    this.steamRings.length = 0;
    this.signalRings.length = 0;
  }
}
