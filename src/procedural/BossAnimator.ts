import type { BossEntity } from '../gameplay/Entities';
import type { BossRig } from './MeshFactory';

/**
 * Articulated secondary skeletal animations for all 5 sector bosses:
 *  - Relay-Walker: alternating diagonal quadruped leg gait + spinning radar dish + turret recoil
 *  - Mimic-Host: breathing spore-spine flex + swelling regen pulse + oscillating bio-core
 *  - Gatekeeper Twins: heavy bruiser stomp tilt + armor-broken heat flicker + partner recoil
 *  - Cryo-Shaft Leviathan: hovering turbine spin scaling dramatically with Phase 2
 *  - Director Volkov: phase-accelerated halo spin + hovering cloak sway + blackout flicker
 */
export function animateBossRig(
  boss: BossEntity,
  rig: BossRig,
  time: number,
  dt: number
): void {
  const speed = Math.hypot(boss.vx, boss.vz);
  const phaseBoost = boss.phase >= 3 ? 1.85 : boss.phase === 2 ? 1.38 : 1.0;
  const staggered = boss.staggerTimer > 0;
  const wobble = staggered ? Math.sin(time * 28) * 0.14 : 0;
  const telegraphLean = boss.state === 'telegraph' ? -0.14 : boss.state === 'attack' ? 0.12 : 0;

  if (boss.id === 'relay_walker') {
    const moving = speed > 0.2 || boss.state === 'idle' || boss.state === 'recover';
    const strideFreq = moving ? 6.2 * phaseBoost : 1.8;
    const legs = rig.walkerLegs;
    if (legs && legs.length === 4) {
      legs.forEach((leg, i) => {
        // Diagonal quadruped trot pairing: (0,3) vs (1,2)
        const phase = i === 0 || i === 3 ? 0 : Math.PI;
        const swing = moving && !staggered ? Math.sin(time * strideFreq + phase) : 0;
        leg.position.y = Math.max(0, swing * 0.22);
        leg.rotation.z = swing * 0.16 + wobble * 0.4;
      });
    }
    rig.body.rotation.x = telegraphLean;
    rig.body.rotation.z = wobble;
    if (rig.turret) {
      rig.turret.rotation.y = Math.sin(time * 2.1) * 0.12;
      const recoil = boss.state === 'attack' ? -0.22 : boss.state === 'telegraph' ? 0.08 : 0;
      rig.turret.position.y =
        1.25 + (staggered ? -0.18 : Math.sin(time * 4.0 * phaseBoost) * 0.06) + recoil * 0.45;
    }
    if (rig.dish) {
      rig.dish.rotation.y += dt * (staggered ? 0.35 : 1.45 * phaseBoost);
    }
  } else if (boss.id === 'mimic_host') {
    const swell =
      boss.state === 'regen'
        ? 1.15 + Math.sin(time * 10) * 0.09
        : boss.state === 'telegraph'
          ? 1.12
          : boss.state === 'attack'
            ? 0.94
            : 1.0 + Math.sin(time * 3.6 * phaseBoost) * 0.05;
    const squat = boss.state === 'telegraph' ? 0.8 : staggered ? 0.82 : 1 + (swell - 1) * 0.65;
    rig.body.scale.set(swell, squat, swell);
    rig.body.rotation.z = wobble;
    if (rig.bioSpines) {
      rig.bioSpines.forEach((sp, i) => {
        const flare = boss.state === 'attack' ? -0.35 : boss.state === 'telegraph' ? 0.28 : 0;
        sp.rotation.z = -0.62 + flare + Math.sin(time * 3.8 * phaseBoost + i) * 0.22;
      });
    }
  } else if (boss.id === 'gatekeeper_twins') {
    const stomp = staggered ? 0 : Math.sin(time * 5.2 * phaseBoost);
    rig.body.position.y = staggered ? -0.08 : Math.abs(stomp) * 0.1;
    rig.body.rotation.x = telegraphLean * 1.15;
    rig.body.rotation.z = boss.state === 'telegraph' ? -0.1 : stomp * 0.045 + wobble;
    rig.coreMat.emissiveIntensity =
      boss.shieldBrokenTimer > 0
        ? 1.9 + Math.sin(time * 18) * 0.55
        : boss.state === 'telegraph'
          ? 1.45 + Math.sin(time * 22) * 0.35
          : 0.9 + Math.sin(time * 3.0) * 0.15;
  } else if (boss.id === 'cryo_leviathan') {
    rig.body.rotation.y += dt * (staggered ? 0.2 : boss.phase === 2 ? 1.25 : 0.52);
    rig.body.position.y = (staggered ? -0.28 : Math.sin(time * 2.8) * 0.2);
    rig.body.rotation.z = wobble * 0.65;
    if (rig.crown) {
      rig.crown.rotation.z -= dt * (boss.phase === 2 ? 2.6 : 1.05);
      rig.crown.scale.setScalar(boss.state === 'telegraph' ? 1.1 : 1.0);
    }
  } else if (boss.id === 'director_volkov') {
    rig.body.position.y =
      (staggered ? 0.04 : 0.24) + Math.sin(time * (boss.phase === 3 ? 5.6 : 2.8)) * (staggered ? 0.05 : 0.22);
    rig.body.rotation.x = telegraphLean;
    rig.body.rotation.z = (boss.state === 'telegraph' ? -0.14 : Math.sin(time * 2.0) * 0.045) + wobble;
    if (rig.halo) {
      rig.halo.rotation.x += dt * (staggered ? 0.35 : 1.25 * phaseBoost);
      if (rig.halo.children[0]) {
        rig.halo.children[0].rotation.z -= dt * (staggered ? 0.5 : 2.1 * phaseBoost);
      }
      const hScale = boss.state === 'telegraph' ? 1.24 : boss.state === 'attack' ? 1.12 : 1.0;
      rig.halo.scale.setScalar(hScale + Math.sin(time * 3.8 * phaseBoost) * 0.07);
    }
  }
}
