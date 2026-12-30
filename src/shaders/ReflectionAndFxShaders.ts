import * as THREE from 'three';

/**
 * Glossy frozen ice puddle / rain-slick wet concrete reflection patch shader.
 */
export function createReflectiveSurfaceMaterial(tintHex: number, isWetConcrete = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(tintHex) },
      uWet: { value: isWetConcrete ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTint;
      uniform float uWet;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float blob = 1.0 - smoothstep(0.45, 0.96, r + sin(atan(p.y, p.x) * 3.0) * 0.14);
        if (blob < 0.02) discard;

        // Crisp sky/sun diagonal sheen shimmering across ice or wet concrete!
        float sheen = exp(-pow(fract((vWorldPos.x + vWorldPos.z) * 0.18 - uTime * 0.04) - 0.5, 2.0) * 28.0);
        float crack = smoothstep(0.02, 0.0, abs(sin(p.x * 9.0 + p.y * 5.0) * 0.08 + sin(p.y * 12.0) * 0.04)) * (1.0 - uWet);
        float ripple = (sin(r * 24.0 - uTime * 4.5) * 0.5 + 0.5) * uWet * 0.25;

        vec3 col = mix(uTint, vec3(1.0, 0.98, 0.94), clamp(sheen * 0.65 + crack * 0.45 + ripple, 0.0, 1.0));
        float alpha = blob * (mix(0.42, 0.28, uWet) + sheen * 0.22 + crack * 0.25);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.8));
      }
    `,
  });
}

/**
 * Shimmering frosted glass skylight caustic bands dancing across Sector 2 Conservatory floor.
 */
export function createSkylightCausticMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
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
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        float beam1 = smoothstep(0.18, 0.0, abs(fract(vUv.x * 3.0 + vUv.y * 0.8 + uTime * 0.02) - 0.5));
        float shimmer = 0.72 + 0.28 * sin(vUv.x * 22.0 + uTime * 1.4) * sin(vUv.y * 18.0 - uTime * 1.1);
        float mask = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x)
                   * smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        float alpha = beam1 * shimmer * mask * 0.14;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Soft tactical stealth enemy vision cone shown before enemy alerts!
 */
export function createVisionConeMaterial(colorHex = 0xfbbf24): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.2 },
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
        vec2 p = vUv;
        float edgeY = smoothstep(0.0, 0.28, p.y) * smoothstep(1.0, 0.72, p.y);
        float spread = abs(p.y - 0.5) * 2.0;
        float coneClip = smoothstep(p.x * 0.92 + 0.1, p.x * 0.65, spread);
        float distFade = pow(1.0 - p.x, 1.32);
        // Sweeping holographic sensor range-band arc pulses
        float rangeBand = smoothstep(0.75, 0.98, sin(p.x * 20.0 - uTime * 4.4)) * 0.45;
        float scan = 0.72 + 0.28 * sin(p.x * 26.0 - uTime * 3.4);
        float alpha = distFade * edgeY * coneClip * (scan + rangeBand) * uOpacity;
        gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.96, 0.85), rangeBand * 0.5), clamp(alpha, 0.0, 0.85));
      }
    `,
  });
}

/**
 * Supersonic shock-cone ring trailing behind reflected sniper rail-shots.
 */
export function createShockConeMaterial(colorHex = 0xfef08a): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.85 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
        gl_FragColor = vec4(uColor * 1.6, fade * uOpacity);
      }
    `,
  });
}
