/**
 * Perlanggaran kedai stesen minyak (Pelan 053 C).
 *
 * Kontrak 044/005/023 melarang stesen menambah `worldColliders()` atau
 * `cameraObstacles()`, jadi kotak kedai disenaraikan di sini dan digabungkan
 * oleh `player/colliders.ts` (pergerakan pemain dan kenderaan). Pam, pengecas dan tiang
 * kanopi berada dalam `perabotStesen()`. Kamera yang masuk ke dalam kedai dikendalikan oleh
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

/** Pam dan tiang kanopi stesen minyak: [x, z, separuh lebar, separuh dalam] setempat, sama dalam kedua-dua rupa. */
const PULAU_PAM = [-1, 1].flatMap((s) => [
  [s * 2.05, 0, 0.33, 0.26],
  [s * 3.8, 0, 0.35, 0.35],
]);
/** Dua pengecas dan empat tiang kanopi stesen cas. */
const TIANG_CAS = [-1, 1].flatMap((s) => [
  [s * 1.75, -3.6, 0.3, 0.22],
  [s * 3.2, -4.2, 0.25, 0.25],
  [s * 3.2, 1.3, 0.25, 0.25],
]);

export function perabotStesen(): Rect[] {
  const kotak = (x: number, z: number, w: number, d: number): Rect => ({
    minX: x - w,
    maxX: x + w,
    minZ: z - d,
    maxZ: z + d,
  });
  return [
    ...FUEL_STATIONS.flatMap(({ position: p }) => PULAU_PAM.map(([x, z, w, d]) => kotak(p.x + x, p.z + z, w, d))),
    ...CHARGE_STATIONS.filter((s) => s.kind === "cas").flatMap((s) => {
      const sin = Math.round(Math.sin(facingRotation(s)));
      const cos = Math.round(Math.cos(facingRotation(s)));
      return TIANG_CAS.map(([x, z, w, d]) =>
        kotak(s.position.x + x * cos + z * sin, s.position.z - x * sin + z * cos, sin ? d : w, sin ? w : d),
      );
    }),
  ];
}

/** Kotak kedai pada satah XZ untuk `resolveCircle` / `resolveCar`. */
export function stationColliders(): Rect[] {
  return FUEL_STATIONS.map(({ position }) => ({
    minX: position.x - SHOP_HALF_X,
    maxX: position.x + SHOP_HALF_X,
    minZ: position.z + SHOP_Z - SHOP_HALF_Z,
    maxZ: position.z + SHOP_Z + SHOP_HALF_Z,
  }));
}
