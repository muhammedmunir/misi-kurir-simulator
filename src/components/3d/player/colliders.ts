/**
 * Senarai perintang dunia (Pelan 039).
 *
 * Dibina sekali pada masa modul dimuat dan dikongsi oleh `foot.ts`,
 * `vehicle.ts` dan `transition.ts` supaya geometri dunia tidak dikira dua
 * kali. Fail ini adalah daun: ia hanya membaca `world-collision` dan
 * `station-colliders`.
 */
import { stationColliders } from "../station-colliders";
import type { Rect } from "../world-collision";
import { indexColliders, worldColliders } from "../world-collision";

export const COLLIDERS: Rect[] = indexColliders([...worldColliders("play"), ...stationColliders()]);
