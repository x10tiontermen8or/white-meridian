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
    uMotionBlurDir: { value: { x: 0, y: 0 } }, // normalized directional velocity vector
    uMotionBlurStrength: { value: 0 }, // 0..1 directional smear on dash / whip-pan / parry!
    uLetterbox: { value: 0 }, // 0..1 cinema bars during boss reveal / sector drop / victory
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
    uniform vec2 uMotionBlurDir;
    uniform float uMotionBlurStrength;
    uniform float uLetterbox;
    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    vec3 sampleTiltAndMotion(vec2 uv, float blurRadius) {
      vec3 base;
      if (uMotionBlurStrength > 0.008) {
        // Real 9-tap directional velocity Motion Blur (dash, camera whip-pan, boss impact!)
        vec2 vel = uMotionBlurDir * uMotionBlurStrength * 0.018;
        vec3 acc = vec3(0.0);
        for (int i = -4; i <= 4; i++) {
          float fi = float(i) / 4.0;
          float w = 1.0 - abs(fi) * 0.55;
          acc += texture2D(tDiffuse, clamp(uv + vel * fi, 0.001, 0.999)).rgb * w;
        }
        base = acc / 6.2;
      } else if (blurRadius >= 0.00025) {
        vec2 aspect = vec2(uResolution.y / max(uResolution.x, 1.0), 1.0);
        vec2 r = blurRadius * aspect;
        vec3 acc = texture2D(tDiffuse, uv).rgb * 0.22;
        acc += texture2D(tDiffuse, uv + vec2( r.x,  0.0)).rgb * 0.11;
        acc += texture2D(tDiffuse, uv + vec2(-r.x,  0.0)).rgb * 0.11;
        acc += texture2D(tDiffuse, uv + vec2( 0.0,  r.y)).rgb * 0.11;
        acc += texture2D(tDiffuse, uv + vec2( 0.0, -r.y)).rgb * 0.11;
        acc += texture2D(tDiffuse, uv + vec2( r.x * 0.72,  r.y * 0.72)).rgb * 0.085;
        acc += texture2D(tDiffuse, uv + vec2(-r.x * 0.72,  r.y * 0.72)).rgb * 0.085;
        acc += texture2D(tDiffuse, uv + vec2( r.x * 0.72, -r.y * 0.72)).rgb * 0.085;
        acc += texture2D(tDiffuse, uv + vec2(-r.x * 0.72, -r.y * 0.72)).rgb * 0.085;
        base = acc;
      } else {
        base = texture2D(tDiffuse, uv).rgb;
      }
      return base;
    }

    void main() {
      // Smooth cinematic widescreen letterbox bars during boss reveals / sector drops!
      if (uLetterbox > 0.001) {
        float barH = uLetterbox * 0.092;
        if (vUv.y < barH || vUv.y > 1.0 - barH) {
          gl_FragColor = vec4(0.03, 0.04, 0.07, 1.0);
          return;
        }
      }

      vec2 centered = vUv - 0.5;
      float distFromCenter = length(centered);

      // Subtle miniature tilt-shift horizontal focus band
      float bandDist = abs(vUv.y - uFocusY);
      float tiltAmt = smoothstep(0.28, 0.58, bandDist);
      float blurPx = tiltAmt * 0.0024 + uSlowFactor * smoothstep(0.32, 0.72, distFromCenter) * 0.0014;

      // Chromatic aberration driven by radial edges, motion bursts, Kinematic Static & Bleed
      float ca = uAberration * 0.0082
               + uMotionBlurStrength * 0.0028 * distFromCenter
               + uSlowFactor * 0.0014 * distFromCenter
               + uBleedIntensity * 0.0028 * distFromCenter;
      vec2 dir = normalize(centered + vec2(0.0001));

      vec3 col;
      if (ca > 0.0003) {
        vec3 cr = sampleTiltAndMotion(vUv + dir * ca, blurPx);
        vec3 cg = sampleTiltAndMotion(vUv, blurPx);
        vec3 cb = sampleTiltAndMotion(vUv - dir * ca, blurPx);
        col = vec3(cr.r, cg.g, cb.b);
      } else {
        col = sampleTiltAndMotion(vUv, blurPx);
      }

      // Cinema split-tone color grading (cool shadows / warm apricot-gold highlights!)
      // Subtle focus-band micro-unsharp keeps characters & Resonance Vane razor-sharp in the tilt-shift sweet spot!
      float focusMask = (1.0 - tiltAmt) * (1.0 - uMotionBlurStrength);
      if (focusMask > 0.2) {
        vec2 px = 1.0 / max(uResolution, vec2(1.0));
        vec3 nSum = texture2D(tDiffuse, vUv + vec2( px.x,  0.0)).rgb
                  + texture2D(tDiffuse, vUv + vec2(-px.x,  0.0)).rgb
                  + texture2D(tDiffuse, vUv + vec2( 0.0,  px.y)).rgb
                  + texture2D(tDiffuse, vUv + vec2( 0.0, -px.y)).rgb;
        col = col + (col - nSum * 0.25) * (0.28 * focusMask);
      }

      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 shadowTone = mix(vec3(0.95, 0.98, 1.04), vec3(0.88, 0.94, 1.07), uIsDark);
      vec3 highTone = mix(vec3(1.03, 1.0, 0.95), vec3(1.06, 0.98, 0.89), uIsDark);
      col *= mix(shadowTone, highTone, smoothstep(0.18, 0.82, luma));

      // Kinematic Static desaturation + suspended slate shift
      vec3 coolTint = mix(vec3(0.92, 0.96, 1.04), vec3(0.84, 0.92, 1.08), uIsDark);
      col = mix(col, vec3(luma) * coolTint, uSlowFactor * 0.34);

      // Subtle architectural survey hairline grid sheen when time freezes in Kinematic Static
      if (uSlowFactor > 0.18) {
        vec2 gUv = fract(vUv * (uResolution / 64.0));
        vec2 gEdge = min(gUv, 1.0 - gUv);
        float px = 1.0 / 64.0;
        float gLine = 1.0 - smoothstep(px * 0.4, px * 1.4, min(gEdge.x, gEdge.y));
        float gMask = smoothstep(0.24, 0.72, distFromCenter) * smoothstep(0.18, 0.85, uSlowFactor);
        vec3 gTint = mix(vec3(0.32, 0.56, 0.80), vec3(0.55, 0.82, 1.0), uIsDark);
        col = mix(col, gTint, gLine * gMask * 0.13);
      }

      // Anamorphic horizontal golden lens flare streak on Perfect Deflects & heavy blasts!
      if (uFlare > 0.01) {
        float streakY = exp(-abs(vUv.y - 0.5) * 26.0);
        float streakX = exp(-abs(vUv.x - 0.5) * 2.6);
        col += vec3(1.0, 0.88, 0.56) * streakY * streakX * uFlare * 0.55;
        float washMask = 1.0 - smoothstep(0.0, 0.85, distFromCenter);
        col += vec3(1.0, 0.91, 0.65) * uFlare * (0.2 + 0.18 * washMask);
      }

      // Crisp cinema contrast
      float contrast = mix(1.04, 1.08, uIsDark);
      col = (col - 0.5) * contrast + 0.5;

      // Vignette (tightens during Kinematic Static!)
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

      // Whisper-fine animated film grain
      float grain = (hash21(vUv * uResolution + fract(uTime * 13.7) * 100.0) - 0.5) * (0.02 + uSlowFactor * 0.014);
      col += grain;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};
