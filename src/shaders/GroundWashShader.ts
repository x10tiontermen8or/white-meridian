import * as THREE from 'three';

/**
 * Animated procedural ground-wash shader giving every sector living surface motion:
 *  0 = wind-blown alpine snow ribbons
 *  1 = dappled conservatory spore shadows
 *  2 = drifting dusk cloud shadows
 *  3 = geothermal heat haze / cold mist waves
 *  4 = obsidian molten ember reflections
 */
export function createGroundWashMaterial(sectorIndex: number): THREE.ShaderMaterial {
  const colorMap: Record<number, number> = {
    0: 0xffffff,
    1: 0xa7f3d0,
    2: 0x334155,
    3: 0x38bdf8,
    4: 0xf97316,
  };
  const opacityMap: Record<number, number> = {
    0: 0.14,
    1: 0.08,
    2: 0.14,
    3: 0.08,
    4: 0.11,
  };
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: sectorIndex === 2 ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSector: { value: sectorIndex },
      uColor: { value: new THREE.Color(colorMap[sectorIndex] ?? 0xffffff) },
      uOpacity: { value: opacityMap[sectorIndex] ?? 0.1 },
      uTrackerPos: { value: new THREE.Vector2(0, 0) },
      uTrackerPulse: { value: -1 },
      uTrackerColor: { value: new THREE.Color(sectorIndex >= 3 ? 0x38bdf8 : 0x0284c7) },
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
      uniform float uSector;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform vec2 uTrackerPos;
      uniform float uTrackerPulse;
      uniform vec3 uTrackerColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float wave(vec2 p, float t) {
        return sin(p.x * 0.42 + t) * cos(p.y * 0.36 - t * 0.6);
      }

      void main() {
        vec2 wp = vWorldPos.xz;
        float t = uTime;
        float mask = 0.0;

        if (uSector < 0.5) {
          // Wind-swept snow ribbons drifting diagonally across courtyard
          float s = sin(wp.x * 0.55 + wp.y * 0.35 - t * 1.6);
          float s2 = sin(wp.x * 1.15 - wp.y * 0.4 - t * 2.2);
          mask = smoothstep(0.45, 0.98, (s * 0.6 + s2 * 0.4));
        } else if (uSector < 1.5) {
          // Gentle dappled canopy spore ripples
          mask = smoothstep(0.2, 0.9, wave(wp * 0.85, t * 0.55) * 0.5 + 0.5) * 0.65;
        } else if (uSector < 2.5) {
          // Slow sweeping twilight cloud shadows over concrete silo roof
          float band = sin((wp.x * 0.16 + wp.y * 0.22) - t * 0.28);
          mask = smoothstep(-0.2, 0.75, band) * 0.7;
        } else if (uSector < 3.5) {
          // Subtle cryo-mist waves swirling around bore-shaft pit
          float r = length(wp);
          mask = smoothstep(0.1, 0.95, sin(r * 0.55 - t * 1.1 + wp.x * 0.2) * 0.5 + 0.5) * 0.7;
        } else {
          // Molten fissure heat bounce pulsing across obsidian monolith tiles
          float f1 = wave(wp * 0.7, t * 0.85);
          float f2 = sin((wp.x - wp.y) * 0.6 + t * 1.4);
          mask = smoothstep(0.35, 0.95, (f1 * 0.5 + f2 * 0.5) * 0.5 + 0.5);
        }

        // Feather smoothly inside room border so wash never cuts abruptly
        float edgeX = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float edgeY = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        float alpha = mask * edgeX * edgeY * uOpacity;
        vec3 finalCol = uColor;

        // Live 3D in-world Motion Tracker acoustic sonar wave sweeping across the floor!
        if (uTrackerPulse >= 0.0 && uTrackerPulse < 1.0) {
          float dist = length(wp - uTrackerPos);
          float rad = 1.0 + uTrackerPulse * 21.0;
          float waveRing = exp(-abs(dist - rad) * 2.2) * (1.0 - uTrackerPulse);
          float echoRing = exp(-abs(dist - (rad - 1.55)) * 3.0) * (1.0 - uTrackerPulse) * 0.45;
          float tMask = (waveRing + echoRing) * edgeX * edgeY * (uSector < 2.5 ? 0.34 : 0.48);
          if (tMask > 0.01) {
            finalCol = mix(finalCol, uTrackerColor, clamp(tMask / max(0.001, alpha + tMask), 0.0, 1.0));
            alpha = clamp(alpha + tMask, 0.0, 0.72);
          }
        }
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });
}
