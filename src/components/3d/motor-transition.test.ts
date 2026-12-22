import { describe, expect, it } from "vitest";
import { MOTOR_TRANSITION_S, boarding } from "./motor-transition";
describe.each([30, 60])("peralihan %i Hz", (hz) => {
  it.each(["mounting", "dismounting"] as const)("pintu dan pemindahan berat %s", (kind) => {
    for (const car of [false, true]) {
      const duration = car ? MOTOR_TRANSITION_S.cabin : MOTOR_TRANSITION_S.mount;
      let prev = kind === "mounting" ? 0 : 1;
      for (let i = 0; i <= hz * duration; i++) {
        const elapsed = i / hz;
        const { angle, push, lead, trail } = boarding({ kind, elapsed, duration }, car);
        const u = elapsed / duration;
        if (u <= (kind === "mounting" ? 0.16 : 0.12)) expect(angle).toBe(0);
        if (car && push > 0.05 && push < 0.95) expect(angle).toBeCloseTo(1.55);
        if (!car && lead > 0 && lead < 1) expect(trail).toBe(0);
        expect((push - prev) * (kind === "mounting" ? 1 : -1)).toBeGreaterThanOrEqual(-1e-8);
        prev = push;
      }
      expect(prev).toBe(kind === "mounting" ? 1 : 0);
    }
  });
});
