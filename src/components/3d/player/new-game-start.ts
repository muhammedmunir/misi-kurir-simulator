import type { WorldState } from "./world-state";

/** Pelataran di hadapan gudang, di luar laluan trafik. */
export const SOLO_START = {
  pos: { x: 19, z: 10 },
  onFoot: true,
  motor: { x: 21, z: 10, heading: 0 },
} satisfies WorldState;

/** Pelataran yang sama dalam bilik online: pemain ke-`giliran` berdiri di tempatnya sendiri, bukan bertindih. */
export function mulaOnline(giliran: number): WorldState {
  const i = Math.max(0, giliran) % 8;
  const pos = { x: SOLO_START.pos.x - (i % 3) * 1.4, z: SOLO_START.pos.z - Math.floor(i / 3) * 1.5 };
  return { pos, onFoot: true, motor: { ...SOLO_START.motor } };
}
