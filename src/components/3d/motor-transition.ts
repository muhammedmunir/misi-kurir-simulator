export const MOTOR_TRANSITION_S = { mount: 0.9, dismount: 0.9 } as const;

export function motorTransitionProgress(elapsed: number, duration: number): number {
  const t = Math.max(0, Math.min(1, elapsed / duration));
  return t * t * (3 - 2 * t);
}
