export const DioramaPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: { x: 1280, y: 720 } },
    uTime: { value: 0 },
    uSlowFactor: { value: 0 }, // 0 = real-time (1.0x), 1 = Kinematic Static (0.05x)
    uBleedIntensity: { value: 0 }, // 0..1 Thermal-Static Bleed pulse
    uAberration: { value: 0 }, // impact / perfect deflect chromatic burst
    uFlare: { value: 0 }, // golden parry / blackout flare wash
    uIsDark: { value: 0 }, // 0 = bright pastel, 1 = moody dark
    uFocusY: { value: 0.48 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uSlowFactor;
    uniform float uBleedIntensity;
    uniform float uAberration;
    uniform float uFlare;
    uniform float uIsDark;
    uniform float uFocusY;
    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    vec3 sampleTiltShift(vec2 uv, float blurRadius) {
      if (blurRadius < 0.00025) {
        return texture2D(tDiffuse, uv).rgb;
      }
      vec2 aspect = vec2(uResolution.y / max(uResolution.x, 1.0), 1.0);
      vec2 r = blurRadius * aspect;
      // 9-tap Poisson-ish miniature tilt-shift blur kernel
      vec3 acc = texture2D(tDiffuse, uv).rgb * 0.22;
      acc += texture2D(tDiffuse, uv + vec2( r.x,  0.0)).rgb * 0.11;
      acc += texture2D(tDiffuse, uv + vec2(-r.x,  0.0)).rgb * 0.11;
      acc += texture2D(tDiffuse, uv + vec2( 0.0,  r.y)).rgb * 0.11;
      acc += texture2D(tDiffuse, uv + vec2( 0.0, -r.y)).rgb * 0.11;
      acc += texture2D(tDiffuse, uv + vec2( r.x * 0.72,  r.y * 0.72)).rgb * 0.085;
      acc += texture2D(tDiffuse, uv + vec2(-r.x * 0.72,  r.y * 0.72)).rgb * 0.085;
      acc += texture2D(tDiffuse, uv + vec2( r.x * 0.72, -r.y * 0.72)).rgb * 0.085;
      acc += texture2D(tDiffuse, uv + vec2(-r.x * 0.72, -r.y * 0.72)).rgb * 0.085;
      return acc;
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float distFromCenter = length(centered);

      // Subtle tilt-shift horizontal focus band (sharp center, creamy miniature bokeh top/bottom!)
      float bandDist = abs(vUv.y - uFocusY);
      float tiltAmt = smoothstep(0.28, 0.58, bandDist);
      float blurPx = tiltAmt * 0.0024 + uSlowFactor * smoothstep(0.32, 0.72, distFromCenter) * 0.0014;

      // Chromatic aberration driven by radial edges, Kinematic Static & Perfect Deflect impact pulse
      float ca = uAberration * 0.0075 + uSlowFactor * 0.0014 * distFromCenter + uBleedIntensity * 0.0028 * distFromCenter;
      vec2 dir = normalize(centered + vec2(0.0001));

      vec3 col;
      if (ca > 0.0003) {
        vec3 cr = sampleTiltShift(vUv + dir * ca, blurPx);
        vec3 cg = sampleTiltShift(vUv, blurPx);
        vec3 cb = sampleTiltShift(vUv - dir * ca, blurPx);
        col = vec3(cr.r, cg.g, cb.b);
      } else {
        col = sampleTiltShift(vUv, blurPx);
      }

      // Subtle Kinematic Static color grade: crisp vivid motion -> cool suspended diorama
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 coolTint = mix(vec3(0.92, 0.96, 1.04), vec3(0.84, 0.92, 1.08), uIsDark);
      col = mix(col, vec3(luma) * coolTint, uSlowFactor * 0.34);

      // Gentle contrast lift & crisp pastel/dark studio finish
      float contrast = mix(1.035, 1.075, uIsDark);
      col = (col - 0.5) * contrast + 0.5;

      // Warm golden flare wash on Perfect Deflect / Volkov Arena Flare
      if (uFlare > 0.001) {
        float flareMask = 1.0 - smoothstep(0.0, 0.85, distFromCenter);
        col += vec3(1.0, 0.9, 0.62) * uFlare * (0.28 + 0.25 * flareMask);
      }

      // Cinema vignette (tightens during Kinematic Static!)
      float vigStart = mix(0.46, 0.32, uSlowFactor * 0.7);
      float vigStrength = mix(0.22, 0.44, uIsDark) + uSlowFactor * 0.2;
      float vig = smoothstep(vigStart, 0.9, distFromCenter);
      vec3 vigColor = mix(vec3(0.08, 0.13, 0.22), vec3(0.02, 0.03, 0.06), uIsDark);
      col = mix(col, vigColor, vig * vigStrength);

      // Thermal-Static Bleed warm organic edge pulse
      if (uBleedIntensity > 0.001) {
        float pulse = smoothstep(0.26, 0.76, distFromCenter);
        col = mix(col, vec3(0.86, 0.16, 0.14), pulse * uBleedIntensity * 0.48);
      }

      // Whisper-fine animated film grain (gives analog cinema warmth to flat surfaces!)
      float grain = (hash21(vUv * uResolution + fract(uTime * 13.7) * 100.0) - 0.5) * (0.022 + uSlowFactor * 0.014);
      col += grain;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};
