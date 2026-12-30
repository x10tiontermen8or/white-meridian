import * as THREE from 'three';
import { clamp, lerp } from '../gameplay/Combat';

export class CameraRig {
  public readonly camera: THREE.OrthographicCamera;
  private frustumHalfHeight = 10.6;
  private currentHalfHeight = 10.6;
  private aspect = 16 / 9;

  private focusX = 0;
  private focusZ = 0;
  private targetX = 0;
  private targetZ = 0;
  private targetHalfHeight = 10.6;

  // Classic crisp 2.5D tilt-shift isometric offset (~39° elevation, ~24° yaw)
  private readonly offset = new THREE.Vector3(10.5, 19.5, 22.0);
  private readonly rightBasis = new THREE.Vector2(1, 0);
  private readonly upBasis = new THREE.Vector2(0, -1);

  private shakeMag = 0;
  private shakeDirX = 0;
  private shakeDirZ = 0;
  private shakePhase = 0;

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
  private hitPoint = new THREE.Vector3();
  private ndcVec = new THREE.Vector2();

  constructor(width: number, height: number) {
    this.aspect = Math.max(0.5, width / Math.max(1, height));
    this.camera = new THREE.OrthographicCamera(
      -this.frustumHalfHeight * this.aspect,
      this.frustumHalfHeight * this.aspect,
      this.frustumHalfHeight,
      -this.frustumHalfHeight,
      0.5,
      180
    );
    this.computeGroundBasis();
    this.applyCameraTransform(0, 0);
  }

  private computeGroundBasis(): void {
    // Project camera forward vector onto XZ plane so WASD always aligns intuitively with screen axes.
    const fwdX = -this.offset.x;
    const fwdZ = -this.offset.z;
    const fwdLen = Math.hypot(fwdX, fwdZ) || 1;
    this.upBasis.set(fwdX / fwdLen, fwdZ / fwdLen);
    // Screen right is upBasis rotated 90° clockwise on XZ (cross(upBasis, worldY)).
    this.rightBasis.set(-this.upBasis.y, this.upBasis.x);
  }

  screenMoveToWorld(screenX: number, screenY: number): { x: number; z: number } {
    return {
      x: this.rightBasis.x * screenX - this.upBasis.x * screenY,
      z: this.rightBasis.y * screenX - this.upBasis.y * screenY,
    };
  }

  resize(width: number, height: number): void {
    this.aspect = Math.max(0.5, width / Math.max(1, height));
    this.updateProjection();
  }

  private updateProjection(): void {
    const h = this.currentHalfHeight;
    // Slight responsive widen on narrow portrait screens so players keep horizontal sightlines
    const portraitBoost = this.aspect < 1.0 ? 1.0 + (1.0 - this.aspect) * 0.45 : 1.0;
    const effH = h * portraitBoost;
    this.camera.left = -effH * this.aspect;
    this.camera.right = effH * this.aspect;
    this.camera.top = effH;
    this.camera.bottom = -effH;
    this.camera.updateProjectionMatrix();
  }

  setTarget(x: number, z: number, halfHeight: number): void {
    this.targetX = x;
    this.targetZ = z;
    this.targetHalfHeight = halfHeight;
  }

  snap(x: number, z: number, halfHeight: number): void {
    this.focusX = x;
    this.focusZ = z;
    this.targetX = x;
    this.targetZ = z;
    this.currentHalfHeight = halfHeight;
    this.targetHalfHeight = halfHeight;
    this.updateProjection();
    this.applyCameraTransform(0, 0);
  }

  addShake(intensity: number, dirX = 0, dirZ = 0): void {
    this.shakeMag = Math.min(1.4, Math.max(this.shakeMag, intensity));
    const len = Math.hypot(dirX, dirZ);
    if (len > 0.01) {
      this.shakeDirX = dirX / len;
      this.shakeDirZ = dirZ / len;
    } else {
      this.shakeDirX = 0;
      this.shakeDirZ = 0;
    }
  }

  update(realDt: number): void {
    const posAlpha = 1 - Math.exp(-7.5 * realDt);
    const zoomAlpha = 1 - Math.exp(-4.5 * realDt);
    this.focusX = lerp(this.focusX, this.targetX, posAlpha);
    this.focusZ = lerp(this.focusZ, this.targetZ, posAlpha);
    this.currentHalfHeight = lerp(this.currentHalfHeight, this.targetHalfHeight, zoomAlpha);
    this.updateProjection();

    let sx = 0;
    let sz = 0;
    if (this.shakeMag > 0.004) {
      this.shakePhase += realDt * 58;
      const jitter = Math.sin(this.shakePhase * 1.7) * 0.6;
      sx = (Math.cos(this.shakePhase) * 0.55 + this.shakeDirX * 0.65) * this.shakeMag;
      sz = (jitter * 0.55 + this.shakeDirZ * 0.65) * this.shakeMag;
      this.shakeMag *= Math.exp(-15 * realDt);
    } else {
      this.shakeMag = 0;
    }

    this.applyCameraTransform(sx, sz);
  }

  private applyCameraTransform(sx: number, sz: number): void {
    const tx = this.focusX + sx;
    const tz = this.focusZ + sz;
    this.camera.position.set(tx + this.offset.x, this.offset.y, tz + this.offset.z);
    this.camera.lookAt(tx, 0.25, tz);
    this.camera.updateMatrixWorld();
  }

  raycastGround(ndcX: number, ndcY: number): { x: number; z: number } | null {
    this.ndcVec.set(clamp(ndcX, -1, 1), clamp(ndcY, -1, 1));
    this.raycaster.setFromCamera(this.ndcVec, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.hitPoint);
    if (!hit) return null;
    return { x: hit.x, z: hit.z };
  }

  get focus(): { x: number; z: number } {
    return { x: this.focusX, z: this.focusZ };
  }

  get halfHeight(): number {
    return this.currentHalfHeight;
  }

  getVisibleHalfBounds(): { halfX: number; halfZ: number } {
    return {
      halfX: this.currentHalfHeight * this.aspect * 0.92,
      halfZ: this.currentHalfHeight * 1.05,
    };
  }
}
