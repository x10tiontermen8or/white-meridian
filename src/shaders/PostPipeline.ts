import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { DioramaPostShader } from './DioramaPostShader';

export interface PostFrameUniforms {
  time: number;
  slowFactor: number;
  bleedIntensity: number;
  aberration: number;
  flare: number;
  isDark: boolean;
  motionBlurX: number;
  motionBlurY: number;
  motionBlurStrength: number;
  letterbox: number;
}

/**
 * Cinema-grade post-processing pipeline with automatic WebGL fallback:
 *   RenderPass -> half-res tasteful UnrealBloomPass -> DioramaPostShader (tilt-shift DoF, grain, CA, grade) -> OutputPass
 */
export class PostPipeline {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private dioramaPass: ShaderPass | null = null;
  private enabled = true;
  private quality: 'high' | 'balanced' | 'fast' = 'high';

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number
  ) {
    this.renderer = renderer;
    try {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rt = new THREE.WebGLRenderTarget(
        Math.max(1, Math.floor(width * dpr)),
        Math.max(1, Math.floor(height * dpr)),
        {
          type: THREE.HalfFloatType,
          samples: 0,
        }
      );
      this.composer = new EffectComposer(renderer, rt);
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(width, height);

      const renderPass = new RenderPass(scene, camera);
      this.composer.addPass(renderPass);

      // Tasteful half-res selective HDR bloom (ONLY true glowing emissives > 1.05 bloom!)
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
        0.22,
        0.38,
        1.05
      );
      this.composer.addPass(this.bloomPass);

      // Tone-map & encode Linear -> sRGB BEFORE DioramaPostShader so colors, vignette & grain stay rich and never wash out!
      const outputPass = new OutputPass();
      this.composer.addPass(outputPass);

      this.dioramaPass = new ShaderPass(DioramaPostShader);
      this.dioramaPass.uniforms.uResolution.value = new THREE.Vector2(width, height);
      this.composer.addPass(this.dioramaPass);
    } catch {
      this.enabled = false;
      this.composer = null;
    }
  }

  resize(width: number, height: number): void {
    if (!this.composer || !this.bloomPass || !this.dioramaPass) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(
      Math.max(1, Math.floor(width * 0.5)),
      Math.max(1, Math.floor(height * 0.5))
    );
    (this.dioramaPass.uniforms.uResolution.value as THREE.Vector2).set(width, height);
  }

  setBloomIntensity(strength: number, threshold: number): void {
    if (!this.bloomPass) return;
    this.bloomPass.strength = strength;
    this.bloomPass.threshold = threshold;
  }

  setQuality(tier: 'high' | 'balanced' | 'fast'): void {
    this.quality = tier;
    if (this.bloomPass) {
      this.bloomPass.enabled = tier !== 'fast';
      if (tier === 'balanced') {
        this.bloomPass.strength = Math.min(this.bloomPass.strength, 0.16);
      }
    }
    const maxDpr = tier === 'high' ? 2 : tier === 'balanced' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.composer?.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  }

  render(scene: THREE.Scene, camera: THREE.Camera, u: PostFrameUniforms): void {
    if (this.quality !== 'fast' && this.enabled && this.composer && this.dioramaPass) {
      this.dioramaPass.uniforms.uTime.value = u.time;
      this.dioramaPass.uniforms.uSlowFactor.value = u.slowFactor;
      this.dioramaPass.uniforms.uBleedIntensity.value = u.bleedIntensity;
      this.dioramaPass.uniforms.uAberration.value = u.aberration;
      this.dioramaPass.uniforms.uFlare.value = u.flare;
      this.dioramaPass.uniforms.uIsDark.value = u.isDark ? 1.0 : 0.0;
      (this.dioramaPass.uniforms.uMotionBlurDir.value as { x: number; y: number }).x = this.quality === 'high' ? u.motionBlurX : 0;
      (this.dioramaPass.uniforms.uMotionBlurDir.value as { x: number; y: number }).y = this.quality === 'high' ? u.motionBlurY : 0;
      this.dioramaPass.uniforms.uMotionBlurStrength.value = this.quality === 'high' ? u.motionBlurStrength : 0;
      this.dioramaPass.uniforms.uLetterbox.value = u.letterbox;
      this.composer.render();
      return;
    }
    this.renderer.render(scene, camera);
  }

  dispose(): void {
    this.composer?.dispose();
    this.composer = null;
  }
}
