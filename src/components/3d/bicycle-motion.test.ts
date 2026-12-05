import { expect, it } from "vitest";
import { BICYCLE_RADIUS, advanceBicycle, bicyclePedal } from "./bicycle-motion";

it("menggolek roda mengikut jarak dan engkol pada nisbah gear tetap", () => {
  expect(advanceBicycle(0, 0, BICYCLE_RADIUS * 4)).toEqual({ wheel: 4, crank: 2 });
  expect(advanceBicycle(4, 2, 0)).toEqual({ wheel: 4, crank: 2 });
});

it("meletakkan pedal bertentangan pada bulatan engkol", () => {
  const left = bicyclePedal(1, 0);
  const right = bicyclePedal(-1, 0);
  const quarterTurn = bicyclePedal(1, Math.PI / 2);
  expect(left.x).toBe(-right.x);
  expect(left.y).toBeCloseTo(right.y);
  expect(left.z - right.z).toBeCloseTo(0.32);
  expect(left.z - quarterTurn.z).toBeCloseTo(0.16);
  expect(quarterTurn.y - left.y).toBeCloseTo(0.16);
});
