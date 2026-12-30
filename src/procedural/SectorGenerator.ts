import { hashCombine, SeededRng } from '../core/Prng';
import {
  WORLD_CONSTANTS,
  type BarrelDef,
  type BossId,
  type DoorDef,
  type EnemyArchetype,
  type EnemySpawnDef,
  type ObstacleBox,
  type PropDef,
  type RectBounds,
  type RoomDef,
  type SectorLayout,
  type ThermalVentDef,
  type Vec2,
} from '../core/types';

const BOSS_ORDER: readonly BossId[] = [
  'relay_walker',
  'mimic_host',
  'gatekeeper_twins',
  'cryo_leviathan',
  'director_volkov',
];

const DOOR_WIDTH = 5.4;
const CORRIDOR_DEPTH = 4.2;
const WALL_THICKNESS = 1.1;

function boxesOverlap(
  ax: number,
  az: number,
  aw: number,
  ad: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
  pad = 0
): boolean {
  return (
    Math.abs(ax - bx) < (aw + bw) * 0.5 + pad &&
    Math.abs(az - bz) < (ad + bd) * 0.5 + pad
  );
}

function circleOverlapsBox(
  cx: number,
  cz: number,
  r: number,
  box: Pick<ObstacleBox, 'x' | 'z' | 'w' | 'd'>,
  pad = 0
): boolean {
  return (
    Math.abs(cx - box.x) < box.w * 0.5 + r + pad &&
    Math.abs(cz - box.z) < box.d * 0.5 + r + pad
  );
}

function addPerimeterWalls(
  room: RoomDef,
  hasSouthDoor: boolean,
  hasNorthDoor: boolean,
  wallHeight: number
): void {
  const halfW = room.width * 0.5;
  const halfD = room.depth * 0.5;
  const prefix = `r${room.index}_w`;

  // West & East walls
  room.obstacles.push({
    id: `${prefix}_west`,
    x: room.centerX - halfW - WALL_THICKNESS * 0.5,
    z: room.centerZ,
    w: WALL_THICKNESS,
    d: room.depth + WALL_THICKNESS * 2,
    h: wallHeight,
    kind: 'wall',
    blocksMovement: true,
    blocksProjectiles: true,
  });
  room.obstacles.push({
    id: `${prefix}_east`,
    x: room.centerX + halfW + WALL_THICKNESS * 0.5,
    z: room.centerZ,
    w: WALL_THICKNESS,
    d: room.depth + WALL_THICKNESS * 2,
    h: wallHeight,
    kind: 'wall',
    blocksMovement: true,
    blocksProjectiles: true,
  });

  // South wall (entry side +Z)
  if (!hasSouthDoor) {
    room.obstacles.push({
      id: `${prefix}_south`,
      x: room.centerX,
      z: room.centerZ + halfD + WALL_THICKNESS * 0.5,
      w: room.width + WALL_THICKNESS * 2,
      d: WALL_THICKNESS,
      h: wallHeight,
      kind: 'wall',
      blocksMovement: true,
      blocksProjectiles: true,
    });
  } else {
    const segW = (room.width - DOOR_WIDTH) * 0.5;
    room.obstacles.push({
      id: `${prefix}_south_l`,
      x: room.centerX - halfW + segW * 0.5,
      z: room.centerZ + halfD + WALL_THICKNESS * 0.5,
      w: segW,
      d: WALL_THICKNESS,
      h: wallHeight,
      kind: 'wall',
      blocksMovement: true,
      blocksProjectiles: true,
    });
    room.obstacles.push({
      id: `${prefix}_south_r`,
      x: room.centerX + halfW - segW * 0.5,
      z: room.centerZ + halfD + WALL_THICKNESS * 0.5,
      w: segW,
      d: WALL_THICKNESS,
      h: wallHeight,
      kind: 'wall',
      blocksMovement: true,
      blocksProjectiles: true,
    });
  }

  // North wall (exit side -Z)
  if (!hasNorthDoor) {
    room.obstacles.push({
      id: `${prefix}_north`,
      x: room.centerX,
      z: room.centerZ - halfD - WALL_THICKNESS * 0.5,
      w: room.width + WALL_THICKNESS * 2,
      d: WALL_THICKNESS,
      h: wallHeight,
      kind: 'wall',
      blocksMovement: true,
      blocksProjectiles: true,
    });
  } else {
    const segW = (room.width - DOOR_WIDTH) * 0.5;
    room.obstacles.push({
      id: `${prefix}_north_l`,
      x: room.centerX - halfW + segW * 0.5,
      z: room.centerZ - halfD - WALL_THICKNESS * 0.5,
      w: segW,
      d: WALL_THICKNESS,
      h: wallHeight,
      kind: 'wall',
      blocksMovement: true,
      blocksProjectiles: true,
    });
    room.obstacles.push({
      id: `${prefix}_north_r`,
      x: room.centerX + halfW - segW * 0.5,
      z: room.centerZ - halfD - WALL_THICKNESS * 0.5,
      w: segW,
      d: WALL_THICKNESS,
      h: wallHeight,
      kind: 'wall',
      blocksMovement: true,
      blocksProjectiles: true,
    });
  }
}

