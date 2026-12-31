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

/** Hadkan titik ke dalam bulatan jejari r (sasaran jauh dipaparkan di tepi). */
export function clampToRadius(p: { x: number; y: number }, r: number): { x: number; y: number; clamped: boolean } {
  const d = Math.hypot(p.x, p.y);
  if (d <= r) return { ...p, clamped: false };
  return { x: (p.x / d) * r, y: (p.y / d) * r, clamped: true };
}
