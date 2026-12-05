export const BICYCLE_RADIUS = 0.33;
export const BICYCLE_SEAT = { y: 0.9, z: -0.23 };
export const BICYCLE_FRONT = 0.55;
export const BICYCLE_REAR = -0.55;
export const BICYCLE_GRIP = { x: 0.27, y: 1.02, z: 0.36 };
export const BICYCLE_CRANK = { y: 0.29, z: -0.04 };

export function advanceBicycle(wheel: number, crank: number, metres: number) {
  const turn = metres / BICYCLE_RADIUS;
  return { wheel: (wheel + turn) % (2 * Math.PI), crank: (crank + turn / 2) % (2 * Math.PI) };
}

export function bicyclePedal(side: number, crank: number) {
  return {
    x: side * 0.15,
    y: BICYCLE_CRANK.y + side * 0.16 * Math.sin(crank),
    z: BICYCLE_CRANK.z + side * 0.16 * Math.cos(crank),
  };
}
