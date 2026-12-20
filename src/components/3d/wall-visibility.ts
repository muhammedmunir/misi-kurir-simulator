import type { Box3, Vector3 } from "three";

// Uji keratan kon pandangan pada muka terdekat dinding. Seluruh kotak
// sasaran mesti berada di belakang dan semua unjuran mesti muat pada muka itu.
export function behindWall(eye: Vector3, target: Box3, wall: Box3) {
  for (const axis of ["x", "z"] as const) {
    const cross = axis === "x" ? "z" : "x";
    const front = eye[axis] < wall.min[axis];
    if (front ? target.min[axis] <= wall.max[axis] : eye[axis] <= wall.max[axis] || target.max[axis] >= wall.min[axis])
      continue;
    const depth = (front ? wall.min[axis] : wall.max[axis]) - eye[axis];
    const a = depth / (target.min[axis] - eye[axis]);
    const b = depth / (target.max[axis] - eye[axis]);
    const covers = (key: "x" | "y" | "z") => {
      const lo = target.min[key] - eye[key];
      const hi = target.max[key] - eye[key];
      return eye[key] + Math.min(a * lo, b * lo) > wall.min[key] && eye[key] + Math.max(a * hi, b * hi) < wall.max[key];
    };
    if (covers(cross) && covers("y")) return true;
  }
  return false;
}