function addCorridorWalls(
  roomA: RoomDef,
  roomB: RoomDef,
  doorIndex: number,
  wallHeight: number
): ObstacleBox[] {
  const corCenterZ = (roomA.centerZ - roomA.depth * 0.5 + (roomB.centerZ + roomB.depth * 0.5)) * 0.5;
  const corLen = Math.abs(
    roomA.centerZ - roomA.depth * 0.5 - (roomB.centerZ + roomB.depth * 0.5)
  );
  const cx = roomA.centerX;
  const walls: ObstacleBox[] = [
    {
      id: `cor_${doorIndex}_w`,
      x: cx - DOOR_WIDTH * 0.5 - WALL_THICKNESS * 0.5,
      z: corCenterZ,
      w: WALL_THICKNESS,
      d: corLen + WALL_THICKNESS * 0.6,
      h: wallHeight,
      kind: 'wall',
      blocksMovement: true,
      blocksProjectiles: true,
    },
    {
      id: `cor_${doorIndex}_e`,
      x: cx + DOOR_WIDTH * 0.5 + WALL_THICKNESS * 0.5,
      z: corCenterZ,
      w: WALL_THICKNESS,
      d: corLen + WALL_THICKNESS * 0.6,
      h: wallHeight,
      kind: 'wall',
      blocksMovement: true,
      blocksProjectiles: true,
    },
  ];
  return walls;
}

function pickCoverKind(sectorIndex: number, rng: SeededRng): ObstacleBox['kind'] {
  if (sectorIndex === 0) return rng.pick(['cover', 'crate', 'snowcat', 'cabin']);
  if (sectorIndex === 1) return rng.pick(['desk', 'crate', 'cover']);
  if (sectorIndex === 2) return rng.pick(['cover', 'crate', 'pillar']);
  if (sectorIndex === 3) return rng.pick(['pillar', 'cover', 'crate']);
  return rng.pick(['pillar', 'cover']);
}

function pickArchetypePool(sectorIndex: number): EnemyArchetype[] {
  switch (sectorIndex) {
    case 0:
      return ['grunt', 'grunt', 'turret', 'sniper'];
    case 1:
      return ['grunt', 'dasher', 'mortar_trooper', 'sniper', 'shield_beacon'];
    case 2:
      return ['grunt', 'breacher', 'sniper', 'mortar_trooper', 'shield_beacon', 'turret'];
    case 3:
      return ['breacher', 'dasher', 'sniper', 'mortar_trooper', 'shield_beacon', 'turret'];
    default:
      return ['breacher', 'breacher', 'dasher', 'mortar_trooper', 'shield_beacon', 'sniper'];
  }
}

