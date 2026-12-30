import type { RoomDef } from '../core/types';

export interface SignalShrineState {
  id: string;
  roomIndex: number;
  x: number;
  z: number;
  radius: number;
  progress: number; // 0..1
  duration: number; // seconds to hold
  claimed: boolean;
}

export function createShrineForSector(rooms: readonly RoomDef[], seed: number): SignalShrineState | null {
  // Pick Room 1 or 2 cleanly away from spawn & obstacles
  const candidateIdx = seed % 2 === 0 ? 1 : 2;
  const room = rooms[candidateIdx] ?? rooms[1];
  if (!room || room.kind === 'boss') return null;

  const offsets: Array<[number, number]> = [
    [0, 0],
    [4.2, -1.8],
    [-4.2, -1.8],
    [4.2, 2.2],
    [-4.2, 2.2],
  ];
  for (const [ox, oz] of offsets) {
    const cx = room.centerX + ox;
    const cz = room.centerZ + oz;
    const blocked = room.obstacles.some(
      (o) =>
        o.blocksMovement &&
        Math.abs(cx - o.x) < o.w * 0.5 + 1.5 &&
        Math.abs(cz - o.z) < o.d * 0.5 + 1.5
    );
    if (!blocked) {
      return {
        id: `shrine_${candidateIdx}`,
        roomIndex: candidateIdx,
        x: cx,
        z: cz,
        radius: 2.15,
        progress: 0,
        duration: 2.0,
        claimed: false,
      };
    }
  }
  return {
    id: `shrine_${candidateIdx}`,
    roomIndex: candidateIdx,
    x: room.centerX,
    z: room.centerZ,
    radius: 2.15,
    progress: 0,
    duration: 2.0,
    claimed: false,
  };
}

export function stepSignalShrine(
  shrine: SignalShrineState,
  dt: number,
  playerPositions: ReadonlyArray<{ x: number; z: number; downed: boolean }>
): { claimedNow: boolean; capturing: boolean } {
  if (shrine.claimed) return { claimedNow: false, capturing: false };
  const inside = playerPositions.some(
    (p) => !p.downed && Math.hypot(p.x - shrine.x, p.z - shrine.z) <= shrine.radius
  );
  if (inside) {
    shrine.progress = Math.min(1, shrine.progress + dt / shrine.duration);
    if (shrine.progress >= 1) {
      shrine.claimed = true;
      return { claimedNow: true, capturing: true };
    }
    return { claimedNow: false, capturing: true };
  }
  shrine.progress = Math.max(0, shrine.progress - dt * 0.25);
  return { claimedNow: false, capturing: false };
}
