import * as THREE from 'three';

export function createResonanceShieldMaterial(baseColorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPerfect: { value: 0 },
      uPulse: { value: 0 },
      uColor: { value: new THREE.Color(baseColorHex) },
      uPerfectColor: { value: new THREE.Color(0xfef08a) },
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
      uniform float uOpacity;
      uniform float uPerfect;
      uniform float uPulse;
      uniform vec3 uColor;
      uniform vec3 uPerfectColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      // Crisp procedural hex micro-grid for acoustic tuning barrier
      float hexPattern(vec2 p) {
        vec2 q = vec2(p.x * 2.0 * 0.5773503, p.y + p.x * 0.5773503);
        vec2 pi = floor(q);
        vec2 pf = fract(q);
        float v = mod(pi.x + pi.y, 3.0);
        float ca = step(1.0, v);
        float cb = step(2.0, v);
        vec2 ma = step(pf.xy, pf.yx);
        float e = dot(ma, 1.0 - pf.yx + ca * (pf.x + pf.y - 1.0) + cb * (pf.yx - 2.0 * pf.xy));
        return smoothstep(0.0, 0.14, e);
      }

      void main() {
        if (uOpacity <= 0.005) discard;

        // Horizontal acoustic wave bands scanning outward + crisp diagonal energy glint!
        float wave = sin(vUv.y * 28.0 - uTime * 14.0) * 0.5 + 0.5;
        float diagSweep = exp(-pow(fract((vUv.x + vUv.y * 0.6) - uTime * 0.85) - 0.5, 2.0) * 32.0);
        float hexEdge = 1.0 - hexPattern(vec2(vUv.x * 11.0, vUv.y * 6.5));

        // Edge rims (top, bottom, left, right borders glow bright like machined tungsten!)
        float rimY = smoothstep(0.0, 0.09, vUv.y) * smoothstep(1.0, 0.91, vUv.y);
        float rimX = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float border = 1.0 - rimY * rimX;

        // Fresnel edge boost
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vViewDir))), 2.2);

        // Impact ripple expanding from center of mirror face
        float centerDist = length((vUv - vec2(0.5, 0.5)) * vec2(1.4, 1.0));
        float ripple = exp(-abs(centerDist - (1.0 - uPulse) * 0.9) * 18.0) * uPulse;

        vec3 tint = mix(uColor, uPerfectColor, clamp(uPerfect + uPulse * 0.85, 0.0, 1.0));
        float alpha = (0.18 + hexEdge * 0.36 + wave * 0.16 + diagSweep * 0.24 + fresnel * 0.42 + border * 0.8 + ripple * 0.92) * uOpacity;
        vec3 col = tint * (0.95 + border * 1.15 + diagSweep * 0.75 + uPerfect * 0.95 + ripple * 1.85 + hexEdge * 0.45);

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}