function placeSafePoint(
  room: RoomDef,
  rng: SeededRng,
  radius: number,
  avoidPoints: readonly Vec2[],
  minAvoidDist: number,
  zMinRatio = -0.4,
  zMaxRatio = 0.4,
  xMaxRatio = 0.4
): Vec2 | null {
  for (let attempt = 0; attempt < 48; attempt++) {
    let x: number;
    let z: number;
    if (room.shape === 'circle' && room.radius) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(2.2, room.radius - radius - 1.5);
      x = room.centerX + Math.cos(a) * r;
      z = room.centerZ + Math.sin(a) * r;
    } else {
      x = room.centerX + rng.range(-room.width * xMaxRatio, room.width * xMaxRatio);
      z = room.centerZ + rng.range(room.depth * zMinRatio, room.depth * zMaxRatio);
    }

    let blocked = false;
    for (let i = 0; i < room.obstacles.length; i++) {
      const obs = room.obstacles[i];
      if (!obs.blocksMovement) continue;
      if (circleOverlapsBox(x, z, radius, obs, 0.7)) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    for (let i = 0; i < avoidPoints.length; i++) {
      const p = avoidPoints[i];
      if (Math.hypot(x - p.x, z - p.z) < minAvoidDist) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      return { x, z };
    }
  }
  return null;
}

