import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { DioramaPostShader } from './DioramaPostShader';

export interface PostFrameUniforms {
  time: number;
  slowFactor: number;
  bleedIntensity: number;
  aberration: number;
  flare: number;
  impactFrame: number;
  isDark: boolean;
  motionBlurX: number;
  motionBlurY: number;
  motionBlurStrength: number;
  letterbox: number;
}

/**
 * Lightweight 60 FPS single-pass post-processing pipeline (no heavy ping-pong UnrealBloomPass!).
 * Preserves crisp ACESFilmic pastel colors, cold edge vignette, Kinematic Static grading,
 * Bleed pulse, and golden parry flare wash at minimal GPU fillrate cost.
 */
export class PostPipeline {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private dioramaPass: ShaderPass | null = null;
  private enabled = true;
  private quality: 'high' | 'balanced' | 'fast' = 'high';
  public lastDrawCalls = 0;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number
  ) {
    this.renderer = renderer;
    this.renderer.info.autoReset = false;
    try {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const rt = new THREE.WebGLRenderTarget(
        Math.max(1, Math.floor(width * dpr)),
        Math.max(1, Math.floor(height * dpr)),
        { type: THREE.UnsignedByteType }
      );
      this.composer = new EffectComposer(renderer, rt);
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(scene, camera));
      this.composer.addPass(new OutputPass());
      this.dioramaPass = new ShaderPass(DioramaPostShader);
      this.dioramaPass.uniforms.uResolution.value = new THREE.Vector2(width, height);
      this.composer.addPass(this.dioramaPass);
    } catch {
      this.enabled = false;
      this.composer = null;
    }
  }

  resize(width: number, height: number): void {
    if (!this.composer || !this.dioramaPass) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    (this.dioramaPass.uniforms.uResolution.value as THREE.Vector2).set(width, height);
  }

  setBloomIntensity(_strength: number, _threshold: number): void {
    // Bloom pyramid retired for crisp 60 FPS pastel diorama clarity.
  }

  setQuality(tier: 'high' | 'balanced' | 'fast'): void {
    this.quality = tier;
    const maxDpr = tier === 'high' ? 1.5 : tier === 'balanced' ? 1.25 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.composer?.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  }

  render(scene: THREE.Scene, camera: THREE.Camera, u: PostFrameUniforms): void {
    this.renderer.info.reset();
    if (this.quality !== 'fast' && this.enabled && this.composer && this.dioramaPass) {
      this.dioramaPass.uniforms.uTime.value = u.time;
      this.dioramaPass.uniforms.uSlowFactor.value = u.slowFactor;
      this.dioramaPass.uniforms.uBleedIntensity.value = u.bleedIntensity;
      this.dioramaPass.uniforms.uAberration.value = u.aberration;
      this.dioramaPass.uniforms.uFlare.value = u.flare;
      this.dioramaPass.uniforms.uImpactFrame.value = u.impactFrame;
      this.dioramaPass.uniforms.uIsDark.value = u.isDark ? 1.0 : 0.0;
      this.dioramaPass.uniforms.uTiltShift.value = this.quality === 'high' ? 1.0 : this.quality === 'balanced' ? 0.55 : 0.0;
      (this.dioramaPass.uniforms.uMotionBlurDir.value as { x: number; y: number }).x = u.motionBlurX;
      (this.dioramaPass.uniforms.uMotionBlurDir.value as { x: number; y: number }).y = u.motionBlurY;
      this.dioramaPass.uniforms.uMotionBlurStrength.value = u.motionBlurStrength;
      this.dioramaPass.uniforms.uLetterbox.value = u.letterbox;
      this.composer.render();
      this.lastDrawCalls = this.renderer.info.render.calls;
      return;
    }
    this.renderer.render(scene, camera);
    this.lastDrawCalls = this.renderer.info.render.calls;
  }

  dispose(): void {
    this.renderer.info.autoReset = true;
    this.composer?.dispose();
    this.composer = null;
  }
}
