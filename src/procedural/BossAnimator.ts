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

  if (boss.id === 'relay_walker') {
    const moving = speed > 0.2 || boss.state === 'idle' || boss.state === 'recover';
    const strideFreq = moving ? 6.2 * phaseBoost : 1.8;
    const legs = rig.walkerLegs;
    if (legs && legs.length === 4) {
      legs.forEach((leg, i) => {
        // Diagonal quadruped trot pairing: (0,3) vs (1,2)
        const phase = i === 0 || i === 3 ? 0 : Math.PI;
        const swing = moving ? Math.sin(time * strideFreq + phase) : 0;
        leg.position.y = Math.max(0, swing * 0.2);
        leg.rotation.z = swing * 0.14;
      });
    }
    if (rig.turret) {
      rig.turret.rotation.y = Math.sin(time * 2.1) * 0.12;
      const recoil = boss.state === 'attack' ? -0.14 : 0;
      rig.turret.position.y = 1.25 + Math.sin(time * 4.0 * phaseBoost) * 0.06 + recoil * 0.4;
    }
    if (rig.dish) {
      rig.dish.rotation.y += dt * 1.45 * phaseBoost;
    }
  } else if (boss.id === 'mimic_host') {
    const swell =
      boss.state === 'regen'
        ? 1.13 + Math.sin(time * 10) * 0.08
        : 1.0 + Math.sin(time * 3.6 * phaseBoost) * 0.05;
    rig.body.scale.set(swell, 1 + (swell - 1) * 0.65, swell);
    if (rig.bioSpines) {
      rig.bioSpines.forEach((sp, i) => {
        sp.rotation.x = Math.sin(time * 3.8 * phaseBoost + i) * 0.26;
      });
    }
  } else if (boss.id === 'gatekeeper_twins') {
    const stomp = Math.sin(time * 5.2 * phaseBoost);
    rig.body.position.y = Math.abs(stomp) * 0.09;
    rig.body.rotation.z = boss.state === 'telegraph' ? -0.1 : stomp * 0.04;
    rig.coreMat.emissiveIntensity =
      boss.shieldBrokenTimer > 0
        ? 1.85 + Math.sin(time * 18) * 0.55
        : 0.9 + Math.sin(time * 3.0) * 0.15;
  } else if (boss.id === 'cryo_leviathan') {
    rig.body.rotation.y += dt * (boss.phase === 2 ? 1.15 : 0.48);
    rig.body.position.y = Math.sin(time * 2.8) * 0.18;
    if (rig.crown) {
      rig.crown.rotation.z -= dt * (boss.phase === 2 ? 2.4 : 1.0);
    }
  } else if (boss.id === 'director_volkov') {
    rig.body.position.y = 0.22 + Math.sin(time * (boss.phase === 3 ? 5.2 : 2.6)) * 0.2;
    rig.body.rotation.z = boss.state === 'telegraph' ? -0.12 : Math.sin(time * 2.0) * 0.04;
    if (rig.halo) {
      rig.halo.rotation.x += dt * 1.1 * phaseBoost;
      rig.halo.scale.setScalar(1.0 + Math.sin(time * 3.5 * phaseBoost) * 0.06);
    }
  }
}
