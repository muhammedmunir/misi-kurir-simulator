import type { CharacterSet, Clip } from "./character-style";

// Diukur pada 2026-11-29 dengan tools/measure-courier-ground-speed.mjs (m/s, klip in-place).
export const CLIP_GROUND_SPEED = { walk: 1.469819, run: 4.776801, carryWalk: 1.469819 } as const;

const SET_GROUND_SPEED = {
  asal: CLIP_GROUND_SPEED,
  kenney: { walk: 2.286232, run: 3.293431, carryWalk: 2.286232 },
  quaternius: { walk: 0.86973, run: 0.707833, carryWalk: 0.86973 },
};

const WALK_INPUT_MAX = 0.6;
const WALK_MIN = CLIP_GROUND_SPEED.walk * 0.7;
const WALK_MAX = CLIP_GROUND_SPEED.walk * 1.3;
const RUN_MIN = CLIP_GROUND_SPEED.run * 0.7;
const JOG_MAX = 4.1;
const SPRINT_MAX = 5.5;

/** Ambang animasi di tengah jurang antara laju sasaran berjalan dan berlari. */
export const SPRINT_FROM = (WALK_MAX + RUN_MIN) / 2;

export function footTargetSpeed(magnitude: number, sprint: boolean, carrying: boolean): number {
  const input = Math.min(1, magnitude);
  if (input <= 0) return 0;
  if (carrying) return WALK_MIN + (WALK_MAX - WALK_MIN) * input;
  if (input < WALK_INPUT_MAX) return WALK_MIN + (WALK_MAX - WALK_MIN) * (input / WALK_INPUT_MAX);
  const limit = sprint ? SPRINT_MAX : JOG_MAX;
  return RUN_MIN + (limit - RUN_MIN) * ((input - WALK_INPUT_MAX) / (1 - WALK_INPUT_MAX));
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
  set: CharacterSet = "asal",
): {
  clip: Clip;
  timeScale: number;
} {
  if (state.riding) return { clip: "drive", timeScale: 1 };
  if (state.speed <= 0.3) return { clip: state.carrying ? "carry" : "idle", timeScale: 1 };
  const clip = state.carrying ? "carryWalk" : state.speed >= SPRINT_FROM ? "run" : "walk";
  return { clip, timeScale: state.speed / SET_GROUND_SPEED[set][clip] };
}
