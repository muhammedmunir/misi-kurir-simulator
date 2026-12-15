/**
 * Geometri dan gerakan basikal (Pelan 041b §C, geometri Mini semula 041d).
 *
 * Dua set: penuh (Kenney/Quaternius, skala 1) dan Mini — geometri sendiri gaya
 * BMX budak, BUKAN skala seragam (Pelan 041d): roda lebih besar (jejari 0.24 m,
 * sebelum ini 0.18 m) tetapi pelana, engkol dan pemegang lebih rendah dan lengan
 * engkol lebih pendek (0.08 m), supaya kaki pendek watak Mini masih sampai ke
 * pedal. Titik geometri Mini ialah nilai eksplisit set ini (bukan titik penuh ×
 * skala), jadi `scale` hanya menentukur ketebalan tiub dan blok pedal.
 */
export const BICYCLE_RADIUS = 0.33;
const BICYCLE_SEAT = { y: 0.9, z: -0.23 };
const BICYCLE_FRONT = 0.55;
const BICYCLE_REAR = -0.55;
const BICYCLE_GRIP = { x: 0.27, y: 1.02, z: 0.36 };
const BICYCLE_CRANK = { y: 0.29, z: -0.04 };

export type BicycleSet = {
  scale: number;
  radius: number;
  seat: { y: number; z: number };
  front: number;
  rear: number;
  grip: { x: number; y: number; z: number };
  crank: { y: number; z: number };
  /** Lebar engkol (jejari bulatan engkol). */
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

/**
 * Basikal Mini (Pelan 041d): roda 0.24 m (diameter/tinggi watak 1.45 m = 0.33),
 * pelana rendah 0.31 m, engkol 0.13 m dengan lengan 0.07 m, pemegang 0.68 m.
 *
 * Paras duduk Mini ialah `seat.y + 0.065` (poseRider) = 0.375 m. Jangkauan IK
 * kaki Mini pada 1.45 m ialah 0.318 m (pinggul→lutut 0.155 + lutut→kasut
 * 0.163, tools/measure-mini-leg-reach.mjs), jadi setiap titik pedal mesti
 * berada ≤ 0.318 m dari pinggul pada SEMUA sudut engkol. Pelana lama (0.52)
 * memberi jarak maksimum 0.505 m — e2e pedalGap gagal pada 0.21 m. Geometri
 * ini memberi jarak 0.204–0.320 m (worst case pedal bawah-beleakang): margin
 * 0.002 m dalam jangkauan, pedal sentiasa ≥ 0.06 m di atas tanah.
 */
const MINI_BICYCLE_SET: BicycleSet = {
  scale: 0.7,
  radius: 0.24,
  seat: { y: 0.31, z: -0.16 },
  front: 0.4,
  rear: -0.4,
  grip: { x: 0.2, y: 0.68, z: 0.28 },
  crank: { y: 0.13, z: -0.16 },
  crankArm: 0.07,
};

/** Set basikal ikut set watak: Mini → geometri Mini sendiri, selain itu → basikal penuh. */
export function bicycleSetFor(mini: boolean): BicycleSet {
  return mini ? MINI_BICYCLE_SET : FULL_BICYCLE;
}

export function advanceBicycle(wheel: number, crank: number, metres: number, set: BicycleSet = FULL_BICYCLE) {
  const turn = metres / set.radius;
  const crankRatio = set === MINI_BICYCLE_SET ? 1 / 3 : 1 / 2;
  return { wheel: (wheel + turn) % (2 * Math.PI), crank: (crank + turn * crankRatio) % (2 * Math.PI) };
}

export function bicyclePedal(side: number, crank: number, set: BicycleSet = FULL_BICYCLE) {
  return {
    x: side * 0.15 * set.scale,
    y: set.crank.y + side * set.crankArm * Math.sin(crank),
    z: set.crank.z + side * set.crankArm * Math.cos(crank),
  };
}
