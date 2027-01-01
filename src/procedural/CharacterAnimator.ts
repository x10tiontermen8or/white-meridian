import type * as THREE from 'three';
import { clamp, lerp } from '../gameplay/Combat';

export interface SweeperAnimRig {
  body: THREE.Group;
  head: THREE.Group;
  bootL: THREE.Mesh;
  bootR: THREE.Mesh;
  armL: THREE.Group;
  armR: THREE.Group;
  antenna: THREE.Object3D;
  vanePivot: THREE.Group;
  vaneBevelMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshBasicMaterial;
  phaseCoreMat?: THREE.MeshBasicMaterial;
  headlampMat?: THREE.ShaderMaterial;
}

export interface SweeperAnimState {
  walkPhase: number;
  recoilSpring: number;
  hitFlinch: number;
  emoteTimer: number;
  crouchBlend: number;
  victoryBlend: number;
}

export function createSweeperAnimState(): SweeperAnimState {
  return {
    walkPhase: 0,
    recoilSpring: 0,
    hitFlinch: 0,
    emoteTimer: 0,
    crouchBlend: 0,
    victoryBlend: 0,
  };
}

export interface SweeperAnimInput {
  dt: number;
  time: number;
  vx: number;
  vz: number;
  aimAngle: number;
  hpRatio: number;
  bleedStacks: number;
  dashActive: boolean;
  guarding: boolean;
  perfectWindow: boolean;
  strikeTimer: number;
  strikeDuration: number;
  strikeSwingDir: number;
  strikeComboStep: number;
  nearCover: boolean;
  downed: boolean;
  victory: boolean;
  squash: number;
  baseVisorColor: number;
  worldTimeScale?: number;
}

/**
 * Full articulated skeletal pose & secondary-motion solver for Field Sweepers.
 * Pure transform updates (zero allocations per frame).
 */
