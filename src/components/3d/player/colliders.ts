/**
 * Senarai perintang dunia (Pelan 039).
 *
 * Dibina sekali pada masa modul dimuat dan dikongsi oleh `foot.ts`,
 * `vehicle.ts` dan `transition.ts` supaya geometri dunia tidak dikira dua
 * kali. Fail ini adalah daun: ia hanya membaca `world-collision` dan
 * `station-colliders`.
 */
import { kabinetTukar, stationColliders } from "../station-colliders";
import type { Rect } from "../world-collision";
import { indexColliders, worldColliders } from "../world-collision";

export const COLLIDERS: Rect[] = indexColliders([...worldColliders("play"), ...stationColliders(), ...kabinetTukar()]);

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
