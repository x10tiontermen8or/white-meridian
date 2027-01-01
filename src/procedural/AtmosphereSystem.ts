import * as THREE from 'three';
import type { SectorTheme } from './SectorThemes';
import { TextureFactory } from './TextureFactory';
import { createVolumetricShaftMaterial } from '../shaders/SurfaceFXShaders';
import { batchStaticGroup } from './StaticBatcher';

/**
 * Builds surrounding miniature diorama horizon architecture, layered Himalayan ridges,
 * volumetric light shafts, and a 550-particle GPU THREE.Points bokeh weather field.
 */
export class AtmosphereSystem {
  public readonly group = new THREE.Group();
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  private points: THREE.Points | null = null;
  private positions: Float32Array | null = null;
  private speeds: Float32Array | null = null;
  private wispPoints: THREE.Points | null = null;
  private wispPositions: Float32Array | null = null;
  private wispCount = 12;
  private shaftMats: THREE.ShaderMaterial[] = [];
  private beaconMats: THREE.MeshBasicMaterial[] = [];
  private orbitingRings: THREE.Mesh[] = [];
  private particleCount = 520;
  private rising = false;
  private time = 0;

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  build(theme: SectorTheme, texFactory: TextureFactory, centerX: number, centerZ: number): void {
    this.clear();
    this.rising = theme.ambientParticleKind === 'steam' || theme.ambientParticleKind === 'ember';

    // 1. Surrounding atmospheric horizon / mountain ridge ring centered around ENTIRE sector midpoint!
    // Keeps front camera sightline (+Z south side) completely open so ZERO pillars ever occlude gameplay.
    const sectorMidZ = centerZ - 38;
    const isCameraCorridor = (ang: number) => {
      // Camera looks from (+X, +Z) toward (-X, -Z) -> keep south-east quadrant (+0.15..+2.05 rad) clear!
      const n = Math.atan2(Math.sin(ang), Math.cos(ang));
      return n > 0.12 && n < 2.25;
    };

    if (theme.index === 0 || theme.index === 2) {
      const ringRadius = 56;
      const peakCount = 24;
      const rockMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: theme.index === 0 ? 0x9ab3cb : 0x5c6d85,
          roughness: 0.9,
          metalness: 0.05,
          flatShading: true,
        })
      );
      const capMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: theme.index === 0 ? 0xf3f7fc : 0xdcb2a6,
          roughness: 0.86,
          flatShading: true,
        })
      );
      for (let i = 0; i < peakCount; i++) {
        const a = (i / peakCount) * Math.PI * 2;
        if (isCameraCorridor(a)) continue;
        const r = ringRadius + (i % 3) * 9;
        const h = 16 + (i % 4) * 5.5;
        const w = 10 + (i % 3) * 3.5;
        const px = centerX + Math.cos(a) * r;
        const pz = sectorMidZ + Math.sin(a) * r;

        const peak = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(w, h, 6)), rockMat);
        peak.position.set(px, -11 + h * 0.42, pz);
        peak.rotation.y = i * 0.7;
        this.group.add(peak);

        const cap = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(w * 0.48, h * 0.36, 6)), capMat);
        cap.position.set(px, -11 + h * 0.74, pz);
        cap.rotation.y = i * 0.7;
        this.group.add(cap);
      }

      const shelfMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: theme.index === 0 ? 0xc6d8e8 : 0x56687f,
          transparent: true,
          opacity: 0.56,
        })
      );
      const shelf = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(108, 108, 1.0, 28)), shelfMat);
      shelf.position.set(centerX, -10.5, sectorMidZ);
      this.group.add(shelf);
      // Secondary far misty valley silhouette tier for true alpine aerial perspective
      const farMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: theme.index === 0 ? 0xb7cde0 : 0x4b5b70,
          transparent: true,
          opacity: 0.65,
        })
      );
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        if (isCameraCorridor(a)) continue;
        const r = 74 + (i % 3) * 8;
        const h = 24 + (i % 4) * 7;
        const peak = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(16 + (i % 3) * 4, h, 5)), farMat);
        peak.position.set(centerX + Math.cos(a) * r, -13 + h * 0.45, sectorMidZ + Math.sin(a) * r);
        peak.rotation.y = i * 1.1;
        this.group.add(peak);
      }

      // Subtle drifting Himalayan aurora / high-altitude sky curtain (1 draw call!)
      const auroraMat = this.trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uTime: { value: 0 },
            uColA: { value: new THREE.Color(theme.index === 0 ? 0x7dd3fc : 0xfba88c) },
            uColB: { value: new THREE.Color(theme.index === 0 ? 0x5eead4 : 0xa78bfa) },
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            uniform float uTime;
            void main() {
              vUv = uv;
              vec3 pos = position;
              pos.z += sin(uv.x * 8.0 + uTime * 0.35) * 3.8;
              pos.y += cos(uv.x * 5.0 - uTime * 0.25) * 1.1;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            }
          `,
          fragmentShader: /* glsl */ `
            varying vec2 vUv;
            uniform float uTime;
            uniform vec3 uColA;
            uniform vec3 uColB;
            void main() {
              float hFade = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
              float vFade = smoothstep(0.0, 0.32, vUv.y) * pow(max(0.0001, 1.0 - vUv.y), 1.45);
              float wave = 0.55 + 0.45 * sin(vUv.x * 18.0 + uTime * 0.42);
              vec3 col = mix(uColA, uColB, vUv.x);
              float alpha = hFade * vFade * wave * 0.14;
              if (alpha < 0.005) discard;
              gl_FragColor = vec4(col, alpha);
            }
          `,
        })
      );
      this.shaftMats.push(auroraMat);
      const aurora = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(116, 18, 28, 1)), auroraMat);
      aurora.position.set(centerX, 17, sectorMidZ - 58);
      this.group.add(aurora);
    } else if (theme.index === 1) {
      // Grounded conservatory side-wing plinths & glasshouse cornice framing cleanly outside rooms
      const trussMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0x628076, roughness: 0.48, metalness: 0.38 })
      );
      const footMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0x455c55, roughness: 0.72 })
      );
      const eaveMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: 0xcffafe, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
      );
      for (const side of [-1, 1]) {
        // Grounded flush along the Conservatory planter terrace edge (no floating side beam!)
        const xPos = centerX + side * 14.9;
        const plinth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.15, 0.55, 66)), footMat);
        plinth.position.set(xPos, 0.25, centerZ - 34);
        this.group.add(plinth);
        const beam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.36, 0.3, 66)), trussMat);
        beam.position.set(xPos, 4.9, centerZ - 34);
        this.group.add(beam);
        const strip = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(1.6, 64)), eaveMat);
        strip.rotation.x = -Math.PI / 2;
        strip.rotation.y = side * 0.35;
        strip.position.set(xPos - side * 0.55, 5.12, centerZ - 34);
        this.group.add(strip);
        for (let i = 0; i < 5; i++) {
          const zPos = centerZ - i * 16 - 4;
          const post = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 4.9, 0.46)), trussMat);
          post.position.set(xPos, 2.45, zPos);
          const cap = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.84, 0.38, 0.84)), footMat);
          cap.position.set(xPos, 0.19, zPos);
          this.group.add(post, cap);
        }
      }
    } else if (theme.index === 3) {
      // Deep hexagonal basalt bore-shaft wall pillars kept strictly OUTSIDE camera corridor + rim-lit slate!
      const colMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x3b4861,
          roughness: 0.78,
          metalness: 0.18,
          flatShading: true,
        })
      );
      const stripMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        if (isCameraCorridor(a)) continue;
        const r = 46 + (i % 3) * 6;
        const h = 22 + (i % 4) * 6;
        const px = centerX + Math.cos(a) * r;
        const pz = sectorMidZ + Math.sin(a) * r;
        const col = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(3.8, 4.4, h, 6)), colMat);
        col.position.set(px, -11 + h * 0.22, pz);
        this.group.add(col);
        if (i % 3 === 0) {
          const lamp = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.4, 2.2, 0.4)), stripMat);
          lamp.position.set(px - Math.cos(a) * 3.8, 2.5, pz - Math.sin(a) * 3.8);
          this.group.add(lamp);
        }
      }
    } else {
      // Sector 5 Signal Vault: distant floating monolithic shards + submerged golden rings beneath the monolith!
      const shardMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0x453b4f, roughness: 0.48, metalness: 0.42, flatShading: true })
      );
      const ringMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.42 })
      );
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        if (isCameraCorridor(a)) continue;
        const r = 48 + (i % 3) * 6.5;
        const shard = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(2.6 + (i % 3) * 1.1, 0)), shardMat);
        shard.scale.set(0.65, 3.0, 0.65);
        shard.position.set(centerX + Math.cos(a) * r, -1 + (i % 4) * 2.2, sectorMidZ + Math.sin(a) * r);
        shard.rotation.set(0.15 * (i % 3), a, 0.1);
        this.group.add(shard);
      }
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const torus = new THREE.Mesh(
          this.trackGeo(new THREE.TorusGeometry(20 + rIdx * 6.5, 0.18, 8, 72)),
          ringMat
        );
        torus.position.set(centerX, -2.6 - rIdx * 0.8, centerZ - 64);
        torus.rotation.x = Math.PI * 0.5;
        this.group.add(torus);
        this.orbitingRings.push(torus);
      }
    }

    // 2. Volumetric Diagonal Sunrise / Floodlight Shafts cutting across diorama
    const shaftColor =
      theme.index === 0
        ? 0xfff3d8
        : theme.index === 1
          ? 0xdffef0
          : theme.index === 2
            ? 0xffcba4
            : theme.index === 3
              ? 0x6ea8e0
              : 0xf5b942;
    const shaftOpacity = theme.index >= 3 ? 0.085 : 0.048;
    const shaftGeo = this.trackGeo(new THREE.ConeGeometry(4.2, 22, 16, 1, true));
    for (let i = 0; i < 4; i++) {
      const mat = this.trackMat(createVolumetricShaftMaterial(shaftColor, shaftOpacity));
      this.shaftMats.push(mat);
      const cone = new THREE.Mesh(shaftGeo, mat);
      cone.position.set(centerX + (i % 2 === 0 ? -9 : 9), 7.5, centerZ - i * 19);
      cone.rotation.z = theme.index === 2 ? -0.45 : 0.35;
      cone.rotation.x = 0.18;
      this.group.add(cone);
    }

    // Giant bare black aviation corner masts retired for clean handcrafted diorama silhouette.

    // 4. Clean, crisp GPU THREE.Points bokeh weather field (balanced density so bullets always pop!)
    this.particleCount = theme.index === 0 ? 300 : theme.index >= 3 ? 190 : 160;
    const pos = new Float32Array(this.particleCount * 3);
    const spd = new Float32Array(this.particleCount);
    for (let i = 0; i < this.particleCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 44;
      pos[i * 3 + 1] = Math.random() * 14;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 38;
      spd[i] = 0.65 + Math.random() * 0.9;
    }
    const pGeo = this.trackGeo(new THREE.BufferGeometry());
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pMat = this.trackMat(
      new THREE.PointsMaterial({
        color: theme.ambientParticleColor,
        map: texFactory.createBokehParticleTexture(),
        size: theme.index === 0 ? 5.6 : 4.5,
        sizeAttenuation: false,
        transparent: true,
        opacity: theme.index === 0 ? 0.62 : 0.48,
        depthWrite: false,
        blending: theme.index >= 3 ? THREE.AdditiveBlending : THREE.NormalBlending,
      })
    );
    this.points = new THREE.Points(pGeo, pMat);
    this.positions = pos;
    this.speeds = spd;
    this.group.add(this.points);

    // 5. Low-altitude wind-driven ground mist/snow wisps skimming across diorama floor (1 draw call!)
    const wPos = new Float32Array(this.wispCount * 3);
    for (let i = 0; i < this.wispCount; i++) {
      wPos[i * 3] = (Math.random() - 0.5) * 34;
      wPos[i * 3 + 1] = 0.25 + Math.random() * 1.1;
      wPos[i * 3 + 2] = (Math.random() - 0.5) * 28;
    }
    const wGeo = this.trackGeo(new THREE.BufferGeometry());
    wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    const wColor =
      theme.index === 0 ? 0xf8fafc : theme.index === 1 ? 0xd1fae5 : theme.index === 2 ? 0xe2e8f0 : theme.index === 3 ? 0x94a3b8 : 0xfdba74;
    const wMat = this.trackMat(
      new THREE.PointsMaterial({
        color: wColor,
        map: texFactory.createBokehParticleTexture(),
        size: theme.index === 0 ? 15 : 12,
        sizeAttenuation: false,
        transparent: true,
        opacity: theme.index === 4 ? 0.09 : 0.12,
        depthWrite: false,
        blending: theme.index >= 4 ? THREE.AdditiveBlending : THREE.NormalBlending,
      })
    );
    this.wispPoints = new THREE.Points(wGeo, wMat);
    this.wispPositions = wPos;
    this.group.add(this.wispPoints);

    // Batch distant mountain peaks, snow caps, basalt columns, and monolithic shards into ~2–4 draw calls!
    const excludeObjects = new Set<THREE.Object3D>([...this.orbitingRings, this.points, this.wispPoints]);
    const excludeMaterials = new Set<THREE.Material>([...this.shaftMats, ...this.beaconMats]);
    batchStaticGroup(this.group, {
      excludeObjects,
      excludeMaterials,
      outGeos: this.geometries,
      outMats: this.materials,
    });
  }

  update(dt: number, realDt: number, focusX: number, focusZ: number): void {
    this.time += realDt;

    for (const mat of this.shaftMats) {
      mat.uniforms.uTime.value = this.time;
    }

    // Blinking aviation beacons
    const blink = Math.sin(this.time * 2.8) > 0.62 ? 1.8 : 0.25;
    for (const bm of this.beaconMats) {
      bm.color.setRGB(1.0 * blink, 0.22 * blink, 0.16 * blink);
    }

    // Orbiting Sector 5 broadcast rings
    for (let i = 0; i < this.orbitingRings.length; i++) {
      this.orbitingRings[i].rotation.z += realDt * (i === 0 ? 0.08 : -0.05);
    }

    // Update GPU bokeh weather points anchored around camera focus (endless seamless field!)
    if (this.points && this.positions && this.speeds) {
      const moveDt = dt + realDt * 0.08;
      this.points.position.set(focusX, 0, focusZ);
      const pos = this.positions;
      const spd = this.speeds;
      const gust = 1.0 + Math.pow(Math.max(0, Math.sin(this.time * 0.36)), 2) * (this.rising ? 0.85 : 2.1);
      for (let i = 0; i < this.particleCount; i++) {
        const idx = i * 3;
        pos[idx] += (Math.sin(this.time * 0.4 + i) * 0.6 - 0.55 * gust) * moveDt;
        pos[idx + 1] += (this.rising ? 2.1 : -2.6) * spd[i] * moveDt;
        pos[idx + 2] += 0.45 * gust * moveDt;

        if (pos[idx + 1] < 0) pos[idx + 1] = 14;
        if (pos[idx + 1] > 14) pos[idx + 1] = 0;
        if (pos[idx] < -22) pos[idx] += 44;
        if (pos[idx] > 22) pos[idx] -= 44;
        if (pos[idx + 2] < -19) pos[idx + 2] += 38;
        if (pos[idx + 2] > 19) pos[idx + 2] -= 38;
      }
      (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    if (this.wispPoints && this.wispPositions) {
      const wMove = dt + realDt * 0.06;
      this.wispPoints.position.set(focusX, 0, focusZ);
      const gust = 1.0 + Math.pow(Math.max(0, Math.sin(this.time * 0.36)), 2) * 1.4;
      for (let i = 0; i < this.wispCount; i++) {
        const idx = i * 3;
        this.wispPositions[idx] -= (1.55 + (i % 4) * 0.28) * gust * wMove;
        this.wispPositions[idx + 2] += Math.sin(this.time * 0.55 + i) * 0.35 * wMove;
        if (this.wispPositions[idx] < -17) this.wispPositions[idx] += 34;
        if (this.wispPositions[idx + 2] < -14) this.wispPositions[idx + 2] += 28;
        if (this.wispPositions[idx + 2] > 14) this.wispPositions[idx + 2] -= 28;
      }
      (this.wispPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  clear(): void {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.shaftMats.length = 0;
    this.beaconMats.length = 0;
    this.orbitingRings.length = 0;
    this.points = null;
    this.positions = null;
    this.speeds = null;
    this.wispPoints = null;
    this.wispPositions = null;
  }
}
