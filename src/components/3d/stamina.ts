export type Stamina = { value: number; exhausted: boolean };

export const fullStamina: Stamina = { value: 100, exhausted: false };

export function canSprint(state: Stamina, requested: boolean, carrying: boolean): boolean {
  return requested && !carrying && !state.exhausted;
}

/** `tahan`: selepas makan di gerai, tenaga lari menyusut 40% lebih perlahan. */
export function stepStamina(state: Stamina, mode: "run" | "rest" | "frozen", dt: number, tahan = false): Stamina {
  if (mode === "frozen" || dt <= 0) return state;
  const value = Math.min(100, Math.max(0, state.value + (mode === "run" ? (tahan ? -12 : -20) : 15) * dt));
  const exhausted = value === 0 || (state.exhausted && value < 30);
  return value === state.value && exhausted === state.exhausted ? state : { value, exhausted };
}
