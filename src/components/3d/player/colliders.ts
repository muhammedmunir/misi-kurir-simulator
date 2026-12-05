/**
 * Senarai perintang dunia (Pelan 039).
 *
 * Dibina sekali pada masa modul dimuat dan dikongsi oleh `foot.ts` dan
 * `vehicle.ts` supaya geometri dunia tidak dikira dua kali. Fail ini adalah
 * daun: ia hanya membaca `world-collision`.
 */
import type { Rect } from "../world-collision";
import { worldColliders } from "../world-collision";

export const COLLIDERS: Rect[] = worldColliders();
