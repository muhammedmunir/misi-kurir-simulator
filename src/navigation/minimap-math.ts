/**
 * Unjuran minimap "arah hadapan ke atas" — data tulen.
 * Hadapan = (sin h, cos h); kanan skrin = (−cos h, sin h).
 * Hasil dalam meter relatif kepada pemain: x ke kanan, y ke bawah (koordinat kanvas).
 */
export function toMinimap(
  world: { x: number; z: number },
  player: { x: number; z: number },
  heading: number,
): { x: number; y: number } {
  const dx = world.x - player.x;
  const dz = world.z - player.z;
  const right = -dx * Math.cos(heading) + dz * Math.sin(heading);
  const forward = dx * Math.sin(heading) + dz * Math.cos(heading);
  return { x: right, y: -forward };
}

/** Jejari dunia (m) yang dipaparkan dari pusat minimap ke tepi. */
export const MINIMAP_RANGE = 90;

/**
 * Jejari yang dipaparkan sekarang: rapat semasa berjalan, dan melebar mengikut laju supaya simpang seterusnya
 * kelihatan sebelum pemandu sampai kepadanya.
 */
export function julatPeta(kaki: boolean, laju: number, industri: boolean): number {
  const r = kaki ? 48 : Math.min(MINIMAP_RANGE, 58 + Math.abs(laju) * 1.6);
  return industri ? r * 1.4 : r;
}

/** Tanda yang bertindih dengan tanda lebih penting tidak dilukis. Senarai disusun dari yang paling penting. */
export function tanpaTindih<T extends { x: number; y: number; saiz: number }>(tanda: readonly T[]): T[] {
  const muat: T[] = [];
  for (const t of tanda) if (muat.every((m) => Math.hypot(m.x - t.x, m.y - t.y) >= (m.saiz + t.saiz) / 2)) muat.push(t);
  return muat;
}

/**
 * Kamera peta: rata semasa berjalan, dan condong ke hadapan semasa memandu supaya jalan yang jauh turut kelihatan.
 * `k` ialah piksel semeter di kaki pemain; `condong` 0 hingga 1.
 */
export interface Kamera {
  /** Kedudukan pemain pada kanvas. */
  x: number;
  y: number;
  k: number;
  condong: number;
}
const SUSUT = 0.011;
const RENDAH = 0.3;

/** Skala supaya tepi atas peta, `y` piksel di atas pemain, jatuh tepat pada `julat` meter di hadapan. */
export const skalaPeta = (y: number, julat: number, condong: number): number =>
  (y * (1 + SUSUT * condong * julat)) / (julat * (1 - RENDAH * condong));

/** Skrin → tanah: jarak ke hadapan (m) pada baris `y`, dan pembahagi perspektif di situ. */
export function barisTanah(kam: Kamera, y: number): { depan: number; bahagi: number } {
  const b = SUSUT * kam.condong;
  const atas = kam.y - y;
  const depan = atas / (kam.k * (1 - RENDAH * kam.condong) - b * atas);
  return { depan, bahagi: 1 + b * depan };
}

/** Tanah → skrin. `q` dalam meter relatif kepada pemain (hasil `toMinimap`). */
export function unjur(kam: Kamera, q: { x: number; y: number }): { x: number; y: number; nampak: boolean } {
  const bahagi = 1 - SUSUT * kam.condong * q.y;
  const s = kam.k / Math.max(bahagi, 0.2);
  return { x: kam.x + q.x * s, y: kam.y + q.y * s * (1 - RENDAH * kam.condong), nampak: bahagi > 0.2 };
}

/** Titik di luar kotak ditarik ke tepinya sepanjang garis dari pemain, jadi arahnya kekal betul. */
export function kepitKotak(
  p: { x: number; y: number },
  pusat: { x: number; y: number },
  lebar: number,
  tinggi: number,
  jarak: number,
): { x: number; y: number; luar: boolean } {
  const dx = p.x - pusat.x;
  const dy = p.y - pusat.y;
  const had = (d: number, c: number, maks: number) =>
    d > 0 ? (maks - jarak - c) / d : d < 0 ? (jarak - c) / d : Number.POSITIVE_INFINITY;
  const t = Math.min(had(dx, pusat.x, lebar), had(dy, pusat.y, tinggi));
  return t >= 1 ? { ...p, luar: false } : { x: pusat.x + dx * t, y: pusat.y + dy * t, luar: true };
}
