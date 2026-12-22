export const MOTOR_TRANSITION_S = { mount: 1.8, dismount: 1.8, cabin: 2.2 } as const;

export function motorTransitionProgress(elapsed: number, duration: number): number {
  const t = Math.max(0, Math.min(1, elapsed / duration));
  return t * t * (3 - 2 * t);
}

// Jam berasingan untuk tolakan, langkah, genggaman dan pintu. Masa turun bergerak ke hadapan.
export function boarding(
  t: { kind: "mounting" | "dismounting"; elapsed: number; approachTime?: number; duration?: number },
  car: boolean,
) {
  const up = t.kind === "mounting";
  const u =
    (t.elapsed - (t.approachTime ?? 0)) / (t.duration ?? (car ? MOTOR_TRANSITION_S.cabin : MOTOR_TRANSITION_S.mount));
  const phase = (a: number, b: number) => motorTransitionProgress(u - a, b - a);
  const push = car
    ? up
      ? phase(0.32, 0.755)
      : 1 - phase(0.245, 0.68)
    : up
      ? phase(0.33, 0.92)
      : 1 - phase(0.09, 0.68);
  const advance = car ? 0.185 * Math.sin(Math.PI * push) : 0.04 * Math.sin(Math.PI * push);
  const open = up ? phase(0.16, 0.34) - phase(0.77, 0.93) : phase(0.12, 0.29) - phase(0.7, 0.86);
  const lead = car ? (up ? phase(0.3, 0.62) : 1 - phase(0.46, 0.79)) : up ? phase(0.21, 0.75) : 1 - phase(0.24, 0.81);
  const trail = car ? (up ? phase(0.432, 0.79) : 1 - phase(0.21, 0.568)) : up ? phase(0.755, 1) : 1 - phase(0, 0.23);
  const grip = up ? phase(0, 0.21) : 1 - phase(0.76, 1);
  return { up, phase, push, advance, angle: 1.55 * open, lead, trail, grip };
}
