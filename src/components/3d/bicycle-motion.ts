/**
 * Geometri dan gerakan basikal (Pelan 041b §C).
 *
 * Dua set: penuh (Kenney/Quaternius) dan Mini — skala seragam 0.55 supaya
 * kayuhan penuh dengan kaki GLB asal Mini masih sampai ke pedal (jangkauan IK
 * 0.384 m; pada skala penuh jarak pinggul→pedal mencecah 0.505 m = mustahil).
 * Semua titik geometri Mini ialah titik penuh × skala yang sama, jadi roda kekal
 * bulat dan nisbah gear tetap.
 */
export const BICYCLE_RADIUS = 0.33;
export const BICYCLE_SEAT = { y: 0.9, z: -0.23 };
export const BICYCLE_FRONT = 0.55;
export const BICYCLE_REAR = -0.55;
export const BICYCLE_GRIP = { x: 0.27, y: 1.02, z: 0.36 };
export const BICYCLE_CRANK = { y: 0.29, z: -0.04 };

/** Skala seragam basikal Mini (keputusan pemilik 2026-12-08, pilihan (a)). */
export const MINI_BICYCLE_SCALE = 0.55;

export type BicycleSet = {
  scale: number;
  radius: number;
  seat: { y: number; z: number };
  front: number;
  rear: number;
  grip: { x: number; y: number; z: number };
  crank: { y: number; z: number };
  /** Lebar engkol (jejari bulatan engkol) — ikut skala. */
  crankArm: number;
};

const FULL_BICYCLE: BicycleSet = {
  scale: 1,
  radius: BICYCLE_RADIUS,
  seat: BICYCLE_SEAT,
  front: BICYCLE_FRONT,
  rear: BICYCLE_REAR,
  grip: BICYCLE_GRIP,
  crank: BICYCLE_CRANK,
  crankArm: 0.16,
};

const MINI_BICYCLE_SET: BicycleSet = {
  scale: MINI_BICYCLE_SCALE,
  radius: BICYCLE_RADIUS * MINI_BICYCLE_SCALE,
  seat: { y: BICYCLE_SEAT.y * MINI_BICYCLE_SCALE, z: BICYCLE_SEAT.z * MINI_BICYCLE_SCALE },
  front: BICYCLE_FRONT * MINI_BICYCLE_SCALE,
  rear: BICYCLE_REAR * MINI_BICYCLE_SCALE,
  grip: {
    x: BICYCLE_GRIP.x * MINI_BICYCLE_SCALE,
    y: BICYCLE_GRIP.y * MINI_BICYCLE_SCALE,
    z: BICYCLE_GRIP.z * MINI_BICYCLE_SCALE,
  },
  crank: { y: BICYCLE_CRANK.y * MINI_BICYCLE_SCALE, z: BICYCLE_CRANK.z * MINI_BICYCLE_SCALE },
  crankArm: 0.16 * MINI_BICYCLE_SCALE,
};

/** Set basikal ikut set watak: Mini → basikal kecil, selain itu → basikal penuh. */
export function bicycleSetFor(mini: boolean): BicycleSet {
  return mini ? MINI_BICYCLE_SET : FULL_BICYCLE;
}

export function advanceBicycle(wheel: number, crank: number, metres: number, set: BicycleSet = FULL_BICYCLE) {
  const turn = metres / set.radius;
  return { wheel: (wheel + turn) % (2 * Math.PI), crank: (crank + turn / 2) % (2 * Math.PI) };
}

export function bicyclePedal(side: number, crank: number, set: BicycleSet = FULL_BICYCLE) {
  return {
    x: side * 0.15 * set.scale,
    y: set.crank.y + side * set.crankArm * Math.sin(crank),
    z: set.crank.z + side * set.crankArm * Math.cos(crank),
  };
}
