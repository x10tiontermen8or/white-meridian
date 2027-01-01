import * as THREE from 'three';

interface SlashSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  life: number;
  maxLife: number;
  active: boolean;
}

const SLASH_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SLASH_FRAG = /* glsl */ `
  uniform float uProgress;
  uniform float uSwingDir;
  uniform float uFinisher;
  uniform vec3 uColorCore;
  uniform vec3 uColorEdge;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float ring = smoothstep(0.30, 0.50, r) * (1.0 - smoothstep(0.86, 1.0, r));
    float echoRing = uFinisher * smoothstep(0.58, 0.64, r) * (1.0 - smoothstep(0.68, 0.74, r)) * 0.55;
    if (ring + echoRing < 0.01) discard;

    float ang = atan(p.y, p.x);
    float arcHalf = mix(1.24, 1.48, uFinisher);
    float normA = (ang / arcHalf) * 0.5 + 0.5;
    if (normA < 0.0 || normA > 1.0) discard;

    // Fast whip out of anticipation -> lingering follow-through ribbon (~30% punchier arc!)
    float easedProg = pow(max(0.0, uProgress), 0.72);
    float sweep = uSwingDir > 0.0 ? normA : (1.0 - normA);
    float head = easedProg * 1.28;
    float trail = max(0.0, head - sweep);
    float mask = smoothstep(0.0, 0.06, head - sweep) * exp(-trail * mix(2.65, 2.05, uFinisher));
    float fade = 1.0 - smoothstep(0.58, 1.0, uProgress);
    float lead = exp(-trail * 16.0) * smoothstep(0.0, 0.04, head - sweep);
    float shimmer = 0.92 + 0.08 * sin(r * 42.0 - uProgress * 22.0);

    vec3 col = mix(uColorEdge, uColorCore, exp(-trail * 4.4));
    col = mix(col, vec3(1.0, 0.99, 0.92), lead * (0.9 + uFinisher * 0.25)) * shimmer;
    float alpha = (ring + echoRing) * mask * fade * 0.96;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * mix(1.55, 1.85, uFinisher), alpha);
  }
`;

/**
 * Pooled 3D curved kinetic cleave ribbon system — zero per-swing ShaderMaterial or Mesh allocations!
 */
export class WeaponSlashFX {
  public readonly group = new THREE.Group();
  private geo: THREE.PlaneGeometry;
  private pool: SlashSlot[] = [];
  private isDark = false;
  private readonly poolSize = 6;

  constructor() {
    this.geo = new THREE.PlaneGeometry(1, 1);
    this.geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < this.poolSize; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: SLASH_VERT,
        fragmentShader: SLASH_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uProgress: { value: 0 },
          uSwingDir: { value: 1 },
          uFinisher: { value: 0 },
          uColorCore: { value: new THREE.Color(0x1d4ed8) },
          uColorEdge: { value: new THREE.Color(0x1e3a8a) },
        },
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.pool.push({ mesh, mat, life: 0, maxLife: 0.2, active: false });
    }
  }

  setDarkSector(dark: boolean): void {
    this.isDark = dark;
    const blend = dark ? THREE.AdditiveBlending : THREE.NormalBlending;
    for (const slot of this.pool) {
      slot.mat.blending = blend;
      slot.mat.needsUpdate = true;
    }
  }

  spawn(x: number, z: number, aimAngle: number, radius: number, swingDir: number, comboStep: number): void {
    const slot = this.pool.find((s) => !s.active) ?? this.pool[0];
    const isFinisher = comboStep >= 2;
    const isStep2 = comboStep === 1;
    const core = this.isDark
      ? isFinisher ? 0xfef08a : isStep2 ? 0xe0f2fe : 0xbae6fd
      : isFinisher ? 0xf59e0b : isStep2 ? 0x0284c7 : 0x1d4ed8;
    const edge = this.isDark
      ? isFinisher ? 0xf59e0b : isStep2 ? 0x06b6d4 : 0x3b82f6
      : isFinisher ? 0xea580c : isStep2 ? 0x0369a1 : 0x1e3a8a;

    const u = slot.mat.uniforms;
    u.uProgress.value = 0.05;
    u.uSwingDir.value = swingDir >= 0 ? 1.0 : -1.0;
    u.uFinisher.value = isFinisher ? 1.0 : 0.0;
    (u.uColorCore.value as THREE.Color).setHex(core);
    (u.uColorEdge.value as THREE.Color).setHex(edge);

    const scale = radius * (isFinisher ? 1.92 : 1.66);
    slot.mesh.position.set(x, 0.86, z);
    slot.mesh.rotation.y = -aimAngle;
    slot.mesh.scale.set(scale, 1, scale);
    slot.mesh.visible = true;
    slot.maxLife = isFinisher ? 0.36 : 0.26;
    slot.life = slot.maxLife;
    slot.active = true;
  }

  update(realDt: number): void {
    for (const s of this.pool) {
      if (!s.active) continue;
      s.life -= realDt;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
      } else {
        s.mat.uniforms.uProgress.value = 1 - s.life / s.maxLife;
      }
    }
  }

  clear(): void {
    for (const s of this.pool) {
      s.active = false;
      s.life = 0;
      s.mesh.visible = false;
    }
  }

  dispose(): void {
    this.clear();
    for (const s of this.pool) {
      s.mat.dispose();
    }
    this.pool.length = 0;
    this.geo.dispose();
  }
}
