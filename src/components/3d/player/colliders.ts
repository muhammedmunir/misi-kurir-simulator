/**
 * Senarai perintang dunia (Pelan 039).
 *
 * Dibina sekali pada masa modul dimuat dan dikongsi oleh `foot.ts`,
 * `vehicle.ts` dan `transition.ts` supaya geometri dunia tidak dikira dua
 * kali. Fail ini adalah daun: ia hanya membaca `world-collision` dan
 * `station-colliders`.
 */
import { TIANG_JEJARI, TIANG_PINTU, WAREHOUSE } from "@/warehouse/warehouse-logic";
import { tiangPapan } from "@/world/papan-iklan";
import { pejalSudut } from "@/world/sudut-foto";
import { kabinetTukar, perabotStesen, stationColliders } from "../station-colliders";
import type { Rect } from "../world-collision";
import { indexColliders, worldColliders } from "../world-collision";

const { center, width, depth, doorWidth } = WAREHOUSE;
const PINTU_Z = center.z - depth / 2;

/** Ambang pintu gudang: ditapis oleh tiang besi, jadi hanya kenderaan yang tertahan sepanjang lebarnya. */
export const AMBANG_GUDANG: Rect[] = [
  {
    minX: center.x - doorWidth / 2,
    maxX: center.x + doorWidth / 2,
    minZ: PINTU_Z - TIANG_JEJARI,
    maxZ: PINTU_Z + TIANG_JEJARI,
  },
];

/** Simpanan lama boleh meninggalkan kenderaan di dalam gudang, di belakang tiang. */
export const dalamGudang = (p: { x: number; z: number }) =>
  Math.abs(p.x - center.x) < width / 2 && p.z > PINTU_Z && p.z < center.z + depth / 2;

export const COLLIDERS: Rect[] = indexColliders([
  ...worldColliders("play"),
  ...stationColliders(),
  ...kabinetTukar(),
  ...perabotStesen(),
  ...tiangPapan(),
  ...pejalSudut(),
  ...TIANG_PINTU.map((x) => ({
    minX: center.x + x - TIANG_JEJARI,
    maxX: center.x + x + TIANG_JEJARI,
    minZ: PINTU_Z - TIANG_JEJARI,
    maxZ: PINTU_Z + TIANG_JEJARI,
  })),
]);

/** Perabot halaman yang hanya wujud dalam rupa baharu. Dipanggil sekali apabila dunia itu dibina. */
export function tambahPelanggar(kotak: readonly Rect[]) {
  if (kotak.every((k) => COLLIDERS.includes(k))) return;
  COLLIDERS.push(...kotak);
  indexColliders(COLLIDERS);
}

/** Perabot yang tidak lagi dilukis. Tatasusunan yang sama dikekalkan kerana grid dan pengimport terikat padanya. */
export function buangPelanggar(kotak: readonly Rect[]) {
  for (const k of kotak) {
    const i = COLLIDERS.indexOf(k);
    if (i >= 0) COLLIDERS.splice(i, 1);
  }
  indexColliders(COLLIDERS);
}
