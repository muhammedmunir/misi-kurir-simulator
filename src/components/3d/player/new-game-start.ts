import { PETAK_KECIL } from "./petak-gudang";
import type { WorldState } from "./world-state";

/** Pelataran di hadapan gudang, di luar laluan trafik. */
export const SOLO_START = {
  pos: { x: 19, z: 10 },
  onFoot: true,
  // Kenderaan menghadap jalan supaya perjalanan pertama tidak bermula dengan pusingan balik; kurier melihat gudang.
  motor: { x: PETAK_KECIL.x, z: PETAK_KECIL.z, heading: PETAK_KECIL.heading },
  pandang: 0,
} satisfies WorldState;

/** Pelataran yang sama dalam bilik online: pemain ke-`giliran` berdiri di tempatnya sendiri, bukan bertindih. */
export function mulaOnline(giliran: number): WorldState {
  const i = Math.max(0, giliran) % 8;
  const pos = { x: SOLO_START.pos.x + (i % 3) * 1.4, z: SOLO_START.pos.z - Math.floor(i / 3) * 1.5 };
  return { ...SOLO_START, pos, motor: { ...SOLO_START.motor } };
}