export function generateSectorLayout(runSeed: number, sectorIndex: number): SectorLayout {
  const rng = new SeededRng(hashCombine(runSeed, (sectorIndex + 1) * 7919));
  const bossId = BOSS_ORDER[Math.max(0, Math.min(BOSS_ORDER.length - 1, sectorIndex))];
  const wallHeight = sectorIndex >= 3 ? 2.6 : 2.1;

  const rooms: RoomDef[] = [];
  const doors: DoorDef[] = [];
  const props: PropDef[] = [];

  const roomSpecs: Array<{
    kind: RoomDef['kind'];
    w: number;
    d: number;
    shape?: 'rect' | 'circle';
    radius?: number;
  }> = [
    { kind: 'staging', w: 20, d: 15 },
    { kind: rng.chance(0.5) ? 'combat' : 'flank', w: 22, d: 16 },
    { kind: 'combat', w: 24, d: 16 },
    bossId === 'cryo_leviathan'
      ? { kind: 'boss', w: 26, d: 26, shape: 'circle', radius: 12.5 }
      : { kind: 'boss', w: 26, d: 20 },
  ];

  let cursorZ = 0;
  for (let i = 0; i < roomSpecs.length; i++) {
    const spec = roomSpecs[i];
    const centerZ = i === 0 ? 0 : cursorZ - CORRIDOR_DEPTH - spec.d * 0.5;
    const room: RoomDef = {
      index: i,
      kind: spec.kind,
      shape: spec.shape ?? 'rect',
      centerX: 0,
      centerZ,
      width: spec.w,
      depth: spec.d,
      radius: spec.radius,
      obstacles: [],
      vents: [],
      barrels: [],
      spawns: [],
      entryPoint: { x: 0, z: centerZ + spec.d * 0.5 - 2.3 },
      exitPoint: { x: 0, z: centerZ - spec.d * 0.5 + 2.3 },
    };

    const hasSouth = i > 0;
    const hasNorth = i < roomSpecs.length - 1;
    if (room.shape === 'rect') {
      addPerimeterWalls(room, hasSouth, hasNorth, wallHeight);
    } else {
      // Circular pit uses ring perimeter check plus pillar framing outside doorway mouth.
      const segW = 7.5;
      room.obstacles.push({
        id: `r${i}_mouth_l`,
        x: -DOOR_WIDTH * 0.5 - segW * 0.5,
        z: centerZ + spec.d * 0.5 - 0.6,
        w: segW,
        d: WALL_THICKNESS,
        h: wallHeight,
        kind: 'wall',
        blocksMovement: true,
        blocksProjectiles: true,
      });
      room.obstacles.push({
        id: `r${i}_mouth_r`,
        x: DOOR_WIDTH * 0.5 + segW * 0.5,
        z: centerZ + spec.d * 0.5 - 0.6,
        w: segW,
        d: WALL_THICKNESS,
        h: wallHeight,
        kind: 'wall',
        blocksMovement: true,
        blocksProjectiles: true,
      });
    }

    rooms.push(room);
    cursorZ = centerZ - spec.d * 0.5;
  }

  // Create connecting corridors & blast doors
  for (let i = 0; i < rooms.length - 1; i++) {
    const a = rooms[i];
    const b = rooms[i + 1];
    const corWalls = addCorridorWalls(a, b, i, wallHeight);
    a.obstacles.push(...corWalls);
    const doorZ = a.centerZ - a.depth * 0.5 - WALL_THICKNESS * 0.5;
    doors.push({
      id: `door_${i}`,
      x: 0,
      z: doorZ,
      w: DOOR_WIDTH,
      d: WALL_THICKNESS + 0.4,
      axis: 'x',
      fromRoom: i,
      toRoom: i + 1,
    });
  }

  // Populate rooms 0..2 with tactical cover, elevated ledges, vents, barrels & enemies
  const playerSpawns: Vec2[] = [
    { x: -1.1, z: rooms[0].centerZ + rooms[0].depth * 0.5 - 2.6 },
    { x: 1.1, z: rooms[0].centerZ + rooms[0].depth * 0.5 - 2.6 },
  ];

  const pool = pickArchetypePool(sectorIndex);

  for (let r = 0; r < rooms.length - 1; r++) {
    const room = rooms[r];
    const pattern = rng.int(0, 2);
    const coverDefs: Array<{ x: number; z: number; w: number; d: number; h: number; kind?: ObstacleBox['kind'] }> = [];

    if (r === 0) {
      // Staging room: clean readable opening sightline framing the first outpost encounter
      coverDefs.push(
        { x: -5.2, z: 1.2, w: 3.1, d: 1.3, h: 1.15, kind: pickCoverKind(sectorIndex, rng) },
        { x: 5.2, z: 1.2, w: 3.1, d: 1.3, h: 1.15, kind: pickCoverKind(sectorIndex, rng) },
        { x: -4.2, z: -3.2, w: 2.2, d: 2.0, h: 1.45, kind: 'crate' },
        { x: 4.4, z: -3.4, w: 2.5, d: 1.4, h: 1.15 }
      );
      if (sectorIndex === 0) {
        // Signature safety-orange snowcat + cozy pitched-roof radio cabin in Alpine opening diorama!
        coverDefs[0].kind = 'snowcat';
        coverDefs[0].w = 3.2;
        coverDefs[0].d = 1.8;
        coverDefs[0].h = 1.5;
        coverDefs[1].kind = 'cabin';
        coverDefs[1].w = 3.2;
        coverDefs[1].d = 2.2;
        coverDefs[1].h = 1.65;
      }
    } else if (pattern === 0) {
      // Twin flank bunkers + center breaker block
      coverDefs.push(
        { x: 0, z: 0.4, w: 4.2, d: 1.5, h: 1.25 },
        { x: -6.2, z: -2.2, w: 2.8, d: 2.2, h: 1.85, kind: sectorIndex === 0 ? 'cabin' : 'pillar' },
        { x: 6.2, z: -2.2, w: 2.8, d: 2.2, h: 1.85, kind: sectorIndex === 0 ? 'cabin' : 'pillar' },
        { x: -5.0, z: 3.8, w: 2.4, d: 1.2, h: 1.05, kind: 'cover' },
        { x: 5.0, z: 3.8, w: 2.4, d: 1.2, h: 1.05, kind: 'cover' }
      );
    } else if (pattern === 1) {
      // Diagonal staggered sightlines
      coverDefs.push(
        { x: -4.8, z: 2.6, w: 3.4, d: 1.4, h: 1.25 },
        { x: 4.6, z: -2.5, w: 3.4, d: 1.4, h: 1.25 },
        { x: 0.5, z: -4.2, w: 2.6, d: 1.3, h: 1.1 },
        { x: -6.8, z: -3.2, w: 2.2, d: 2.2, h: 1.65, kind: 'crate' },
        { x: 6.4, z: 2.8, w: 2.4, d: 2.0, h: 1.5, kind: pickCoverKind(sectorIndex, rng) }
      );
    } else {
      // Four-pillar courtyard with flanking crates
      coverDefs.push(
        { x: -5.2, z: -2.6, w: 2.0, d: 2.0, h: 1.9, kind: 'pillar' },
        { x: 5.2, z: -2.6, w: 2.0, d: 2.0, h: 1.9, kind: 'pillar' },
        { x: -5.2, z: 2.6, w: 2.0, d: 2.0, h: 1.9, kind: 'pillar' },
        { x: 5.2, z: 2.6, w: 2.0, d: 2.0, h: 1.9, kind: 'pillar' },
        { x: 0, z: 0, w: 2.6, d: 1.3, h: 1.1, kind: 'cover' }
      );
    }

    for (let c = 0; c < coverDefs.length; c++) {
      const def = coverDefs[c];
      const ox = room.centerX + def.x + rng.range(-0.35, 0.35);
      const oz = room.centerZ + def.z + rng.range(-0.35, 0.35);

      // Keep doorway clearance generous (>= 3.2 units wide corridor path)
      const nearEntry =
        Math.abs(ox - room.entryPoint.x) < 3.6 && Math.abs(oz - room.entryPoint.z) < 4.0;
      const nearExit =
        Math.abs(ox - room.exitPoint.x) < 3.6 && Math.abs(oz - room.exitPoint.z) < 4.0;
      if (nearEntry || nearExit) continue;

      // Ensure no cover overlaps another cover block tightly (walkable gap >= 2.2)
      let overlap = false;
      for (const existing of room.obstacles) {
        if (boxesOverlap(ox, oz, def.w, def.d, existing.x, existing.z, existing.w, existing.d, 1.5)) {
          overlap = true;
          break;
        }
      }
      if (overlap) continue;

      const obsKind = def.kind ?? pickCoverKind(sectorIndex, rng);
      const isCrate = obsKind === 'crate';
      room.obstacles.push({
        id: `r${r}_obs_${c}`,
        x: ox,
        z: oz,
        w: def.w,
        d: def.d,
        h: def.h,
        kind: obsKind,
        blocksMovement: true,
        blocksProjectiles: true,
        destructible: isCrate,
        hp: isCrate ? 45 : undefined,
        maxHp: isCrate ? 45 : undefined,
      });
    }

    // Place elevated sniper ledge in Room 1 or 2
    if (r >= 1 && sectorIndex <= 3) {
      const side = rng.chance(0.5) ? -1 : 1;
      const lx = room.centerX + side * (room.width * 0.5 - 2.3);
      const lz = room.centerZ - room.depth * 0.24;
      room.obstacles.push({
        id: `r${r}_ledge`,
        x: lx,
        z: lz,
        w: 3.1,
        d: 3.1,
        h: 1.05,
        kind: 'ledge',
        blocksMovement: true,
        blocksProjectiles: false,
      });
    }

    // Thermal stabilizer vents (exposed tactical spots)
    const avoidPoints: Vec2[] = [room.entryPoint, room.exitPoint];
    const ventCount = r === 0 ? 1 : 2;
    for (let v = 0; v < ventCount; v++) {
      const pos = placeSafePoint(room, rng, 1.15, avoidPoints, 3.8, -0.28, 0.26, 0.34);
      if (pos) {
        const vent: ThermalVentDef = {
          id: `r${r}_vent_${v}`,
          x: pos.x,
          z: pos.z,
          radius: 1.2,
          roomIndex: r,
        };
        room.vents.push(vent);
        avoidPoints.push(pos);
      }
    }

    // Explosive hazard barrels near cover (extra spacing around cabins/snowcats!)
    const barrelCount = 2 + (r > 0 ? 1 : 0);
    for (let b = 0; b < barrelCount; b++) {
      const pos = placeSafePoint(room, rng, 1.05, avoidPoints, 3.6, -0.35, 0.2, 0.36);
      if (pos) {
        const barrel: BarrelDef = {
          id: `r${r}_barrel_${b}`,
          x: pos.x,
          z: pos.z,
          radius: 0.52,
          roomIndex: r,
          kind: sectorIndex >= 3 || rng.chance(0.45) ? 'cryo' : 'fuel',
        };
        room.barrels.push(barrel);
        avoidPoints.push(pos);
      }
    }

    // Enemy spawns (safe distance from entry!)
    const enemyAvoid: Vec2[] = [
      room.entryPoint,
      ...room.vents.map((v) => ({ x: v.x, z: v.z })),
      ...room.barrels.map((b) => ({ x: b.x, z: b.z })),
    ];
    if (r === 0) {
      enemyAvoid.push(...playerSpawns);
    }

    const baseCount = r === 0 ? 3 + Math.min(2, sectorIndex) : 4 + sectorIndex + (r === 2 ? 1 : 0);
    const enemyCount = Math.min(8, baseCount);

    for (let e = 0; e < enemyCount; e++) {
      let archetype: EnemyArchetype = rng.pick(pool);
      if (r === 0 && e === 0) archetype = 'grunt';
      if (r === 0 && e === 1 && sectorIndex === 0) archetype = 'grunt';

      const pos = placeSafePoint(room, rng, 0.72, enemyAvoid, r === 0 ? 4.4 : 2.9, -0.4, 0.14, 0.4);
      if (!pos) continue;

      // Ensure player spawn stays clear of immediate aggro point in Room 0
      if (r === 0 && Math.hypot(pos.x - playerSpawns[0].x, pos.z - playerSpawns[0].z) < 6.4) {
        continue;
      }

      const patrolOffset = rng.range(1.8, 3.0) * (rng.chance(0.5) ? 1 : -1);
      const isElite = sectorIndex >= 1 && r >= 1 && e === 0 && rng.chance(0.55);
      const elite: EnemySpawnDef['elite'] = isElite
        ? rng.pick(['overcharged', 'cryo', 'volatile'] as const)
        : undefined;
      const spawn: EnemySpawnDef = {
        id: `r${r}_e_${e}`,
        archetype,
        x: pos.x,
        z: pos.z,
        facing: Math.atan2(room.entryPoint.z - pos.z, room.entryPoint.x - pos.x),
        roomIndex: r,
        elite,
        patrolA: { x: pos.x - patrolOffset * 0.5, z: pos.z },
        patrolB: { x: pos.x + patrolOffset * 0.5, z: pos.z },
      };
      room.spawns.push(spawn);
      enemyAvoid.push(pos);
    }

    // Check if an elevated ledge exists -> optionally place a sniper on it!
    const ledge = room.obstacles.find((o) => o.kind === 'ledge');
    if (ledge) {
      room.spawns.push({
        id: `r${r}_e_ledge_sniper`,
        archetype: 'sniper',
        x: ledge.x,
        z: ledge.z,
        facing: Math.atan2(room.entryPoint.z - ledge.z, room.entryPoint.x - ledge.x),
        roomIndex: r,
        elevated: true,
      });
    }
  }

  // Boss Arena setup (Room 3)
  const bossRoom = rooms[3];
  const bossSpawn: Vec2 = { x: bossRoom.centerX, z: bossRoom.centerZ - 2.6 };

  // Two exposed Thermal Vents inside boss arenas for aggressive bleed recovery
  if (bossId === 'cryo_leviathan') {
    bossRoom.vents.push(
      { id: 'boss_vent_l', x: bossRoom.centerX - 6.0, z: bossRoom.centerZ + 3.2, radius: 1.25, roomIndex: 3 },
      { id: 'boss_vent_r', x: bossRoom.centerX + 6.0, z: bossRoom.centerZ + 3.2, radius: 1.25, roomIndex: 3 }
    );
  } else {
    bossRoom.vents.push(
      { id: 'boss_vent_l', x: bossRoom.centerX - 8.6, z: bossRoom.centerZ + 0.4, radius: 1.25, roomIndex: 3 },
      { id: 'boss_vent_r', x: bossRoom.centerX + 8.6, z: bossRoom.centerZ + 0.4, radius: 1.25, roomIndex: 3 }
    );
  }

  // Theme-specific cover pillars inside boss arenas
  if (bossId === 'relay_walker') {
    bossRoom.obstacles.push(
      { id: 'ba_c1', x: bossRoom.centerX - 5.2, z: bossRoom.centerZ + 4.4, w: 2.4, d: 1.4, h: 1.2, kind: 'crate', blocksMovement: true, blocksProjectiles: true },
      { id: 'ba_c2', x: bossRoom.centerX + 5.2, z: bossRoom.centerZ + 4.4, w: 2.4, d: 1.4, h: 1.2, kind: 'crate', blocksMovement: true, blocksProjectiles: true }
    );
    bossRoom.barrels.push(
      { id: 'ba_b1', x: bossRoom.centerX - 4.2, z: bossRoom.centerZ - 1.0, radius: 0.52, roomIndex: 3, kind: 'fuel' },
      { id: 'ba_b2', x: bossRoom.centerX + 4.2, z: bossRoom.centerZ - 1.0, radius: 0.52, roomIndex: 3, kind: 'fuel' }
    );
  } else if (bossId === 'mimic_host') {
    bossRoom.obstacles.push(
      { id: 'ba_m1', x: bossRoom.centerX - 5.4, z: bossRoom.centerZ - 3.6, w: 2.0, d: 2.0, h: 1.5, kind: 'desk', blocksMovement: true, blocksProjectiles: true },
      { id: 'ba_m2', x: bossRoom.centerX + 5.4, z: bossRoom.centerZ - 3.6, w: 2.0, d: 2.0, h: 1.5, kind: 'desk', blocksMovement: true, blocksProjectiles: true }
    );
    bossRoom.barrels.push(
      { id: 'ba_mb1', x: bossRoom.centerX - 5.2, z: bossRoom.centerZ + 4.2, radius: 0.52, roomIndex: 3, kind: 'cryo' },
      { id: 'ba_mb2', x: bossRoom.centerX + 5.2, z: bossRoom.centerZ + 4.2, radius: 0.52, roomIndex: 3, kind: 'cryo' }
    );
  } else if (bossId === 'gatekeeper_twins') {
    // Two elevated sniper perches on back flanks + center cover blocks
    bossRoom.obstacles.push(
      { id: 'ba_perch_l', x: bossRoom.centerX - 9.8, z: bossRoom.centerZ - 6.4, w: 3.4, d: 3.4, h: 1.3, kind: 'ledge', blocksMovement: true, blocksProjectiles: false },
      { id: 'ba_perch_r', x: bossRoom.centerX + 9.8, z: bossRoom.centerZ - 6.4, w: 3.4, d: 3.4, h: 1.3, kind: 'ledge', blocksMovement: true, blocksProjectiles: false },
      { id: 'ba_gt1', x: bossRoom.centerX - 5.2, z: bossRoom.centerZ + 2.6, w: 2.2, d: 1.6, h: 1.35, kind: 'cover', blocksMovement: true, blocksProjectiles: true },
      { id: 'ba_gt2', x: bossRoom.centerX + 5.2, z: bossRoom.centerZ + 2.6, w: 2.2, d: 1.6, h: 1.35, kind: 'cover', blocksMovement: true, blocksProjectiles: true }
    );
  } else if (bossId === 'director_volkov') {
    // Shifting modular floor blocks (initially lowered flush or raised symmetrically)
    const pillarOffsets = [
      [-6.2, -3.5],
      [6.2, -3.5],
      [-6.2, 3.2],
      [6.2, 3.2],
    ];
    pillarOffsets.forEach(([px, pz], idx) => {
      bossRoom.obstacles.push({
        id: `ba_shift_${idx}`,
        x: bossRoom.centerX + px,
        z: bossRoom.centerZ + pz,
        w: 2.3,
        d: 2.3,
        h: 2.2,
        kind: 'pillar',
        blocksMovement: true,
        blocksProjectiles: true,
        dynamicY: idx % 2 === 0 ? 0 : -2.35,
        targetY: idx % 2 === 0 ? 0 : -2.35,
      });
    });
  }

  // Exterior decorative diorama props around each room's perimeter (never blocking gameplay)
  for (const room of rooms) {
    const halfW = room.width * 0.5;
    const halfD = room.depth * 0.5;
    const propCount = room.kind === 'boss' ? 14 : 10;
    for (let p = 0; p < propCount; p++) {
      let px = 0;
      let pz = 0;
      let placed = false;
      for (let attempt = 0; attempt < 14; attempt++) {
        const side = (p + attempt) % 2 === 0 ? -1 : 1;
        const cx = room.centerX + side * (halfW + rng.range(3.2, 7.2));
        const cz = room.centerZ + rng.range(-halfD - 1.8, halfD + 1.8);
        let overlaps = false;
        for (const ex of props) {
          if (Math.hypot(ex.x - cx, ex.z - cz) < 3.15) {
            overlaps = true;
            break;
          }
        }
        if (!overlaps) {
          px = cx;
          pz = cz;
          placed = true;
          break;
        }
      }
      if (!placed) continue;
      let kind: PropDef['kind'] = 'pine';
      if (sectorIndex === 0) kind = rng.pick(['pine', 'pine', 'pine', 'radar_dish', 'antenna', 'crate_stack']);
      else if (sectorIndex === 1) kind = rng.pick(['crt', 'pipe', 'spore_cluster', 'lamp']);
      else if (sectorIndex === 2) kind = rng.pick(['radar_dish', 'antenna', 'lamp', 'pipe']);
      else if (sectorIndex === 3) kind = rng.pick(['pipe', 'lamp', 'monolith_pylon']);
      else kind = rng.pick(['monolith_pylon', 'monolith_pylon', 'lamp', 'antenna']);
      props.push({
        x: px,
        z: pz,
        kind,
        scale: rng.range(0.85, 1.35),
        rotY: rng.range(0, Math.PI * 2),
      });
    }
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const room of rooms) {
    minX = Math.min(minX, room.centerX - room.width * 0.5 - 2);
    maxX = Math.max(maxX, room.centerX + room.width * 0.5 + 2);
    minZ = Math.min(minZ, room.centerZ - room.depth * 0.5 - 2);
    maxZ = Math.max(maxZ, room.centerZ + room.depth * 0.5 + 2);
  }
  const worldBounds: RectBounds = { minX, maxX, minZ, maxZ };

  return {
    sectorIndex,
    seed: runSeed,
    rooms,
    doors,
    props,
    playerSpawns,
    bossSpawn,
    bossArenaIndex: 3,
    bossId,
    worldBounds,
  };
}

