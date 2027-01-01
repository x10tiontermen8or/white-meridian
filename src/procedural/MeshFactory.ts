import * as THREE from 'three';
import type {
  BarrelDef,
  BossId,
  DoorDef,
  EnemyArchetype,
  ObstacleBox,
  PropDef,
  RoomDef,
  ThermalVentDef,
} from '../core/types';
import type { SectorTheme } from './SectorThemes';
import { TextureFactory } from './TextureFactory';
import { batchStaticGroup } from './StaticBatcher';
import { createResonanceShieldMaterial } from '../shaders/ResonanceShieldShader';
import {
  createDiegeticPlayerRingMaterial,
  createLaserTelegraphMaterial,
  createMoltenMagmaMaterial,
  createReviveArcMaterial,
  createThermalVentCoreMaterial,
} from '../shaders/SurfaceFXShaders';
import {
  createBeaconPillarMaterial,
  createKineticSlashMaterial,
  createWindDriftMaterial,
} from '../shaders/CinemaShaders';
import {
  createReflectiveSurfaceMaterial,
  createSkylightCausticMaterial,
  createVisionConeMaterial,
} from '../shaders/ReflectionAndFxShaders';
import { createGroundWashMaterial } from '../shaders/GroundWashShader';
import { buildVariantVaneExtras, VerletScarf } from './CharacterRigEnhancer';
import type { SuitSkinDef } from '../gameplay/CharacterLore';
import type { VaneVariantId } from '../core/types';

function createRoundedRectShape(w: number, d: number, r: number): THREE.Shape {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const rad = Math.min(r, hw * 0.45, hd * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + rad, -hd);
  s.lineTo(hw - rad, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + rad);
  s.lineTo(hw, hd - rad);
  s.quadraticCurveTo(hw, hd, hw - rad, hd);
  s.lineTo(-hw + rad, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - rad);
  s.lineTo(-hw, -hd + rad);
  s.quadraticCurveTo(-hw, -hd, -hw + rad, -hd);
  return s;
}

export function makeChamferedBoxGeometry(
  w: number,
  h: number,
  d: number,
  bevel = 0.08,
  cornerRadius = 0.12
): THREE.ExtrudeGeometry {
  const b = Math.min(bevel, h * 0.25, Math.min(w, d) * 0.18);
  const innerW = Math.max(0.05, w - b * 2);
  const innerD = Math.max(0.05, d - b * 2);
  const shape = createRoundedRectShape(innerW, innerD, cornerRadius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, h - b * 2),
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: b,
    bevelThickness: b,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, b, 0);
  geo.computeVertexNormals();
  return geo;
}

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  bootL: THREE.Mesh;
  bootR: THREE.Mesh;
  armL: THREE.Group;
  armR: THREE.Group;
  antenna: THREE.Object3D;
  visorMat: THREE.MeshBasicMaterial;
  phaseCoreMat?: THREE.MeshBasicMaterial;
  baseVisorColor: number;
  headlampMesh: THREE.Mesh;
  headlampMat: THREE.ShaderMaterial;
  scarf: VerletScarf;
  vanePivot: THREE.Group;
  vaneBladeMat: THREE.MeshStandardMaterial;
  vaneBevelMat: THREE.MeshStandardMaterial;
  shieldArcMesh: THREE.Mesh;
  shieldShaderMat: THREE.ShaderMaterial;
  slashMesh: THREE.Mesh;
  slashMat: THREE.ShaderMaterial;
  groundRingMat: THREE.ShaderMaterial;
  dashPips: THREE.Mesh[];
  reviveRing: THREE.Mesh;
  reviveRingMat: THREE.ShaderMaterial;
  coatMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
}

export interface BotRig {
  root: THREE.Group;
  cube: THREE.Group;
  thrusterRing?: THREE.Mesh;
  lensMat: THREE.MeshBasicMaterial;
  pingRing: THREE.Mesh;
  pingMat: THREE.MeshBasicMaterial;
}

export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  telegraphLine: THREE.Mesh;
  telegraphMat: THREE.ShaderMaterial;
  chargeBulb: THREE.Mesh;
  chargeMat: THREE.MeshBasicMaterial;
  parryRing: THREE.Mesh;
  parryRingMat: THREE.MeshBasicMaterial;
  visionCone: THREE.Mesh;
  visionMat: THREE.ShaderMaterial;
  shieldMesh?: THREE.Mesh;
  eliteRing?: THREE.Mesh;
  paintReticle: THREE.Mesh;
  primaryMat: THREE.MeshStandardMaterial;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
}

export interface BossRig {
  root: THREE.Group;
  body: THREE.Group;
  turret?: THREE.Group;
  walkerLegs?: THREE.Mesh[];
  dish?: THREE.Mesh;
  bioSpines?: THREE.Mesh[];
  crown?: THREE.Mesh;
  halo?: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  primaryMat: THREE.MeshStandardMaterial;
  telegraphCone: THREE.Mesh;
  telegraphMat: THREE.ShaderMaterial;
  partnerGroup?: THREE.Group;
  partnerLine?: THREE.Mesh;
  partnerLineMat?: THREE.ShaderMaterial;
  partnerMat?: THREE.MeshStandardMaterial;
}

export class MeshFactory {
  private texFactory: TextureFactory;
  private shadowTex: THREE.CanvasTexture;
  private wallAoTex: THREE.CanvasTexture;
  private lampGlowTex: THREE.CanvasTexture;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(texFactory: TextureFactory) {
    this.texFactory = texFactory;
    this.shadowTex = texFactory.createSoftShadowTexture();
    this.wallAoTex = texFactory.createWallBaseAoTexture();
    this.lampGlowTex = texFactory.createWarmGlowPoolTexture();
  }

  private g<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private m<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  dispose(): void {
    for (const geo of this.geometries) geo.dispose();
    for (const mat of this.materials) mat.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }

