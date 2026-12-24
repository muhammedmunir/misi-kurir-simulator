import { expect, it } from "vitest";
import { stepMotor } from "./motor-physics";

const moving = { speed: 14, heading: 0, steer: 1, lean: 0 };

it("mengurangkan kadar belok kepada 85% pada kelajuan yang sama", () => {
  const input = { throttle: 0, steer: 1, handBrake: false };
  const dry = stepMotor(moving, input, 0.1);
  const wet = stepMotor(moving, input, 0.1, true);
  expect(wet.speed).toBe(dry.speed);
  expect(wet.heading).toBeCloseTo(dry.heading * 0.85);
});

it.each([
  { throttle: -1, steer: 0, handBrake: false },
  { throttle: 0, steer: 0, handBrake: true },
])("mengurangkan nyahpecutan brek kepada 80% semasa hujan (%j)", (input) => {
  const dry = stepMotor(moving, input, 0.1);
  const wet = stepMotor(moving, input, 0.1, true);
  expect(moving.speed - wet.speed).toBeCloseTo((moving.speed - dry.speed) * 0.8);
});

it("tangki kosong memperlahankan kenderaan beransur-ansur sehingga laju tolak", () => {
  const input = { throttle: 1, steer: 0, handBrake: false };
  const kosong = { speedFactor: 1.6 / 25 };
  let s = { speed: 24, heading: 0, steer: 0, lean: 0 };
  s = stepMotor(s, input, 0.05, false, kosong);
  expect(s.speed).toBeGreaterThan(23);
  expect(s.speed).toBeLessThan(24);
  for (let i = 0; i < 20 * 5; i++) s = stepMotor(s, input, 0.05, false, kosong);
  expect(s.speed).toBeCloseTo(1.6);
  // Brek tetap lebih kuat daripada susutan itu.
  expect(stepMotor({ ...s, speed: 24 }, { ...input, throttle: -1 }, 0.05, false, kosong).speed).toBeCloseTo(22.9);
});
