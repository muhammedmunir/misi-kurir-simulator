import { SHIRT_ATLAS } from "./courier-look-mesh";

/** 2 model × 3 warna baju; `look` = `model + 2 * warna`. */
export const LOOK_MODEL_COUNT = 2;

/** Model rujukan baju selepas `dressCourier(hijau)`: sel atlas hijau (9:2). */
export const SHIRT_BASE_CELL = SHIRT_ATLAS.hijau;
const LOOK_COLOURS = [SHIRT_ATLAS.biru, SHIRT_ATLAS.hijau, SHIRT_ATLAS.merah] as const;

/** Anjakan UV bagi setiap warna baju dari sel hijau: [Δu, Δv]. */
export const SHIRT_SHIFTS: readonly (readonly [number, number])[] = LOOK_COLOURS.map(([x, y]) => [
  (x - SHIRT_BASE_CELL[0]) / 16,
  (y - SHIRT_BASE_CELL[1]) / 4,
]);

const LOOK_COUNT = LOOK_MODEL_COUNT * SHIRT_SHIFTS.length;

export type PedestrianLook = {
  modelIndex: number;
  shirtShift: readonly [number, number];
};

/** Petakan indeks rupa kepada model instans (0 = receiverF, 1 = receiverM) dan anjakan UV baju. */
export function pedestrianLook(look: number): PedestrianLook {
  const safe = Number.isFinite(look) ? Math.abs(Math.trunc(look)) % LOOK_COUNT : 0;
  return {
    modelIndex: safe % LOOK_MODEL_COUNT,
    shirtShift: SHIRT_SHIFTS[Math.floor(safe / LOOK_MODEL_COUNT)],
  };
}
