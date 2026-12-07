/**
 * Badan kereta (Pelan 041) — data tulen, tiada React/three.
 *
 * Kereta ialah kotak 4.4 × 1.8 m yang diwakili dua bulatan berjejari
 * `CAR_RADIUS` pada paksi kereta (±1.3 m dari pusat). Perlanggaran diselesaikan
 * dengan mengulang `resolveCircle` sehingga kedua-dua bulatan bebas. Keluar
 * kereta: pintu pemandu di sebelah kanan (pandu kiri, Malaysia).
 */
import { type Rect, resolveCircle } from "@/components/3d/world-collision";

/** Jejari setiap bulatan badan (m). 2 × jejari = lebar kereta (1.8 m). */
export const CAR_RADIUS = 0.9;

/** Jarak setiap pusat bulatan dari pusat kereta (m). Panjang badan = 2 × (1.3 + 0.9) = 4.4 m. */
const CIRCLE_OFFSET = 1.3;

/** Kedudukan kereta: pusat, arah (rad). Hadapan = (sin h, cos h), kanan = (−cos h, sin h). */
export interface CarState {
  x: number;
  z: number;
  heading: number;
}

/** Dua pusat bulatan badan pada paksi kereta: depan (+1.3 m) dan belakang (−1.3 m). */
export function carCircles(state: CarState): [{ x: number; z: number }, { x: number; z: number }] {
  const fx = Math.sin(state.heading);
  const fz = Math.cos(state.heading);
  return [
    { x: state.x + fx * CIRCLE_OFFSET, z: state.z + fz * CIRCLE_OFFSET },
    { x: state.x - fx * CIRCLE_OFFSET, z: state.z - fz * CIRCLE_OFFSET },
  ];
}

/**
 * Tolak kereta sehingga kedua-dua bulatan bebas daripada semua perintang.
 * Tiada perlanggaran → input tanpa perubahan (`hit: false`).
 */
export function resolveCar(state: CarState, rects: readonly Rect[]): { x: number; z: number; hit: boolean } {
  let x = state.x;
  let z = state.z;
  let hit = false;
  for (let pass = 0; pass < 8; pass++) {
    let moved = false;
    for (const c of carCircles({ x, z, heading: state.heading })) {
      const solved = resolveCircle(c, CAR_RADIUS, rects);
      if (solved.hit) {
        // Anjakan yang sama digunakan pada kedua-dua bulatan: badan kekal tegap.
        x += solved.x - c.x;
        z += solved.z - c.z;
        moved = true;
      }
    }
    if (!moved) break;
    hit = true;
  }
  return { x, z, hit };
}

/** Jarak keluar pemandu dari paksi (m): di luar badan, dalam julat 2.6 m. */
const EXIT_OFFSET = 1.9;

/**
 * Kedudukan keluar pemandu: sebelah kanan kereta (pintu pemandu, pandu kiri
 * Malaysia), 1.9 m dari paksi, di luar kedua-dua bulatan badan.
 */
export function carExitPosition(state: CarState): { x: number; z: number } {
  return { x: state.x - Math.cos(state.heading) * EXIT_OFFSET, z: state.z + Math.sin(state.heading) * EXIT_OFFSET };
}

/**
 * Kedudukan keluar sebelah kiri (pintu penumpang), digunakan sebagai simpanan
 * apabila pintu kanan terhalang. Kanan = (−cos h, sin h), jadi kiri = (cos h, −sin h).
 */
export function carExitPositionLeft(state: CarState): { x: number; z: number } {
  return { x: state.x + Math.cos(state.heading) * EXIT_OFFSET, z: state.z - Math.sin(state.heading) * EXIT_OFFSET };
}
