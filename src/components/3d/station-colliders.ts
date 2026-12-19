/**
 * Perlanggaran kedai stesen minyak (Pelan 053 C).
 *
 * Kontrak 044/005/023 melarang stesen menambah `worldColliders()` atau
 * `cameraObstacles()`, jadi kotak kedai disenaraikan di sini dan digabungkan
 * oleh `player/colliders.ts` (pergerakan pemain dan kenderaan). Pam dan tiang
 * sengaja tiada collider. Kamera yang masuk ke dalam kedai dikendalikan oleh
 * `FuelStationMeshes.tsx` (kedai menjadi lutsinar).
 */
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import type { Rect } from "./world-collision";

/** Kedai 8 × 4 × 3.2 m berpusat z = −9 relatif stesen; bumbung 8.3 × 4.3 m. */
const SHOP_HALF_X = 4.15;
const SHOP_HALF_Z = 2.15;
const SHOP_Z = -9;

/** Kotak kedai pada satah XZ untuk `resolveCircle` / `resolveCar`. */
export function stationColliders(): Rect[] {
  return FUEL_STATIONS.map(({ position }) => ({
    minX: position.x - SHOP_HALF_X,
    maxX: position.x + SHOP_HALF_X,
    minZ: position.z + SHOP_Z - SHOP_HALF_Z,
    maxZ: position.z + SHOP_Z + SHOP_HALF_Z,
  }));
}
