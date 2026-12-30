import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEnemyFromSpawn, updateEnemy } from '../src/ai/EnemyAI';
import { Persistence, type StorageLike } from '../src/gameplay/Persistence';
import { generateSectorLayout, verifySectorLayout } from '../src/procedural/SectorGenerator';
import type { EnemyEntity, PlayerEntity } from '../src/gameplay/Entities';

function makeStore(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } };
}

describe('New Enemy Archetypes & Stealth Alerting', () => {
  const baseRoom = {
    index: 1, kind: 'combat' as const, shape: 'rect' as const, centerX: 0, centerZ: 0, width: 24, depth: 18,
    obstacles: [], vents: [], barrels: [], spawns: [], entryPoint: { x: 0, z: 6 }, exitPoint: { x: 0, z: -6 },
  };
  const p0 = { id: 0, x: 4, z: 0, vx: 0, vz: 0, hp: 100, downed: false } as PlayerEntity;

  it('fires arcing mortar hazard from mortar_trooper', () => {
    let hazardKind: string | null = null;
    const m = createEnemyFromSpawn({ id: 'mt1', archetype: 'mortar_trooper', x: -4, z: 0, facing: 0, roomIndex: 1 }, 2);
    m.alerted = true;
    m.state = 'telegraph';
    m.stateTimer = 0.01;
    updateEnemy(m, {
      dt: 0.05, sectorIndex: 2, players: [p0], room: baseRoom, obstacles: [],
      spawnProjectile: () => {},
      onMeleeHit: () => {},
      onTelegraphTick: () => {},
      onFireSfx: () => {},
      onSpawnHazard: (h) => { hazardKind = h.kind; },
    });
    assert.equal(hazardKind, 'mortar');
  });

  it('heals nearby wounded ally from shield_beacon and fires onHealPulse', () => {
    let healed = false;
    const sb = createEnemyFromSpawn({ id: 'sb1', archetype: 'shield_beacon', x: 0, z: 0, facing: 0, roomIndex: 1 }, 2);
    sb.alerted = true;
    sb.fireCooldown = 0;
    const ally: EnemyEntity = createEnemyFromSpawn({ id: 'g1', archetype: 'grunt', x: 2, z: 0, facing: 0, roomIndex: 1 }, 2);
    ally.hp = 10;
    updateEnemy(sb, {
      dt: 0.05, sectorIndex: 2, players: [p0], room: baseRoom, obstacles: [],
      allies: [sb, ally],
      spawnProjectile: () => {},
      onMeleeHit: () => {},
      onTelegraphTick: () => {},
      onFireSfx: () => {},
      onHealPulse: () => { healed = true; },
    });
    assert.equal(healed, true);
    assert.ok(ally.hp > 10);
  });

  it('triggers onAlerted callback once when enemy spots player', () => {
    let alerts = 0;
    const g = createEnemyFromSpawn({ id: 'ga', archetype: 'grunt', x: 0, z: 0, facing: 0, roomIndex: 1 }, 0);
    updateEnemy(g, {
      dt: 0.05, sectorIndex: 0, players: [p0], room: baseRoom, obstacles: [],
      spawnProjectile: () => {}, onMeleeHit: () => {}, onTelegraphTick: () => {}, onFireSfx: () => {},
      onAlerted: () => { alerts++; },
    });
    updateEnemy(g, {
      dt: 0.05, sectorIndex: 0, players: [p0], room: baseRoom, obstacles: [],
      spawnProjectile: () => {}, onMeleeHit: () => {}, onTelegraphTick: () => {}, onFireSfx: () => {},
      onAlerted: () => { alerts++; },
    });
    assert.equal(alerts, 1);
  });
});

describe('Accessibility Settings Persistence', () => {
  it('clamps shakeScale and persists reducedMotion and colorblindMode', () => {
    const store = makeStore();
    const p = new Persistence(store);
    p.setSettings({ shakeScale: 2.5, reducedMotion: true, colorblindMode: true });
    assert.equal(p.state.settings.shakeScale, 1);
    const p2 = new Persistence(store);
    assert.equal(p2.state.settings.reducedMotion, true);
    assert.equal(p2.state.settings.colorblindMode, true);
  });
});

describe('SectorGenerator 500-Layout Stress Test', () => {
  it('generates 100 seeds x 5 sectors (500 layouts) cleanly including new enemy archetypes', () => {
    let sawMortar = false;
    let sawBeacon = false;
    for (let seed = 200; seed < 300; seed++) {
      for (let sector = 0; sector < 5; sector++) {
        const layout = generateSectorLayout(seed * 6151 + 31, sector);
        assert.equal(verifySectorLayout(layout).length, 0);
        for (const r of layout.rooms) {
          for (const sp of r.spawns) {
            if (sp.archetype === 'mortar_trooper') sawMortar = true;
            if (sp.archetype === 'shield_beacon') sawBeacon = true;
          }
        }
      }
    }
    assert.equal(sawMortar, true);
    assert.equal(sawBeacon, true);
  });
});
