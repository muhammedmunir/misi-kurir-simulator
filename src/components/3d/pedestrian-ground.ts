import { ROAD_LINES, WORLD_RING } from "./road-tiles";

/** Kaki lima 4.8–6.0 m dari garis tengah jalan; aras kaki lima 0.12 m (Pelan 054a). */
export const SIDEWALK_Y = 0.12;
export const CURB_EDGE = 4.8;
const WALK_LINE = 5.2;

const ROAD_LINES_ALL: readonly number[] = [-WORLD_RING, ...ROAD_LINES, WORLD_RING];

/** Jarak sisi terdekat ke mana-mana garis jalan: 5.2 m = kaki lima, ≤ 4.8 m = jalan. */
export function lateralToRoad(x: number, z: number): number {
  let nearestX = Number.POSITIVE_INFINITY;
  let nearestZ = Number.POSITIVE_INFINITY;
  for (const line of ROAD_LINES_ALL) {
    nearestX = Math.min(nearestX, Math.abs(x - line));
    nearestZ = Math.min(nearestZ, Math.abs(z - line));
  }
  return Math.min(nearestX, nearestZ);
}

/** Ketinggian kaki: 0.12 m di kaki lima, turun beransur ke aras jalan (0) semasa melintas. */
export function groundHeight(x: number, z: number): number {
  const fraction = Math.max(0, Math.min(1, (lateralToRoad(x, z) - CURB_EDGE) / (WALK_LINE - CURB_EDGE)));
  return SIDEWALK_Y * fraction;
}
