import * as THREE from 'three';

/**
 * Custom GLSL kinetic crescent slash shader for The Resonance Vane cleave.
 * Features hot incandescent leading edge, acoustic interference bands, and feathered tail.
 */
export function createKineticSlashMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 }, // 0 -> 1 over strike duration
      uColor: { value: new THREE.Color(colorHex) },
      uDir: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform vec3 uColor;
      uniform float uDir;
      varying vec2 vUv;

      void main() {
        if (uProgress <= 0.001 || uProgress >= 1.0) discard;
        // Polar coords on RingGeometry plane UV
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float a = atan(p.y, p.x); // roughly -1.05..+1.05

        // Sweep front angle along swing direction
        float normA = (a + 1.15) / 2.3;
        if (uDir < 0.0) normA = 1.0 - normA;

        float sweepHead = uProgress * 1.25;
        float trail = sweepHead - normA;
        if (trail < 0.0 || trail > 0.85) discard;

        float edgeMask = smoothstep(0.28, 0.45, r) * smoothstep(1.0, 0.82, r);
        float outerHot = smoothstep(0.68, 0.92, r);
        float tailFade = smoothstep(0.85, 0.0, trail) * (1.0 - uProgress * 0.85);
        float leadSharp = smoothstep(0.14, 0.0, trail);
        float ripples = 0.72 + 0.28 * sin(r * 42.0 - uTime * 28.0);

        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.92), clamp(leadSharp * 0.85 + outerHot * 0.48, 0.0, 1.0));
        float alpha = edgeMask * tailFade * ripples * (0.72 + outerHot * 0.5 + leadSharp * 0.6);
        gl_FragColor = vec4(col * 1.55, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

/**
 * Animated radar-sweep hazard telegraph ring (mortars, slams, cryo bursts).
 */
export function createHazardRingMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 }, // 0 -> 1 filling toward detonation!
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        // Marching dashed outer perimeter + rotating cardinal crosshair ticks!
        float dash = smoothstep(0.1, 0.35, abs(sin(ang * 12.0 + uTime * 5.2)));
        float outerRing = smoothstep(0.87, 0.92, r) * smoothstep(1.0, 0.95, r) * (0.55 + dash * 0.45);
        float tickRing = smoothstep(0.76, 0.79, r) * smoothstep(0.92, 0.88, r)
                       * smoothstep(0.92, 0.98, abs(cos((ang - uTime * 1.4) * 2.0)));
        float innerRet = smoothstep(0.16, 0.18, r) * smoothstep(0.24, 0.21, r) * 0.6;

        // Expanding inner detonation fill circle
        float innerEdge = smoothstep(uProgress - 0.06, uProgress, r) * step(r, uProgress + 0.01);
        float fill = step(r, uProgress) * (0.14 + uProgress * 0.26);

        // Escalating warning strobe right before detonation
        float strobe = uProgress > 0.72 ? (0.65 + 0.35 * sin(uTime * 42.0)) : 1.0;

        vec3 col = mix(uColor, vec3(1.0, 0.96, 0.86), innerEdge * 0.72 + tickRing * 0.35 + (uProgress > 0.85 ? 0.35 : 0.0));
        float alpha = clamp((outerRing * 0.95 + tickRing * 0.65 + innerRet + fill + innerEdge * 0.74) * strobe, 0.0, 1.0);
        gl_FragColor = vec4(col * 1.5, alpha);
      }
    `,
  });
}

/**
 * Translucent vertical glowing light beacon rising from unlocked blast doors & vents.
 */
export function createBeaconPillarMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        if (uOpacity <= 0.01) discard;
        float fadeY = pow(1.0 - vUv.y, 1.9);
        float scan = 0.65 + 0.35 * sin(vUv.y * 24.0 - uTime * 6.5);
        float edgeX = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        float alpha = fadeY * scan * edgeX * uOpacity;
        gl_FragColor = vec4(uColor * 1.4, alpha);
      }
    `,
  });
}

/**
 * Subtle sweeping ground wind-drift / vapor ribbons racing across alpine snow & dusk concrete.
 */
export function createWindDriftMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.24 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 uv = vec2(vUv.x * 2.8 - uTime * 0.22, vUv.y * 5.2 + sin(vUv.x * 4.0 + uTime * 0.5) * 0.15);
        float w = smoothstep(0.46, 0.86, noise(uv) * 0.65 + noise(uv * 2.2 - vec2(uTime * 0.18, 0.0)) * 0.35);
        float fade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x)
                   * smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
        gl_FragColor = vec4(uColor, w * fade * uOpacity);
      }
    `,
  });
}

/**
 * Expanding glowing Meridian Floor Acoustic Scan Ring triggered on room clear / parry / flare.
 */
export function createScanPulseMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        if (uProgress <= 0.0 || uProgress >= 1.0) discard;
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ring = smoothstep(uProgress - 0.1, uProgress - 0.01, r) * smoothstep(uProgress + 0.03, uProgress, r);
        float echo = smoothstep(uProgress - 0.22, uProgress - 0.16, r) * smoothstep(uProgress - 0.12, uProgress - 0.15, r) * 0.55;
        float tail = smoothstep(uProgress - 0.28, uProgress, r) * step(r, uProgress) * 0.22;
        float alpha = (ring + echo + tail) * (1.0 - uProgress);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uColor * 1.6, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}
