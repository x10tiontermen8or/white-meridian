import * as THREE from 'three';
import { clamp, lerp } from '../gameplay/Combat';

export class CameraRig {
  public readonly camera: THREE.OrthographicCamera;
  private currentHalfHeight = 10.6;
  private aspect = 16 / 9;

  private focusX = 0;
  private focusZ = 0;
  private prevFocusX = 0;
  private prevFocusZ = 0;
  private targetX = 0;
  private targetZ = 0;
  private targetHalfHeight = 10.6;

  // Classic crisp 2.5D tilt-shift isometric offset with smooth dynamic dolly/orbit capability
  private baseOffset = new THREE.Vector3(10.5, 19.5, 22.0);
  private currentYawDelta = 0;
  private targetYawDelta = 0;
  private currentRoll = 0;
  private targetRoll = 0;
  private zoomPunch = 0;
  private currentElevBoost = 0;

  // Cinematic sequence timers (sector aerial drop-in, boss reveal push-in, victory orbit!)
  private introTimer = 0;
  private bossRevealTimer = 0;
  private bossRevealPos = { x: 0, z: 0 };
  private victoryOrbitActive = false;
  private orbitAngle = 0;

  private readonly rightBasis = new THREE.Vector2(1, 0);
  private readonly upBasis = new THREE.Vector2(0, -1);

  private shakeMag = 0;
  private shakeDirX = 0;
  private shakeDirZ = 0;
  private shakePhase = 0;

  private screenVelX = 0;
  private screenVelY = 0;

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
  private hitPoint = new THREE.Vector3();
  private ndcVec = new THREE.Vector2();

  constructor(width: number, height: number) {
    this.aspect = Math.max(0.5, width / Math.max(1, height));
    this.camera = new THREE.OrthographicCamera(
      -this.currentHalfHeight * this.aspect,
      this.currentHalfHeight * this.aspect,
      this.currentHalfHeight,
      -this.currentHalfHeight,
      0.5,
      210
    );
    this.computeGroundBasis();
    this.applyCameraTransform(0, 0);
  }

  private computeGroundBasis(): void {
    const fwdX = -this.baseOffset.x;
    const fwdZ = -this.baseOffset.z;
    const fwdLen = Math.hypot(fwdX, fwdZ) || 1;
    this.upBasis.set(fwdX / fwdLen, fwdZ / fwdLen);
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
    const effH = Math.max(5.5, this.currentHalfHeight - this.zoomPunch);
    const portraitBoost = this.aspect < 1.0 ? 1.0 + (1.0 - this.aspect) * 0.45 : 1.0;
    const h = effH * portraitBoost;
    this.camera.left = -h * this.aspect;
    this.camera.right = h * this.aspect;
    this.camera.top = h;
    this.camera.bottom = -h;
    this.camera.updateProjectionMatrix();
  }

  setTarget(x: number, z: number, halfHeight: number): void {
    this.targetX = x;
    this.targetZ = z;
    this.targetHalfHeight = halfHeight;
  }

  setYawAndRoll(yawDelta: number, rollRad: number): void {
    this.targetYawDelta = clamp(yawDelta, -0.45, 0.45);
    this.targetRoll = clamp(rollRad, -0.04, 0.04);
  }

  addZoomPunch(amount: number): void {
    this.zoomPunch = Math.min(1.6, Math.max(this.zoomPunch, amount));
  }

  triggerSectorIntro(): void {
    this.introTimer = 1.35;
    this.currentElevBoost = 8.0;
    this.victoryOrbitActive = false;
  }

  triggerBossReveal(bx: number, bz: number): void {
    this.bossRevealPos.x = bx;
    this.bossRevealPos.z = bz;
    this.bossRevealTimer = 1.55;
    this.addZoomPunch(0.9);
  }

  cancelCinematics(immediate = false): void {
    if (immediate) {
      this.bossRevealTimer = 0;
      this.introTimer = 0;
    } else if (this.bossRevealTimer > 0.25) {
      this.bossRevealTimer = 0.25;
    }
  }

  clearCinematics(): void {
    this.bossRevealTimer = 0;
    this.introTimer = 0;
    this.currentElevBoost = 0;
    this.zoomPunch = 0;
    this.targetRoll = 0;
    this.currentRoll = 0;
  }

  setVictoryOrbit(active: boolean): void {
    this.victoryOrbitActive = active;
    if (!active) {
      this.orbitAngle = 0;
      this.targetYawDelta = 0;
    }
  }

  get letterboxAmount(): number {
    if (this.victoryOrbitActive) return 0.9;
    if (this.bossRevealTimer > 0) return clamp(this.bossRevealTimer / 0.45, 0, 1);
    if (this.introTimer > 0.2) return clamp((this.introTimer - 0.2) / 0.45, 0, 0.72);
    return 0;
  }

