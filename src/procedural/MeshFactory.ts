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
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(texFactory: TextureFactory) {
    this.texFactory = texFactory;
    this.shadowTex = texFactory.createSoftShadowTexture();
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
    const geo = this.g(new THREE.PlaneGeometry(radius * 2.5, radius * 2.5));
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
    const plinthMat = this.m(
      new THREE.MeshStandardMaterial({
        color: theme.plinthColor,
        roughness: 0.9,
        metalness: 0.1,
      })
    );

    const wallMaps = this.texFactory.createWallPbrMaps(theme);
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
      // Circular diorama bore-shaft pit floating over glowing void!
      const coreR = room.radius - 2.2;
      const floorGeo = this.g(new THREE.CylinderGeometry(coreR, coreR * 0.94, 1.4, 36));
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.set(room.centerX, -0.7, room.centerZ);
      floorMesh.receiveShadow = true;
      group.add(floorMesh);

      const washGeo = this.g(new THREE.CircleGeometry(coreR - 0.1, 32));
      washGeo.rotateX(-Math.PI / 2);
      const washMat = this.m(createGroundWashMaterial(theme.index));
      const wash = new THREE.Mesh(washGeo, washMat);
      wash.position.set(room.centerX, 0.028, room.centerZ);
      group.add(wash);
      shaderMaterials.push(washMat);

      const trimGeo = this.g(new THREE.TorusGeometry(coreR + 0.1, 0.22, 8, 48));
      trimGeo.rotateX(Math.PI / 2);
      const trimMat = this.m(
        new THREE.MeshStandardMaterial({
          color: theme.coverAccent,
          roughness: 0.55,
          metalness: 0.3,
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
          opacity: 0.72,
        })
      );
      const abyss = new THREE.Mesh(abyssGeo, abyssMat);
      abyss.position.set(room.centerX, -5.8, room.centerZ);
      group.add(abyss);
    } else {
      const slabGeo = this.g(makeChamferedBoxGeometry(room.width + 2.4, 1.5, room.depth + 2.4, 0.12, 0.25));
      const slab = new THREE.Mesh(slabGeo, plinthMat);
      slab.position.set(room.centerX, -1.52, room.centerZ);
      slab.receiveShadow = true;
      group.add(slab);

      const floorGeo = this.g(new THREE.BoxGeometry(room.width + 0.6, 0.12, room.depth + 0.6));
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.position.set(room.centerX, -0.06, room.centerZ);
      floor.receiveShadow = true;
      group.add(floor);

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
      new THREE.MeshStandardMaterial({ color: theme.coverColor, roughness: 0.72, metalness: 0.14 })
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
      const geo = this.g(makeChamferedBoxGeometry(obs.w, obs.h, obs.d, 0.08, 0.08));
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);

      const capGeo = this.g(new THREE.BoxGeometry(obs.w + 0.08, 0.14, obs.d + 0.08));
      const cap = new THREE.Mesh(capGeo, wallCapMat);
      cap.position.y = obs.h + 0.03;
      cap.receiveShadow = true;
      g.add(cap);
    } else if (obs.kind === 'snowcat') {
      // Iconic safety-orange tracked alpine snowcat with grounded shadow & warm headlights!
      g.add(this.createContactShadow(obs.w * 0.58, 0.42));
      const chassisGeo = this.g(makeChamferedBoxGeometry(obs.w * 0.92, obs.h * 0.62, obs.d * 0.78, 0.08, 0.16));
      const chassis = new THREE.Mesh(chassisGeo, accentMat);
      chassis.position.y = 0.25;
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      g.add(chassis);

      const cabGeo = this.g(makeChamferedBoxGeometry(obs.w * 0.48, obs.h * 0.56, obs.d * 0.66, 0.07, 0.12));
      const cab = new THREE.Mesh(cabGeo, accentMat);
      cab.position.set(-obs.w * 0.12, 0.72, 0);
      cab.castShadow = true;
      g.add(cab);
      // Soft warm snowcat headlight beam glow pools across the snow ahead
      const beamGeo = this.g(new THREE.CircleGeometry(0.95, 16, -0.45, 0.9));
      beamGeo.rotateX(-Math.PI / 2);
      const beamMat = this.m(
        new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.26, depthWrite: false })
      );
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(obs.w * 0.48, 0.04, 0);
      g.add(beam);

      const winMat = this.m(new THREE.MeshStandardMaterial({ color: 0x263445, roughness: 0.2, metalness: 0.6 }));
      const winGeo = this.g(new THREE.BoxGeometry(obs.w * 0.5, obs.h * 0.22, obs.d * 0.58));
      const win = new THREE.Mesh(winGeo, winMat);
      win.position.set(-obs.w * 0.12, 1.05, 0);
      g.add(win);

      // Warm headlights + tiny roof beacon
      const lampMat = this.m(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
      const hlGeo = this.g(new THREE.BoxGeometry(0.08, 0.14, 0.22));
      const hl1 = new THREE.Mesh(hlGeo, lampMat);
      hl1.position.set(obs.w * 0.47, 0.66, -obs.d * 0.22);
      const hl2 = new THREE.Mesh(hlGeo, lampMat);
      hl2.position.set(obs.w * 0.47, 0.66, obs.d * 0.22);
      g.add(hl1, hl2);

      const beaconMat = this.m(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
      const beacon = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.11, 0.12, 0.14, 10)), beaconMat);
      beacon.position.set(-obs.w * 0.12, 1.56, 0);
      g.add(beacon);

      const treadMat = this.m(new THREE.MeshStandardMaterial({ color: 0x2d333d, roughness: 0.95 }));
      const treadGeo = this.g(makeChamferedBoxGeometry(obs.w * 0.96, 0.38, 0.38, 0.04, 0.1));
      const tL = new THREE.Mesh(treadGeo, treadMat);
      tL.position.set(0, 0, -obs.d * 0.36);
      tL.castShadow = true;
      const tR = new THREE.Mesh(treadGeo, treadMat);
      tR.position.set(0, 0, obs.d * 0.36);
      tR.castShadow = true;
      g.add(tL, tR);
    } else if (obs.kind === 'cabin') {
      // Cozy snow-dusted timber alpine A-frame gable cabin with warm windows & chimney!
      g.add(this.createContactShadow(obs.w * 0.62, 0.38));
      const baseGeo = this.g(makeChamferedBoxGeometry(obs.w, obs.h, obs.d, 0.06, 0.08));
      const base = new THREE.Mesh(baseGeo, woodMat);
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);

      // Authentic overhanging triangular-prism gable roof
      const rHalfD = obs.d * 0.64;
      const rShape = new THREE.Shape();
      rShape.moveTo(-rHalfD, 0);
      rShape.lineTo(0, 0.88);
      rShape.lineTo(rHalfD, 0);
      rShape.closePath();
      const roofGeo = this.g(
        new THREE.ExtrudeGeometry(rShape, {
          depth: obs.w + 0.38,
          bevelEnabled: true,
          bevelThickness: 0.05,
          bevelSize: 0.04,
          bevelSegments: 1,
        })
      );
      roofGeo.rotateY(Math.PI / 2);
      roofGeo.translate(-(obs.w + 0.38) * 0.5, obs.h - 0.08, 0);
      const gable = new THREE.Mesh(roofGeo, wallCapMat);
      gable.castShadow = true;
      gable.receiveShadow = true;
      g.add(gable);

      // Timber chimney
      const chimGeo = this.g(new THREE.BoxGeometry(0.32, 0.72, 0.32));
      const chimMat = this.m(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 }));
      const chim = new THREE.Mesh(chimGeo, chimMat);
      chim.position.set(-obs.w * 0.25, obs.h + 0.62, -obs.d * 0.14);
      chim.castShadow = true;
      g.add(chim);

      const glowWinMat = this.m(new THREE.MeshBasicMaterial({ color: 0xffd27d }));
      const winGeo = this.g(new THREE.PlaneGeometry(0.62, 0.42));
      const win = new THREE.Mesh(winGeo, glowWinMat);
      win.position.set(0.38, obs.h * 0.52, obs.d * 0.5 + 0.02);
      const win2 = new THREE.Mesh(winGeo, glowWinMat);
      win2.position.set(-0.46, obs.h * 0.52, obs.d * 0.5 + 0.02);
      g.add(win, win2);

      // Tiny roof radar dish accent
      const mast = new THREE.Group();
      mast.position.set(obs.w * 0.28, obs.h + 0.84, 0.14);
      const dishGeo = this.g(new THREE.CylinderGeometry(0.42, 0.12, 0.2, 12));
      const dish = new THREE.Mesh(dishGeo, wallCapMat);
      dish.rotation.x = Math.PI * 0.32;
      mast.add(dish);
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
      g.add(scr);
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
      const geo = this.g(makeChamferedBoxGeometry(obs.w, obs.h, obs.d, 0.09, 0.12));
      const mesh = new THREE.Mesh(geo, coverMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      const bandGeo = this.g(new THREE.BoxGeometry(obs.w + 0.06, 0.16, obs.d + 0.06));
      const band = new THREE.Mesh(bandGeo, theme.index >= 4 ? accentMat : hazardMat);
      band.position.y = obs.h * 0.65;
      g.add(band);
    } else {
      const geo = this.g(makeChamferedBoxGeometry(obs.w, obs.h, obs.d, 0.08, 0.12));
      const mesh = new THREE.Mesh(geo, obs.kind === 'crate' ? woodMat : coverMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);

      const stripeGeo = this.g(new THREE.BoxGeometry(obs.w + 0.04, 0.16, obs.d + 0.04));
      const stripe = new THREE.Mesh(stripeGeo, accentMat);
      stripe.position.y = obs.h - 0.22;
      g.add(stripe);
    }

    return g;
  }

  private buildThermalVentMesh(
    vent: ThermalVentDef,
    theme: SectorTheme
  ): { group: THREE.Group; glow: THREE.Mesh; glowMat: THREE.ShaderMaterial; fill: THREE.Mesh } {
    const group = new THREE.Group();
    group.position.set(vent.x, 0.02, vent.z);

    const frameGeo = this.g(new THREE.CylinderGeometry(vent.radius, vent.radius + 0.14, 0.18, 24));
    const frameMat = this.m(new THREE.MeshStandardMaterial({ color: 0x353c4a, roughness: 0.42, metalness: 0.72 }));
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.y = 0.04;
    frame.receiveShadow = true;
    group.add(frame);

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
    g.add(b1, b2);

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

    // Grounding soft contact pad beneath every exterior diorama prop so nothing floats in fog!
    const padGeo = this.g(new THREE.CircleGeometry(prop.kind === 'pine' ? 1.25 : 0.85, 16));
    padGeo.rotateX(-Math.PI / 2);
    const padMat = this.m(
      new THREE.MeshBasicMaterial({
        color: theme.index >= 3 ? 0x020617 : 0x334155,
        transparent: true,
        opacity: theme.index >= 3 ? 0.36 : 0.16,
        depthWrite: false,
      })
    );
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.y = 0.015;
    g.add(pad);

    if (prop.kind === 'pine') {
      const trunkGeo = this.g(new THREE.CylinderGeometry(0.14, 0.22, 0.8, 7));
      const trunkMat = this.m(new THREE.MeshStandardMaterial({ color: 0x5c4333, roughness: 0.9 }));
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.4;
      trunk.castShadow = true;
      g.add(trunk);

      const leafMat = this.m(
        new THREE.MeshStandardMaterial({
          color: theme.index === 0 ? 0x5b8278 : 0x456960,
          roughness: 0.88,
        })
      );
      const snowMat = this.m(new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.9 }));
      for (let i = 0; i < 3; i++) {
        const coneGeo = this.g(new THREE.ConeGeometry(1.15 - i * 0.26, 1.35 - i * 0.15, 7));
        const cone = new THREE.Mesh(coneGeo, leafMat);
        cone.position.y = 1.25 + i * 0.72;
        cone.castShadow = true;
        g.add(cone);

        if (theme.index === 0 && i >= 1) {
          const capGeo = this.g(new THREE.ConeGeometry(0.62 - i * 0.12, 0.45, 7));
          const cap = new THREE.Mesh(capGeo, snowMat);
          cap.position.y = 1.78 + i * 0.64;
          g.add(cap);
        }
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
      const footGeo = this.g(new THREE.CylinderGeometry(0.24, 0.32, 0.24, 8));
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
      const capGeo = this.g(new THREE.CylinderGeometry(0.18, 0.3, 0.14, 10));
      const cap = new THREE.Mesh(capGeo, poleMat);
      cap.position.y = 3.04;
      g.add(cap);
      const bulbGeo = this.g(new THREE.SphereGeometry(0.22, 10, 10));
      const bulbMat = this.m(new THREE.MeshBasicMaterial({ color: theme.index >= 3 ? 0xfbbf24 : 0xfff3d4 }));
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.y = 2.86;
      g.add(bulb);
    } else if (prop.kind === 'spore_cluster') {
      const mossGeo = this.g(new THREE.CylinderGeometry(0.76, 0.88, 0.12, 9));
      const mossMat = this.m(new THREE.MeshStandardMaterial({ color: theme.plinthColor, roughness: 0.9 }));
      const moss = new THREE.Mesh(mossGeo, mossMat);
      moss.position.y = 0.06;
      g.add(moss);
      const capMat = this.m(new THREE.MeshStandardMaterial({ color: 0xf08c7a, roughness: 0.65 }));
      for (let i = 0; i < 3; i++) {
        const sGeo = this.g(new THREE.SphereGeometry(0.32 + i * 0.12, 10, 10));
        const s = new THREE.Mesh(sGeo, capMat);
        s.position.set((i - 1) * 0.38, 0.32 + i * 0.14, (i % 2) * 0.2);
        s.scale.y = 0.72;
        s.castShadow = true;
        g.add(s);
      }
    } else if (prop.kind === 'monolith_pylon') {
      const pBaseGeo = this.g(new THREE.BoxGeometry(1.28, 0.28, 1.28));
      const pMat = this.m(new THREE.MeshStandardMaterial({ color: theme.wallColor, roughness: 0.65, metalness: 0.2 }));
      const pBase = new THREE.Mesh(pBaseGeo, pMat);
      pBase.position.y = 0.14;
      pBase.castShadow = true;
      g.add(pBase);
      const pGeo = this.g(makeChamferedBoxGeometry(0.95, 3.6, 0.95, 0.08, 0.1));
      const p = new THREE.Mesh(pGeo, pMat);
      p.position.y = 0.14;
      p.castShadow = true;
      g.add(p);
      const glowGeo = this.g(new THREE.BoxGeometry(0.18, 2.2, 1.0));
      const glowMat = this.m(new THREE.MeshBasicMaterial({ color: theme.propAccent }));
      const gl = new THREE.Mesh(glowGeo, glowMat);
      gl.position.y = 1.94;
      g.add(gl);
    } else {
      const boxGeo = this.g(makeChamferedBoxGeometry(1.1, 1.1, 1.1, 0.06, 0.08));
      const boxMat = this.m(new THREE.MeshStandardMaterial({ color: theme.coverColor, roughness: 0.78 }));
      const box = new THREE.Mesh(boxGeo, boxMat);
      box.position.y = 0.55;
      box.castShadow = true;
      g.add(box);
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
      new THREE.MeshStandardMaterial({ color: 0x243247, roughness: 0.22, metalness: 0.72 })
    );

    // Articulated Boots (walk-stride cycle driven in GameEngine!)
    const bootGeo = this.g(makeChamferedBoxGeometry(0.24, 0.32, 0.32, 0.03, 0.05));
    const bootL = new THREE.Mesh(bootGeo, darkMat);
    bootL.position.set(0, 0, -0.17);
    const bootR = new THREE.Mesh(bootGeo, darkMat);
    bootR.position.set(0, 0, 0.17);
    bootL.castShadow = bootR.castShadow = true;
    body.add(bootL, bootR);

    // Parka / tactical coat torso
    const torsoGeo = this.g(makeChamferedBoxGeometry(0.56, 0.76, 0.68, 0.08, 0.12));
    const torso = new THREE.Mesh(torsoGeo, coatMat);
    torso.position.y = 0.28;
    torso.castShadow = true;
    body.add(torso);

    // High-contrast collar/shoulder trim
    const trimGeo = this.g(makeChamferedBoxGeometry(0.62, 0.18, 0.74, 0.04, 0.08));
    const collar = new THREE.Mesh(trimGeo, trimMat);
    collar.position.y = 0.88;
    collar.castShadow = true;
    body.add(collar);

    // Radio backpack + flexible whip antenna
    const packGeo = this.g(makeChamferedBoxGeometry(0.24, 0.5, 0.44, 0.04, 0.06));
    const pack = new THREE.Mesh(packGeo, trimMat);
    pack.position.set(-0.34, 0.46, 0);
    pack.castShadow = true;
    body.add(pack);

    const antenna = new THREE.Group();
    antenna.position.set(-0.38, 0.94, -0.14);
    const antPole = new THREE.Mesh(
      this.g(new THREE.CylinderGeometry(0.015, 0.024, 0.58, 6)),
      darkMat
    );
    antPole.position.y = 0.29;
    const antTip = new THREE.Mesh(
      this.g(new THREE.SphereGeometry(0.036, 8, 8)),
      this.m(new THREE.MeshBasicMaterial({ color: baseVisorColor }))
    );
    antTip.position.y = 0.6;
    antenna.add(antPole, antTip);
    body.add(antenna);

    // Articulated Arms (left free shoulder pivot, right vane shoulder pivot)
    const armGeo = this.g(makeChamferedBoxGeometry(0.22, 0.46, 0.2, 0.03, 0.05));
    const armL = new THREE.Group();
    armL.position.set(0.06, 0.84, -0.4);
    const armLMesh = new THREE.Mesh(armGeo, coatMat);
    armLMesh.position.y = -0.32;
    armLMesh.castShadow = true;
    armL.add(armLMesh);
    body.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.06, 0.84, 0.4);
    const armRMesh = new THREE.Mesh(armGeo, coatMat);
    armRMesh.position.y = -0.32;
    armRMesh.castShadow = true;
    armR.add(armRMesh);
    body.add(armR);

    // Articulated Helmet Group + Visor + Volumetric Headlamp Beam (dark sectors!)
    const head = new THREE.Group();
    head.position.y = 1.06;
    body.add(head);

    const headGeo = this.g(makeChamferedBoxGeometry(0.46, 0.44, 0.46, 0.09, 0.12));
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.castShadow = true;
    head.add(headMesh);

    const visorGeo = this.g(new THREE.BoxGeometry(0.12, 0.14, 0.34));
    const visorMat = this.m(new THREE.MeshBasicMaterial({ color: baseVisorColor }));
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0.21, 0.21, 0);
    head.add(visor);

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
            float distFade = pow(1.0 - along, 1.65) * smoothstep(0.0, 0.08, along);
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
    const slabGeo = this.g(makeChamferedBoxGeometry(0.22, 0.96, 0.66, 0.04, 0.08));
    const slab = new THREE.Mesh(slabGeo, vaneBladeMat);
    slab.position.set(0.46, -0.45, 0);
    slab.castShadow = true;
    vanePivot.add(slab);

    const bevelGeo = this.g(new THREE.BoxGeometry(0.08, 1.02, 0.72));
    const bevel = new THREE.Mesh(bevelGeo, vaneBevelMat);
    bevel.position.set(0.56, 0.03, 0);
    vanePivot.add(bevel);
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
    root.add(this.createContactShadow(0.36, 0.34));

    const cube = new THREE.Group();
    cube.position.y = 1.45;
    root.add(cube);

    const shellGeo = this.g(makeChamferedBoxGeometry(0.48, 0.44, 0.48, 0.06, 0.1));
    const shellMat = this.m(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.45 })
    );
    const shell = new THREE.Mesh(shellGeo, shellMat);
    shell.position.y = -0.22;
    shell.castShadow = true;
    cube.add(shell);

    const lensGeo = this.g(new THREE.SphereGeometry(0.14, 12, 12));
    const lensMat = this.m(new THREE.MeshBasicMaterial({ color: lensColor }));
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(0.24, 0, 0);
    cube.add(lens);

    const finGeo = this.g(new THREE.BoxGeometry(0.18, 0.06, 0.74));
    const finMat = this.m(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.5 }));
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(-0.08, 0.05, 0);
    cube.add(fin);

    const pingGeo = this.g(new THREE.RingGeometry(0.45, 0.62, 18));
    pingGeo.rotateX(-Math.PI / 2);
    const pingMat = this.m(new THREE.MeshBasicMaterial({ color: lensColor, transparent: true, opacity: 0 }));
    const pingRing = new THREE.Mesh(pingGeo, pingMat);
    pingRing.position.y = 1.4;
    root.add(pingRing);

    return { root, cube, lensMat, pingRing, pingMat };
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
      const baseGeo = this.g(new THREE.CylinderGeometry(0.48, 0.58, 0.55, 8));
      const base = new THREE.Mesh(baseGeo, primaryMat);
      base.position.y = 0.28;
      base.castShadow = true;
      body.add(base);
      const headGeo = this.g(makeChamferedBoxGeometry(0.68, 0.44, 0.52, 0.05, 0.08));
      const head = new THREE.Mesh(headGeo, primaryMat);
      head.position.y = 0.58;
      head.castShadow = true;
      body.add(head);
      const barrelGeo = this.g(new THREE.CylinderGeometry(0.09, 0.1, 0.78, 8));
      barrelGeo.rotateZ(Math.PI / 2);
      const barrel = new THREE.Mesh(barrelGeo, eyeMat);
      barrel.position.set(0.48, 0.78, 0);
      body.add(barrel);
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
      const torsoGeo = this.g(makeChamferedBoxGeometry(0.52 * scale, 0.78 * scale, 0.62 * scale, 0.06, 0.1));
      const torso = new THREE.Mesh(torsoGeo, primaryMat);
      torso.position.y = 0.28;
      torso.castShadow = true;
      body.add(torso);

      const headGeo = this.g(makeChamferedBoxGeometry(0.38 * scale, 0.36 * scale, 0.38 * scale, 0.06, 0.09));
      const head = new THREE.Mesh(headGeo, primaryMat);
      head.position.y = 0.28 + 0.78 * scale;
      head.castShadow = true;
      body.add(head);

      const eyeGeo = this.g(new THREE.BoxGeometry(0.1, 0.11, 0.26 * scale));
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(0.19 * scale, 0.44 + 0.78 * scale, 0);
      body.add(eye);

      if (archetype === 'sniper') {
        const gunGeo = this.g(new THREE.BoxGeometry(1.1, 0.1, 0.1));
        const gunMat = this.m(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
        const gun = new THREE.Mesh(gunGeo, gunMat);
        gun.position.set(0.45, 0.72, 0.26);
        body.add(gun);
        const optic = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.09, 8, 8)), eyeMat);
        optic.position.set(0.62, 0.84, 0.26);
        body.add(optic);
      }

      if (archetype === 'breacher') {
        const sGeo = this.g(makeChamferedBoxGeometry(0.16, 1.15, 0.96, 0.04, 0.06));
        const sMat = this.m(
          new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.38, metalness: 0.65 })
        );
        shieldMesh = new THREE.Mesh(sGeo, sMat);
        shieldMesh.position.set(0.56, 0.1, 0);
        shieldMesh.castShadow = true;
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
    group.add(this.createContactShadow(0.65, 0.45));
    const base = new THREE.Mesh(
      this.g(makeChamferedBoxGeometry(0.75, 0.72, 0.56, 0.06, 0.08)),
      this.m(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.5 }))
    );
    base.castShadow = true;
    group.add(base);
    const screen = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(0.5, 0.28, 0.08)),
      this.m(new THREE.MeshBasicMaterial({ color }))
    );
    screen.position.set(0, 0.52, 0.28);
    group.add(screen);
    const beacon = new THREE.Mesh(
      this.g(new THREE.OctahedronGeometry(0.22, 0)),
      this.m(new THREE.MeshBasicMaterial({ color: 0xfef08a }))
    );
    beacon.position.y = 1.32;
    group.add(beacon);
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
    group.add(this.createContactShadow(0.72, 0.5));
    const base = new THREE.Mesh(
      this.g(makeChamferedBoxGeometry(0.84, 0.88, 0.72, 0.06, 0.09)),
      this.m(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 }))
    );
    base.castShadow = true;
    group.add(base);
    const orbMat = this.m(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    const orb = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.24, 12, 12)), orbMat);
    orb.position.y = 1.32;
    group.add(orb);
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
      root.add(this.createContactShadow(1.85, 0.52));
      // 4 sturdy quadruped strider legs
      walkerLegs = [];
      const legGeo = this.g(makeChamferedBoxGeometry(0.42, 1.45, 0.42, 0.05, 0.08));
      for (const [lx, lz] of [[-1.0, -0.9], [1.0, -0.9], [-1.0, 0.9], [1.0, 0.9]]) {
        const leg = new THREE.Mesh(legGeo, darkMat);
        leg.position.set(lx, 0, lz);
        leg.castShadow = true;
        body.add(leg);
        walkerLegs.push(leg);
      }
      turret = new THREE.Group();
      turret.position.y = 1.25;
      const hullGeo = this.g(makeChamferedBoxGeometry(2.1, 1.2, 1.85, 0.12, 0.2));
      const hull = new THREE.Mesh(hullGeo, primaryMat);
      hull.castShadow = true;
      turret.add(hull);
      const eye = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.36, 14, 14)), coreMat);
      eye.position.set(0.95, 0.6, 0);
      turret.add(eye);
      const dishGeo = this.g(new THREE.CylinderGeometry(0.9, 0.2, 0.35, 16));
      dish = new THREE.Mesh(dishGeo, darkMat);
      dish.position.set(-0.2, 1.55, 0);
      dish.rotation.x = 0.55;
      turret.add(dish);
      body.add(turret);
    } else if (bossId === 'mimic_host') {
      root.add(this.createContactShadow(1.5, 0.5));
      const podGeo = this.g(new THREE.DodecahedronGeometry(1.18, 0));
      const pod = new THREE.Mesh(podGeo, primaryMat);
      pod.position.y = 1.25;
      pod.castShadow = true;
      body.add(pod);
      const core = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.55, 0)), coreMat);
      core.position.set(0.65, 1.32, 0);
      body.add(core);
      bioSpines = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spine = new THREE.Mesh(this.g(new THREE.ConeGeometry(0.24, 1.15, 6)), darkMat);
        spine.position.set(Math.cos(a) * 1.1, 0.6, Math.sin(a) * 1.1);
        spine.rotation.z = Math.cos(a) * -0.5;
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
      // Exposed glowing rear reactor (weak point for sniper deflect!)
      const coreGeo = this.g(new THREE.BoxGeometry(0.38, 1.15, 1.0));
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.set(-1.02, 1.25, 0);
      body.add(core);

      // Partner Elevated Rail-Sniper
      partnerGroup = new THREE.Group();
      partnerMat = this.m(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.48, metalness: 0.35 }));
      const pBody = new THREE.Mesh(this.g(makeChamferedBoxGeometry(0.82, 1.4, 0.82, 0.08, 0.1)), partnerMat);
      pBody.castShadow = true;
      partnerGroup.add(pBody);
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
      root.add(this.createContactShadow(2.45, 0.6));
      const ringGeo = this.g(new THREE.CylinderGeometry(2.1, 1.65, 1.45, 12));
      const ring = new THREE.Mesh(ringGeo, primaryMat);
      ring.position.y = 0.72;
      ring.castShadow = true;
      body.add(ring);
      const crownGeo = this.g(new THREE.TorusGeometry(1.65, 0.26, 10, 24));
      crownGeo.rotateX(Math.PI / 2);
      crown = new THREE.Mesh(crownGeo, coreMat);
      crown.position.y = 1.55;
      body.add(crown);
      const spire = new THREE.Mesh(this.g(new THREE.ConeGeometry(0.75, 2.2, 8)), darkMat);
      spire.position.y = 2.25;
      spire.castShadow = true;
      body.add(spire);
    } else {
      // Director Volkov / THE FIRST BROADCAST
      root.add(this.createContactShadow(1.3, 0.55));
      const cloakGeo = this.g(makeChamferedBoxGeometry(1.15, 2.05, 1.25, 0.12, 0.16));
      const cloak = new THREE.Mesh(cloakGeo, primaryMat);
      cloak.castShadow = true;
      body.add(cloak);
      const goldTrim = this.m(new THREE.MeshStandardMaterial({ color: 0xf5b942, roughness: 0.3, metalness: 0.8 }));
      const pauldrons = new THREE.Mesh(this.g(makeChamferedBoxGeometry(0.95, 0.42, 1.72, 0.07, 0.1)), goldTrim);
      pauldrons.position.y = 1.45;
      pauldrons.castShadow = true;
      body.add(pauldrons);
      const core = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.45, 0)), coreMat);
      core.position.set(0.46, 1.32, 0);
      body.add(core);
      // Floating Broadcast halo rings behind Volkov
      const haloGeo = this.g(new THREE.TorusGeometry(1.42, 0.09, 8, 32));
      halo = new THREE.Mesh(haloGeo, goldTrim);
      halo.position.set(-0.4, 1.85, 0);
      halo.rotation.y = Math.PI / 2;
      body.add(halo);
    }

    const coneGeo = this.g(new THREE.PlaneGeometry(14, 0.56));
    coneGeo.rotateX(-Math.PI / 2);
    coneGeo.translate(7, 0, 0);
    const telegraphMat = this.m(createLaserTelegraphMaterial(coreColor));
    const telegraphCone = new THREE.Mesh(coneGeo, telegraphMat);
    telegraphCone.position.y = 0.12;
    root.add(telegraphCone);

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
