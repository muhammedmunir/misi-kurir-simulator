/** Dua lot kedai sebaris dengan Dataran yang boleh dimasuki untuk menukar penampilan. Kedua-duanya menghadap −z. */
export const KEDAI_RUPA = {
  gunting: { nama: "Kedai Gunting Harmoni", lot: { x: -30.5, z: 19 }, position: { x: -30.5, z: 14 } },
  butik: { nama: "Butik Melur", lot: { x: -9.5, z: 19 }, position: { x: -9.5, z: 13.7 } },
} as const;

export type JenisKedaiRupa = keyof typeof KEDAI_RUPA;

export const kedaiRupaDi = (x: number, z: number) =>
  Object.values(KEDAI_RUPA).find((k) => Math.hypot(k.lot.x - x, k.lot.z - z) < 0.5);
