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
  private gliders: Array<{ mesh: THREE.Object3D; cx: number; cz: number; radius: number; y: number; speed: number; phase: number }> = [];
  private flags: Array<{ mesh: THREE.Object3D; phase: number }> = [];
  private satellites: Array<{ mesh: THREE.Object3D; cx: number; cz: number; radius: number; y: number; speed: number; phase: number }> = [];
  private motes: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; minY: number; height: number; speed: number; phase: number }> = [];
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
      // Soft corner helipad approach marker beacons framing Sector 1 boss pad
      const hBeacMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72 }));
      this.pulsingMats.push({ mat: hBeacMat, base: 0.65, phase: 0.2 });
      for (const [hx, hz] of [[-5.6, -6.8], [5.6, -6.8], [-5.6, 4.4], [5.6, 4.4]]) {
        const hb = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 8)), hBeacMat);
        hb.position.set(bossRoom.centerX + hx, 0.07, bossRoom.centerZ + hz);
        this.group.add(hb);
      }
      // Cardinal helipad compass ticks (N/E/S/W) around the painted H
      const tickMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xea6a34, transparent: true, opacity: 0.6, depthWrite: false }));
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        const tick = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(0.32, 1.3)), tickMat);
        tick.rotation.x = -Math.PI / 2;
        tick.rotation.z = -ang;
        tick.position.set(
          bossRoom.centerX + Math.sin(ang) * 6.45,
          0.034,
          bossRoom.centerZ - 1.2 + Math.cos(ang) * 6.45
        );
        this.group.add(tick);
      }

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

      // High-altitude gliding snowbird silhouettes circling lazily over Sector 1 ridge!
      const birdMat = this.tm(new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.72 }));
      const wingGeo = this.tg(new THREE.BoxGeometry(0.62, 0.04, 0.14));
      for (let i = 0; i < 4; i++) {
        const bird = new THREE.Group();
        const wl = new THREE.Mesh(wingGeo, birdMat);
        wl.position.x = -0.26;
        wl.rotation.z = 0.22;
        const wr = new THREE.Mesh(wingGeo, birdMat);
        wr.position.x = 0.26;
        wr.rotation.z = -0.22;
        bird.add(wl, wr);
        this.group.add(bird);
        this.gliders.push({
          mesh: bird,
          cx: r0.centerX,
          cz: r0.centerZ - 2.0,
          radius: 9.5 + i * 2.1,
          y: 6.2 + i * 0.7,
          speed: 0.28 + i * 0.04,
          phase: i * 1.57,
        });
      }
      // Fluttering safety-orange alpine trail flag pennants framing the courtyard approach!
      const fPoleMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }));
      const fClothMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xea6a34, side: THREE.DoubleSide }));
      for (const [fx, fz] of [[-11.2, -5.8], [11.2, -5.8], [-11.2, 5.2], [11.2, 5.2]]) {
        const grp = new THREE.Group();
        grp.position.set(r0.centerX + fx, 0, r0.centerZ + fz);
        const pole = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.04, 0.05, 1.9, 5)), fPoleMat);
        pole.position.y = 0.95;
        const flag = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(0.68, 0.34)), fClothMat);
        flag.position.set(0.34, 1.72, 0);
        grp.add(pole, flag);
        this.group.add(grp);
        this.flags.push({ mesh: flag, phase: fx * 0.35 + fz * 0.21 });
      }
      // Subtle warm blush-sunrise meridian arc hovering gently high behind the alpine ridge
      const sunArc = new THREE.Mesh(
        this.tg(new THREE.TorusGeometry(26, 0.14, 6, 48, Math.PI)),
        this.tm(new THREE.MeshBasicMaterial({ color: 0xfed7aa, transparent: true, opacity: 0.28, depthWrite: false }))
      );
      sunArc.position.set(r0.centerX, 2.5, r0.centerZ - 42);
      this.group.add(sunArc);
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
      // Rising bioluminescent conservatory pollen motes
      const moteGeo = this.tg(new THREE.SphereGeometry(0.08, 6, 6));
      const moteMat = this.tm(new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.65 }));
      for (let i = 0; i < 16; i++) {
        const mm = new THREE.Mesh(moteGeo, moteMat);
        const bx = bossRoom.centerX + ((i * 37) % 18) - 9;
        const bz = bossRoom.centerZ + ((i * 53) % 14) - 7;
        this.group.add(mm);
        this.motes.push({ mesh: mm, baseX: bx, baseZ: bz, minY: 0.6, height: 4.5, speed: 0.16 + (i % 4) * 0.05, phase: i * 0.37 });
      }
      // Subtle north-wall frosted conservatory skylight arch ribs & glass rim frame!
      const frameMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.25 }));
      const glassMat = this.tm(
        new THREE.MeshBasicMaterial({ color: 0xcffafe, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
      );
      const backZ = bossRoom.centerZ - bossRoom.depth * 0.5 - 0.55;
      const topBar = new THREE.Mesh(this.tg(new THREE.BoxGeometry(bossRoom.width * 0.72, 0.22, 0.22)), frameMat);
      topBar.position.set(bossRoom.centerX, 4.35, backZ);
      this.group.add(topBar);
      for (const frac of [-0.34, -0.17, 0, 0.17, 0.34]) {
        const rib = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.18, 4.4, 0.2)), frameMat);
        rib.position.set(bossRoom.centerX + bossRoom.width * frac, 2.2, backZ);
        this.group.add(rib);
      }
      const pane = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(bossRoom.width * 0.68, 2.0)), glassMat);
      pane.position.set(bossRoom.centerX, 3.3, backZ + 0.02);
      this.group.add(pane);
      // Grounded sage architectural cooling fins backing S02's conservatory glass wall
      const finMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x4b6a60, roughness: 0.68, flatShading: true }));
      const finCapMat = this.tm(new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.72 }));
      for (const fx of [-8.2, -3.8, 3.8, 8.2]) {
        const fin = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.95, 3.4, 1.9)), finMat);
        fin.position.set(bossRoom.centerX + fx, 1.6, backZ - 1.05);
        fin.rotation.x = 0.14;
        fin.castShadow = true;
        const fCap = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.68, 0.1, 0.22)), finCapMat);
        fCap.position.set(bossRoom.centerX + fx, 3.36, backZ - 0.85);
        this.group.add(fin, fCap);
      }
      // Etched botanical meridian floor ring & cardinal cross under Mimic-Host
      const mRingGeo = this.tg(new THREE.RingGeometry(4.6, 4.82, 48));
      mRingGeo.rotateX(-Math.PI / 2);
      const mLineMat = this.tm(
        new THREE.MeshBasicMaterial({ color: 0x059669, transparent: true, opacity: 0.24, depthWrite: false })
      );
      const mRing = new THREE.Mesh(mRingGeo, mLineMat);
      mRing.position.set(bossRoom.centerX, 0.032, bossRoom.centerZ);
      this.group.add(mRing);
      for (const rot of [0, Math.PI * 0.5]) {
        const bar = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(11.4, 0.14)), mLineMat);
        bar.rotation.x = -Math.PI / 2;
        bar.rotation.z = rot;
        bar.position.set(bossRoom.centerX, 0.031, bossRoom.centerZ);
        this.group.add(bar);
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
      // Rotating amber gantry beacons at north arena corners
      const beaconMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.78 }));
      this.pulsingMats.push({ mat: beaconMat, base: 0.6, phase: 0.9 });
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(
          this.tg(new THREE.CylinderGeometry(0.12, 0.16, 2.8, 6)),
          this.tm(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }))
        );
        post.position.set(bossRoom.centerX + side * (bossRoom.width * 0.5 - 0.6), 1.4, bossRoom.centerZ - bossRoom.depth * 0.45);
        const lamp = new THREE.Mesh(this.tg(new THREE.SphereGeometry(0.24, 8, 8)), beaconMat);
        lamp.position.set(post.position.x, 3.0, post.position.z);
        this.group.add(post, lamp);
      }
      // Grounded north-wall radar mast + rotating dish bar over the Silo Ring!
      const mastMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62, metalness: 0.45 }));
      const siloMast = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.18, 0.34, 3.8, 8)), mastMat);
      siloMast.position.set(bossRoom.centerX, 1.9, bossRoom.centerZ - bossRoom.depth * 0.5 - 1.2);
      siloMast.castShadow = true;
      const siloCollar = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 8)), mastMat);
      siloCollar.position.set(bossRoom.centerX, 3.68, bossRoom.centerZ - bossRoom.depth * 0.5 - 1.2);
      const siloDish = new THREE.Group();
      siloDish.position.set(bossRoom.centerX, 3.88, bossRoom.centerZ - bossRoom.depth * 0.5 - 1.2);
      const sBar = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(2.6, 0.22, 0.22)),
        this.tm(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, metalness: 0.5 }))
      );
      const sTip = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.28, 0.65, 0.12)), beaconMat);
      sTip.position.set(1.28, 0.18, 0);
      siloDish.add(sBar, sTip);
      this.group.add(siloMast, siloCollar, siloDish);
      this.spinners.push({ obj: siloDish, speed: 0.95, axis: 'y' });
      // Concrete retaining dam buttresses backing the Silo Ring north flank!
      const damMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, flatShading: true }));
      for (const bx of [-9.0, -4.5, 4.5, 9.0]) {
        const buttress = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.1, 4.2, 3.2)), damMat);
        buttress.position.set(bossRoom.centerX + bx, 1.4, bossRoom.centerZ - bossRoom.depth * 0.5 - 2.3);
        buttress.rotation.x = 0.22;
        buttress.castShadow = true;
        this.group.add(buttress);
      }
      // Rotating translucent dusk searchlight cone sweeping gently across the concrete silo deck!
      const sweepPivot = new THREE.Group();
      sweepPivot.position.set(bossRoom.centerX, 0.04, bossRoom.centerZ);
      const sweepGeo = this.tg(new THREE.CircleGeometry(10.5, 24, -0.22, 0.44));
      sweepGeo.rotateX(-Math.PI / 2);
      const sweepMat = this.tm(
        new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.09, depthWrite: false })
      );
      const sweepCone = new THREE.Mesh(sweepGeo, sweepMat);
      sweepPivot.add(sweepCone);
      const targetRingGeo = this.tg(new THREE.RingGeometry(5.6, 5.82, 48));
      targetRingGeo.rotateX(-Math.PI / 2);
      const targetRing = new THREE.Mesh(
        targetRingGeo,
        this.tm(new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.22, depthWrite: false }))
      );
      targetRing.position.set(bossRoom.centerX, 0.033, bossRoom.centerZ);
      this.group.add(sweepPivot, targetRing);
      this.spinners.push({ obj: sweepPivot, speed: 0.42, axis: 'y' });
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
      // Slowly orbiting translucent cryo-prism satellites outside the pit rim
      const prismGeo = this.tg(new THREE.OctahedronGeometry(0.32, 0));
      const prismMat = this.tm(new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 }));
      for (let i = 0; i < 4; i++) {
        const pm = new THREE.Mesh(prismGeo, prismMat);
        this.group.add(pm);
        this.satellites.push({
          mesh: pm,
          cx: bossRoom.centerX,
          cz: bossRoom.centerZ,
          radius: (bossRoom.radius ?? 12.5) + 2.2,
          y: 2.1 + (i % 2) * 0.9,
          speed: 0.32,
          phase: (i / 4) * Math.PI * 2,
        });
      }
      // Etched circular geothermal warning rings & radial bore-shaft spokes on S04 floor
      const boreMat = this.tm(
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.24, depthWrite: false })
      );
      for (const [rIn, rOut] of [[4.2, 4.38], [7.6, 7.78]]) {
        const brGeo = this.tg(new THREE.RingGeometry(rIn, rOut, 48));
        brGeo.rotateX(-Math.PI / 2);
        const brMesh = new THREE.Mesh(brGeo, boreMat);
        brMesh.position.set(bossRoom.centerX, 0.035, bossRoom.centerZ);
        this.group.add(brMesh);
      }
      for (let i = 0; i < 4; i++) {
        const sp = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(15.6, 0.14)), boreMat);
        sp.rotation.x = -Math.PI / 2;
        sp.rotation.z = (i * Math.PI) / 4;
        sp.position.set(bossRoom.centerX, 0.033, bossRoom.centerZ);
        this.group.add(sp);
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
        // Glowing golden energy conduit beam linking each corner pylon cleanly up to the Broadcast ring!
        const conduitGeo = this.tg(new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(bossRoom.centerX + px, 4.85, bossRoom.centerZ + pz),
          new THREE.Vector3(bossRoom.centerX, 2.4, bossRoom.centerZ),
        ]));
        const conduitMat = this.tm(
          new THREE.LineBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.32 })
        );
        this.group.add(new THREE.Line(conduitGeo, conduitMat));
      }
      // Ascending molten gold embers spiraling up around the obsidian vault monolith!
      const embGeo = this.tg(new THREE.OctahedronGeometry(0.09, 0));
      const embMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.78 }));
      for (let i = 0; i < 18; i++) {
        const em = new THREE.Mesh(embGeo, embMat);
        const ang = (i / 18) * Math.PI * 2;
        const rad = 11.2 + (i % 3) * 1.4;
        this.group.add(em);
        this.motes.push({
          mesh: em,
          baseX: bossRoom.centerX + Math.cos(ang) * rad,
          baseZ: bossRoom.centerZ + Math.sin(ang) * rad,
          minY: 0.3,
          height: 6.2,
          speed: 0.22 + (i % 5) * 0.04,
          phase: i * 0.29,
        });
      }
      // Orbiting obsidian monolith diamond satellites around Sector 5 Signal Vault!
      const satGeo = this.tg(new THREE.OctahedronGeometry(0.46, 0));
      const satMat = this.tm(
        new THREE.MeshStandardMaterial({ color: 0x1e1b2e, emissive: 0xf43f5e, emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.7 })
      );
      for (let i = 0; i < 4; i++) {
        const sm = new THREE.Mesh(satGeo, satMat);
        this.group.add(sm);
        this.satellites.push({
          mesh: sm,
          cx: bossRoom.centerX,
          cz: bossRoom.centerZ,
          radius: 14.5,
          y: 3.1 + (i % 2) * 1.1,
          speed: -0.26,
          phase: (i / 4) * Math.PI * 2,
        });
      }
      // Etched golden obsidian vault sigil rings & meridian rays on the floor
      const sigMat = this.tm(
        new THREE.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.28, depthWrite: false })
      );
      for (const [rIn, rOut] of [[4.2, 4.38], [8.1, 8.28]]) {
        const srGeo = this.tg(new THREE.RingGeometry(rIn, rOut, 48));
        srGeo.rotateX(-Math.PI / 2);
        const sr = new THREE.Mesh(srGeo, sigMat);
        sr.position.set(bossRoom.centerX, 0.038, bossRoom.centerZ);
        this.group.add(sr);
      }
      for (let i = 0; i < 4; i++) {
        const ray = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(16.6, 0.12)), sigMat);
        ray.rotation.x = -Math.PI / 2;
        ray.rotation.z = (i * Math.PI) / 4;
        ray.position.set(bossRoom.centerX, 0.036, bossRoom.centerZ);
        this.group.add(ray);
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
    for (const g of this.gliders) {
      const ang = this.time * g.speed + g.phase;
      g.mesh.position.set(
        g.cx + Math.cos(ang) * g.radius,
        g.y + Math.sin(this.time * 1.4 + g.phase) * 0.35,
        g.cz + Math.sin(ang) * g.radius * 0.72
      );
      g.mesh.rotation.y = -ang;
    }
    for (const f of this.flags) {
      f.mesh.rotation.y = Math.sin(this.time * 5.2 + f.phase) * 0.28;
    }
    for (const sat of this.satellites) {
      const ang = this.time * sat.speed + sat.phase;
      sat.mesh.position.set(sat.cx + Math.cos(ang) * sat.radius, sat.y + Math.sin(this.time * 2.0 + sat.phase) * 0.35, sat.cz + Math.sin(ang) * sat.radius);
      sat.mesh.rotation.y += realDt * 1.4;
      sat.mesh.rotation.x += realDt * 0.7;
    }
    for (const m of this.motes) {
      const cyc = (this.time * m.speed + m.phase) % 1;
      m.mesh.position.set(
        m.baseX + Math.sin(this.time * 1.5 + m.phase) * 0.45,
        m.minY + cyc * m.height,
        m.baseZ + Math.cos(this.time * 1.2 + m.phase) * 0.45
      );
      const s = Math.sin(cyc * Math.PI);
      m.mesh.scale.setScalar(Math.max(0.05, s * 1.15));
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
    this.gliders.length = 0;
    this.flags.length = 0;
    this.satellites.length = 0;
    this.motes.length = 0;
  }
}
