import * as THREE from 'three';

/**
 * Animated FBM molten geothermal sea flowing beneath Sector 5's obsidian monolith.
 */
export function createMoltenMagmaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color(0xfbbf24) },
      uMidColor: { value: new THREE.Color(0xea580c) },
      uCrustColor: { value: new THREE.Color(0x1f1210) },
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
      uniform vec3 uCoreColor;
      uniform vec3 uMidColor;
      uniform vec3 uCrustColor;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = vUv * 5.2;
        vec2 drift = vec2(uTime * 0.06, -uTime * 0.04);
        float n1 = fbm(uv + drift);
        float n2 = fbm(uv * 1.4 - drift * 1.3 + n1 * 1.2);
        float lava = smoothstep(0.32, 0.72, n2);
        float fissure = smoothstep(0.58, 0.88, n2);

        vec3 col = mix(uCrustColor, uMidColor, lava);
        col = mix(col, uCoreColor * 1.65, fissure);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Swirling geothermal plasma core shader seated beneath Thermal Vent steel louvres.
 */
export function createThermalVentCoreMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uReady: { value: 1 },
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
      uniform float uReady;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        float swirl = sin(ang * 4.0 + r * 9.0 - uTime * 3.8) * 0.5 + 0.5;
        float core = exp(-r * r * 2.4);
        float pulse = 0.78 + sin(uTime * 4.2) * 0.22;
        vec3 col = mix(uColor, vec3(1.0, 0.96, 0.78), core * 0.65) * (0.3 + uReady * 1.15 * pulse);
        float alpha = (core * 0.85 + swirl * 0.25 * (1.0 - r)) * (0.18 + uReady * 0.78);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

/**
 * Soft volumetric god-ray light shaft cutting diagonally through the miniature diorama.
 */
export function createVolumetricShaftMaterial(colorHex: number, opacity = 0.14): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        float fadeY = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.7);
        float shimmer = 0.88 + sin(vUv.x * 16.0 + uTime * 0.6) * 0.12;
        float alpha = fadeY * edge * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Animated scrolling energy dash shader for enemy/boss laser telegraph sightlines.
 */
export function createLaserTelegraphMaterial(colorHex: number): THREE.ShaderMaterial {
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
        float core = exp(-pow((vUv.y - 0.5) * 4.5, 2.0));
        // Secondary fine outer laser containment rails!
        float rail = exp(-pow((abs(vUv.y - 0.5) - 0.32) * 14.0, 2.0)) * 0.52;
        float pulse = smoothstep(0.18, 0.92, sin(vUv.x * 50.0 - uTime * 24.0) * 0.5 + 0.5);
        float fadeEnd = smoothstep(1.0, 0.74, vUv.x);
        float alpha = (core * (0.48 + pulse * 0.52) + rail * (0.55 + pulse * 0.45)) * fadeEnd * uOpacity;
        vec3 col = mix(uColor, vec3(1.0, 0.96, 0.9), clamp(core * 0.62 + rail * 0.25, 0.0, 1.0)) * 1.52;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Anti-aliased GPU diegetic ground ring beneath Field Sweepers showing:
 *   - True radial HP arc (drains clockwise!)
 *   - Subtle pulsing Thermal-Static Bleed aura
 *   - Soft directional aim arrow notch
 */
export function createDiegeticPlayerRingMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uHpRatio: { value: 1 },
      uBleed: { value: 0 },
      uOverclock: { value: 0 },
      uStatic: { value: 0 },
      uAimAngle: { value: 0 },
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
      uniform float uHpRatio;
      uniform float uBleed;
      uniform float uOverclock;
      uniform float uStatic;
      uniform float uAimAngle;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x); // -PI..PI

        // Normalize angle clockwise starting from +Z/+X aim direction
        float normAng = fract((ang + 3.14159265) / 6.2831853);

        // Background subtle track ring
        float track = smoothstep(0.64, 0.67, r) * smoothstep(0.76, 0.73, r);
        float fillMask = step(normAng, uHpRatio);
        vec3 hpTint = uHpRatio < 0.3 ? vec3(0.95, 0.25, 0.25) : uColor;
        vec3 col = mix(vec3(0.08, 0.14, 0.22), hpTint * 1.15, fillMask);
        float alpha = track * mix(0.28, 0.88, fillMask);

        // Overclock radiant gold rotating harmonic ring
        if (uOverclock > 0.01) {
          float ocBand = smoothstep(0.76, 0.79, r) * smoothstep(0.90, 0.86, r);
          float ocSweep = 0.45 + 0.55 * sin(ang * 3.0 - uTime * 9.5);
          col = mix(col, vec3(1.0, 0.86, 0.36), ocBand * ocSweep);
          alpha = max(alpha, ocBand * (0.35 + 0.5 * ocSweep) * clamp(uOverclock + 0.25, 0.0, 1.0));
        }

        // Thermal-Static Bleed outer pulsing hazard ring
        if (uBleed > 0.01) {
          float pulse = 0.5 + 0.5 * sin(uTime * (7.0 + uBleed * 3.0));
          float bRing = smoothstep(0.80, 0.84, r) * smoothstep(0.97, 0.91, r);
          col = mix(col, vec3(1.0, 0.22, 0.18), bRing);
          alpha = max(alpha, bRing * (0.45 + 0.45 * pulse) * clamp(uBleed * 0.6 + 0.4, 0.0, 1.0));
        }

        // World-space etched Kinematic Static dial ring (strictly visible while slowed near 0.05x!)
        if (uStatic > 0.08) {
          float sBand = smoothstep(0.86, 0.89, r) * smoothstep(0.99, 0.96, r);
          float ticks = smoothstep(0.86, 0.98, abs(cos(ang * 12.0 + uTime * 0.4)));
          col = mix(col, vec3(0.45, 0.82, 1.0), sBand * ticks);
          alpha = max(alpha, sBand * (0.14 + ticks * 0.52) * uStatic);
        }

        // Crisp subtle directional aim chevron notch outside ring
        float dAng = abs(atan(sin(ang - uAimAngle), cos(ang - uAimAngle)));
        float notch = smoothstep(0.82, 0.85, r) * smoothstep(0.98, 0.93, r) * smoothstep(0.24, 0.04, dAng);
        col = mix(col, vec3(1.0), notch * 0.75);
        alpha = max(alpha, notch * 0.85);

        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Crisp animated twin-stick ground aim reticle.
 */
