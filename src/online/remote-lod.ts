import { INTEREST_RADIUS } from "./presence";

export const FULL_RADIUS = 40;
export const MAX_FULL = 3;
export const MAX_LABELS = 3;
type Point = { x: number; z: number };

export function pickLod(self: Point, remotes: readonly (Point & { id: string })[]) {
  const nearby = remotes
    .map(({ id, x, z }) => ({ id, distance: Math.hypot(x - self.x, z - self.z) }))
    .filter(({ distance }) => distance <= INTEREST_RADIUS)
    .sort((a, b) => a.distance - b.distance || (a.id < b.id ? -1 : Number(a.id > b.id)));
  const full = nearby
    .filter(({ distance }) => distance <= FULL_RADIUS)
    .slice(0, MAX_FULL)
    .map(({ id }) => id);
  return {
    full,
    markers: nearby.slice(full.length).map(({ id }) => id),
    labels: nearby.slice(0, MAX_LABELS).map(({ id }) => id),
  };
}
