import type { Clock } from "three";

/** Tempoh bingkai tidak pernah negatif, walaupun jam sistem atau jam ujian diundurkan. */
export function jamMaju(clock: Clock): void {
  const asal = clock.getDelta.bind(clock);
  clock.getDelta = () => Math.max(0, asal());
}
