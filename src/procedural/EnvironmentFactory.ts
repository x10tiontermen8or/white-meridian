import * as THREE from 'three';
import type { SectorTheme } from './SectorThemes';

/**
 * Generates a procedural studio/skybox reflection cubemap per sector via PMREMGenerator
 * so metallic tungsten blades, snowcat glass, blast doors, and obsidian monoliths gleam physically.
 */
export class EnvironmentFactory {
  private pmrem: THREE.PMREMGenerator;
  private currentEnv: THREE.WebGLRenderTarget | null = null;

  constructor(renderer: THREE.WebGLRenderer) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();
  }

  buildSectorEnvironment(theme: SectorTheme): THREE.Texture {
    if (this.currentEnv) {
      this.currentEnv.dispose();
      this.currentEnv = null;
    }

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(theme.background);

    // Balanced studio bounce panels (scaled gently so matte snow keeps rich sculptural shadow contrast!)
    const keyMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(theme.sunColor).multiplyScalar(theme.index >= 3 ? 1.45 : 0.95),
    });
    const keyPanel = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), keyMat);
    keyPanel.position.set(12, 10, 10);
    keyPanel.lookAt(0, 0, 0);
    envScene.add(keyPanel);

    const fillMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(theme.hemiSky).multiplyScalar(theme.index >= 3 ? 0.55 : 0.62),
    });
    const fillPanel = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), fillMat);
    fillPanel.position.set(-14, 12, -10);
    fillPanel.lookAt(0, 0, 0);
    envScene.add(fillPanel);

    const groundMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(theme.subVoidGlow ?? theme.hemiGround).multiplyScalar(
        theme.index === 4 ? 1.35 : 0.45
      ),
    });
    const groundPanel = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), groundMat);
    groundPanel.rotation.x = -Math.PI / 2;
    groundPanel.position.y = -8;
    envScene.add(groundPanel);

    // Overhead crisp specular studio strip for metallic helmets, tungsten blades & visor glass!
    const stripMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffffff).multiplyScalar(theme.index >= 3 ? 1.5 : 1.18),
    });
    const stripPanel = new THREE.Mesh(new THREE.PlaneGeometry(18, 3.2), stripMat);
    stripPanel.position.set(2, 16, 4);
    stripPanel.rotation.x = Math.PI * 0.42;
    envScene.add(stripPanel);

    const rimMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(theme.doorGlow).multiplyScalar(theme.index >= 3 ? 1.38 : 0.8),
    });
    const rimPanel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 10, 10), rimMat);
    rimPanel.position.set(-15, 2, 12);
    rimPanel.lookAt(0, 0, 0);
    envScene.add(rimPanel);

    this.currentEnv = this.pmrem.fromScene(envScene, 0.035);

    // Clean up temporary virtual env scene meshes
    keyPanel.geometry.dispose();
    keyMat.dispose();
    fillPanel.geometry.dispose();
    fillMat.dispose();
    groundPanel.geometry.dispose();
    groundMat.dispose();
    stripPanel.geometry.dispose();
    stripMat.dispose();
    rimPanel.geometry.dispose();
    rimMat.dispose();

    return this.currentEnv.texture;
  }

  dispose(): void {
    if (this.currentEnv) {
      this.currentEnv.dispose();
      this.currentEnv = null;
    }
    this.pmrem.dispose();
  }
}
