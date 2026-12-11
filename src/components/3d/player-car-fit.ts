/**
 * Padanan kereta pemain → model trafik + skala saiz (Pelan 041d).
 *
 * Kereta pemain sebelum ini dipaparkan pada saiz asal GLB Car Kit (Hatchback
 * 1.3 × 1.1 × 2.85 m) sedangkan kereta trafik model yang sama dimuatkan kepada
 * `trafficCarSize()` (1.75 × 1.45 × 4 m) — pemain nampak ~30% lebih kecil
 * daripada trafik. Modul tulen ini (tiada React/three) ialah satu sumber
 * kebenaran: `PlayerCar.tsx` WAJIB memakainya supaya GLB × skala = saiz trafik.
 */
import { trafficCarSize } from "./car-models";

/** Kotak sempadan GLB Car Kit dalam ruang model (diukur pada fail GLB). */
const GLB_NATIVE_SIZE: Readonly<Record<string, Readonly<{ w: number; h: number; d: number }>>> = {
  "car-kit/hatchback-sports": { w: 1.3, h: 1.1, d: 2.85 },
  "car-kit/sedan": { w: 1.5, h: 1.3, d: 2.55 },
  // Diukur pada public/models/car-kit/delivery.glb (Pelan 042).
  "car-kit/delivery": { w: 1.5, h: 1.65, d: 3.25 },
  "car-kit/delivery-flat": { w: 1.5, h: 1.35, d: 3.25 },
};

/** Id kenderaan katalog → kunci `trafficCarSize()`. */
const CAR_FIT: Readonly<Record<string, string>> = {
  "hatchback-13": "car-kit/hatchback-sports",
  "sedan-16": "car-kit/sedan",
  "van-kargo": "car-kit/delivery",
  "lori-kargo": "car-kit/delivery-flat",
};

/** Laluan GLB mengikut kunci model trafik. */
export function carFitModelUrl(model: string): string {
  return `/models/${model}.glb`;
}

/**
 * Skala (x, y, z) supaya GLB × skala tepat memenuhi `trafficCarSize(model)`.
 * Id kenderaan lain jatuh kembali kepada Hatchback (kelakuan PlayerCar lama).
 */
export function playerCarFit(vehicleId: string): { model: string; scale: readonly [number, number, number] } {
  const model = CAR_FIT[vehicleId] ?? "car-kit/hatchback-sports";
  const native = GLB_NATIVE_SIZE[model];
  const target = trafficCarSize(model);
  return {
    model,
    scale: [target.w / native.w, target.h / native.h, target.d / native.d],
  };
}
