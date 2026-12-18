import { type CharacterSet, type Clip, DEFAULT_CHARACTER_SET } from "./character-style";

// Diukur dengan tools/measure-courier-ground-speed.mjs (m/s, klip in-place).
// Klip Mini Characters adalah in-place sepenuhnya (pinggul z = 0.0000 sepanjang klip) dan kakinya
// berayun dua hala, jadi tiada fasa sentuhan yang menolak ke belakang seperti set lain. Laju langkah
// Mini ditetapkan sama dengan Quaternius (laju klip in-place kedua-duanya hampir sama; sejak
// Pelan 041d skala Mini 1.45 m — laju langkah klip tidak berubah kerana klip in-place dan
// padanan langkah kekal dalam julat kontrak 026/008); alat tools/measure-mini-ground-speed.mjs
// merekodkan ukuran mentah.
const SET_GROUND_SPEED = {
  realistik: { walk: 1.46, run: 4.26, carryWalk: 1.46 },
  mini: { walk: 1.46, run: 4.26, carryWalk: 1.46 },
  asal: { walk: 1.469819, run: 4.776801, carryWalk: 1.469819 },
  quaternius: { walk: 1.462727, run: 4.264873, carryWalk: 1.442195 },
};

export const CLIP_GROUND_SPEED = SET_GROUND_SPEED[DEFAULT_CHARACTER_SET];

const WALK_INPUT_MAX = 0.6;
const WALK_MIN = SET_GROUND_SPEED.asal.walk * 0.7;
const WALK_MAX = SET_GROUND_SPEED.asal.walk * 1.3;
const RUN_MIN = SET_GROUND_SPEED.asal.run * 0.7;
const SPRINT_MAX = 5.5;

/** Ambang animasi di tengah jurang antara laju sasaran berjalan dan berlari. */
export const SPRINT_FROM = (WALK_MAX + RUN_MIN) / 2;

/** Faktor laju membawa kotak pukal (Pelan 042): maksimum 75% laju membawa biasa. */
const HEAVY_FACTOR = 0.75;

/**
 * Halaju sasaran kaki (m/s).
 * `carrying`: tiada lari, julat jalan sahaja. `heavy` (Pelan 042, kotak pukal):
 * ≤ 75% daripada laju membawa biasa dan sprint diabaikan sepenuhnya.
 */
export function footTargetSpeed(magnitude: number, sprint: boolean, carrying: boolean, heavy = false): number {
  const input = Math.min(1, magnitude);
  if (input <= 0) return 0;
  if (heavy) return HEAVY_FACTOR * (WALK_MIN + (WALK_MAX - WALK_MIN) * input);
  if (carrying || !sprint) return WALK_MIN + (WALK_MAX - WALK_MIN) * input;
  if (input < WALK_INPUT_MAX) return WALK_MIN + (WALK_MAX - WALK_MIN) * (input / WALK_INPUT_MAX);
  return RUN_MIN + (SPRINT_MAX - RUN_MIN) * ((input - WALK_INPUT_MAX) / (1 - WALK_INPUT_MAX));
}

type GroundVelocity = { x: number; z: number };

export function stepFootVelocity(current: GroundVelocity, target: GroundVelocity, dt: number): GroundVelocity {
  const alpha = 1 - Math.exp(-10 * dt);
  return {
    x: current.x + (target.x - current.x) * alpha,
    z: current.z + (target.z - current.z) * alpha,
  };
}

export function courierClip(
  state: { riding: boolean; speed: number; carrying: boolean },
  set: CharacterSet = DEFAULT_CHARACTER_SET,
): {
  clip: Clip;
  timeScale: number;
} {
  if (state.riding) return { clip: "drive", timeScale: 1 };
  if (state.speed <= 0.3) return { clip: state.carrying ? "carry" : "idle", timeScale: 1 };
  const clip = state.carrying ? "carryWalk" : state.speed >= SPRINT_FROM ? "run" : "walk";
  return { clip, timeScale: state.speed / SET_GROUND_SPEED[set][clip] };
}
