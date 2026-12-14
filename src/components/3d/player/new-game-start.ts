import type { WorldState } from "./world-state";

/** Pelataran di hadapan gudang, di luar laluan trafik. */
export const SOLO_START = {
  pos: { x: 19, z: 10 },
  onFoot: true,
  motor: { x: 21, z: 10, heading: 0 },
} satisfies WorldState;