export function createAimReticleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uActive: { value: 0 },
      uGuard: { value: 0 },
      uStatic: { value: 0 },
      uStyle: { value: 0 }, // 0=ring, 1=cross, 2=dot
      uColor: { value: new THREE.Color(0x2563eb) },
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
      uniform float uActive;
      uniform float uGuard;
      uniform float uStatic;
      uniform float uStyle;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv * 2.0 - 1.0) / max(0.68, 1.0 - uStatic * 0.24);
        float r = length(p);
        vec3 col = mix(uColor, vec3(0.84, 0.95, 1.0), uStatic * 0.65);
        col = mix(col, vec3(1.0, 0.88, 0.32), uGuard);
        float shape = 0.0;
        if (uStyle > 1.5) {
          // DOT preset
          float dot = smoothstep(0.28, 0.16, r);
          float halo = smoothstep(0.46, 0.32, r) * 0.35;
          shape = max(dot, halo);
        } else if (uStyle > 0.5) {
          // CROSS preset
          float ax = abs(p.x);
          float ay = abs(p.y);
          float armH = step(ay, 0.09) * step(0.18, ax) * step(ax, 0.78);
          float armV = step(ax, 0.09) * step(0.18, ay) * step(ay, 0.78);
          float dot = smoothstep(0.14, 0.08, r);
          shape = max(max(armH, armV) * 0.9, dot);
        } else {
          // RING preset (default)
          float a = atan(p.y, p.x) + uTime * (uGuard > 0.5 ? 2.8 : 0.6);
          float gap = smoothstep(0.22, 0.34, abs(sin(a * 2.0)));
          float ring = smoothstep(0.62, 0.68, r) * smoothstep(0.84, 0.78, r) * gap;
          float dot = smoothstep(0.22, 0.14, r);
          shape = max(ring * 0.85, dot * 0.9);
        }
        float alpha = shape * uActive;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Diegetic radial progress arc shown around downed co-op players during tactical revive.
 */
export function createReviveArcMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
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
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ring = smoothstep(0.68, 0.72, r) * smoothstep(0.92, 0.88, r);
        if (ring < 0.02) discard;
        float ang = (atan(p.y, p.x) + 3.14159265) / 6.2831853;
        float filled = step(ang, clamp(uProgress, 0.0, 1.0));
        float pulse = 0.72 + 0.28 * sin(uTime * 8.0);
        vec3 col = mix(vec3(0.96, 0.35, 0.32) * pulse, vec3(0.2, 0.88, 0.62), filled);
        gl_FragColor = vec4(col, ring * (0.45 + 0.5 * filled));
      }
    `,
  });
}
