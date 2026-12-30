import * as THREE from 'three';

interface SlashInstance {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  life: number;
  maxLife: number;
  swingDir: number;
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
  uniform vec3 uColorCore;
  uniform vec3 uColorEdge;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float ring = smoothstep(0.38, 0.56, r) * (1.0 - smoothstep(0.84, 1.0, r));
    if (ring < 0.01) discard;

    float ang = atan(p.y, p.x); // -pi .. pi, front = 0 (+X)
    float arcHalf = 1.12;
    float normA = (ang / arcHalf) * 0.5 + 0.5; // 0..1 across front cone
    if (normA < 0.0 || normA > 1.0) discard;

    float sweep = uSwingDir > 0.0 ? normA : (1.0 - normA);
    float head = uProgress * 1.18;
    float trail = max(0.0, head - sweep);
    float mask = smoothstep(0.0, 0.08, head - sweep) * exp(-trail * 3.1);
    float fade = 1.0 - smoothstep(0.55, 1.0, uProgress);

    float leading = exp(-trail * 18.0) * smoothstep(0.0, 0.05, head - sweep);
    vec3 col = mix(uColorEdge, uColorCore, exp(-trail * 5.2));
    col = mix(col, vec3(1.0, 0.99, 0.94), leading * 0.72);
    float alpha = ring * mask * fade * 0.94;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * 1.65, alpha);
  }
`;

/**
 * Sweeping GLSL curved kinetic cleave ribbon arcs evolving across Combo Steps 1 -> 2 -> 3.
 */
export class WeaponSlashFX {
  public readonly group = new THREE.Group();
  private geo: THREE.PlaneGeometry;
  private active: SlashInstance[] = [];
  private isDark = false;

  constructor() {
    this.geo = new THREE.PlaneGeometry(1, 1);
    this.geo.rotateX(-Math.PI / 2);
  }

  setDarkSector(dark: boolean): void {
    this.isDark = dark;
  }

  spawn(x: number, z: number, aimAngle: number, radius: number, swingDir: number, comboStep: number): void {
    const isFinisher = comboStep >= 2;
    const isStep2 = comboStep === 1;
    const core = this.isDark
      ? isFinisher ? 0xfef08a : isStep2 ? 0xe0f2fe : 0xbae6fd
      : isFinisher ? 0xf59e0b : isStep2 ? 0x0284c7 : 0x1d4ed8;
    const edge = this.isDark
      ? isFinisher ? 0xf59e0b : isStep2 ? 0x06b6d4 : 0x3b82f6
      : isFinisher ? 0xea580c : isStep2 ? 0x0369a1 : 0x1e3a8a;

    const mat = new THREE.ShaderMaterial({
      vertexShader: SLASH_VERT,
      fragmentShader: SLASH_FRAG,
      transparent: true,
      depthWrite: false,
      blending: this.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uProgress: { value: 0.05 },
        uSwingDir: { value: swingDir >= 0 ? 1.0 : -1.0 },
        uColorCore: { value: new THREE.Color(core) },
        uColorEdge: { value: new THREE.Color(edge) },
      },
    });
    const mesh = new THREE.Mesh(this.geo, mat);
    const scale = radius * (isFinisher ? 1.76 : 1.52);
    mesh.position.set(x, 0.86, z);
    mesh.rotation.y = -aimAngle;
    mesh.scale.set(scale, 1, scale);
    this.group.add(mesh);

    const maxLife = isFinisher ? 0.28 : 0.2;
    this.active.push({ mesh, mat, life: maxLife, maxLife, swingDir });
  }

  update(realDt: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const s = this.active[i];
      s.life -= realDt;
      if (s.life <= 0) {
        this.group.remove(s.mesh);
        s.mat.dispose();
        this.active.splice(i, 1);
      } else {
        s.mat.uniforms.uProgress.value = 1 - s.life / s.maxLife;
      }
    }
  }

  clear(): void {
    for (const s of this.active) {
      this.group.remove(s.mesh);
      s.mat.dispose();
    }
    this.active.length = 0;
  }

  dispose(): void {
    this.clear();
    this.geo.dispose();
  }
}
