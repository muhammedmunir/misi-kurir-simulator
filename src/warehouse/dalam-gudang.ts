import { WAREHOUSE } from "./warehouse-logic";

const TEPI = 1.5;

/** 1 di dalam gudang, menurun ke 0 dalam jarak `TEPI` di luar dinding atau pintunya. */
export function dalamGudang(x: number, z: number): number {
  const { center, width, depth } = WAREHOUSE;
  const luar = Math.max(Math.abs(x - center.x) - width / 2, Math.abs(z - center.z) - depth / 2);
  const t = Math.min(1, Math.max(0, luar / TEPI));
  return 1 - t * t * (3 - 2 * t);
}