  snap(x: number, z: number, halfHeight: number): void {
    this.focusX = x;
    this.focusZ = z;
    this.prevFocusX = x;
    this.prevFocusZ = z;
    this.targetX = x;
    this.targetZ = z;
    this.currentHalfHeight = halfHeight;
    this.targetHalfHeight = halfHeight;
    this.screenVelX = 0;
    this.screenVelY = 0;
    this.updateProjection();
    this.applyCameraTransform(0, 0);
  }

  addShake(intensity: number, dirX = 0, dirZ = 0): void {
    this.shakeMag = Math.min(1.45, Math.max(this.shakeMag, intensity));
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
    this.prevFocusX = this.focusX;
    this.prevFocusZ = this.focusZ;

    this.introTimer = Math.max(0, this.introTimer - realDt);
    this.bossRevealTimer = Math.max(0, this.bossRevealTimer - realDt);
    this.currentElevBoost = lerp(this.currentElevBoost, 0, 1 - Math.exp(-3.2 * realDt));
    this.zoomPunch *= Math.exp(-9.5 * realDt);

    if (this.victoryOrbitActive) {
      this.orbitAngle += realDt * 0.35;
      this.targetYawDelta = this.orbitAngle;
    }

    const goalX = this.bossRevealTimer > 0.3 ? this.bossRevealPos.x : this.targetX;
    const goalZ = this.bossRevealTimer > 0.3 ? this.bossRevealPos.z : this.targetZ;
    const goalH =
      this.bossRevealTimer > 0.3
        ? Math.max(8.2, this.targetHalfHeight - 2.6)
        : this.introTimer > 0
          ? this.targetHalfHeight + (this.introTimer / 1.35) * 4.5
          : this.targetHalfHeight;

    const posAlpha = 1 - Math.exp(-(this.bossRevealTimer > 0 ? 5.2 : 7.8) * realDt);
    const zoomAlpha = 1 - Math.exp(-4.2 * realDt);
    this.focusX = lerp(this.focusX, goalX, posAlpha);
    this.focusZ = lerp(this.focusZ, goalZ, posAlpha);
    this.currentHalfHeight = lerp(this.currentHalfHeight, goalH, zoomAlpha);
    this.currentYawDelta = lerp(this.currentYawDelta, this.targetYawDelta, 1 - Math.exp(-3.4 * realDt));
    this.currentRoll = lerp(this.currentRoll, this.targetRoll, 1 - Math.exp(-8.5 * realDt));

    // Track screen-space camera motion velocity for GPU Motion Blur!
    const dwx = (this.focusX - this.prevFocusX) / Math.max(0.001, realDt);
    const dwz = (this.focusZ - this.prevFocusZ) / Math.max(0.001, realDt);
    this.screenVelX = lerp(
      this.screenVelX,
      dwx * this.rightBasis.x + dwz * this.rightBasis.y,
      1 - Math.exp(-16 * realDt)
    );
    this.screenVelY = lerp(
      this.screenVelY,
      -(dwx * this.upBasis.x + dwz * this.upBasis.y),
      1 - Math.exp(-16 * realDt)
    );

    this.updateProjection();

    let sx = 0;
    let sz = 0;
    if (this.shakeMag > 0.004) {
      this.shakePhase += realDt * 58;
      const jitter = Math.sin(this.shakePhase * 1.7) * 0.6;
      sx = (Math.cos(this.shakePhase) * 0.55 + this.shakeDirX * 0.65) * this.shakeMag;
      sz = (jitter * 0.55 + this.shakeDirZ * 0.65) * this.shakeMag;
      this.shakeMag *= Math.exp(-14.5 * realDt);
    } else {
      this.shakeMag = 0;
    }

    this.applyCameraTransform(sx, sz);
  }

  private applyCameraTransform(sx: number, sz: number): void {
    const tx = this.focusX + sx;
    const tz = this.focusZ + sz;
    const cosY = Math.cos(this.currentYawDelta);
    const sinY = Math.sin(this.currentYawDelta);
    const ox = this.baseOffset.x * cosY - this.baseOffset.z * sinY;
    const oz = this.baseOffset.x * sinY + this.baseOffset.z * cosY;
    const oy = this.baseOffset.y + this.currentElevBoost;
    this.camera.position.set(tx + ox, oy, tz + oz);
    this.camera.up.set(Math.sin(this.currentRoll), Math.cos(this.currentRoll), 0);
    this.camera.lookAt(tx, 0.25, tz);
    this.camera.updateMatrixWorld();
  }

  getMotionBlurVector(): { x: number; y: number; mag: number } {
    const spd = Math.hypot(this.screenVelX, this.screenVelY);
    if (spd < 5.5) return { x: 0, y: 0, mag: 0 };
    return {
      x: this.screenVelX / spd,
      y: this.screenVelY / spd,
      mag: clamp((spd - 5.5) / 16, 0, 1),
    };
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
