/**
 * Perlanggaran kedai stesen minyak (Pelan 053 C).
 *
 * Kontrak 044/005/023 melarang stesen menambah `worldColliders()` atau
 * `cameraObstacles()`, jadi kotak kedai disenaraikan di sini dan digabungkan
 * oleh `player/colliders.ts` (pergerakan pemain dan kenderaan). Pam dan tiang
 * sengaja tiada collider. Kamera yang masuk ke dalam kedai dikendalikan oleh
 * `FuelStationMeshes.tsx` (kedai menjadi lutsinar). Kabinet tukar bateri pula rapat dengan
 * tempat berdiri, jadi kamera mengelilinginya seperti lot kejiranan.
 */
import { CHARGE_STATIONS, facingRotation } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import type { Aabb } from "./camera-collision";
import type { Rect } from "./world-collision";

/** Kedai 8 × 4 × 3.2 m berpusat z = −9 relatif stesen; bumbung 8.3 × 4.3 m. */
const SHOP_HALF_X = 4.15;
const SHOP_HALF_Z = 2.15;
const SHOP_Z = -9;

/** Kabinet lapan slot di belakang lot tukar bateri: 6 × 0.8 m, bumbung 2.9 m. */
export function kabinetTukar(): Aabb[] {
  return CHARGE_STATIONS.filter((s) => s.kind === "tukar").map((s) => {
    const r = facingRotation(s);
    const x = s.position.x - 2.8 * Math.sin(r);
    const z = s.position.z - 2.8 * Math.cos(r);
    const [w, d] = Math.abs(Math.sin(r)) > 0.5 ? [0.42, 3.05] : [3.05, 0.42];
    return { minX: x - w, maxX: x + w, minY: 0, maxY: 2.95, minZ: z - d, maxZ: z + d };
  });
}

/** Kedai minyak dan kabinet bateri pada satah XZ untuk `resolveCircle` / `resolveCar`. */
export function stationColliders(): Rect[] {
  const kedai = FUEL_STATIONS.map(({ position }) => ({
    minX: position.x - SHOP_HALF_X,
    maxX: position.x + SHOP_HALF_X,
    minZ: position.z + SHOP_Z - SHOP_HALF_Z,
    maxZ: position.z + SHOP_Z + SHOP_HALF_Z,
  }));
  return [...kedai, ...kabinetTukar()];
}
