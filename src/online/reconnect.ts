/** Jadual cuba semula selepas putus sambungan tidak bersih. Tulen: tanpa DOM, tanpa import luar sempadan 047a S. */
export const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 15000] as const;

/** Jeda sebelum cubaan ke-n (0-indexed), atau null bila jadual habis. */
export function reconnectDelay(n: number): number | null {
  if (!Number.isInteger(n) || n < 0 || n >= RECONNECT_DELAYS_MS.length) return null;
  return RECONNECT_DELAYS_MS[n];
}
