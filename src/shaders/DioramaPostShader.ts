export const DioramaPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: { x: 1280, y: 720 } },
    uTime: { value: 0 },
    uSlowFactor: { value: 0 },
    uBleedIntensity: { value: 0 },
    uAberration: { value: 0 },
    uFlare: { value: 0 },
    uImpactFrame: { value: 0 },
    uIsDark: { value: 0 },
    uFocusY: { value: 0.48 },
    uTiltShift: { value: 1.0 },
    uMotionBlurDir: { value: { x: 0, y: 0 } },
    uMotionBlurStrength: { value: 0 },
    uLetterbox: { value: 0 },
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
    uniform float uImpactFrame;
    uniform float uIsDark;
    uniform float uFocusY;
    uniform float uTiltShift;
    uniform vec2 uMotionBlurDir;
    uniform float uMotionBlurStrength;
    uniform float uLetterbox;
    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      if (uLetterbox > 0.001) {
        float barH = uLetterbox * 0.075;
        if (vUv.y < barH || vUv.y > 1.0 - barH) {
          gl_FragColor = vec4(0.03, 0.04, 0.07, 1.0);
          return;
        }
      }

      vec2 centered = vUv - 0.5;
      float distFromCenter = length(centered);

      vec3 col;
      if (uMotionBlurStrength > 0.04) {
        // Smooth 7-tap Gaussian directional blur with tight spacing + radial edge falloff
        // (zero stepped double/triple-vision banding; keeps center hero crisp!)
        float edgeMask = mix(0.32, 1.0, smoothstep(0.12, 0.65, distFromCenter));
        vec2 span = uMotionBlurDir * (uMotionBlurStrength * 0.0044 * edgeMask);
        col = texture2D(tDiffuse, clamp(vUv - span, 0.001, 0.999)).rgb * 0.06
            + texture2D(tDiffuse, clamp(vUv - span * 0.667, 0.001, 0.999)).rgb * 0.12
            + texture2D(tDiffuse, clamp(vUv - span * 0.333, 0.001, 0.999)).rgb * 0.20
            + texture2D(tDiffuse, vUv).rgb * 0.24
            + texture2D(tDiffuse, clamp(vUv + span * 0.333, 0.001, 0.999)).rgb * 0.20
            + texture2D(tDiffuse, clamp(vUv + span * 0.667, 0.001, 0.999)).rgb * 0.12
            + texture2D(tDiffuse, clamp(vUv + span, 0.001, 0.999)).rgb * 0.06;
      } else if (uAberration > 0.02) {
        vec2 dir = normalize(centered + vec2(0.0001)) * uAberration * 0.0055;
        col = vec3(
          texture2D(tDiffuse, vUv + dir).r,
          texture2D(tDiffuse, vUv).g,
          texture2D(tDiffuse, vUv - dir).b
        );
      } else {
        float tiltBand = smoothstep(0.24, 0.56, abs(vUv.y - uFocusY)) * uTiltShift;
        if (tiltBand > 0.04) {
          // Authentic miniature tilt-shift tabletop bokeh (5-tap vertical/radial cross kernel, zero banding!)
          float rad = tiltBand * 0.0036;
          vec2 px = vec2(rad * (uResolution.y / max(1.0, uResolution.x)), rad);
          col = texture2D(tDiffuse, vUv).rgb * 0.30
              + texture2D(tDiffuse, clamp(vUv + vec2(0.0, px.y), 0.001, 0.999)).rgb * 0.20
              + texture2D(tDiffuse, clamp(vUv - vec2(0.0, px.y), 0.001, 0.999)).rgb * 0.20
              + texture2D(tDiffuse, clamp(vUv + vec2(px.x * 0.85, 0.0), 0.001, 0.999)).rgb * 0.15
              + texture2D(tDiffuse, clamp(vUv - vec2(px.x * 0.85, 0.0), 0.001, 0.999)).rgb * 0.15;
        } else {
          col = texture2D(tDiffuse, vUv).rgb;
        }
      }

      // Warm-vs-cool stylized grading (keeps bright snow pastel & rich, dark obsidian luminous!)
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 shadowTone = mix(vec3(0.93, 0.97, 1.05), vec3(0.89, 0.94, 1.07), uIsDark);
      vec3 highTone = mix(vec3(1.04, 1.0, 0.93), vec3(1.07, 0.98, 0.88), uIsDark);
      col *= mix(shadowTone, highTone, smoothstep(0.18, 0.82, luma));

      // Kinematic Static desaturation (leaves active vivid highlights clearer!)
      float vivid = smoothstep(0.18, 0.55, length(col - vec3(luma)));
      vec3 coolTint = mix(vec3(0.9, 0.95, 1.05), vec3(0.82, 0.92, 1.08), uIsDark);
      col = mix(col, vec3(luma) * coolTint, uSlowFactor * 0.36 * (1.0 - vivid * 0.55));

      // Golden parry flare wash
      if (uFlare > 0.01) {
        col += vec3(1.0, 0.9, 0.62) * uFlare * 0.24 * (1.0 - smoothstep(0.0, 0.9, distFromCenter));
      }

      // Brief optical impact frame on Perfect Deflect / Boss Phase Break!
      if (uImpactFrame > 0.01) {
        vec3 impTint = mix(vec3(luma * 1.18) * vec3(1.08, 0.98, 0.80), col * 1.24, 0.42);
        col = mix(col, impTint, uImpactFrame * 0.56);
      }

      // Crisp micro-contrast
      col = (col - 0.5) * mix(1.05, 1.09, uIsDark) + 0.5;

      // Clean cold edge vignette (tightens during Kinematic Static + subtle glass edge shimmer)
      float vigStart = mix(0.48, 0.34, uSlowFactor * 0.65);
      float vigStrength = mix(0.18, 0.38, uIsDark) + uSlowFactor * 0.22;
      float vig = smoothstep(vigStart, 0.92, distFromCenter);
      vec3 vigColor = mix(vec3(0.10, 0.16, 0.27), vec3(0.02, 0.03, 0.06), uIsDark);
      col = mix(col, vigColor, vig * vigStrength);
      if (uSlowFactor > 0.08) {
        float rimBand = smoothstep(0.42, 0.72, distFromCenter) * (1.0 - smoothstep(0.72, 0.96, distFromCenter));
        col += vec3(0.38, 0.76, 1.0) * rimBand * uSlowFactor * 0.065;
      }

      // Thermal-Static Bleed gentle edge pulse
      if (uBleedIntensity > 0.001) {
        float pulse = smoothstep(0.32, 0.82, distFromCenter);
        col = mix(col, vec3(0.84, 0.20, 0.16), pulse * uBleedIntensity * 0.42);
      }

      // Ultra-subtle film grain
      col += (hash21(vUv * uResolution + fract(uTime * 7.3) * 100.0) - 0.5) * 0.014;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};