export function updateSweeperAnimation(
  rig: SweeperAnimRig,
  st: SweeperAnimState,
  inp: SweeperAnimInput
): void {
  const { dt, time } = inp;
  const speed = Math.hypot(inp.vx, inp.vz);
  const smoothFast = 1 - Math.exp(-16 * dt);
  const smoothMed = 1 - Math.exp(-10 * dt);

  st.recoilSpring = Math.max(0, st.recoilSpring - dt * 5.2);
  st.hitFlinch = Math.max(0, st.hitFlinch - dt * 4.8);
  st.emoteTimer = Math.max(0, st.emoteTimer - dt);

  // Rotate body toward aimAngle (smooth visual orientation)
  rig.body.rotation.y = -inp.aimAngle;

  // Downed kneel pose
  if (inp.downed) {
    rig.body.position.y = lerp(rig.body.position.y, -0.18, smoothMed);
    rig.body.rotation.z = lerp(rig.body.rotation.z, 0.58, smoothMed);
    rig.body.rotation.x = lerp(rig.body.rotation.x, 0.14, smoothMed);
    rig.head.rotation.z = -0.35 + Math.sin(time * 5.5) * 0.08;
    rig.armL.rotation.z = 0.6;
    rig.armR.rotation.z = -0.5;
    rig.bootL.position.set(-0.18, 0, -0.17);
    rig.bootR.position.set(0.14, 0, 0.17);
    rig.visorMat.color.setHex(Math.sin(time * 10) > 0 ? 0xef4444 : 0x7f1d1d);
    return;
  }

  // Victory salute pose!
  st.victoryBlend = lerp(st.victoryBlend, inp.victory ? 1 : 0, smoothMed);
  if (inp.victory) {
    rig.body.position.y = Math.abs(Math.sin(time * 3.0)) * 0.04;
    rig.body.rotation.set(0, -inp.aimAngle, -0.05);
    rig.armR.rotation.set(0, 0, 1.05 + Math.sin(time * 4.0) * 0.08);
    rig.armL.rotation.set(0, 0, -0.2);
    rig.vanePivot.position.set(0.28, 1.24, 0.25);
    rig.vanePivot.rotation.set(0, -0.2, 0.45);
    rig.head.rotation.set(0, Math.sin(time * 1.4) * 0.18, 0.08);
    rig.visorMat.color.setHex(0xfef08a);
    return;
  }

  // Local forward/lateral velocity relative to aimAngle for authentic run lean & banking!
  const cosA = Math.cos(inp.aimAngle);
  const sinA = Math.sin(inp.aimAngle);
  const fwdVel = inp.vx * cosA + inp.vz * sinA;
  const latVel = -inp.vx * sinA + inp.vz * cosA;

  // Low-cover tactical crouch or guard brace crouch (~30% deeper crisp brace)
  const wantCrouch = inp.guarding ? 0.74 : inp.nearCover && speed < 2.2 ? 0.88 : 0;
  st.crouchBlend = lerp(st.crouchBlend, wantCrouch, smoothMed);

  // Low-HP / Bleed exhaustion hunch
  const tired = inp.bleedStacks > 0 ? 0.11 + inp.bleedStacks * 0.04 : inp.hpRatio < 0.35 ? 0.1 : 0;
  const breathRate = inp.bleedStacks > 0 ? 6.2 : speed > 1.0 ? 5.0 : 2.3;
  const breathAmp = inp.bleedStacks > 0 ? 0.045 : 0.024;
  const breath = Math.sin(time * breathRate) * breathAmp;

  // Melee anticipation coil / explosive cleave stretch factor (~30% punchier)
  let strikeDrop = 0;
  let strikeSquashX = 1;
  let strikeSquashY = 1;
  if (inp.strikeTimer > 0) {
    const rawT = clamp(1 - inp.strikeTimer / Math.max(0.05, inp.strikeDuration), 0, 1);
    if (rawT < 0.24) {
      // Deep anticipation crouch coil
      const k = Math.sin((rawT / 0.24) * Math.PI * 0.5);
      strikeDrop = -0.22 * k;
      strikeSquashX = 1 + 0.16 * k;
      strikeSquashY = 1 - 0.15 * k;
    } else if (rawT < 0.62) {
      // Snappy lunge extension during cleave arc
      const k = Math.sin(((rawT - 0.24) / 0.38) * Math.PI);
      strikeDrop = -0.06 + 0.08 * k;
      strikeSquashX = 1 + 0.14 * k;
      strikeSquashY = 1 + 0.10 * k;
    } else {
      // Smooth recoil settle
      const k = 1 - (rawT - 0.62) / 0.38;
      strikeDrop = -0.04 * k;
      strikeSquashX = 1 + 0.05 * k;
      strikeSquashY = 1 - 0.04 * k;
    }
  }

  // Boot stride cycle with true vertical foot lift!
  if (speed > 0.65 && !inp.dashActive) {
    st.walkPhase += dt * (8.5 + speed * 0.72);
    const s = Math.sin(st.walkPhase);
    const c = Math.cos(st.walkPhase);
    const strideScale = clamp(speed / 7.2, 0.35, 1.0);
    rig.bootL.position.x = s * 0.21 * strideScale;
    rig.bootL.position.y = Math.max(0, c) * 0.12 * strideScale;
    rig.bootR.position.x = -s * 0.21 * strideScale;
    rig.bootR.position.y = Math.max(0, -c) * 0.12 * strideScale;
    rig.body.position.y = Math.abs(s) * 0.08 * strideScale - st.crouchBlend * 0.19 + strikeDrop;
    rig.armL.rotation.z = -s * 0.48 * strideScale;
  } else if (inp.dashActive) {
    rig.bootL.position.set(-0.30, 0.11, -0.17);
    rig.bootR.position.set(0.24, 0.07, 0.17);
    rig.body.position.y = -0.18;
    rig.armL.rotation.z = -0.82;
  } else {
    rig.bootL.position.x = lerp(rig.bootL.position.x, 0, smoothFast);
    rig.bootL.position.y = lerp(rig.bootL.position.y, 0, smoothFast);
    rig.bootR.position.x = lerp(rig.bootR.position.x, 0, smoothFast);
    rig.bootR.position.y = lerp(rig.bootR.position.y, 0, smoothFast);
    rig.body.position.y = breath - st.crouchBlend * 0.19 + strikeDrop;
    rig.armL.rotation.z = lerp(rig.armL.rotation.z, 0.08 + breath * 1.4, smoothMed);
  }

  // Velocity pitch/roll lean + exaggerated dash stretch/tuck + hit-flinch recoil!
  const targetPitch =
    (inp.dashActive ? -0.46 : -clamp(fwdVel * 0.032, -0.2, 0.2) - tired) +
    st.hitFlinch * 0.42;
  const targetRoll = clamp(latVel * 0.03, -0.18, 0.18);
  rig.body.rotation.z = lerp(rig.body.rotation.z, targetPitch, smoothFast);
  rig.body.rotation.x = lerp(rig.body.rotation.x, targetRoll, smoothFast);
  if (inp.dashActive) {
    // Exaggerated directional dash stretch along forward lunge axis (+X)!
    rig.body.scale.set(1.30, 0.78, 0.84);
  } else {
    rig.body.scale.set(
      inp.squash * strikeSquashX,
      (1 / Math.sqrt(Math.max(0.62, inp.squash))) * (1 - st.crouchBlend * 0.10) * strikeSquashY,
      inp.squash * (strikeSquashX > 1.08 ? 0.94 : 1)
    );
  }

  // Head subtle scan & recoil tilt
  rig.head.rotation.y =
    inp.dashActive ? 0 : Math.sin(time * (speed > 0.5 ? 2.5 : 1.1)) * 0.07;
  rig.head.rotation.z = tired * -0.5 + st.hitFlinch * 0.28 + (inp.guarding ? -0.12 : 0);

  // Backpack radio antenna whip following acceleration & dash
  rig.antenna.rotation.z = clamp(
    0.08 + fwdVel * 0.05 + (inp.dashActive ? 0.76 : 0) + Math.sin(time * 7.5) * 0.06,
    -0.55,
    0.88
  );

  // Visor & chest phase-seal core reflect Bleed / Perfect-Window / Overclock tension!
  if (inp.bleedStacks > 0) {
    const alertHex = Math.sin(time * 12) > 0 ? 0xf87171 : 0xf97316;
    rig.visorMat.color.setHex(alertHex);
    rig.phaseCoreMat?.color.setHex(alertHex);
  } else if (inp.perfectWindow) {
    rig.visorMat.color.setHex(0xfef08a);
    rig.phaseCoreMat?.color.setHex(0xfef08a);
  } else {
    rig.visorMat.color.setHex(inp.baseVisorColor);
    rig.phaseCoreMat?.color.setHex(inp.baseVisorColor);
  }

  // Right arm & Resonance Vane 3-stage Strike / Guard Brace / Emote wave / Idle!
  if (st.emoteTimer > 0 && !inp.guarding && inp.strikeTimer <= 0) {
    rig.armL.rotation.z = 0.95 + Math.sin(time * 16) * 0.28;
    rig.vanePivot.position.set(0.18, 0.72, 0.28);
    rig.vanePivot.rotation.set(0, -0.35, 0);
  } else if (inp.guarding) {
    const recoil = st.recoilSpring * 0.22;
    rig.armR.rotation.z = lerp(rig.armR.rotation.z, 0.28 - recoil, smoothFast);
    rig.armL.rotation.z = lerp(rig.armL.rotation.z, 0.48 - recoil, smoothFast);
    rig.vanePivot.position.set(0.32 - recoil * 0.6, 0.72, 0);
    rig.vanePivot.rotation.set(0, 0, recoil * 0.35);
    rig.vaneBevelMat.emissiveIntensity = inp.perfectWindow ? 2.6 : 1.15;
  } else if (inp.strikeTimer > 0) {
    // Exaggerated 3-Stage Windup (~30% deeper coil) -> Snap Cleave -> Lingering Follow-through!
    const rawT = clamp(1 - inp.strikeTimer / Math.max(0.05, inp.strikeDuration), 0, 1);
    const eased =
      rawT < 0.24
        ? -(rawT / 0.24) * 0.46
        : rawT < 0.62
          ? -0.46 + ((rawT - 0.24) / 0.38) * 1.72
          : 1.26 - ((rawT - 0.62) / 0.38) * 0.18;
    const isOverhead = inp.strikeComboStep === 2;
    if (isOverhead) {
      rig.vanePivot.position.set(0.32, 1.04 - eased * 0.44, 0.08);
      rig.vanePivot.rotation.set(0, 0, 1.18 - eased * 1.88);
      rig.armR.rotation.z = 1.06 - eased * 1.56;
    } else {
      rig.vanePivot.position.set(0.24, 0.72, 0.06 * inp.strikeSwingDir);
      rig.vanePivot.rotation.set(0, (eased * 1.98 - 0.96) * inp.strikeSwingDir, 0);
      rig.armR.rotation.z = 0.46 * eased;
    }
    rig.vaneBevelMat.emissiveIntensity = 2.2;
  } else {
    rig.armR.rotation.z = lerp(rig.armR.rotation.z, -0.08 + breath * 1.2, smoothMed);
    rig.vanePivot.position.set(0.14, 0.68 + breath * 0.5, 0.28);
    rig.vanePivot.rotation.set(0, -0.35 + Math.sin(time * 1.8) * 0.05, 0.04 * (inp.nearCover ? -1 : 1));
    const staticFactor = inp.worldTimeScale !== undefined ? clamp((0.35 - inp.worldTimeScale) / 0.3, 0, 1) : 0;
    rig.vaneBevelMat.emissiveIntensity =
      0.62 + Math.sin(time * 3.0) * 0.1 + staticFactor * (0.48 + Math.sin(time * 9.0) * 0.24);
  }

  if (rig.headlampMat) {
    rig.headlampMat.uniforms.uOpacity.value = inp.downed
      ? 0.0
      : inp.bleedStacks > 0
        ? 0.18 + Math.abs(Math.sin(time * 8)) * 0.1
        : 0.24;
  }
}