export interface LayoutVerificationIssue {
  code: string;
  message: string;
}

export function verifySectorLayout(layout: SectorLayout): LayoutVerificationIssue[] {
  const issues: LayoutVerificationIssue[] = [];

  if (layout.rooms.length < 4) {
    issues.push({ code: 'ROOM_COUNT', message: 'Expected at least 4 rooms including boss arena.' });
  }

  // Verify room chain connectivity via doors
  for (let i = 0; i < layout.rooms.length - 1; i++) {
    const door = layout.doors.find((d) => d.fromRoom === i && d.toRoom === i + 1);
    if (!door) {
      issues.push({ code: 'DISCONNECTED', message: `Missing door from room ${i} to ${i + 1}` });
    }
  }

  // Verify no player spawn overlaps solid obstacles
  const r0 = layout.rooms[0];
  for (const spawn of layout.playerSpawns) {
    for (const obs of r0.obstacles) {
      if (!obs.blocksMovement) continue;
      if (circleOverlapsBox(spawn.x, spawn.z, WORLD_CONSTANTS.PLAYER_RADIUS, obs)) {
        issues.push({
          code: 'PLAYER_OVERLAP',
          message: `Player spawn overlaps obstacle ${obs.id}`,
        });
      }
    }
  }

  // Verify no grounded enemy spawn or vent overlaps solid obstacles
  for (const room of layout.rooms) {
    for (const spawn of room.spawns) {
      if (spawn.elevated) continue;
      for (const obs of room.obstacles) {
        if (!obs.blocksMovement) continue;
        if (circleOverlapsBox(spawn.x, spawn.z, 0.45, obs)) {
          issues.push({
            code: 'ENEMY_OVERLAP',
            message: `Enemy ${spawn.id} overlaps obstacle ${obs.id}`,
          });
        }
      }
    }
    for (const vent of room.vents) {
      for (const obs of room.obstacles) {
        if (!obs.blocksMovement) continue;
        if (circleOverlapsBox(vent.x, vent.z, 0.5, obs)) {
          issues.push({
            code: 'VENT_OVERLAP',
            message: `Vent ${vent.id} overlaps obstacle ${obs.id}`,
          });
        }
      }
    }
  }

  // Verify boss spawn clear
  const bossRoom = layout.rooms[layout.bossArenaIndex];
  for (const obs of bossRoom.obstacles) {
    if (!obs.blocksMovement) continue;
    if (obs.dynamicY !== undefined && obs.dynamicY < -0.5) continue;
    if (circleOverlapsBox(layout.bossSpawn.x, layout.bossSpawn.z, 1.0, obs)) {
      issues.push({
        code: 'BOSS_OVERLAP',
        message: `Boss spawn overlaps obstacle ${obs.id}`,
      });
    }
  }

  return issues;
}