  createContactShadow(radius: number, opacity = 0.48): THREE.Mesh {
    const geo = this.g(new THREE.PlaneGeometry(radius * 2.85, radius * 2.85));
    geo.rotateX(-Math.PI / 2);
    const mat = this.m(
      new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        opacity,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.025;
    return mesh;
  }

  buildRoomMesh(room: RoomDef, theme: SectorTheme): {
    group: THREE.Group;
    obstacleMeshes: Map<string, THREE.Object3D>;
    ventMeshes: Map<string, { glow: THREE.Mesh; mat: THREE.ShaderMaterial; fill: THREE.Mesh }>;
    barrelMeshes: Map<string, THREE.Group>;
    radarDishes: THREE.Object3D[];
    shaderMaterials: THREE.ShaderMaterial[];
  } {
    const group = new THREE.Group();
    const obstacleMeshes = new Map<string, THREE.Object3D>();
    const ventMeshes = new Map<
      string,
      { glow: THREE.Mesh; mat: THREE.ShaderMaterial; fill: THREE.Mesh }
    >();
    const barrelMeshes = new Map<string, THREE.Group>();
    const radarDishes: THREE.Object3D[] = [];
    const shaderMaterials: THREE.ShaderMaterial[] = [];

    const floorMaps = this.texFactory.createPbrFloorMaps(
      theme,
      Math.max(2, Math.round(room.width / 5.5)),
      Math.max(2, Math.round(room.depth / 5.5))
    );
    const floorMat = this.m(
      new THREE.MeshStandardMaterial({
        map: floorMaps.map,
        normalMap: floorMaps.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: floorMaps.roughnessMap,
        roughness: theme.floorKind === 'tile' ? 0.52 : theme.floorKind === 'obsidian' ? 0.42 : 0.86,
        metalness: theme.floorKind === 'obsidian' ? 0.35 : theme.floorKind === 'cavern' ? 0.22 : 0.06,
      })
    );
    const wallMaps = this.texFactory.createWallPbrMaps(theme);
    const plinthMat = this.m(
      new THREE.MeshStandardMaterial({
        color: theme.plinthColor,
        normalMap: wallMaps.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: wallMaps.roughnessMap,
        roughness: 0.9,
        metalness: 0.1,
      })
    );
    const wallMat = this.m(
      new THREE.MeshStandardMaterial({
        map: wallMaps.map,
        normalMap: wallMaps.normalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: wallMaps.roughnessMap,
        roughness: theme.index >= 4 ? 0.52 : 0.84,
        metalness: theme.index >= 4 ? 0.28 : 0.08,
      })
    );
    const wallCapMat = this.m(
      new THREE.MeshStandardMaterial({ color: theme.wallCapColor, roughness: 0.82, metalness: 0.04 })
    );

    if (room.shape === 'circle' && room.radius) {
      // 3-tier stratified basalt Geothermal Bore-Shaft cutaway pit floating over glowing fissure!
      const coreR = room.radius - 2.2;
      const floorGeo = this.g(new THREE.CylinderGeometry(coreR, coreR * 0.96, 1.15, 36));
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.set(room.centerX, -0.58, room.centerZ);
      floorMesh.receiveShadow = true;
      group.add(floorMesh);

      // Mid stratified basalt collar + deep dark shaft tier
      const midShaftMat = this.m(new THREE.MeshStandardMaterial({ color: 0x2a3346, roughness: 0.9, flatShading: true }));
      const deepShaftMat = this.m(new THREE.MeshStandardMaterial({ color: 0x161c29, roughness: 0.95 }));
      const midShaft = new THREE.Mesh(this.g(new THREE.CylinderGeometry(coreR + 0.55, coreR - 0.15, 1.4, 24)), midShaftMat);
      midShaft.position.set(room.centerX, -1.85, room.centerZ);
      const deepShaft = new THREE.Mesh(this.g(new THREE.CylinderGeometry(coreR - 0.2, coreR - 1.4, 2.2, 18)), deepShaftMat);
      deepShaft.position.set(room.centerX, -3.6, room.centerZ);
      group.add(midShaft, deepShaft);

      // 4 cantilevered steel catwalk support trusses anchoring the circular pit visually!
      const trussMat = this.m(new THREE.MeshStandardMaterial({ color: 0x384359, roughness: 0.58, metalness: 0.52 }));
      const trussGeo = this.g(makeChamferedBoxGeometry(5.8, 0.58, 1.85, 0.04, 0.08));
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        const tr = new THREE.Mesh(trussGeo, trussMat);
        tr.position.set(
          room.centerX + Math.cos(ang) * (coreR + 2.4),
          -1.15,
          room.centerZ + Math.sin(ang) * (coreR + 2.4)
        );
        tr.rotation.y = -ang;
        tr.receiveShadow = true;
        group.add(tr);
      }

      const washGeo = this.g(new THREE.CircleGeometry(coreR - 0.1, 32));
      washGeo.rotateX(-Math.PI / 2);
      const washMat = this.m(createGroundWashMaterial(theme.index));
      const wash = new THREE.Mesh(washGeo, washMat);
      wash.position.set(room.centerX, 0.028, room.centerZ);
      group.add(wash);
      shaderMaterials.push(washMat);

      const trimGeo = this.g(new THREE.TorusGeometry(coreR + 0.1, 0.24, 8, 48));
      trimGeo.rotateX(Math.PI / 2);
      const trimMat = this.m(
        new THREE.MeshStandardMaterial({
          color: theme.coverAccent,
          roughness: 0.52,
          metalness: 0.35,
        })
      );
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.set(room.centerX, 0.04, room.centerZ);
      group.add(trim);

      // Deep bore-shaft glowing abyss ring beneath the pit
      const abyssGeo = this.g(new THREE.CylinderGeometry(room.radius + 5.5, room.radius + 2.5, 0.6, 36));
      const abyssMat = this.m(
        new THREE.MeshBasicMaterial({
          color: theme.subVoidGlow ?? 0x1a2847,
          transparent: true,
          opacity: 0.78,
        })
      );
      const abyss = new THREE.Mesh(abyssGeo, abyssMat);
      abyss.position.set(room.centerX, -5.8, room.centerZ);
      group.add(abyss);
      const fissureRing = new THREE.Mesh(
        this.g(new THREE.TorusGeometry(coreR + 1.8, 0.28, 6, 36)),
        this.m(new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.42 }))
      );
      fissureRing.rotation.x = Math.PI / 2;
      fissureRing.position.set(room.centerX, -4.6, room.centerZ);
      group.add(fissureRing);
    } else {
      // Thick stratified cutaway alpine ridge slice underneath yard (NO floating void box!)
      const midStrataMat = this.m(
        new THREE.MeshStandardMaterial({
          color: theme.index === 0 ? 0x556476 : theme.plinthColor,
          roughness: 0.9,
          flatShading: true,
        })
      );
      const deepRockMat = this.m(
        new THREE.MeshStandardMaterial({
          color: theme.index === 0 ? 0x374354 : 0x262e3c,
          roughness: 0.94,
          flatShading: true,
        })
      );
      const slabGeo = this.g(makeChamferedBoxGeometry(room.width + 2.8, 1.35, room.depth + 2.8, 0.14, 0.35));
      const slab = new THREE.Mesh(slabGeo, plinthMat);
      slab.position.set(room.centerX, -1.36, room.centerZ);
      slab.receiveShadow = true;
      group.add(slab);

      const midGeo = this.g(makeChamferedBoxGeometry(room.width + 1.8, 1.5, room.depth + 1.8, 0.16, 0.5));
      const mid = new THREE.Mesh(midGeo, midStrataMat);
      mid.position.set(room.centerX, -2.7, room.centerZ);
      group.add(mid);

      const deepGeo = this.g(makeChamferedBoxGeometry(room.width + 0.2, 2.2, room.depth + 0.2, 0.2, 0.7));
      const deep = new THREE.Mesh(deepGeo, deepRockMat);
      deep.position.set(room.centerX, -4.6, room.centerZ);
      group.add(deep);

      // Overhanging snow-cap lip & stepped terraced snowbanks framing Sector 1 exterior!
      if (theme.index === 0) {
        const snowLipMat = this.m(new THREE.MeshStandardMaterial({ color: 0xeaf2f9, roughness: 0.88 }));
        const graniteBandMat = this.m(
          new THREE.MeshStandardMaterial({ color: 0x768494, roughness: 0.86, flatShading: true })
        );
        const icicleMat = this.m(
          new THREE.MeshBasicMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.82 })
        );
        const lipGeo = this.g(makeChamferedBoxGeometry(room.width + 3.25, 0.34, room.depth + 3.25, 0.1, 0.42));
        const lip = new THREE.Mesh(lipGeo, snowLipMat);
        lip.position.set(room.centerX, -0.32, room.centerZ);
        lip.receiveShadow = true;
        group.add(lip);

        // Chiseled granite strata band + angular cliff facets along south/east ridge cutaway!
        const band = new THREE.Mesh(
          this.g(makeChamferedBoxGeometry(room.width + 2.3, 0.38, room.depth + 2.3, 0.08, 0.28)),
          graniteBandMat
        );
        band.position.set(room.centerX, -2.02, room.centerZ);
        group.add(band);

        const facetGeo = this.g(new THREE.DodecahedronGeometry(0.95, 0));
        facetGeo.scale(1.45, 0.68, 0.72);
        for (const frac of [-0.36, -0.1, 0.22, 0.42]) {
          const rf = new THREE.Mesh(facetGeo, graniteBandMat);
          rf.position.set(room.centerX + room.width * frac, -2.95, room.centerZ + room.depth * 0.5 + 0.92);
          rf.rotation.set(0.18, frac * 1.4, (frac > 0 ? 1 : -1) * 0.14);
          group.add(rf);
        }
        const icGeo = this.g(new THREE.ConeGeometry(0.08, 0.44, 5));
        icGeo.rotateX(Math.PI);
        for (let ix = -4; ix <= 4; ix += 2) {
          const ic = new THREE.Mesh(icGeo, icicleMat);
          ic.position.set(
            room.centerX + ix * (room.width * 0.095),
            -0.62,
            room.centerZ + room.depth * 0.5 + 1.56
          );
          group.add(ic);
        }

        // Stepped snowy exterior terraces anchoring side walls into the ridge
        for (const side of [-1, 1]) {
          const bankGeo = this.g(makeChamferedBoxGeometry(5.6, 0.9, room.depth * 0.78, 0.18, 0.9));
          const bank = new THREE.Mesh(bankGeo, snowLipMat);
          bank.position.set(
            room.centerX + side * (room.width * 0.5 + 3.4),
            -0.88,
            room.centerZ + (side > 0 ? 1.2 : -1.0)
          );
          bank.receiveShadow = true;
          group.add(bank);
        }
        // Corner snowdrift mounds tucked naturally inside courtyard corners!
        const driftGeo = this.g(new THREE.SphereGeometry(1.6, 10, 7));
        driftGeo.scale(1.2, 0.36, 1.1);
        for (const [cx, cz] of [
          [-room.width * 0.5 + 1.0, -room.depth * 0.5 + 1.0],
          [room.width * 0.5 - 1.0, -room.depth * 0.5 + 1.0],
          [-room.width * 0.5 + 1.1, room.depth * 0.5 - 1.0],
        ]) {
          const dm = new THREE.Mesh(driftGeo, snowLipMat);
          dm.position.set(room.centerX + cx, 0.02, room.centerZ + cz);
          dm.receiveShadow = true;
          group.add(dm);
        }
      } else if (theme.index === 1) {
        // Sector 2 Conservatory parity: sage limestone lip, stepped exterior planter terraces & corner moss beds!
        const lipMat = this.m(new THREE.MeshStandardMaterial({ color: 0xe6e3d8, roughness: 0.8 }));
        const mossMat = this.m(new THREE.MeshStandardMaterial({ color: 0x4b8770, roughness: 0.88, flatShading: true }));
        const lip = new THREE.Mesh(this.g(makeChamferedBoxGeometry(room.width + 3.15, 0.3, room.depth + 3.15, 0.08, 0.36)), lipMat);
        lip.position.set(room.centerX, -0.3, room.centerZ);
        lip.receiveShadow = true;
        group.add(lip);
        for (const side of [-1, 1]) {
          const terrace = new THREE.Mesh(this.g(makeChamferedBoxGeometry(4.4, 0.72, room.depth * 0.74, 0.12, 0.45)), lipMat);
          terrace.position.set(room.centerX + side * (room.width * 0.5 + 2.8), -0.78, room.centerZ);
          terrace.receiveShadow = true;
          const bed = new THREE.Mesh(this.g(makeChamferedBoxGeometry(3.4, 0.22, room.depth * 0.62, 0.05, 0.25)), mossMat);
          bed.position.set(room.centerX + side * (room.width * 0.5 + 2.8), -0.1, room.centerZ);
          bed.receiveShadow = true;
          group.add(terrace, bed);
        }
        const cornerMossGeo = this.g(new THREE.SphereGeometry(1.15, 9, 6));
        cornerMossGeo.scale(1.15, 0.28, 1.05);
        for (const [cx, cz] of [
          [-room.width * 0.5 + 0.95, -room.depth * 0.5 + 0.95],
          [room.width * 0.5 - 0.95, -room.depth * 0.5 + 0.95],
        ]) {
          const cm = new THREE.Mesh(cornerMossGeo, mossMat);
          cm.position.set(room.centerX + cx, 0.02, room.centerZ + cz);
          cm.receiveShadow = true;
          group.add(cm);
        }
      } else if (theme.index === 2) {
        // Sector 3 Listening Silo Ring parity: weathered dam apron lip & slanted concrete spillway chutes!
        const apronMat = this.m(new THREE.MeshStandardMaterial({ color: 0x627082, roughness: 0.88 }));
        const chuteMat = this.m(new THREE.MeshStandardMaterial({ color: 0x455263, roughness: 0.82, flatShading: true }));
        const lip = new THREE.Mesh(this.g(makeChamferedBoxGeometry(room.width + 3.25, 0.34, room.depth + 3.25, 0.08, 0.25)), apronMat);
        lip.position.set(room.centerX, -0.34, room.centerZ);
        lip.receiveShadow = true;
        group.add(lip);
        for (const side of [-1, 1]) {
          for (const zFrac of [-0.28, 0.28]) {
            const chute = new THREE.Mesh(this.g(makeChamferedBoxGeometry(2.6, 2.4, 3.2, 0.06, 0.1)), chuteMat);
            chute.position.set(room.centerX + side * (room.width * 0.5 + 2.05), -1.65, room.centerZ + room.depth * zFrac);
            chute.rotation.z = side * -0.42;
            chute.receiveShadow = true;
            group.add(chute);
          }
        }
        // Subtle north-wall floodlight gantry bar with muted coral warning marker
        const gantry = new THREE.Mesh(this.g(new THREE.BoxGeometry(room.width * 0.42, 0.16, 0.2)), chuteMat);
        gantry.position.set(room.centerX, 2.55, room.centerZ - room.depth * 0.5 - 0.5);
        const gLight = new THREE.Mesh(
          this.g(new THREE.BoxGeometry(1.1, 0.1, 0.14)),
          this.m(new THREE.MeshBasicMaterial({ color: 0xffb347 }))
        );
        gLight.position.set(room.centerX, 2.46, room.centerZ - room.depth * 0.5 - 0.38);
        group.add(gantry, gLight);
        // Engineered recessed spillway drainage louvers & amber warning tabs along south dam apron!
        const portMat = this.m(new THREE.MeshStandardMaterial({ color: 0x222c38, roughness: 0.9 }));
        const tabMat = this.m(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
        for (const px of [-0.3, 0, 0.3]) {
          const port = new THREE.Mesh(this.g(new THREE.BoxGeometry(2.4, 0.72, 0.28)), portMat);
          port.position.set(room.centerX + room.width * px, -1.65, room.centerZ + room.depth * 0.5 + 1.38);
          const tab = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.42, 0.14, 0.12)), tabMat);
          tab.position.set(room.centerX + room.width * px, -0.82, room.centerZ + room.depth * 0.5 + 1.54);
          group.add(port, tab);
        }
      } else if (theme.index === 4) {
        // Sector 5 Signal Vault parity: beveled obsidian apron, 4 floating anchor piers & molten fissure seams!
        const obsMat = this.m(new THREE.MeshStandardMaterial({ color: 0x2b2434, roughness: 0.48, metalness: 0.45 }));
        const fissureMat = this.m(new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72 }));
        const lip = new THREE.Mesh(this.g(makeChamferedBoxGeometry(room.width + 3.2, 0.36, room.depth + 3.2, 0.08, 0.18)), obsMat);
        lip.position.set(room.centerX, -0.36, room.centerZ);
        lip.receiveShadow = true;
        group.add(lip);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const pier = new THREE.Mesh(this.g(makeChamferedBoxGeometry(2.1, 5.2, 2.1, 0.08, 0.16)), obsMat);
          pier.position.set(room.centerX + sx * (room.width * 0.5 + 2.4), -3.2, room.centerZ + sz * (room.depth * 0.5 + 2.4));
          group.add(pier);
          const seam = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.14, 3.6, 2.18)), fissureMat);
          seam.position.set(room.centerX + sx * (room.width * 0.5 + 2.4), -2.4, room.centerZ + sz * (room.depth * 0.5 + 2.4));
          group.add(seam);
        }
        const rimGlow = new THREE.Mesh(this.g(new THREE.BoxGeometry(room.width + 0.9, 0.12, room.depth + 0.9)), fissureMat);
        rimGlow.position.set(room.centerX, -2.05, room.centerZ);
        group.add(rimGlow);
      }

      const floorGeo = this.g(new THREE.BoxGeometry(room.width + 0.6, 0.12, room.depth + 0.6));
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.position.set(room.centerX, -0.06, room.centerZ);
      floor.receiveShadow = true;
      group.add(floor);

      // Storytelling courtyard decal overlay (tire ruts, shoveled paths, oil stain & wall-base AO!)
      const storyMat = this.m(
        new THREE.MeshBasicMaterial({
          map: this.texFactory.createCourtyardStoryTexture(theme.index),
          transparent: true,
          depthWrite: false,
        })
      );
      const storyGeo = this.g(new THREE.PlaneGeometry(room.width - 0.1, room.depth - 0.1));
      storyGeo.rotateX(-Math.PI / 2);
      const story = new THREE.Mesh(storyGeo, storyMat);
      story.position.set(room.centerX, 0.026, room.centerZ);
      group.add(story);

      const washGeo = this.g(new THREE.PlaneGeometry(room.width - 0.2, room.depth - 0.2));
      washGeo.rotateX(-Math.PI / 2);
      const washMat = this.m(createGroundWashMaterial(theme.index));
      const wash = new THREE.Mesh(washGeo, washMat);
      wash.position.set(room.centerX, 0.028, room.centerZ);
      group.add(wash);
      shaderMaterials.push(washMat);

      // Make the doorway corridor seamlessly bridged with a full solid foundation deck
      if (room.index > 0) {
        const deckW = room.width + 2.4;
        const bridgeGeo = this.g(makeChamferedBoxGeometry(deckW, 1.5, 4.9, 0.1, 0.14));
        const bridge = new THREE.Mesh(bridgeGeo, plinthMat);
        bridge.position.set(room.centerX, -1.53, room.centerZ + room.depth * 0.5 + 2.2);
        bridge.receiveShadow = true;
        group.add(bridge);

        const corTopGeo = this.g(new THREE.BoxGeometry(6.8, 0.14, 5.2));
        const corTop = new THREE.Mesh(corTopGeo, floorMat);
        corTop.position.set(room.centerX, -0.06, room.centerZ + room.depth * 0.5 + 2.2);
        corTop.receiveShadow = true;
        group.add(corTop);

        // Solid sloped bulkhead buttress shelf filling corridor flanks seamlessly
        const flankW = (deckW - 7.6) * 0.5;
        if (flankW > 0.5) {
          const flankGeo = this.g(makeChamferedBoxGeometry(flankW, 1.35, 4.9, 0.08, 0.1));
          const fL = new THREE.Mesh(flankGeo, wallMat);
          fL.position.set(room.centerX - 3.8 - flankW * 0.5, 0, room.centerZ + room.depth * 0.5 + 2.2);
          fL.castShadow = true;
          fL.receiveShadow = true;
          const fR = new THREE.Mesh(flankGeo, wallMat);
          fR.position.set(room.centerX + 3.8 + flankW * 0.5, 0, room.centerZ + room.depth * 0.5 + 2.2);
          fR.castShadow = true;
          fR.receiveShadow = true;
          group.add(fL, fR);

          const capFlankGeo = this.g(new THREE.BoxGeometry(flankW + 0.12, 0.14, 5.0));
          const cL = new THREE.Mesh(capFlankGeo, wallCapMat);
          cL.position.set(room.centerX - 3.8 - flankW * 0.5, 1.36, room.centerZ + room.depth * 0.5 + 2.2);
          cL.receiveShadow = true;
          const cR = new THREE.Mesh(capFlankGeo, wallCapMat);
          cR.position.set(room.centerX + 3.8 + flankW * 0.5, 1.36, room.centerZ + room.depth * 0.5 + 2.2);
          cR.receiveShadow = true;
          group.add(cL, cR);
        }
      }

      // Subtle sweeping wind-drift / vapor ribbons across Sector 1 & Sector 3 floors!
      if (theme.index === 0 || theme.index === 2) {
        const windMat = this.m(
          createWindDriftMaterial(theme.index === 0 ? 0xffffff : 0xffd7c2)
        );
        windMat.uniforms.uOpacity.value = theme.index === 0 ? 0.16 : 0.09;
        shaderMaterials.push(windMat);
        const windGeo = this.g(new THREE.PlaneGeometry(room.width, room.depth));
        windGeo.rotateX(-Math.PI / 2);
        const wind = new THREE.Mesh(windGeo, windMat);
        wind.position.set(room.centerX, 0.055, room.centerZ);
        group.add(wind);

        // Glossy frozen ice puddles (S1) / wet rain-slick concrete puddles (S3)
        const puddleMat = this.m(
          createReflectiveSurfaceMaterial(theme.index === 0 ? 0xbae6fd : 0x7c8ea6, theme.index === 2)
        );
        shaderMaterials.push(puddleMat);
        const pGeo = this.g(new THREE.PlaneGeometry(4.4, 3.2));
        pGeo.rotateX(-Math.PI / 2);
        const puddle = new THREE.Mesh(pGeo, puddleMat);
        puddle.position.set(room.centerX + (room.index % 2 === 0 ? -3.4 : 3.2), 0.032, room.centerZ - 1.2);
        group.add(puddle);
      }

      // Shimmering frosted skylight caustics dancing across Sector 2 Conservatory floor!
      if (theme.index === 1) {
        const causMat = this.m(createSkylightCausticMaterial(0xe6fff5));
        shaderMaterials.push(causMat);
        const cGeo = this.g(new THREE.PlaneGeometry(room.width * 0.9, room.depth * 0.9));
        cGeo.rotateX(-Math.PI / 2);
        const caus = new THREE.Mesh(cGeo, causMat);
        caus.position.set(room.centerX, 0.034, room.centerZ);
        group.add(caus);
      }

      // Sector 5 animated GLSL molten geothermal sea rendered ONCE across entire sector (zero Z-fighting!)
      if (theme.subVoidGlow && theme.index === 4 && room.kind === 'boss') {
        const magmaMat = this.m(createMoltenMagmaMaterial());
        shaderMaterials.push(magmaMat);
        const magmaGeo = this.g(new THREE.PlaneGeometry(132, 168));
        magmaGeo.rotateX(-Math.PI / 2);
        const magma = new THREE.Mesh(magmaGeo, magmaMat);
        magma.position.set(room.centerX, -4.6, room.centerZ + 32);
        group.add(magma);
      }
    }

    // Obstacles & tactical architecture with paired PBR maps
    const woodMaps = this.texFactory.createWoodPbrMaps('#c79c73');
    const hazardTex = this.texFactory.createHazardStripeTexture(
      theme.index >= 3 ? '#f59e0b' : '#ea6a34',
      '#242a38'
    );
    const coverMat = this.m(
      new THREE.MeshStandardMaterial({
        color: theme.coverColor,
        normalMap: wallMaps.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: wallMaps.roughnessMap,
        roughness: 0.74,
        metalness: 0.14,
      })
    );
    const woodMat = this.m(
      new THREE.MeshStandardMaterial({
        map: woodMaps.map,
        normalMap: woodMaps.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughness: 0.82,
        metalness: 0.04,
      })
    );
    const accentMat = this.m(
      new THREE.MeshStandardMaterial({ color: theme.coverAccent, roughness: 0.55, metalness: 0.25 })
    );
    const hazardMat = this.m(
      new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.65, metalness: 0.15 })
    );

    for (const obs of room.obstacles) {
      const obj = this.buildObstacleMesh(
        obs,
        theme,
        wallMat,
        wallCapMat,
        coverMat,
        woodMat,
        accentMat,
        hazardMat,
        radarDishes
      );
      if (obs.dynamicY !== undefined) {
        obj.position.y = obs.dynamicY;
      }
      group.add(obj);
      obstacleMeshes.set(obs.id, obj);
    }

    // Thermal Stabilizer Vents (with GLSL swirling plasma core!)
    for (const vent of room.vents) {
      const vObj = this.buildThermalVentMesh(vent, theme);
      group.add(vObj.group);
      ventMeshes.set(vent.id, { glow: vObj.glow, mat: vObj.glowMat, fill: vObj.fill });
      shaderMaterials.push(vObj.glowMat);
    }

    // Explosive Barrels
    for (const barrel of room.barrels) {
      const bObj = this.buildBarrelMesh(barrel);
      group.add(bObj);
      barrelMeshes.set(barrel.id, bObj);
    }

    // Boss arena helipad / center emblem
    if (room.kind === 'boss') {
      const ringGeo = this.g(new THREE.RingGeometry(3.4, 3.85, 48));
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = this.m(
        new THREE.MeshBasicMaterial({
          color: theme.index === 0 ? 0xe9713b : theme.doorGlow,
          transparent: true,
          opacity: 0.45,
        })
      );
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(room.centerX, 0.03, room.centerZ);
      group.add(ring);

      if (theme.index === 0) {
        // Painted H on Alpine Helipad
        const barGeo = this.g(new THREE.PlaneGeometry(0.55, 3.2));
        barGeo.rotateX(-Math.PI / 2);
        const crossGeo = this.g(new THREE.PlaneGeometry(2.2, 0.55));
        crossGeo.rotateX(-Math.PI / 2);
        const h1 = new THREE.Mesh(barGeo, ringMat);
        h1.position.set(room.centerX - 1.0, 0.035, room.centerZ);
        const h2 = new THREE.Mesh(barGeo, ringMat);
        h2.position.set(room.centerX + 1.0, 0.035, room.centerZ);
        const h3 = new THREE.Mesh(crossGeo, ringMat);
        h3.position.set(room.centerX, 0.035, room.centerZ);
        group.add(h1, h2, h3);
      }
    }

    // Subtle recessed floor light strip inside every outpost room doorway for diegetic wayfinding!
    const thresholdGeo = this.g(new THREE.PlaneGeometry(4.2, 0.35));
    thresholdGeo.rotateX(-Math.PI / 2);
    const thresholdMat = this.m(
      new THREE.MeshBasicMaterial({ color: theme.doorGlow, transparent: true, opacity: 0.42 })
    );
    if (room.index < 3) {
      const northStrip = new THREE.Mesh(thresholdGeo, thresholdMat);
      northStrip.position.set(room.centerX, 0.032, room.centerZ - room.depth * 0.5 + 0.55);
      group.add(northStrip);
    }

    return { group, obstacleMeshes, ventMeshes, barrelMeshes, radarDishes, shaderMaterials };
  }

  /**
   * Batches ALL static room geometry + exterior props + static shadow decals across the entire sector!
   */
  batchSectorStatic(
    sectorGroup: THREE.Group,
    excludeObjects: Set<THREE.Object3D>,
    keepSeparateGroups: Set<THREE.Object3D>
  ): number {
    return batchStaticGroup(sectorGroup, {
      excludeObjects,
      keepSeparateGroups,
      outGeos: this.geometries,
      outMats: this.materials,
    });
  }

  private buildObstacleMesh(
    obs: ObstacleBox,
    theme: SectorTheme,
    wallMat: THREE.Material,
    wallCapMat: THREE.Material,
    coverMat: THREE.Material,
    woodMat: THREE.Material,
    accentMat: THREE.Material,
    hazardMat: THREE.Material,
    radarDishes: THREE.Object3D[]
  ): THREE.Group {
    const g = new THREE.Group();
    g.position.set(obs.x, 0, obs.z);

    if (obs.kind === 'wall') {
      const geo = this.g(makeChamferedBoxGeometry(obs.w, obs.h, obs.d, 0.07, 0.06));
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);

      // Chamfered steel coping cap + overhanging snow lip on Sector 1!
      const steelCapMat = this.m(new THREE.MeshStandardMaterial({ color: 0x4b5868, roughness: 0.45, metalness: 0.55 }));
      const cap = new THREE.Mesh(this.g(new THREE.BoxGeometry(obs.w + 0.14, 0.1, obs.d + 0.14)), steelCapMat);
      cap.position.y = obs.h + 0.02;
      cap.receiveShadow = true;
      g.add(cap);
      if (theme.index === 0) {
        const sLip = new THREE.Mesh(
          this.g(makeChamferedBoxGeometry(obs.w + 0.22, 0.16, obs.d + 0.22, 0.04, 0.08)),
          wallCapMat
        );
        sLip.position.y = obs.h + 0.06;
        sLip.receiveShadow = true;
        g.add(sLip);
      }

      // Architectural pilasters / buttresses & hanging bulkhead lamps on long perimeter walls
      const longX = obs.w >= obs.d;
      const span = longX ? obs.w : obs.d;
      if (span >= 7.5) {
        const count = Math.max(2, Math.floor(span / 6.5));
        const butMat = this.m(new THREE.MeshStandardMaterial({ color: theme.plinthColor, roughness: 0.78 }));
        const lampGlowMat = this.m(new THREE.MeshBasicMaterial({ color: 0xffd58a }));
        for (let i = 0; i < count; i++) {
          const offset = -span * 0.36 + (count === 1 ? 0 : (i / (count - 1)) * span * 0.72);
          const bGeo = this.g(makeChamferedBoxGeometry(longX ? 0.55 : obs.w + 0.36, obs.h * 0.88, longX ? obs.d + 0.36 : 0.55, 0.04, 0.05));
          const buttress = new THREE.Mesh(bGeo, butMat);
          buttress.position.set(longX ? offset : 0, 0, longX ? 0 : offset);
          buttress.receiveShadow = true;
          g.add(buttress);
          if (i === 0 || i === count - 1) {
            const lamp = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.24, 0.16, 0.24)), lampGlowMat);
            lamp.position.set(longX ? offset : (obs.x < 0 ? obs.w * 0.52 : -obs.w * 0.52), obs.h * 0.72, longX ? obs.d * 0.52 : offset);
            g.add(lamp);
          }
        }
        // Subtle recessed drainage louver grille on long walls
        const louver = new THREE.Mesh(
          this.g(new THREE.BoxGeometry(longX ? 1.15 : obs.w + 0.06, 0.34, longX ? obs.d + 0.06 : 1.15)),
          this.m(new THREE.MeshStandardMaterial({ color: 0x2a3340, roughness: 0.7, metalness: 0.45 }))
        );
        louver.position.y = 0.42;
        g.add(louver);
      }

      // Soft cool-slate ambient occlusion crease strip where walls meet snow/floor (batched into 1 DC!)
      const aoAlong = (longX ? obs.w : obs.d) + 0.55;
      const aoAcross = (longX ? obs.d : obs.w) + 1.65;
      const aoGeo = this.g(new THREE.PlaneGeometry(aoAlong, aoAcross));
      aoGeo.rotateX(-Math.PI / 2);
      if (!longX) aoGeo.rotateY(Math.PI / 2);
      const aoMat = this.m(
        new THREE.MeshBasicMaterial({
          map: this.wallAoTex,
          transparent: true,
          opacity: theme.index <= 1 ? 0.72 : 0.62,
          depthWrite: false,
        })
      );
      const aoStrip = new THREE.Mesh(aoGeo, aoMat);
      aoStrip.position.y = 0.029;
      g.add(aoStrip);
    } else if (obs.kind === 'snowcat') {
      // Multi-part handcrafted alpine tracked Snowcat: bogie rollers, hydraulic plow, tinted glass + dash glow, beacon!
      g.add(this.createContactShadow(obs.w * 0.68, 0.58));
      const orangeBody = this.m(new THREE.MeshStandardMaterial({ color: 0xd46a38, roughness: 0.48, metalness: 0.18 }));
      const darkSteel = this.m(new THREE.MeshStandardMaterial({ color: 0x283240, roughness: 0.58, metalness: 0.55 }));
      const chassisGeo = this.g(makeChamferedBoxGeometry(obs.w * 0.9, obs.h * 0.56, obs.d * 0.76, 0.08, 0.15));
      const chassis = new THREE.Mesh(chassisGeo, orangeBody);
      chassis.position.y = 0.28;
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      g.add(chassis);

      // Rear flatbed cargo box + exhaust stack
      const bed = new THREE.Mesh(this.g(makeChamferedBoxGeometry(obs.w * 0.34, obs.h * 0.36, obs.d * 0.68, 0.05, 0.08)), darkSteel);
      bed.position.set(-obs.w * 0.24, 0.72, 0);
      const exhaust = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.06, 0.06, 0.58, 7)), darkSteel);
      exhaust.position.set(-obs.w * 0.08, 1.3, -obs.d * 0.28);
      g.add(bed, exhaust);

      const cabGeo = this.g(makeChamferedBoxGeometry(obs.w * 0.44, obs.h * 0.56, obs.d * 0.66, 0.07, 0.11));
      const cab = new THREE.Mesh(cabGeo, orangeBody);
      cab.position.set(obs.w * 0.14, 0.7, 0);
      cab.castShadow = true;
      g.add(cab);

      // Soft feathered warm snowcat headlight beam glow melting cleanly into the snow ahead!
      const beamGeo = this.g(new THREE.PlaneGeometry(3.4, 2.8));
      beamGeo.rotateX(-Math.PI / 2);
      const beamMat = this.m(
        new THREE.MeshBasicMaterial({
          map: this.lampGlowTex,
          color: 0xffe49b,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(obs.w * 0.62 + 0.9, 0.042, 0);
      g.add(beam);

      // Tinted recessed glass + faint warm interior dash glow
      const winMat = this.m(new THREE.MeshStandardMaterial({ color: 0x1a2838, roughness: 0.16, metalness: 0.75 }));
      const win = new THREE.Mesh(this.g(new THREE.BoxGeometry(obs.w * 0.46, obs.h * 0.24, obs.d * 0.58)), winMat);
      win.position.set(obs.w * 0.14, 1.04, 0);
      const dashGlow = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(0.08, 0.08, obs.d * 0.36)),
        this.m(new THREE.MeshBasicMaterial({ color: 0xffb347 }))
      );
      dashGlow.position.set(obs.w * 0.33, 0.98, 0);
      g.add(win, dashGlow);

      const lampMat = this.m(new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
      const hlGeo = this.g(new THREE.BoxGeometry(0.09, 0.13, 0.2));
      const hl1 = new THREE.Mesh(hlGeo, lampMat);
      hl1.position.set(obs.w * 0.45, 0.64, -obs.d * 0.22);
      const hl2 = new THREE.Mesh(hlGeo, lampMat);
      hl2.position.set(obs.w * 0.45, 0.64, obs.d * 0.22);

      // Hydraulic snow-plow blade + dual angled struts + roof cargo rack + rotating beacon!
      const plowMat = this.m(new THREE.MeshStandardMaterial({ color: 0xd0d9e3, roughness: 0.42, metalness: 0.48 }));
      const plow = new THREE.Mesh(this.g(makeChamferedBoxGeometry(0.18, 0.46, obs.d * 0.96, 0.03, 0.06)), plowMat);
      plow.position.set(obs.w * 0.62, 0.2, 0);
      plow.rotation.z = -0.26;
      plow.castShadow = true;
      const strutGeo = this.g(new THREE.BoxGeometry(0.32, 0.08, 0.08));
      const stL = new THREE.Mesh(strutGeo, darkSteel);
      stL.position.set(obs.w * 0.5, 0.28, -obs.d * 0.22);
      const stR = new THREE.Mesh(strutGeo, darkSteel);
      stR.position.set(obs.w * 0.5, 0.28, obs.d * 0.22);
      const rack = new THREE.Mesh(this.g(new THREE.BoxGeometry(obs.w * 0.34, 0.08, obs.d * 0.5)), darkSteel);
      rack.position.set(obs.w * 0.14, 1.44, 0);
      const beacon = new THREE.Mesh(
        this.g(new THREE.CylinderGeometry(0.1, 0.12, 0.16, 10)),
        this.m(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }))
      );
      beacon.position.set(obs.w * 0.14, 1.56, 0);
      g.add(hl1, hl2, plow, stL, stR, rack, beacon);

      // Tread tracks with circular bogie road-rollers!
      const treadGeo = this.g(makeChamferedBoxGeometry(obs.w * 0.98, 0.34, 0.36, 0.04, 0.1));
      const rollerGeo = this.g(new THREE.CylinderGeometry(0.12, 0.12, 0.39, 8));
      rollerGeo.rotateX(Math.PI / 2);
      for (const side of [-1, 1]) {
        const tread = new THREE.Mesh(treadGeo, darkSteel);
        tread.position.set(0, 0, side * obs.d * 0.36);
        tread.castShadow = true;
        g.add(tread);
        for (const rx of [-0.34, -0.11, 0.12, 0.34]) {
          const r = new THREE.Mesh(rollerGeo, orangeBody);
          r.position.set(obs.w * rx, 0.15, side * obs.d * 0.36);
          g.add(r);
        }
      }
    } else if (obs.kind === 'cabin') {
      // Multi-part handcrafted alpine timber cabin: stone plinth, log walls, thick uneven snow gable, icicles, awning, cable box & VHF dish!
      g.add(this.createContactShadow(obs.w * 0.74, 0.56));
      const stoneMat = this.m(new THREE.MeshStandardMaterial({ color: 0x525e6e, roughness: 0.92 }));
      const stoneBase = new THREE.Mesh(this.g(makeChamferedBoxGeometry(obs.w + 0.24, 0.28, obs.d + 0.24, 0.04, 0.08)), stoneMat);
      stoneBase.receiveShadow = true;
      g.add(stoneBase);

      const baseGeo = this.g(makeChamferedBoxGeometry(obs.w, obs.h, obs.d, 0.06, 0.08));
      const base = new THREE.Mesh(baseGeo, woodMat);
      base.position.y = 0.22;
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);

      // Overhanging gable roof with thick uneven snow blanket + subtle hanging icicles!
      const rHalfD = obs.d * 0.66;
      const rShape = new THREE.Shape();
      rShape.moveTo(-rHalfD, 0);
      rShape.lineTo(0, 0.94);
      rShape.lineTo(rHalfD, 0);
      rShape.closePath();
      const roofGeo = this.g(
        new THREE.ExtrudeGeometry(rShape, {
          depth: obs.w + 0.48,
          bevelEnabled: true,
          bevelThickness: 0.07,
          bevelSize: 0.05,
          bevelSegments: 2,
        })
      );
      roofGeo.rotateY(Math.PI / 2);
      roofGeo.translate(-(obs.w + 0.48) * 0.5, obs.h + 0.12, 0);
      const gable = new THREE.Mesh(roofGeo, wallCapMat);
      gable.castShadow = true;
      gable.receiveShadow = true;
      g.add(gable);

      // Subtle pale-cyan icicles under front eave
      const iceMat = this.m(new THREE.MeshBasicMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.85 }));
      for (let ix = -1; ix <= 1; ix++) {
        const ic = new THREE.Mesh(this.g(new THREE.ConeGeometry(0.05, 0.28 + Math.abs(ix) * 0.06, 5)), iceMat);
        ic.rotation.x = Math.PI;
        ic.position.set(ix * obs.w * 0.32, obs.h + 0.02, rHalfD - 0.06);
        g.add(ic);
      }

      // Brick chimney stack
      const chimMat = this.m(new THREE.MeshStandardMaterial({ color: 0x6b4c42, roughness: 0.88 }));
      const chim = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.36, 0.78, 0.36)), chimMat);
      chim.position.set(-obs.w * 0.26, obs.h + 0.82, -obs.d * 0.14);
      chim.castShadow = true;
      g.add(chim);

      // Warm amber window spill pools across the snow + recessed door & porch awning!
      const glowWinMat = this.m(new THREE.MeshBasicMaterial({ color: 0xffd27d }));
      const frameMat = this.m(new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.88 }));
      const winGeo = this.g(new THREE.PlaneGeometry(0.64, 0.44));
      for (const wx of [-0.54, 0.54]) {
        const win = new THREE.Mesh(winGeo, glowWinMat);
        win.position.set(wx, obs.h * 0.56 + 0.18, obs.d * 0.5 + 0.02);
        const mul = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.05, 0.46, 0.03)), frameMat);
        mul.position.set(wx, obs.h * 0.56 + 0.18, obs.d * 0.5 + 0.03);
        const spill = new THREE.Mesh(
          this.g(new THREE.PlaneGeometry(2.35, 2.05)),
          this.m(
            new THREE.MeshBasicMaterial({
              map: this.lampGlowTex,
              color: 0xffcf78,
              transparent: true,
              opacity: 0.42,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            })
          )
        );
        spill.rotation.x = -Math.PI / 2;
        spill.position.set(wx, 0.036, obs.d * 0.5 + 0.72);
        g.add(win, mul, spill);
      }
      const doorMesh = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.48, 0.86, 0.08)), frameMat);
      doorMesh.position.set(0, 0.55, obs.d * 0.5 + 0.02);
      const awning = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.88, 0.08, 0.46)), stoneMat);
      awning.position.set(0, 1.06, obs.d * 0.5 + 0.2);
      awning.rotation.x = 0.25;
      const cableBox = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.32, 0.42, 0.18)), stoneMat);
      cableBox.position.set(obs.w * 0.5 + 0.08, 0.62, 0.1);
      g.add(doorMesh, awning, cableBox);

      // Mounted rotating VHF dish with tiny red aviation tip
      const mast = new THREE.Group();
      mast.position.set(obs.w * 0.28, obs.h + 1.08, 0.14);
      const dish = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.44, 0.12, 0.22, 12)), wallCapMat);
      dish.rotation.x = Math.PI * 0.34;
      const tip = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.06, 6, 6)), this.m(new THREE.MeshBasicMaterial({ color: 0xef4444 })));
      tip.position.set(0, 0.28, 0.22);
      mast.add(dish, tip);
      g.add(mast);
      radarDishes.push(mast);
    } else if (obs.kind === 'desk') {
      const geo = this.g(makeChamferedBoxGeometry(obs.w, obs.h * 0.85, obs.d, 0.06, 0.09));
      const body = new THREE.Mesh(geo, woodMat);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      const crtGeo = this.g(new THREE.BoxGeometry(0.55, 0.48, 0.45));
      const crtMat = this.m(new THREE.MeshStandardMaterial({ color: 0x3b4958, roughness: 0.6 }));
      const crt = new THREE.Mesh(crtGeo, crtMat);
      crt.position.set(-0.25, obs.h * 0.85 + 0.22, 0);
      crt.castShadow = true;
      g.add(crt);
      const scrMat = this.m(new THREE.MeshBasicMaterial({ color: 0x6ee7b7 }));
      const scrGeo = this.g(new THREE.PlaneGeometry(0.36, 0.28));
      const scr = new THREE.Mesh(scrGeo, scrMat);
      scr.position.set(-0.25, obs.h * 0.85 + 0.24, 0.24);
      // Tiny mechanical keyboard strip + potted birch succulent!
      const kb = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(0.46, 0.04, 0.18)),
        this.m(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 }))
      );
      kb.position.set(-0.25, obs.h * 0.85 + 0.02, 0.34);
      const pot = new THREE.Mesh(
        this.g(new THREE.CylinderGeometry(0.11, 0.08, 0.16, 7)),
        this.m(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 }))
      );
      pot.position.set(obs.w * 0.3, obs.h * 0.85 + 0.08, -0.14);
      const leaf = new THREE.Mesh(
        this.g(new THREE.DodecahedronGeometry(0.12, 0)),
        this.m(new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.6 }))
      );
      leaf.position.set(obs.w * 0.3, obs.h * 0.85 + 0.22, -0.14);
      g.add(scr, kb, pot, leaf);
      // Soft ambient CRT bounce glow pool onto birch desk surface
      const crtGlowGeo = this.g(new THREE.CircleGeometry(0.48, 12));
      crtGlowGeo.rotateX(-Math.PI / 2);
      const crtGlow = new THREE.Mesh(
        crtGlowGeo,
        this.m(new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.22, depthWrite: false }))
      );
      crtGlow.position.set(-0.25, obs.h * 0.85 + 0.02, 0.44);
      g.add(crtGlow);
    } else if (obs.kind === 'ledge') {
      // Elevated sniper platform with hazard trim
      const geo = this.g(makeChamferedBoxGeometry(obs.w, obs.h, obs.d, 0.06, 0.08));
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      const trimGeo = this.g(new THREE.BoxGeometry(obs.w + 0.08, 0.14, obs.d + 0.08));
      const trim = new THREE.Mesh(trimGeo, hazardMat);
      trim.position.y = obs.h - 0.12;
      g.add(trim);
    } else if (obs.kind === 'pillar') {
      const footMat = this.m(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.35 }));
      const foot = new THREE.Mesh(this.g(makeChamferedBoxGeometry(obs.w + 0.24, 0.22, obs.d + 0.24, 0.04, 0.1)), footMat);
      foot.receiveShadow = true;
      g.add(foot);
      const geo = this.g(makeChamferedBoxGeometry(obs.w, obs.h, obs.d, 0.09, 0.12));
      const mesh = new THREE.Mesh(geo, coverMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      const cap = new THREE.Mesh(this.g(makeChamferedBoxGeometry(obs.w + 0.18, 0.16, obs.d + 0.18, 0.03, 0.08)), footMat);
      cap.position.y = obs.h - 0.12;
      cap.castShadow = true;
      g.add(cap);
      const bandGeo = this.g(new THREE.BoxGeometry(obs.w + 0.06, 0.16, obs.d + 0.06));
      const band = new THREE.Mesh(bandGeo, theme.index >= 4 ? accentMat : hazardMat);
      band.position.y = obs.h * 0.65;
      g.add(band);
    } else {
      // Varied olive / cedar / weathered slate military cargo pallets (ZERO identical gift-boxes!)
      const hHash = Math.abs(Math.sin(obs.x * 12.9898 + obs.z * 78.233));
      const paletteHex = hHash < 0.35 ? 0x6c7a62 : hHash < 0.7 ? 0x9c7b5a : 0x5d6a78;
      const boxMat = obs.kind === 'crate'
        ? this.m(new THREE.MeshStandardMaterial({ color: paletteHex, roughness: 0.82, metalness: 0.08 }))
        : coverMat;
      g.add(this.createContactShadow(Math.max(obs.w, obs.d) * 0.66, 0.54));
      const pallet = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(obs.w + 0.12, 0.1, obs.d + 0.12)),
        this.m(new THREE.MeshStandardMaterial({ color: 0x4b3b2e, roughness: 0.92 }))
      );
      pallet.position.y = 0.05;
      g.add(pallet);

      const geo = this.g(makeChamferedBoxGeometry(obs.w, obs.h * 0.92, obs.d, 0.06, 0.08));
      const mesh = new THREE.Mesh(geo, boxMat);
      mesh.position.y = 0.08;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);

      if (obs.kind === 'crate') {
        // Irregular folded weathered tarp + stencil tape mark + snow dusting cap on top (zero coplanar faces!)
        const lidTop = 0.08 + obs.h * 0.92;
        const tarpMat = this.m(new THREE.MeshStandardMaterial({ color: 0x46525e, roughness: 0.88 }));
        if (theme.index === 0) {
          const cap = new THREE.Mesh(
            this.g(makeChamferedBoxGeometry(obs.w * 0.97, 0.09, obs.d * 0.97, 0.025, 0.08)),
            wallCapMat
          );
          cap.position.y = lidTop - 0.005;
          cap.receiveShadow = true;
          g.add(cap);
        }
        const tarp = new THREE.Mesh(
          this.g(makeChamferedBoxGeometry(obs.w * 0.54, theme.index === 0 ? 0.19 : 0.14, obs.d * 0.72, 0.035, 0.06)),
          tarpMat
        );
        tarp.position.set(hHash > 0.5 ? 0.18 : -0.18, lidTop + (theme.index === 0 ? 0.015 : 0.004), 0);
        tarp.rotation.y = (hHash - 0.5) * 0.25;
        tarp.castShadow = true;
        tarp.receiveShadow = true;
        g.add(tarp);
        const stencil = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.45, 0.08, 0.024)), accentMat);
        stencil.position.set(obs.w * 0.14, obs.h * 0.52, obs.d * 0.5 + 0.022);
        g.add(stencil);
        // Dark-steel corner reinforcement brackets so cargo pallets read crafted up close!
        const brkGeo = this.g(new THREE.BoxGeometry(0.11, obs.h * 0.88, 0.11));
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const brk = new THREE.Mesh(brkGeo, tarpMat);
            brk.position.set(sx * (obs.w * 0.5 - 0.03), 0.08 + obs.h * 0.44, sz * (obs.d * 0.5 - 0.03));
            g.add(brk);
          }
        }
      } else {
        const stripe = new THREE.Mesh(this.g(new THREE.BoxGeometry(obs.w + 0.04, 0.14, obs.d + 0.04)), accentMat);
        stripe.position.y = obs.h - 0.24;
        g.add(stripe);
      }
    }

    return g;
  }

  private buildThermalVentMesh(
    vent: ThermalVentDef,
    theme: SectorTheme
  ): { group: THREE.Group; glow: THREE.Mesh; glowMat: THREE.ShaderMaterial; fill: THREE.Mesh } {
    const group = new THREE.Group();
    group.position.set(vent.x, 0.02, vent.z);

    // Frost-melted wet dark concrete collar + sunken beveled octagonal industrial flange + bolted studs!
    const wetCollar = new THREE.Mesh(
      this.g(new THREE.CircleGeometry(vent.radius * 1.48, 24)),
      this.m(new THREE.MeshBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.36, depthWrite: false }))
    );
    wetCollar.rotation.x = -Math.PI / 2;
    wetCollar.position.y = 0.008;
    group.add(wetCollar);

    const frameGeo = this.g(new THREE.CylinderGeometry(vent.radius * 1.06, vent.radius + 0.22, 0.2, 8));
    const frameMat = this.m(new THREE.MeshStandardMaterial({ color: 0x3d4856, roughness: 0.44, metalness: 0.68 }));
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.y = 0.03;
    frame.receiveShadow = true;
    group.add(frame);

    const studGeo = this.g(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 6));
    const studMat = this.m(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.75 }));
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2 + Math.PI / 8;
      const st = new THREE.Mesh(studGeo, studMat);
      st.position.set(Math.cos(a) * vent.radius * 0.96, 0.14, Math.sin(a) * vent.radius * 0.96);
      group.add(st);
    }

    // GLSL swirling geothermal core beneath slatted louvre grate!
    const glowGeo = this.g(new THREE.CircleGeometry(vent.radius * 0.88, 28));
    glowGeo.rotateX(-Math.PI / 2);
    const glowMat = this.m(createThermalVentCoreMaterial(theme.ventColor));
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.position.y = 0.138;
    group.add(glow);

    // Industrial steel louvre slats across the glowing vent core
    const slatMat = this.m(new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.5, metalness: 0.7 }));
    for (let i = -2; i <= 2; i++) {
      const w = vent.radius * (i === 0 ? 1.56 : Math.abs(i) === 1 ? 1.44 : 1.12);
      const slat = new THREE.Mesh(this.g(new THREE.BoxGeometry(w, 0.04, 0.1)), slatMat);
      slat.position.set(0, 0.155, i * 0.3);
      group.add(slat);
    }

    const ringGeo = this.g(new THREE.RingGeometry(vent.radius * 0.9, vent.radius * 1.08, 28));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = this.m(
      new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.82 })
    );
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.16;
    group.add(ring);

    const fillGeo = this.g(new THREE.RingGeometry(vent.radius * 1.14, vent.radius * 1.38, 28));
    fillGeo.rotateX(-Math.PI / 2);
    const fillMat = this.m(
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.9 })
    );
    const fill = new THREE.Mesh(fillGeo, fillMat);
    fill.position.y = 0.17;
    fill.scale.set(0.01, 0.01, 1);
    group.add(fill);

    return { group, glow, glowMat, fill };
  }

  public buildBarrelMesh(barrel: BarrelDef): THREE.Group {
    const g = new THREE.Group();
    g.position.set(barrel.x, 0, barrel.z);
    g.add(this.createContactShadow(barrel.radius * 1.05));

    const color = barrel.kind === 'cryo' ? 0x38bdf8 : 0xef4444;
    const bodyGeo = this.g(new THREE.CylinderGeometry(barrel.radius * 0.84, barrel.radius * 0.88, 1.12, 16));
    const bodyMat = this.m(new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.35 }));
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.56;
    body.castShadow = true;
    g.add(body);

    const bandGeo = this.g(new THREE.CylinderGeometry(barrel.radius * 0.89, barrel.radius * 0.89, 0.14, 16));
    const bandMat = this.m(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 }));
    const b1 = new THREE.Mesh(bandGeo, bandMat);
    b1.position.y = 0.82;
    const b2 = new THREE.Mesh(bandGeo, bandMat);
    b2.position.y = 0.32;
    // Recessed steel top lip rim + pressure cap indicator dot!
    const rim = new THREE.Mesh(
      this.g(new THREE.TorusGeometry(barrel.radius * 0.78, 0.048, 6, 16)),
      this.m(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 }))
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.13;
    const capDot = new THREE.Mesh(
      this.g(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 8)),
      this.m(new THREE.MeshBasicMaterial({ color: barrel.kind === 'cryo' ? 0xbae6fd : 0xfde047 }))
    );
    capDot.position.set(barrel.radius * 0.28, 1.14, 0);
    g.add(b1, b2, rim, capDot);

    return g;
  }

  buildDoorMesh(door: DoorDef, theme: SectorTheme): {
    group: THREE.Group;
    leftLeaf: THREE.Mesh;
    rightLeaf: THREE.Mesh;
    stripMat: THREE.MeshBasicMaterial;
    beaconMat: THREE.ShaderMaterial;
  } {
    const group = new THREE.Group();
    group.position.set(door.x, 0, door.z);

    const doorMaps = this.texFactory.createBlastDoorMaps(theme.doorColor);
    const leafMat = this.m(
      new THREE.MeshStandardMaterial({
        map: doorMaps.map,
        normalMap: doorMaps.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: doorMaps.roughnessMap,
        roughness: 0.56,
        metalness: 0.55,
      })
    );
    const leafGeo = this.g(makeChamferedBoxGeometry(door.w * 0.5 - 0.04, 2.05, door.d * 0.72, 0.06, 0.08));
    const leftLeaf = new THREE.Mesh(leafGeo, leafMat);
    leftLeaf.position.set(-door.w * 0.25, 0, 0);
    leftLeaf.castShadow = true;
    const rightLeaf = new THREE.Mesh(leafGeo, leafMat);
    rightLeaf.position.set(door.w * 0.25, 0, 0);
    rightLeaf.castShadow = true;
    group.add(leftLeaf, rightLeaf);

    const stripGeo = this.g(new THREE.BoxGeometry(door.w + 0.2, 0.14, 0.24));
    const stripMat = this.m(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.set(0, 2.12, door.d * 0.36);
    group.add(strip);

    // Towering glowing beacon column activated when door unlocks!
    const beaconMat = this.m(createBeaconPillarMaterial(0x34d399));
    const bGeo = this.g(new THREE.PlaneGeometry(door.w * 0.72, 5.2));
    bGeo.translate(0, 2.6, 0);
    const b1 = new THREE.Mesh(bGeo, beaconMat);
    const b2 = new THREE.Mesh(bGeo, beaconMat);
    b2.rotation.y = Math.PI * 0.5;
    group.add(b1, b2);

    return { group, leftLeaf, rightLeaf, stripMat, beaconMat };
  }

  buildPropMesh(prop: PropDef, theme: SectorTheme, radarDishes: THREE.Object3D[]): THREE.Group {
    const g = new THREE.Group();
    g.position.set(prop.x, 0, prop.z);
    g.rotation.y = prop.rotY;
    g.scale.setScalar(prop.scale);

    // Grounding soft cool-slate contact AO beneath every exterior diorama prop so nothing floats in snow/fog!
    const padGeo = this.g(new THREE.CircleGeometry(prop.kind === 'pine' ? 1.55 : 1.05, 16));
    padGeo.rotateX(-Math.PI / 2);
    const padMat = this.m(
      new THREE.MeshBasicMaterial({
        color: theme.index >= 3 ? 0x020617 : 0x22364f,
        transparent: true,
        opacity: theme.index >= 3 ? 0.42 : 0.28,
        depthWrite: false,
      })
    );
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.y = 0.015;
    g.add(pad);

    if (prop.kind === 'pine') {
      // Natural asymmetric clustered spruce windbreak grove + slate boulder outcrop (no flat cones!)
      const trunkMat = this.m(new THREE.MeshStandardMaterial({ color: 0x4f392a, roughness: 0.94 }));
      const leafMat = this.m(
        new THREE.MeshStandardMaterial({
          color: theme.index === 0 ? 0x345249 : 0x324d47,
          roughness: 0.9,
          flatShading: true,
        })
      );
      const leafMatAlt = this.m(
        new THREE.MeshStandardMaterial({
          color: theme.index === 0 ? 0x46695e : 0x3e5e56,
          roughness: 0.88,
          flatShading: true,
        })
      );
      const snowMat = this.m(new THREE.MeshStandardMaterial({ color: 0xedf4fa, roughness: 0.88, flatShading: true }));
      const offsets: Array<[number, number, number, number]> = [
        [0, 0, 1.05, 0.05],
        [-0.95, 0.65, 0.74, -0.07],
        [0.85, -0.58, 0.66, 0.06],
      ];
      offsets.forEach(([ox, oz, sc, lean], idx) => {
        const tree = new THREE.Group();
        tree.position.set(ox, 0, oz);
        tree.scale.setScalar(sc);
        tree.rotation.z = lean;
        const trunk = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.11, 0.2, 0.95, 6)), trunkMat);
        trunk.position.y = 0.48;
        tree.add(trunk);
        const foliageMat = idx === 1 ? leafMatAlt : leafMat;
        for (let i = 0; i < 4; i++) {
          const rad = 1.12 - i * 0.22;
          const cone = new THREE.Mesh(this.g(new THREE.ConeGeometry(rad, 1.25 - i * 0.14, 6)), foliageMat);
          cone.position.y = 1.18 + i * 0.58;
          cone.rotation.y = i * 0.55;
          cone.castShadow = i < 2;
          tree.add(cone);
          if (theme.index === 0) {
            const cap = new THREE.Mesh(this.g(new THREE.ConeGeometry(rad * 0.74, 0.42, 6)), snowMat);
            cap.position.y = 1.56 + i * 0.56;
            cap.rotation.y = i * 0.55;
            tree.add(cap);
          }
        }
        g.add(tree);
      });
      // Grounded alpine slate boulder (+ snow dusting in Sector 1) beside the spruce cluster
      const rockMat = this.m(new THREE.MeshStandardMaterial({ color: 0x5c6876, roughness: 0.92, flatShading: true }));
      const rock = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(0.55, 0)), rockMat);
      rock.position.set(0.95, 0.26, 0.85);
      rock.scale.set(1.2, 0.65, 0.95);
      g.add(rock);
      if (theme.index === 0) {
        const rCap = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.38, 0.48, 0.1, 6)), snowMat);
        rCap.position.set(0.95, 0.56, 0.85);
        g.add(rCap);
      }
    } else if (prop.kind === 'radar_dish') {
      const baseGeo = this.g(new THREE.CylinderGeometry(0.6, 0.8, 1.1, 10));
      const baseMat = this.m(new THREE.MeshStandardMaterial({ color: theme.wallColor, roughness: 0.7 }));
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = 0.55;
      base.castShadow = true;
      g.add(base);

      const pivot = new THREE.Group();
      pivot.position.y = 1.35;
      const dishGeo = this.g(new THREE.CylinderGeometry(1.25, 0.25, 0.45, 16));
      const dish = new THREE.Mesh(dishGeo, baseMat);
      dish.rotation.x = Math.PI * 0.34;
      dish.castShadow = true;
      const dishRim = new THREE.Mesh(
        this.g(new THREE.TorusGeometry(1.21, 0.06, 6, 20)),
        this.m(new THREE.MeshStandardMaterial({ color: theme.propAccent, roughness: 0.45, metalness: 0.4 }))
      );
      dishRim.rotation.x = Math.PI / 2;
      dishRim.position.y = 0.22;
      dish.add(dishRim);
      pivot.add(dish);
      const spikeGeo = this.g(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 6));
      const spikeMat = this.m(new THREE.MeshStandardMaterial({ color: theme.propAccent }));
      const spike = new THREE.Mesh(spikeGeo, spikeMat);
      spike.position.set(0, 0.25, 0.45);
      spike.rotation.x = Math.PI * 0.34;
      pivot.add(spike);
      g.add(pivot);
      radarDishes.push(pivot);
    } else if (prop.kind === 'lamp') {
      g.add(this.createContactShadow(0.62, 0.56));
      const footGeo = this.g(new THREE.CylinderGeometry(0.24, 0.34, 0.24, 8));
      const poleMat = this.m(new THREE.MeshStandardMaterial({ color: 0x353c48, roughness: 0.6, metalness: 0.4 }));
      const foot = new THREE.Mesh(footGeo, poleMat);
      foot.position.y = 0.12;
      foot.castShadow = true;
      g.add(foot);
      const poleGeo = this.g(new THREE.CylinderGeometry(0.07, 0.1, 2.8, 8));
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 1.4;
      pole.castShadow = true;
      g.add(pole);
      const capGeo = this.g(new THREE.CylinderGeometry(0.18, 0.34, 0.14, 10));
      const cap = new THREE.Mesh(capGeo, poleMat);
      cap.position.y = 3.04;
      g.add(cap);
      const bulbColor = theme.index >= 3 ? 0xfbbf24 : theme.index === 2 ? 0xffd58a : 0xfff3d4;
      const bulbGeo = this.g(new THREE.SphereGeometry(0.22, 10, 10));
      const bulbMat = this.m(new THREE.MeshBasicMaterial({ color: bulbColor }));
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.y = 2.86;
      g.add(bulb);
      // Single silky radial-gradient light pool (zero hard disc edge, 1 DC per lamp group!)
      const poolSize = theme.index >= 2 ? 6.6 : 4.2;
      const poolGeo = this.g(new THREE.PlaneGeometry(poolSize, poolSize));
      poolGeo.rotateX(-Math.PI / 2);
      const poolMat = this.m(
        new THREE.MeshBasicMaterial({
          map: this.lampGlowTex,
          color: bulbColor,
          transparent: true,
          opacity: theme.index >= 3 ? 0.42 : theme.index === 2 ? 0.34 : 0.16,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.position.y = 0.042;
      g.add(pool);
    } else if (prop.kind === 'spore_cluster') {
      g.add(this.createContactShadow(0.95, 0.45));
      const mossGeo = this.g(new THREE.CylinderGeometry(0.76, 0.9, 0.14, 7));
      const mossMat = this.m(new THREE.MeshStandardMaterial({ color: theme.plinthColor, roughness: 0.92, flatShading: true }));
      const moss = new THREE.Mesh(mossGeo, mossMat);
      moss.position.y = 0.07;
      g.add(moss);
      const stemMat = this.m(new THREE.MeshStandardMaterial({ color: 0xe6dfd1, roughness: 0.85, flatShading: true }));
      const capMat = this.m(new THREE.MeshStandardMaterial({ color: 0xe87d6d, roughness: 0.78, flatShading: true }));
      const tipMat = this.m(new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.65, flatShading: true }));
      const specs: Array<[number, number, number, number]> = [
        [-0.36, 0.36, -0.08, 0.28],
        [0.05, 0.56, 0.12, 0.4],
        [0.42, 0.34, -0.14, 0.26],
      ];
      for (const [sx, sh, sz, cr] of specs) {
        const stem = new THREE.Mesh(this.g(new THREE.CylinderGeometry(cr * 0.26, cr * 0.38, sh, 6)), stemMat);
        stem.position.set(sx, sh * 0.5 + 0.08, sz);
        const cap = new THREE.Mesh(this.g(new THREE.ConeGeometry(cr, cr * 0.78, 7)), capMat);
        cap.position.set(sx, sh + 0.12, sz);
        cap.castShadow = true;
        g.add(stem, cap);
      }
      const tuft = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(0.18, 0)), tipMat);
      tuft.position.set(-0.18, 0.18, 0.36);
      g.add(tuft);
    } else if (prop.kind === 'monolith_pylon') {
      const pBaseGeo = this.g(new THREE.BoxGeometry(1.28, 0.28, 1.28));
      const pMat = this.m(new THREE.MeshStandardMaterial({ color: theme.wallColor, roughness: 0.65, metalness: 0.2 }));
      const pBase = new THREE.Mesh(pBaseGeo, pMat);
      pBase.position.y = 0.14;
      pBase.castShadow = true;
      g.add(pBase);
      const pGeo = this.g(makeChamferedBoxGeometry(0.95, 3.6, 0.95, 0.08, 0.1));
      const p = new THREE.Mesh(pGeo, pMat);
      p.position.y = 0.28;
      p.castShadow = true;
      const crownCap = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.16, 0.24, 1.16)), pMat);
      crownCap.position.y = 4.0;
      const crownRune = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(1.2, 0.08, 0.28)),
        this.m(new THREE.MeshBasicMaterial({ color: 0xf5b942 }))
      );
      crownRune.position.y = 4.0;
      g.add(p, crownCap, crownRune);
      const glowGeo = this.g(new THREE.BoxGeometry(0.18, 2.2, 1.0));
      const glowMat = this.m(new THREE.MeshBasicMaterial({ color: theme.propAccent }));
      const gl = new THREE.Mesh(glowGeo, glowMat);
      gl.position.y = 2.08;
      g.add(gl);
    } else {
      // Natural stratified slate rock cluster (zero floating/identical gift-boxes outside walls!)
      const rockMat = this.m(new THREE.MeshStandardMaterial({ color: 0x5b6776, roughness: 0.94, flatShading: true }));
      const snowMat = this.m(new THREE.MeshStandardMaterial({ color: 0xe6eff7, roughness: 0.9 }));
      const r1 = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(0.72, 0)), rockMat);
      r1.scale.set(1.3, 0.65, 1.0);
      r1.position.y = 0.34;
      const r2 = new THREE.Mesh(this.g(new THREE.DodecahedronGeometry(0.46, 0)), rockMat);
      r2.position.set(0.62, 0.2, 0.32);
      g.add(r1, r2);
      if (theme.index === 0) {
        const cap = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.55, 0.68, 0.14, 7)), snowMat);
        cap.position.set(0, 0.72, 0);
        g.add(cap);
      }
    }

    return g;
  }

  buildPlayerRig(
    playerIndex: 0 | 1,
    vaneColor: number,
    vaneVariant: VaneVariantId = 'standard',
    skin?: SuitSkinDef,
    darkSector = false
  ): PlayerRig {
    const root = new THREE.Group();
    const trimColor = playerIndex === 0 ? (skin?.trimHex ?? 0x2563eb) : 0xf4685b;
    const coatColor = playerIndex === 0 ? (skin?.coatHex ?? 0xf1f5f9) : 0xfff1ee;
    const baseVisorColor = playerIndex === 0 ? (skin?.visorHex ?? 0x7dd3fc) : 0xfda4af;
    const scarfColor = playerIndex === 0 ? (skin?.scarfHex ?? trimColor) : 0xf4685b;

    root.add(this.createContactShadow(0.56, 0.56));

    // AAA Occlusion X-Ray Silhouette (renders ONLY pixels hidden behind cabins, walls, or pillars!)
    const xrayMat = this.m(
      new THREE.MeshBasicMaterial({
        color: trimColor,
        transparent: true,
        opacity: 0.44,
        depthTest: true,
        depthWrite: false,
        depthFunc: THREE.GreaterDepth,
      })
    );
    const xrayMesh = new THREE.Mesh(this.g(new THREE.CapsuleGeometry(0.32, 0.72, 4, 8)), xrayMat);
    xrayMesh.position.y = 0.74;
    xrayMesh.renderOrder = 95;
    root.add(xrayMesh);

    // GPU anti-aliased diegetic HP arc + Bleed wave + Aim notch ground ring
    const ringGeo = this.g(new THREE.PlaneGeometry(2.08, 2.08));
    ringGeo.rotateX(-Math.PI / 2);
    const groundRingMat = this.m(
      createDiegeticPlayerRingMaterial(playerIndex === 0 ? 0x38bdf8 : 0xfb7185)
    );
    const ringMesh = new THREE.Mesh(ringGeo, groundRingMat);
    ringMesh.position.y = 0.045;
    root.add(ringMesh);

    // Diegetic Dash charge pips orbiting rear of ground ring
    const dashPips: THREE.Mesh[] = [];
    const pipGeo = this.g(new THREE.CircleGeometry(0.11, 10));
    pipGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const pipMat = this.m(
        new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 })
      );
      const pip = new THREE.Mesh(pipGeo, pipMat);
      pip.position.set(-0.4 + i * 0.27, 0.06, 1.05);
      pip.visible = i < 2;
      root.add(pip);
      dashPips.push(pip);
    }

    // GLSL radial revive progress ring (visible when downed in 2P co-op)
    const revGeo = this.g(new THREE.PlaneGeometry(2.65, 2.65));
    revGeo.rotateX(-Math.PI / 2);
    const reviveRingMat = this.m(createReviveArcMaterial());
    const reviveRing = new THREE.Mesh(revGeo, reviveRingMat);
    reviveRing.position.y = 0.07;
    reviveRing.visible = false;
    root.add(reviveRing);

    // Articulated Field Sweeper Body
    const body = new THREE.Group();
    root.add(body);

    const coatMat = this.m(
      new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.58, metalness: 0.14 })
    );
    const trimMat = this.m(
      new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.36, metalness: 0.35 })
    );
    const darkMat = this.m(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.25 })
    );
    const headMat = this.m(
      new THREE.MeshStandardMaterial({ color: 0x243247, roughness: 0.2, metalness: 0.78 })
    );

    // Articulated Boots (walk-stride cycle driven in GameEngine!) with tread soles & knee guards
    const bootGeo = this.g(makeChamferedBoxGeometry(0.26, 0.3, 0.32, 0.03, 0.05));
    const soleGeo = this.g(new THREE.BoxGeometry(0.29, 0.06, 0.34));
    const soleMat = this.m(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92 }));
    const kneeGeo = this.g(makeChamferedBoxGeometry(0.11, 0.12, 0.2, 0.02, 0.03));
    const bootL = new THREE.Mesh(bootGeo, darkMat);
    bootL.position.set(0, 0.03, -0.17);
    const soleL = new THREE.Mesh(soleGeo, soleMat);
    soleL.position.set(0.01, -0.01, 0);
    const kneeL = new THREE.Mesh(kneeGeo, trimMat);
    kneeL.position.set(0.11, 0.24, 0);
    bootL.add(soleL, kneeL);
    const bootR = new THREE.Mesh(bootGeo, darkMat);
    bootR.position.set(0, 0.03, 0.17);
    const soleR = new THREE.Mesh(soleGeo, soleMat);
    soleR.position.set(0.01, -0.01, 0);
    const kneeR = new THREE.Mesh(kneeGeo, trimMat);
    kneeR.position.set(0.11, 0.24, 0);
    bootR.add(soleR, kneeR);
    body.add(bootL, bootR);

    // Flared alpine parka coat hem + torso
    const hemGeo = this.g(makeChamferedBoxGeometry(0.62, 0.24, 0.74, 0.05, 0.12));
    const hem = new THREE.Mesh(hemGeo, coatMat);
    hem.position.y = 0.22;
    body.add(hem);

    const torsoGeo = this.g(makeChamferedBoxGeometry(0.56, 0.66, 0.68, 0.08, 0.12));
    const torso = new THREE.Mesh(torsoGeo, coatMat);
    torso.position.y = 0.36;
    torso.castShadow = true;
    body.add(torso);

    // Tactical waist utility belt + side field pouches + buckle
    const beltGeo = this.g(makeChamferedBoxGeometry(0.61, 0.11, 0.73, 0.02, 0.06));
    const belt = new THREE.Mesh(beltGeo, darkMat);
    belt.position.y = 0.42;
    body.add(belt);
    const buckleGeo = this.g(new THREE.BoxGeometry(0.07, 0.1, 0.15));
    const buckleMat = this.m(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.85 }));
    const buckle = new THREE.Mesh(buckleGeo, buckleMat);
    buckle.position.set(0.3, 0.47, 0);
    body.add(buckle);
    const pouchGeo = this.g(makeChamferedBoxGeometry(0.14, 0.17, 0.12, 0.02, 0.03));
    const pouchL = new THREE.Mesh(pouchGeo, darkMat);
    pouchL.position.set(0.06, 0.38, -0.37);
    const pouchR = new THREE.Mesh(pouchGeo, darkMat);
    pouchR.position.set(0.06, 0.38, 0.37);
    body.add(pouchL, pouchR);

    // Crossed chest harness straps + glowing sternum Phase-Seal diamond core!
    const strapGeo = this.g(new THREE.BoxGeometry(0.08, 0.46, 0.12));
    const strapL = new THREE.Mesh(strapGeo, darkMat);
    strapL.position.set(0.28, 0.74, -0.15);
    strapL.rotation.x = 0.28;
    const strapR = new THREE.Mesh(strapGeo, darkMat);
    strapR.position.set(0.28, 0.74, 0.15);
    strapR.rotation.x = -0.28;
    body.add(strapL, strapR);

    const coreBezel = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.1, 0.11, 0.06, 6)), darkMat);
    coreBezel.rotation.z = Math.PI / 2;
    coreBezel.position.set(0.29, 0.72, 0);
    const phaseCoreMat = this.m(new THREE.MeshBasicMaterial({ color: baseVisorColor }));
    const phaseCore = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.068, 0)), phaseCoreMat);
    phaseCore.position.set(0.32, 0.72, 0);
    body.add(coreBezel, phaseCore);

    // High-contrast collar/shoulder storm yoke + sculpted scarf knot!
    const trimGeo = this.g(makeChamferedBoxGeometry(0.64, 0.17, 0.76, 0.04, 0.09));
    const collar = new THREE.Mesh(trimGeo, trimMat);
    collar.position.y = 0.89;
    body.add(collar);
    const scarfKnotMat = this.m(new THREE.MeshStandardMaterial({ color: scarfColor, roughness: 0.68, metalness: 0.08 }));
    const scarfRing = new THREE.Mesh(this.g(new THREE.TorusGeometry(0.27, 0.085, 8, 18)), scarfKnotMat);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, 1.03, 0);
    body.add(scarfRing);

    // Radio backpack + dual battery cells + telemetry strip + flexible whip antenna
    const packGeo = this.g(makeChamferedBoxGeometry(0.26, 0.52, 0.48, 0.04, 0.07));
    const pack = new THREE.Mesh(packGeo, trimMat);
    pack.position.set(-0.34, 0.46, 0);
    body.add(pack);
    const cellGeo = this.g(new THREE.CylinderGeometry(0.07, 0.07, 0.36, 8));
    const cellL = new THREE.Mesh(cellGeo, darkMat);
    cellL.position.set(-0.46, 0.72, -0.14);
    const cellR = new THREE.Mesh(cellGeo, darkMat);
    cellR.position.set(-0.46, 0.72, 0.14);
    const packLed = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(0.05, 0.12, 0.24)),
      phaseCoreMat
    );
    packLed.position.set(-0.47, 0.84, 0);
    body.add(cellL, cellR, packLed);

    const antenna = new THREE.Group();
    antenna.position.set(-0.4, 0.96, -0.16);
    const antBase = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.045, 0.055, 0.08, 6)), darkMat);
    antBase.position.y = 0.04;
    const antPole = new THREE.Mesh(
      this.g(new THREE.CylinderGeometry(0.014, 0.024, 0.62, 6)),
      darkMat
    );
    antPole.position.y = 0.34;
    const antTip = new THREE.Mesh(
      this.g(new THREE.SphereGeometry(0.04, 8, 8)),
      this.m(new THREE.MeshBasicMaterial({ color: baseVisorColor }))
    );
    antTip.position.y = 0.66;
    antenna.add(antBase, antPole, antTip);
    body.add(antenna);

    // Articulated Arms with rounded shoulder pauldrons & armored forearm gauntlet cuffs
    const armGeo = this.g(makeChamferedBoxGeometry(0.22, 0.44, 0.2, 0.03, 0.06));
    const pauldronGeo = this.g(makeChamferedBoxGeometry(0.28, 0.16, 0.26, 0.04, 0.08));
    const cuffGeo = this.g(makeChamferedBoxGeometry(0.25, 0.14, 0.23, 0.02, 0.04));
    const armL = new THREE.Group();
    armL.position.set(0.06, 0.84, -0.42);
    const armLMesh = new THREE.Mesh(armGeo, coatMat);
    armLMesh.position.y = -0.32;
    const pauldL = new THREE.Mesh(pauldronGeo, trimMat);
    pauldL.position.set(0, -0.02, -0.02);
    const cuffL = new THREE.Mesh(cuffGeo, darkMat);
    cuffL.position.set(0.02, -0.38, 0);
    armL.add(armLMesh, pauldL, cuffL);
    body.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.06, 0.84, 0.42);
    const armRMesh = new THREE.Mesh(armGeo, coatMat);
    armRMesh.position.y = -0.32;
    const pauldR = new THREE.Mesh(pauldronGeo, trimMat);
    pauldR.position.set(0, -0.02, 0.02);
    const cuffR = new THREE.Mesh(cuffGeo, darkMat);
    cuffR.position.set(0.02, -0.38, 0);
    armR.add(armRMesh, pauldR, cuffR);
    body.add(armR);

    // Articulated Hero Helmet: domed shell, brow visor hood, framed glass visor, ear comm pods & headlamp pod!
    const head = new THREE.Group();
    head.position.y = 1.07;
    body.add(head);

    const headGeo = this.g(makeChamferedBoxGeometry(0.46, 0.42, 0.46, 0.11, 0.15));
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.castShadow = true;
    head.add(headMesh);

    const crestGeo = this.g(makeChamferedBoxGeometry(0.32, 0.09, 0.16, 0.02, 0.04));
    const crest = new THREE.Mesh(crestGeo, trimMat);
    crest.position.set(-0.02, 0.37, 0);
    head.add(crest);

    const browGeo = this.g(makeChamferedBoxGeometry(0.16, 0.07, 0.44, 0.02, 0.04));
    const brow = new THREE.Mesh(browGeo, darkMat);
    brow.position.set(0.18, 0.28, 0);
    head.add(brow);

    const visorFrame = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.1, 0.19, 0.38)), darkMat);
    visorFrame.position.set(0.2, 0.19, 0);
    const visorGeo = this.g(new THREE.BoxGeometry(0.11, 0.13, 0.33));
    const visorMat = this.m(new THREE.MeshBasicMaterial({ color: baseVisorColor }));
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0.22, 0.19, 0);
    head.add(visorFrame, visor);

    const earGeo = this.g(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 10));
    earGeo.rotateX(Math.PI / 2);
    const earL = new THREE.Mesh(earGeo, darkMat);
    earL.position.set(-0.02, 0.19, -0.24);
    const earR = new THREE.Mesh(earGeo, darkMat);
    earR.position.set(-0.02, 0.19, 0.24);
    const earLedGeo = this.g(new THREE.CircleGeometry(0.036, 8));
    const earLedMat = phaseCoreMat;
    const earLedL = new THREE.Mesh(earLedGeo, earLedMat);
    earLedL.position.set(-0.02, 0.19, -0.29);
    earLedL.rotation.y = Math.PI;
    const earLedR = new THREE.Mesh(earLedGeo, earLedMat);
    earLedR.position.set(-0.02, 0.19, 0.29);
    head.add(earL, earR, earLedL, earLedR);

    const lampPod = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.12, 0.08, 0.14)), darkMat);
    lampPod.position.set(0.21, 0.34, 0);
    const lampLens = new THREE.Mesh(
      this.g(new THREE.CircleGeometry(0.032, 8)),
      this.m(new THREE.MeshBasicMaterial({ color: 0xfff7dc }))
    );
    lampLens.rotation.y = Math.PI / 2;
    lampLens.position.set(0.275, 0.34, 0);
    head.add(lampPod, lampLens);

    const lampGeo = this.g(new THREE.ConeGeometry(2.1, 6.0, 20, 1, true));
    lampGeo.rotateZ(Math.PI * 0.5);
    lampGeo.translate(3.05, 0, 0);
    const headlampMat = this.m(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uOpacity: { value: darkSector ? 0.22 : 0.0 },
          uColor: { value: new THREE.Color(0xfff1cc) },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalV;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormalV = normalize(normalMatrix * normal);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          uniform vec3 uColor;
          varying vec2 vUv;
          varying vec3 vNormalV;
          varying vec3 vViewDir;
          void main() {
            if (uOpacity <= 0.005) discard;
            float along = clamp(vUv.y, 0.0, 1.0);
            float distFade = pow(1.0 - along, 1.72) * smoothstep(0.0, 0.16, along);
            float edgeFade = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.85);
            float alpha = distFade * edgeFade * uOpacity;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      })
    );
    const headlampMesh = new THREE.Mesh(lampGeo, headlampMat);
    headlampMesh.position.set(0.24, 0.14, 0);
    headlampMesh.visible = darkSector;
    head.add(headlampMesh);

    // THE RESONANCE VANE — chamfered tungsten riot-slab + acoustic tuning bevel!
    const vanePivot = new THREE.Group();
    vanePivot.position.set(0.12, 0.68, 0.28);
    body.add(vanePivot);

    const metalMaps = this.texFactory.createBrushedMetalMaps('#a4b2c4');
    const vaneBladeMat = this.m(
      new THREE.MeshStandardMaterial({
        map: metalMaps.map,
        normalMap: metalMaps.normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.24,
        metalness: 0.88,
      })
    );
    const vaneBevelMat = this.m(
      new THREE.MeshStandardMaterial({
        color: vaneColor,
        emissive: vaneColor,
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.6,
      })
    );
    const slabGeo = this.g(makeChamferedBoxGeometry(0.22, 0.98, 0.68, 0.04, 0.09));
    const slab = new THREE.Mesh(slabGeo, vaneBladeMat);
    slab.position.set(0.46, -0.46, 0);
    slab.castShadow = true;
    vanePivot.add(slab);

    // Recessed dark acoustic tuning slot + dual clamping guard brackets + grip handle!
    const slotGeo = this.g(new THREE.BoxGeometry(0.245, 0.68, 0.14));
    const slot = new THREE.Mesh(slotGeo, darkMat);
    slot.position.set(0.46, 0.03, 0);
    const bracketGeo = this.g(new THREE.BoxGeometry(0.27, 0.09, 0.72));
    const brkTop = new THREE.Mesh(bracketGeo, darkMat);
    brkTop.position.set(0.46, 0.32, 0);
    const brkBot = new THREE.Mesh(bracketGeo, darkMat);
    brkBot.position.set(0.46, -0.26, 0);
    const grip = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8)), darkMat);
    grip.position.set(0.3, -0.02, 0);
    vanePivot.add(slot, brkTop, brkBot, grip);

    const bevelGeo = this.g(new THREE.BoxGeometry(0.075, 1.04, 0.74));
    const bevel = new THREE.Mesh(bevelGeo, vaneBevelMat);
    bevel.position.set(0.57, 0.03, 0);
    const edgeStripGeo = this.g(new THREE.BoxGeometry(0.09, 0.64, 0.06));
    const edgeStrip = new THREE.Mesh(edgeStripGeo, vaneBevelMat);
    edgeStrip.position.set(0.59, 0.03, 0);
    vanePivot.add(bevel, edgeStrip);
    const vaneExtras = buildVariantVaneExtras(vaneVariant, vaneColor);
    for (const geo of vaneExtras.geometries) this.g(geo);
    for (const mat of vaneExtras.materials) this.m(mat);
    vanePivot.add(vaneExtras.group);

    // Verlet-physics trailing field scarf!
    const scarf = new VerletScarf(scarfColor);

    // Custom GLSL Hexagonal Fresnel Resonance Vane Shield Barrier!
    const arcGeo = this.g(new THREE.CylinderGeometry(1.22, 1.22, 1.48, 28, 1, true, -0.96 + Math.PI * 0.5, 1.92));
    const shieldShaderMat = this.m(createResonanceShieldMaterial(vaneColor));
    const shieldArcMesh = new THREE.Mesh(arcGeo, shieldShaderMat);
    shieldArcMesh.position.y = 0.78;
    body.add(shieldArcMesh);

    // Custom GLSL Kinetic Crescent Slash Trail!
    const slashGeo = this.g(new THREE.PlaneGeometry(5.3, 5.3));
    slashGeo.rotateX(-Math.PI / 2);
    const slashMat = this.m(createKineticSlashMaterial(vaneColor));
    const slashMesh = new THREE.Mesh(slashGeo, slashMat);
    slashMesh.position.y = 0.76;
    body.add(slashMesh);

    // Batch rigid decorative sub-meshes inside torso & articulated limb groups (keeps live hit-flash/visor mats!)
    const rigPreserveMats = new Set<THREE.Material>([coatMat, phaseCoreMat, visorMat, vaneBevelMat]);
    batchStaticGroup(body, {
      excludeObjects: new Set<THREE.Object3D>([head, armL, armR, bootL, bootR, antenna, vanePivot, shieldArcMesh, slashMesh]),
      preserveMaterials: rigPreserveMats,
      outGeos: this.geometries,
      outMats: this.materials,
    });
    for (const part of [head, armL, armR, bootL, bootR, antenna, vanePivot]) {
      batchStaticGroup(part, {
        preserveMaterials: rigPreserveMats,
        outGeos: this.geometries,
        outMats: this.materials,
      });
    }

    return {
      root,
      body,
      head,
      bootL,
      bootR,
      armL,
      armR,
      antenna,
      visorMat,
      phaseCoreMat,
      baseVisorColor,
      headlampMesh,
      headlampMat,
      scarf,
      vanePivot,
      vaneBladeMat,
      vaneBevelMat,
      shieldArcMesh,
      shieldShaderMat,
      slashMesh,
      slashMat,
      groundRingMat,
      dashPips,
      reviveRing,
      reviveRingMat,
      coatMat,
      headMat,
    };
  }

  buildBotRig(lensColor: number): BotRig {
    const root = new THREE.Group();
    root.add(this.createContactShadow(0.38, 0.36));

    const cube = new THREE.Group();
    cube.position.y = 1.45;
    root.add(cube);

    const shellGeo = this.g(makeChamferedBoxGeometry(0.5, 0.44, 0.5, 0.07, 0.12));
    const shellMat = this.m(
      new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.3, metalness: 0.48 })
    );
    const darkTrimMat = this.m(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.62 })
    );
    const shell = new THREE.Mesh(shellGeo, shellMat);
    shell.position.y = -0.22;
    shell.castShadow = true;
    cube.add(shell);

    // Armored equatorial bumper collar + recessed dark optic bezel!
    const bumper = new THREE.Mesh(this.g(makeChamferedBoxGeometry(0.54, 0.09, 0.54, 0.02, 0.09)), darkTrimMat);
    bumper.position.y = -0.05;
    cube.add(bumper);

    const bezelGeo = this.g(new THREE.CylinderGeometry(0.17, 0.18, 0.09, 14));
    bezelGeo.rotateZ(Math.PI / 2);
    const bezel = new THREE.Mesh(bezelGeo, darkTrimMat);
    bezel.position.set(0.24, 0, 0);
    cube.add(bezel);

    const lensGeo = this.g(new THREE.SphereGeometry(0.125, 12, 12));
    const lensMat = this.m(new THREE.MeshBasicMaterial({ color: lensColor }));
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(0.26, 0, 0);
    cube.add(lens);

    // Dual swept stabilizer winglets + dorsal micro-antenna
    const wingGeo = this.g(makeChamferedBoxGeometry(0.22, 0.06, 0.86, 0.015, 0.04));
    const wing = new THREE.Mesh(wingGeo, darkTrimMat);
    wing.position.set(-0.08, 0.03, 0);
    cube.add(wing);

    const wingTipGeo = this.g(new THREE.BoxGeometry(0.12, 0.14, 0.05));
    const wtL = new THREE.Mesh(wingTipGeo, lensMat);
    wtL.position.set(-0.1, 0.09, -0.43);
    const wtR = new THREE.Mesh(wingTipGeo, lensMat);
    wtR.position.set(-0.1, 0.09, 0.43);
    cube.add(wtL, wtR);

    const ant = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.012, 0.02, 0.34, 6)), darkTrimMat);
    ant.position.set(-0.14, 0.36, 0.1);
    const antTip = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.03, 8, 8)), lensMat);
    antTip.position.set(-0.14, 0.54, 0.1);
    cube.add(ant, antTip);

    // Soft downward acoustic hover thruster halo
    const thrustGeo = this.g(new THREE.RingGeometry(0.14, 0.23, 18));
    thrustGeo.rotateX(-Math.PI / 2);
    const thrustMat = this.m(
      new THREE.MeshBasicMaterial({ color: lensColor, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    );
    const thrusterRing = new THREE.Mesh(thrustGeo, thrustMat);
    thrusterRing.position.y = -0.28;
    cube.add(thrusterRing);

    const pingGeo = this.g(new THREE.RingGeometry(0.45, 0.6, 20));
    pingGeo.rotateX(-Math.PI / 2);
    const pingMat = this.m(new THREE.MeshBasicMaterial({ color: lensColor, transparent: true, opacity: 0 }));
    const pingRing = new THREE.Mesh(pingGeo, pingMat);
    pingRing.position.y = 1.4;
    root.add(pingRing);

    // Batch KESTREL-4 static shell/bumper/bezel/wings/antenna while preserving live lensMat & thrusterRing!
    batchStaticGroup(cube, {
      excludeObjects: new Set<THREE.Object3D>([thrusterRing]),
      preserveMaterials: new Set<THREE.Material>([lensMat]),
      outGeos: this.geometries,
      outMats: this.materials,
    });

    return { root, cube, thrusterRing, lensMat, pingRing, pingMat };
  }

  buildEnemyRig(archetype: EnemyArchetype, elite?: 'overcharged' | 'cryo' | 'volatile'): EnemyRig {
    const root = new THREE.Group();
    const radius = archetype === 'breacher' ? 0.56 : archetype === 'turret' ? 0.54 : archetype === 'parasite' ? 0.34 : 0.44;
    root.add(this.createContactShadow(radius * 1.12));

    // Subtle enemy X-ray outline ONLY behind tall cover/cabins (zero clutter in open sightlines!)
    const exMat = this.m(
      new THREE.MeshBasicMaterial({
        color: archetype === 'shield_beacon' ? 0x2dd4bf : 0xf43f5e,
        transparent: true,
        opacity: 0.26,
        depthTest: true,
        depthWrite: false,
        depthFunc: THREE.GreaterDepth,
      })
    );
    const exMesh = new THREE.Mesh(this.g(new THREE.CapsuleGeometry(radius * 0.62, 0.56, 3, 6)), exMat);
    exMesh.position.y = 0.68;
    exMesh.renderOrder = 94;
    root.add(exMesh);

    const body = new THREE.Group();
    root.add(body);

    const palette: Record<EnemyArchetype, number> = {
      grunt: 0x475569,
      breacher: 0x9a3412,
      sniper: 0x881337,
      dasher: 0xbe185d,
      turret: 0x334155,
      parasite: 0xd97706,
      mortar_trooper: 0x7c2d12,
      shield_beacon: 0x0f766e,
    };

    const primaryMat = this.m(
      new THREE.MeshStandardMaterial({ color: palette[archetype], roughness: 0.58, metalness: 0.28 })
    );
    const accentColor =
      archetype === 'sniper'
        ? 0xf43f5e
        : archetype === 'breacher' || archetype === 'mortar_trooper'
          ? 0xf97316
          : archetype === 'dasher'
            ? 0xfb7185
            : archetype === 'shield_beacon'
              ? 0x2dd4bf
              : 0xfbbf24;
    const eyeMat = this.m(new THREE.MeshBasicMaterial({ color: accentColor }));

    let shieldMesh: THREE.Mesh | undefined;

    if (archetype === 'turret') {
      const baseGeo = this.g(new THREE.CylinderGeometry(0.48, 0.62, 0.52, 8));
      const base = new THREE.Mesh(baseGeo, primaryMat);
      base.position.y = 0.26;
      base.castShadow = true;
      body.add(base);
      // 3 tripod anchor struts + brass heat-sink collar!
      const strutMat = this.m(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.6 }));
      const strutGeo = this.g(new THREE.BoxGeometry(0.68, 0.14, 0.16));
      for (let s = 0; s < 3; s++) {
        const st = new THREE.Mesh(strutGeo, strutMat);
        const a = (s / 3) * Math.PI * 2;
        st.position.set(Math.cos(a) * 0.42, 0.1, Math.sin(a) * 0.42);
        st.rotation.y = -a;
        st.rotation.z = -0.22;
        body.add(st);
      }
      const heatCollar = new THREE.Mesh(this.g(new THREE.TorusGeometry(0.46, 0.055, 6, 16)), eyeMat);
      heatCollar.rotation.x = Math.PI / 2;
      heatCollar.position.y = 0.54;
      body.add(heatCollar);
      const headGeo = this.g(makeChamferedBoxGeometry(0.7, 0.46, 0.54, 0.06, 0.09));
      const head = new THREE.Mesh(headGeo, primaryMat);
      head.position.y = 0.58;
      head.castShadow = true;
      body.add(head);
      const barrelGeo = this.g(new THREE.CylinderGeometry(0.085, 0.11, 0.86, 8));
      barrelGeo.rotateZ(Math.PI / 2);
      const barrel = new THREE.Mesh(barrelGeo, strutMat);
      barrel.position.set(0.52, 0.78, 0);
      const muzzle = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.115, 0.115, 0.12, 8)), eyeMat);
      muzzle.rotation.z = Math.PI / 2;
      muzzle.position.set(0.92, 0.78, 0);
      body.add(barrel, muzzle);
    } else if (archetype === 'parasite') {
      const coreGeo = this.g(new THREE.OctahedronGeometry(0.32, 0));
      const core = new THREE.Mesh(coreGeo, primaryMat);
      core.position.y = 0.52;
      core.castShadow = true;
      body.add(core);
      const eye = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.11, 8, 8)), eyeMat);
      eye.position.set(0.24, 0.54, 0);
      body.add(eye);
    } else if (archetype === 'shield_beacon') {
      // Hovering hexagonal teal support pylon drone + healing aura ring!
      const pylon = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.34, 0.28, 0.96, 6)), primaryMat);
      pylon.position.y = 0.85;
      pylon.castShadow = true;
      body.add(pylon);
      const ring = new THREE.Mesh(this.g(new THREE.TorusGeometry(0.56, 0.06, 6, 18)), eyeMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.y = 0.9;
      body.add(ring);
      const crossA = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.95, 0.08, 0.08)), eyeMat);
      crossA.position.y = 1.48;
      const crossB = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.08, 0.08, 0.95)), eyeMat);
      crossB.position.y = 1.48;
      body.add(crossA, crossB);
      const auraGeo = this.g(new THREE.RingGeometry(1.1, 1.25, 24));
      auraGeo.rotateX(-Math.PI / 2);
      const aura = new THREE.Mesh(
        auraGeo,
        this.m(new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.45 }))
      );
      aura.position.y = 0.05;
      root.add(aura);
    } else if (archetype === 'mortar_trooper') {
      // Heavy lobber silhouette with angled dorsal mortar tube!
      const torso = new THREE.Mesh(this.g(makeChamferedBoxGeometry(0.56, 0.82, 0.68, 0.06, 0.1)), primaryMat);
      torso.position.y = 0.28;
      torso.castShadow = true;
      body.add(torso);
      const head = new THREE.Mesh(this.g(makeChamferedBoxGeometry(0.4, 0.36, 0.4, 0.05, 0.08)), primaryMat);
      head.position.y = 1.1;
      head.castShadow = true;
      body.add(head);
      const collar = new THREE.Mesh(this.g(new THREE.TorusGeometry(0.38, 0.06, 6, 16)), eyeMat);
      collar.rotation.x = Math.PI * 0.5;
      collar.position.y = 1.02;
      body.add(collar);
      const tube = new THREE.Mesh(
        this.g(new THREE.CylinderGeometry(0.14, 0.16, 0.95, 10)),
        this.m(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 }))
      );
      tube.position.set(-0.24, 1.15, 0.26);
      tube.rotation.z = -0.58;
      tube.castShadow = true;
      body.add(tube);
      const eye = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.1, 0.1, 0.28)), eyeMat);
      eye.position.set(0.22, 1.26, 0);
      body.add(eye);
    } else {
      const scale = archetype === 'breacher' ? 1.24 : archetype === 'dasher' ? 0.96 : 1.0;
      const armorDarkMat = this.m(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.62, metalness: 0.35 }));
      // Grounded tactical boots!
      const eBootGeo = this.g(makeChamferedBoxGeometry(0.22 * scale, 0.26 * scale, 0.24 * scale, 0.02, 0.04));
      const eBootL = new THREE.Mesh(eBootGeo, armorDarkMat);
      eBootL.position.set(0, 0.02, -0.15 * scale);
      const eBootR = new THREE.Mesh(eBootGeo, armorDarkMat);
      eBootR.position.set(0, 0.02, 0.15 * scale);
      body.add(eBootL, eBootR);

      const torsoGeo = this.g(makeChamferedBoxGeometry(0.52 * scale, 0.74 * scale, 0.62 * scale, 0.07, 0.11));
      const torso = new THREE.Mesh(torsoGeo, primaryMat);
      torso.position.y = 0.26 * scale;
      torso.castShadow = true;
      body.add(torso);

      // Shoulder armor yoke & utility belt
      const eBelt = new THREE.Mesh(
        this.g(makeChamferedBoxGeometry(0.57 * scale, 0.1 * scale, 0.67 * scale, 0.02, 0.06)),
        armorDarkMat
      );
      eBelt.position.y = 0.36 * scale;
      const eYoke = new THREE.Mesh(
        this.g(makeChamferedBoxGeometry(0.58 * scale, 0.16 * scale, 0.76 * scale, 0.03, 0.08)),
        armorDarkMat
      );
      eYoke.position.y = 0.84 * scale;
      body.add(eBelt, eYoke);

      const headGeo = this.g(makeChamferedBoxGeometry(0.38 * scale, 0.36 * scale, 0.38 * scale, 0.07, 0.1));
      const head = new THREE.Mesh(headGeo, primaryMat);
      head.position.y = 0.26 * scale + 0.74 * scale;
      head.castShadow = true;
      body.add(head);

      const visorFrame = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(0.1 * scale, 0.15 * scale, 0.31 * scale)),
        armorDarkMat
      );
      visorFrame.position.set(0.18 * scale, 0.44 * scale + 0.74 * scale, 0);
      const eyeGeo = this.g(new THREE.BoxGeometry(0.11 * scale, 0.095 * scale, 0.25 * scale));
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(0.2 * scale, 0.44 * scale + 0.74 * scale, 0);
      body.add(visorFrame, eye);

      if (archetype === 'grunt') {
        // Tactical carbine silhouette so Grunts read cleanly as ranged outpost sentries
        const carbine = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.68, 0.1, 0.1)), armorDarkMat);
        carbine.position.set(0.36, 0.68, 0.28);
        body.add(carbine);
      }

      if (archetype === 'dasher') {
        // Twin swept rear sprint thruster fins!
        const finGeo = this.g(new THREE.BoxGeometry(0.42, 0.12, 0.08));
        const fL = new THREE.Mesh(finGeo, eyeMat);
        fL.position.set(-0.34, 0.72, -0.22);
        fL.rotation.z = 0.45;
        const fR = new THREE.Mesh(finGeo, eyeMat);
        fR.position.set(-0.34, 0.72, 0.22);
        fR.rotation.z = 0.45;
        body.add(fL, fR);
      }

      if (archetype === 'sniper') {
        const gunGeo = this.g(new THREE.BoxGeometry(1.24, 0.1, 0.1));
        const gunMat = this.m(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
        const gun = new THREE.Mesh(gunGeo, gunMat);
        gun.position.set(0.46, 0.72, 0.26);
        body.add(gun);
        const stock = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.28, 0.18, 0.12)), armorDarkMat);
        stock.position.set(-0.18, 0.68, 0.26);
        const scope = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 8)), armorDarkMat);
        scope.rotation.z = Math.PI / 2;
        scope.position.set(0.56, 0.85, 0.26);
        const optic = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.085, 8, 8)), eyeMat);
        optic.position.set(0.75, 0.85, 0.26);
        body.add(stock, scope, optic);
      }

      if (archetype === 'breacher') {
        const sGeo = this.g(makeChamferedBoxGeometry(0.16, 1.18, 0.98, 0.04, 0.07));
        const sMat = this.m(
          new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.36, metalness: 0.68 })
        );
        shieldMesh = new THREE.Mesh(sGeo, sMat);
        shieldMesh.position.set(0.56, 0.1, 0);
        shieldMesh.castShadow = true;
        const slit = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.2, 0.11, 0.56)), eyeMat);
        slit.position.set(0.02, 0.84, 0);
        const bumperBar = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.2, 0.14, 0.92)), armorDarkMat);
        bumperBar.position.set(0.02, 0.26, 0);
        shieldMesh.add(slit, bumperBar);
        body.add(shieldMesh);
        // Diegetic emerald rear-flank weak-spot arc teaching players to circle the shield!
        const flankGeo = this.g(new THREE.RingGeometry(0.76, 0.92, 14, 1, Math.PI * 0.62, Math.PI * 0.76));
        flankGeo.rotateX(-Math.PI / 2);
        const flankMat = this.m(
          new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
        );
        const flankArc = new THREE.Mesh(flankGeo, flankMat);
        flankArc.position.y = 0.05;
        body.add(flankArc);
      }
    }

    // Batch rigid enemy sub-meshes into ~2–3 draw calls (keeps primaryMat hit-flash & shieldMesh untouched!)
    batchStaticGroup(body, {
      excludeObjects: shieldMesh ? new Set<THREE.Object3D>([shieldMesh]) : undefined,
      preserveMaterials: new Set<THREE.Material>([primaryMat]),
      outGeos: this.geometries,
      outMats: this.materials,
    });

    // Animated GLSL laser telegraph sightline!
    const lineLen = archetype === 'sniper' ? 22 : archetype === 'dasher' ? 5.5 : 9.2;
    const lineGeo = this.g(new THREE.PlaneGeometry(lineLen, archetype === 'sniper' ? 0.24 : 0.28));
    lineGeo.rotateX(-Math.PI / 2);
    lineGeo.translate(lineLen * 0.5, 0, 0);
    const telegraphMat = this.m(createLaserTelegraphMaterial(accentColor));
    const telegraphLine = new THREE.Mesh(lineGeo, telegraphMat);
    telegraphLine.position.y = 0.12;
    root.add(telegraphLine);

    // Soft tactical stealth vision cone shown while enemy is unalerted!
    const coneLen = archetype === 'sniper' ? 9.5 : 6.2;
    const vGeo = this.g(new THREE.PlaneGeometry(coneLen, 4.2));
    vGeo.rotateX(-Math.PI / 2);
    vGeo.translate(coneLen * 0.5, 0, 0);
    const visionMat = this.m(createVisionConeMaterial(0xfbbf24));
    const visionCone = new THREE.Mesh(vGeo, visionMat);
    visionCone.position.y = 0.07;
    body.add(visionCone);

    // Blooming muzzle charge glint sphere (signals exact firing moment for Perfect Deflect!)
    const chargeMat = this.m(
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })
    );
    const chargeBulb = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.24, 10, 10)), chargeMat);
    chargeBulb.position.set(archetype === 'sniper' ? 1.05 : 0.62, 0.78, archetype === 'sniper' ? 0.25 : 0);
    body.add(chargeBulb);

    // Diegetic golden expanding parry-window ring flashing right before firing!
    const pRingGeo = this.g(new THREE.RingGeometry(0.32, 0.42, 18));
    const parryRingMat = this.m(
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    const parryRing = new THREE.Mesh(pRingGeo, parryRingMat);
    parryRing.position.copy(chargeBulb.position);
    body.add(parryRing);

    // KESTREL-4 paint reticle
    const retGeo = this.g(new THREE.RingGeometry(radius + 0.18, radius + 0.3, 12));
    retGeo.rotateX(-Math.PI / 2);
    const retMat = this.m(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }));
    const paintReticle = new THREE.Mesh(retGeo, retMat);
    paintReticle.position.y = 0.07;
    paintReticle.visible = false;
    root.add(paintReticle);

    // Minimal diegetic HP sliver above hurt enemies
    const hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, archetype === 'breacher' ? 2.0 : 1.72, 0);
    hpBarGroup.visible = false;
    const bgGeo = this.g(new THREE.PlaneGeometry(0.9, 0.1));
    const bgMat = this.m(new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
    const fgGeo = this.g(new THREE.PlaneGeometry(0.84, 0.065));
    const fgMat = this.m(new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide }));
    const bg = new THREE.Mesh(bgGeo, bgMat);
    const hpBarFill = new THREE.Mesh(fgGeo, fgMat);
    hpBarFill.position.z = 0.008;
    hpBarGroup.add(bg, hpBarFill);
    root.add(hpBarGroup);

    let eliteRing: THREE.Mesh | undefined;
    if (elite) {
      const eRingGeo = this.g(new THREE.RingGeometry(radius + 0.18, radius + 0.34, 18));
      eRingGeo.rotateX(-Math.PI / 2);
      const eRingMat = this.m(
        new THREE.MeshBasicMaterial({
          color: elite === 'cryo' ? 0x38bdf8 : elite === 'volatile' ? 0xf97316 : 0xf59e0b,
          transparent: true,
          opacity: 0.9,
        })
      );
      eliteRing = new THREE.Mesh(eRingGeo, eRingMat);
      eliteRing.position.y = 0.08;
      root.add(eliteRing);
    }

    return {
      root,
      body,
      telegraphLine,
      telegraphMat,
      chargeBulb,
      chargeMat,
      parryRing,
      parryRingMat,
      visionCone,
      visionMat,
      shieldMesh,
      eliteRing,
      paintReticle,
      primaryMat,
      hpBarFill,
      hpBarGroup,
    };
  }

  buildLoreTerminalMesh(color = 0x38bdf8): { group: THREE.Group; beacon: THREE.Mesh } {
    const group = new THREE.Group();
    group.add(this.createContactShadow(0.72, 0.52));
    const darkTrim = this.m(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 }));
    const plinth = new THREE.Mesh(this.g(makeChamferedBoxGeometry(0.92, 0.16, 0.72, 0.03, 0.06)), darkTrim);
    plinth.receiveShadow = true;
    const base = new THREE.Mesh(
      this.g(makeChamferedBoxGeometry(0.74, 0.72, 0.54, 0.05, 0.08)),
      this.m(new THREE.MeshStandardMaterial({ color: 0x3b4859, roughness: 0.52, metalness: 0.45 }))
    );
    base.position.y = 0.14;
    base.castShadow = true;
    // Dual Cold-War magnetic reel-tape spools mounted on top of the archive housing!
    const reelGeo = this.g(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 12));
    reelGeo.rotateX(Math.PI / 2);
    const reelL = new THREE.Mesh(reelGeo, darkTrim);
    reelL.position.set(-0.18, 0.88, 0.12);
    const reelR = new THREE.Mesh(reelGeo, darkTrim);
    reelR.position.set(0.18, 0.88, 0.12);
    const screen = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(0.5, 0.28, 0.08)),
      this.m(new THREE.MeshBasicMaterial({ color }))
    );
    screen.position.set(0, 0.58, 0.26);
    const beacon = new THREE.Mesh(
      this.g(new THREE.OctahedronGeometry(0.22, 0)),
      this.m(new THREE.MeshBasicMaterial({ color: 0xfef08a }))
    );
    beacon.position.y = 1.42;
    group.add(plinth, base, reelL, reelR, screen, beacon);
    batchStaticGroup(group, {
      excludeObjects: new Set<THREE.Object3D>([beacon]),
      outGeos: this.geometries,
      outMats: this.materials,
    });
    return { group, beacon };
  }

  buildPickupMesh(kind: 'score' | 'stamina' | 'heal'): THREE.Mesh {
    const color = kind === 'heal' ? 0x34d399 : kind === 'stamina' ? 0x38bdf8 : 0xfbbf24;
    const mat = this.m(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }));
    const mesh = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.22, 0)), mat);
    mesh.position.y = 0.55;
    return mesh;
  }

  buildEmpConsoleMesh(): { group: THREE.Group; orb: THREE.Mesh; orbMat: THREE.MeshBasicMaterial } {
    const group = new THREE.Group();
    group.add(this.createContactShadow(0.78, 0.54));
    const bodyMat = this.m(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 }));
    const accentMat = this.m(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.55 }));
    const base = new THREE.Mesh(
      this.g(makeChamferedBoxGeometry(0.84, 0.88, 0.72, 0.06, 0.09)),
      bodyMat
    );
    base.castShadow = true;
    // Dual flanking cylindrical discharge capacitors!
    const capGeo = this.g(new THREE.CylinderGeometry(0.11, 0.13, 0.76, 10));
    const capL = new THREE.Mesh(capGeo, accentMat);
    capL.position.set(-0.48, 0.42, 0);
    const capR = new THREE.Mesh(capGeo, accentMat);
    capR.position.set(0.48, 0.42, 0);
    const orbMat = this.m(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    const orb = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.24, 12, 12)), orbMat);
    orb.position.y = 1.34;
    group.add(base, capL, capR, orb);
    batchStaticGroup(group, {
      excludeObjects: new Set<THREE.Object3D>([orb]),
      outGeos: this.geometries,
      outMats: this.materials,
    });
    return { group, orb, orbMat };
  }

  buildBossRig(bossId: BossId): BossRig {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const primaryColor =
      bossId === 'relay_walker'
        ? 0xea6a34
        : bossId === 'mimic_host'
          ? 0xd65b6c
          : bossId === 'gatekeeper_twins'
            ? 0x64748b
            : bossId === 'cryo_leviathan'
              ? 0x475569
              : 0x3b3348;

    const coreColor =
      bossId === 'relay_walker'
        ? 0x38bdf8
        : bossId === 'mimic_host'
          ? 0x34d399
          : bossId === 'gatekeeper_twins'
            ? 0xffb347
            : bossId === 'cryo_leviathan'
              ? 0xf59e0b
              : 0xf43f5e;

    const primaryMat = this.m(
      new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.45, metalness: 0.42 })
    );
    const coreMat = this.m(
      new THREE.MeshStandardMaterial({
        color: coreColor,
        emissive: coreColor,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    const darkMat = this.m(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.55 })
    );

    let turret: THREE.Group | undefined;
    let walkerLegs: THREE.Mesh[] | undefined;
    let dish: THREE.Mesh | undefined;
    let bioSpines: THREE.Mesh[] | undefined;
    let crown: THREE.Mesh | undefined;
    let halo: THREE.Mesh | undefined;
    let partnerGroup: THREE.Group | undefined;
    let partnerLine: THREE.Mesh | undefined;
    let partnerLineMat: THREE.ShaderMaterial | undefined;
    let partnerMat: THREE.MeshStandardMaterial | undefined;

    if (bossId === 'relay_walker') {
      root.add(this.createContactShadow(1.9, 0.54));
      // 4 sturdy quadruped strider legs with knee pistons & wide snow-grip feet!
      walkerLegs = [];
      const legGeo = this.g(makeChamferedBoxGeometry(0.42, 1.42, 0.42, 0.05, 0.08));
      const footGeo = this.g(makeChamferedBoxGeometry(0.62, 0.18, 0.62, 0.03, 0.08));
      const jointGeo = this.g(new THREE.CylinderGeometry(0.22, 0.22, 0.48, 8));
      jointGeo.rotateZ(Math.PI / 2);
      for (const [lx, lz] of [[-1.02, -0.92], [1.02, -0.92], [-1.02, 0.92], [1.02, 0.92]]) {
        const leg = new THREE.Mesh(legGeo, darkMat);
        leg.position.set(lx, 0.08, lz);
        leg.castShadow = true;
        const foot = new THREE.Mesh(footGeo, primaryMat);
        foot.position.set(0, -0.06, 0);
        const joint = new THREE.Mesh(jointGeo, primaryMat);
        joint.position.set(0, 0.85, 0);
        leg.add(foot, joint);
        body.add(leg);
        walkerLegs.push(leg);
      }
      turret = new THREE.Group();
      turret.position.y = 1.25;
      const hullGeo = this.g(makeChamferedBoxGeometry(2.15, 1.18, 1.88, 0.14, 0.22));
      const hull = new THREE.Mesh(hullGeo, primaryMat);
      hull.castShadow = true;
      turret.add(hull);
      // Armor bumper stripe, recessed sensor housing, dual autocannon barrels & dorsal exhaust vents!
      const bumper = new THREE.Mesh(this.g(makeChamferedBoxGeometry(2.26, 0.2, 1.98, 0.03, 0.1)), darkMat);
      bumper.position.y = 0.2;
      const eyeBezel = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.46, 0.48, 0.22, 14)), darkMat);
      eyeBezel.rotation.z = Math.PI / 2;
      eyeBezel.position.set(1.02, 0.62, 0);
      const eye = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.32, 14, 14)), coreMat);
      eye.position.set(1.08, 0.62, 0);
      const barrelGeo = this.g(new THREE.CylinderGeometry(0.085, 0.1, 0.85, 8));
      barrelGeo.rotateZ(Math.PI / 2);
      const gunL = new THREE.Mesh(barrelGeo, darkMat);
      gunL.position.set(1.18, 0.56, -0.78);
      const gunR = new THREE.Mesh(barrelGeo, darkMat);
      gunR.position.set(1.18, 0.56, 0.78);
      const ventGeo = this.g(new THREE.BoxGeometry(0.55, 0.18, 0.34));
      const ventL = new THREE.Mesh(ventGeo, darkMat);
      ventL.position.set(-0.7, 1.24, -0.52);
      const ventR = new THREE.Mesh(ventGeo, darkMat);
      ventR.position.set(-0.7, 1.24, 0.52);
      turret.add(bumper, eyeBezel, eye, gunL, gunR, ventL, ventR);
      const dishGeo = this.g(new THREE.CylinderGeometry(0.95, 0.22, 0.34, 16));
      dish = new THREE.Mesh(dishGeo, darkMat);
      dish.position.set(-0.22, 1.58, 0);
      dish.rotation.x = 0.55;
      // Pale-slate interior radar bowl + orange safety rim so dish reads crisply overhead!
      const dishFace = new THREE.Mesh(
        this.g(new THREE.CircleGeometry(0.84, 18)),
        this.m(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.3 }))
      );
      dishFace.rotation.x = -Math.PI / 2;
      dishFace.position.y = 0.178;
      const dishRim = new THREE.Mesh(this.g(new THREE.TorusGeometry(0.91, 0.055, 6, 20)), primaryMat);
      dishRim.rotation.x = Math.PI / 2;
      dishRim.position.y = 0.17;
      const dishTip = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 6)), coreMat);
      dishTip.position.set(0, 0.36, 0);
      dish.add(dishFace, dishRim, dishTip);
      turret.add(dish);
      body.add(turret);
    } else if (bossId === 'mimic_host') {
      root.add(this.createContactShadow(1.56, 0.52));
      const podGeo = this.g(new THREE.DodecahedronGeometry(1.2, 0));
      const pod = new THREE.Mesh(podGeo, primaryMat);
      pod.position.y = 1.25;
      pod.castShadow = true;
      body.add(pod);
      const coreFrame = new THREE.Mesh(this.g(new THREE.TorusGeometry(0.68, 0.1, 8, 16)), darkMat);
      coreFrame.rotation.y = Math.PI / 2;
      coreFrame.position.set(0.64, 1.32, 0);
      const core = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.54, 0)), coreMat);
      core.position.set(0.68, 1.32, 0);
      body.add(coreFrame, core);
      // Embedded conservatory glass shards & layered spore collar carapace!
      const shardMat = this.m(
        new THREE.MeshStandardMaterial({ color: 0xa7f3d0, roughness: 0.14, metalness: 0.2, transparent: true, opacity: 0.78 })
      );
      for (const [gx, gy, gz, rx, rz] of [[-0.45, 2.15, -0.35, -0.25, 0.35], [0.22, 2.28, 0.42, 0.28, -0.28], [-0.15, 2.38, 0.1, 0.1, 0.15]]) {
        const sh = new THREE.Mesh(this.g(new THREE.ConeGeometry(0.24, 1.05, 4)), shardMat);
        sh.position.set(gx, gy, gz);
        sh.rotation.set(rx, 0.4, rz);
        body.add(sh);
      }
      const collarPetalGeo = this.g(makeChamferedBoxGeometry(0.56, 0.22, 0.72, 0.04, 0.06));
      for (let p = 0; p < 6; p++) {
        const pa = (p / 6) * Math.PI * 2 + 0.26;
        const pet = new THREE.Mesh(collarPetalGeo, darkMat);
        pet.position.set(Math.cos(pa) * 1.12, 1.38, Math.sin(pa) * 1.12);
        pet.rotation.y = -pa;
        pet.rotation.z = -0.38;
        body.add(pet);
      }
      // Root-tendril anchor pads grounding Mimic-Host physically onto the tile deck
      const rootGeo = this.g(new THREE.CylinderGeometry(0.18, 0.34, 0.42, 6));
      for (let r = 0; r < 4; r++) {
        const ra = (r / 4) * Math.PI * 2 + 0.4;
        const rootPad = new THREE.Mesh(rootGeo, darkMat);
        rootPad.position.set(Math.cos(ra) * 0.88, 0.2, Math.sin(ra) * 0.88);
        body.add(rootPad);
      }
      bioSpines = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spine = new THREE.Mesh(this.g(new THREE.ConeGeometry(0.24, 1.25, 6)), darkMat);
        spine.position.set(Math.cos(a) * 1.16, 0.68, Math.sin(a) * 1.16);
        spine.rotation.order = 'YXZ';
        spine.rotation.y = -a;
        spine.rotation.z = -0.62;
        const tip = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.13, 8, 8)), coreMat);
        tip.position.y = 0.62;
        spine.add(tip);
        body.add(spine);
        bioSpines.push(spine);
      }
    } else if (bossId === 'gatekeeper_twins') {
      root.add(this.createContactShadow(1.6, 0.55));
      const bruiserGeo = this.g(makeChamferedBoxGeometry(1.85, 2.25, 1.9, 0.14, 0.18));
      const bruiser = new THREE.Mesh(bruiserGeo, primaryMat);
      bruiser.castShadow = true;
      body.add(bruiser);
      // Giant front blast shield with crisp metallic trim & warning chevron stripe!
      const shieldGeo = this.g(makeChamferedBoxGeometry(0.32, 2.2, 2.15, 0.06, 0.08));
      const shieldMat = this.m(
        new THREE.MeshStandardMaterial({ color: 0x5c6b7e, roughness: 0.34, metalness: 0.72 })
      );
      const shield = new THREE.Mesh(shieldGeo, shieldMat);
      shield.position.set(1.12, 0.1, 0);
      shield.castShadow = true;
      body.add(shield);
      // Diegetic amber-emerald rear-crit arc behind the Gatekeeper bruiser's shield!
      const rearGeo = this.g(new THREE.RingGeometry(1.48, 1.72, 22, 1, Math.PI * 0.6, Math.PI * 0.8));
      rearGeo.rotateX(-Math.PI / 2);
      const rearMat = this.m(
        new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
      );
      const rearArc = new THREE.Mesh(rearGeo, rearMat);
      rearArc.position.y = 0.06;
      body.add(rearArc);
      const stripe = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.36, 0.24, 1.9)), coreMat);
      stripe.position.set(1.14, 1.38, 0);
      body.add(stripe);
      const rimBot = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.36, 0.14, 2.0)), coreMat);
      rimBot.position.set(1.14, 0.34, 0);
      body.add(rimBot);
      // Angled heavy armored shoulder pauldrons, recessed brow visor & hydraulic legs (brutalist riot-mech!)
      const pauldronGeo = this.g(makeChamferedBoxGeometry(1.18, 0.56, 0.54, 0.06, 0.09));
      for (const sz of [-1, 1]) {
        const pl = new THREE.Mesh(pauldronGeo, darkMat);
        pl.position.set(0, 1.72, sz * 1.12);
        pl.rotation.x = sz * 0.22;
        pl.castShadow = true;
        body.add(pl);
        const leg = new THREE.Mesh(this.g(makeChamferedBoxGeometry(0.68, 0.52, 0.56, 0.05, 0.07)), darkMat);
        leg.position.set(-0.08, 0.26, sz * 0.62);
        body.add(leg);
      }
      const visorBar = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.18, 0.16, 1.05)), coreMat);
      visorBar.position.set(0.92, 1.78, 0);
      const braceV = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.38, 2.02, 0.18)), darkMat);
      braceV.position.set(1.14, 1.12, 0);
      body.add(visorBar, braceV);
      // Exposed glowing rear twin turbine reactors (clear sniper-deflect weak spot!)
      const coreGeo = this.g(new THREE.BoxGeometry(0.38, 1.15, 1.0));
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.set(-1.02, 1.25, 0);
      const turbGeo = this.g(new THREE.CylinderGeometry(0.24, 0.28, 0.44, 10));
      turbGeo.rotateZ(Math.PI / 2);
      const tL = new THREE.Mesh(turbGeo, darkMat);
      tL.position.set(-1.0, 1.48, -0.48);
      const tR = new THREE.Mesh(turbGeo, darkMat);
      tR.position.set(-1.0, 1.48, 0.48);
      const rearGlowMat = this.m(new THREE.MeshBasicMaterial({ color: 0x34d399 }));
      const gL = new THREE.Mesh(this.g(new THREE.CircleGeometry(0.16, 10)), rearGlowMat);
      gL.rotation.y = -Math.PI / 2;
      gL.position.set(-1.23, 1.48, -0.48);
      const gR = new THREE.Mesh(this.g(new THREE.CircleGeometry(0.16, 10)), rearGlowMat);
      gR.rotation.y = -Math.PI / 2;
      gR.position.set(-1.23, 1.48, 0.48);
      body.add(core, tL, tR, gL, gR);

      // Partner Elevated Rail-Sniper (cloak shoulders + glowing rail optic!)
      partnerGroup = new THREE.Group();
      partnerMat = this.m(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.48, metalness: 0.35 }));
      const pBody = new THREE.Mesh(this.g(makeChamferedBoxGeometry(0.82, 1.4, 0.82, 0.08, 0.1)), partnerMat);
      pBody.castShadow = true;
      const pHood = new THREE.Mesh(this.g(makeChamferedBoxGeometry(0.56, 0.42, 0.56, 0.06, 0.08)), darkMat);
      pHood.position.set(0, 1.46, 0);
      const pOptic = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.11, 8, 8)), coreMat);
      pOptic.position.set(0.32, 1.48, 0);
      partnerGroup.add(pBody, pHood, pOptic);
      const pGun = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.75, 0.16, 0.16)), darkMat);
      pGun.position.set(0.75, 0.9, 0.25);
      partnerGroup.add(pGun);
      const lineGeo = this.g(new THREE.PlaneGeometry(26, 0.34));
      lineGeo.rotateX(-Math.PI / 2);
      lineGeo.translate(13, 0, 0);
      partnerLineMat = this.m(createLaserTelegraphMaterial(0xffb347));
      partnerLine = new THREE.Mesh(lineGeo, partnerLineMat);
      partnerLine.position.y = 0.08;
      partnerGroup.add(partnerLine);
    } else if (bossId === 'cryo_leviathan') {
      root.add(this.createContactShadow(2.5, 0.62));
      const ringGeo = this.g(new THREE.CylinderGeometry(2.12, 1.68, 1.45, 12));
      const ring = new THREE.Mesh(ringGeo, primaryMat);
      ring.position.y = 0.72;
      ring.castShadow = true;
      body.add(ring);
      // 6 radial armored cryogenic cooling vanes + glowing cyan slit ports + bore-drill teeth!
      const vaneGeo = this.g(makeChamferedBoxGeometry(0.92, 1.25, 0.24, 0.04, 0.06));
      const slitMat = this.m(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      const slitGeo = this.g(new THREE.BoxGeometry(0.18, 0.62, 0.14));
      const toothGeo = this.g(new THREE.ConeGeometry(0.28, 0.65, 4));
      toothGeo.rotateZ(-Math.PI / 2);
      for (let v = 0; v < 6; v++) {
        const a = (v / 6) * Math.PI * 2;
        const vane = new THREE.Mesh(vaneGeo, darkMat);
        vane.position.set(Math.cos(a) * 1.95, 0.25, Math.sin(a) * 1.95);
        vane.rotation.y = -a;
        vane.castShadow = true;
        body.add(vane);
        const sa = a + Math.PI / 6;
        const slit = new THREE.Mesh(slitGeo, slitMat);
        slit.position.set(Math.cos(sa) * 1.92, 0.72, Math.sin(sa) * 1.92);
        slit.rotation.y = -sa;
        body.add(slit);
        if (v % 2 === 0) {
          const tooth = new THREE.Mesh(toothGeo, darkMat);
          tooth.position.set(Math.cos(a) * 2.25, 0.12, Math.sin(a) * 2.25);
          tooth.rotation.y = -a;
          body.add(tooth);
        }
      }
      const crownGeo = this.g(new THREE.TorusGeometry(1.72, 0.24, 10, 28));
      crownGeo.rotateX(Math.PI / 2);
      crown = new THREE.Mesh(crownGeo, coreMat);
      crown.position.y = 1.56;
      body.add(crown);
      const spire = new THREE.Mesh(this.g(new THREE.ConeGeometry(0.75, 2.3, 8)), darkMat);
      spire.position.y = 2.28;
      spire.castShadow = true;
      const apex = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.32, 0)), coreMat);
      apex.position.y = 3.5;
      body.add(spire, apex);
    } else {
      // Director Volkov / THE FIRST BROADCAST
      root.add(this.createContactShadow(1.38, 0.58));
      const cloakGeo = this.g(makeChamferedBoxGeometry(1.18, 2.08, 1.28, 0.13, 0.18));
      const cloak = new THREE.Mesh(cloakGeo, primaryMat);
      cloak.castShadow = true;
      body.add(cloak);
      const goldTrim = this.m(new THREE.MeshStandardMaterial({ color: 0xf5b942, roughness: 0.28, metalness: 0.85 }));
      const pauldrons = new THREE.Mesh(this.g(makeChamferedBoxGeometry(0.98, 0.44, 1.78, 0.08, 0.12)), goldTrim);
      pauldrons.position.y = 1.46;
      pauldrons.castShadow = true;
      body.add(pauldrons);
      const crownGeo = this.g(new THREE.CylinderGeometry(0.32, 0.42, 0.34, 6));
      const vCrown = new THREE.Mesh(crownGeo, darkMat);
      vCrown.position.set(0, 2.22, 0);
      const vVisor = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.14, 0.12, 0.46)), coreMat);
      vVisor.position.set(0.32, 2.2, 0);
      body.add(vCrown, vVisor);
      const core = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.46, 0)), coreMat);
      core.position.set(0.48, 1.32, 0);
      body.add(core);
      // Floating Broadcast nested halo rings behind Volkov
      const haloGeo = this.g(new THREE.TorusGeometry(1.48, 0.095, 8, 36));
      halo = new THREE.Mesh(haloGeo, goldTrim);
      halo.position.set(-0.42, 1.85, 0);
      halo.rotation.y = Math.PI / 2;
      const innerHalo = new THREE.Mesh(this.g(new THREE.TorusGeometry(1.06, 0.055, 6, 28)), coreMat);
      innerHalo.rotation.x = 0.55;
      halo.add(innerHalo);
      body.add(halo);
    }

    const coneGeo = this.g(new THREE.PlaneGeometry(14, 0.56));
    coneGeo.rotateX(-Math.PI / 2);
    coneGeo.translate(7, 0, 0);
    const telegraphMat = this.m(createLaserTelegraphMaterial(coreColor));
    const telegraphCone = new THREE.Mesh(coneGeo, telegraphMat);
    telegraphCone.position.y = 0.12;
    root.add(telegraphCone);

    // Batch rigid decorative sub-parts inside boss body & turret while preserving live mats/limbs/dishes/halos!
    const bossExcludes = new Set<THREE.Object3D>();
    if (turret) bossExcludes.add(turret);
    if (dish) bossExcludes.add(dish);
    if (crown) bossExcludes.add(crown);
    if (halo) bossExcludes.add(halo);
    if (walkerLegs) walkerLegs.forEach((l) => bossExcludes.add(l));
    if (bioSpines) bioSpines.forEach((s) => bossExcludes.add(s));
    const bossPreserve = new Set<THREE.Material>([primaryMat, coreMat]);
    batchStaticGroup(body, {
      excludeObjects: bossExcludes,
      preserveMaterials: bossPreserve,
      outGeos: this.geometries,
      outMats: this.materials,
    });
    if (turret) {
      batchStaticGroup(turret, {
        excludeObjects: dish ? new Set<THREE.Object3D>([dish]) : undefined,
        preserveMaterials: bossPreserve,
        outGeos: this.geometries,
        outMats: this.materials,
      });
    }

    return {
      root,
      body,
      turret,
      walkerLegs,
      dish,
      bioSpines,
      crown,
      halo,
      coreMat,
      primaryMat,
      telegraphCone,
      telegraphMat,
      partnerGroup,
      partnerLine,
      partnerLineMat,
      partnerMat,
    };
  }
}