/**
 * Secondary animated motion for enemies (stride bob, recoil tilt, dasher crouch coil, parasite hop).
 */
export function animateEnemyBody(
  body: THREE.Group,
  archetype: string,
  state: string,
  speed: number,
  time: number,
  idHash: number
): void {
  const phase = time * (archetype === 'parasite' ? 12.5 : 7.8) + idHash * 1.7;
  if (archetype === 'parasite') {
    if (state === 'telegraph') {
      body.position.y = -0.06;
      body.rotation.z = -0.22;
      body.scale.set(1.2, 0.76, 1.18);
    } else {
      body.position.y = Math.abs(Math.sin(phase)) * 0.36;
      body.rotation.z = Math.sin(phase) * 0.29;
      body.scale.set(1, 1, 1);
    }
    return;
  }
  if (archetype === 'shield_beacon') {
    body.position.y = 0.22 + Math.sin(time * 3.4 + idHash) * 0.14;
    body.rotation.y += 0.02;
    body.scale.set(1, 1, 1);
    return;
  }
  if (archetype === 'mortar_trooper') {
    if (state === 'telegraph') {
      body.position.y = -0.16;
      body.rotation.z = -0.2;
      body.scale.set(1.14, 0.82, 1.14);
    } else if (state === 'recover') {
      body.position.y = 0.02;
      body.rotation.z = 0.29;
      body.scale.set(0.92, 1.1, 0.92);
    } else {
      body.position.y = Math.sin(time * 2.5 + idHash) * 0.03;
      body.rotation.z = 0;
      body.scale.set(1, 1, 1);
    }
    return;
  }
  if (archetype === 'turret') {
    if (state === 'telegraph') {
      body.position.y = -0.1;
      body.rotation.z = -0.06;
      body.scale.set(1.1, 0.88, 1.1);
    } else if (state === 'recover') {
      body.position.y = 0.02;
      body.rotation.z = 0.25;
      body.scale.set(0.94, 1.08, 0.94);
    } else {
      body.position.y = 0;
      body.rotation.z = 0;
      body.scale.set(1, 1, 1);
    }
    return;
  }
  if (state === 'telegraph') {
    body.position.y = archetype === 'dasher' ? -0.22 : -0.11;
    body.rotation.z = archetype === 'dasher' ? -0.36 : 0.1;
    body.scale.set(
      archetype === 'dasher' ? 1.22 : 1.11,
      archetype === 'dasher' ? 0.74 : 0.86,
      archetype === 'dasher' ? 1.18 : 1.09
    );
  } else if (state === 'recover') {
    body.position.y = 0.02;
    body.rotation.z = archetype === 'sniper' ? 0.32 : 0.16;
    body.scale.set(0.91, 1.11, 0.94);
  } else if (speed > 0.4) {
    body.position.y = Math.abs(Math.sin(phase)) * 0.11;
    body.rotation.z = -clamp(speed * 0.042, 0, 0.22);
    body.rotation.x = Math.sin(phase) * 0.1;
    body.scale.set(1, 1, 1);
  } else {
    body.position.y = Math.sin(time * 2.4 + idHash) * 0.036;
    body.rotation.z = 0;
    body.rotation.x = 0;
    body.scale.set(1, 1, 1);
  }
}
