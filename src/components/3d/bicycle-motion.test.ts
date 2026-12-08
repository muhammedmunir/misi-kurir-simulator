import { expect, it } from "vitest";
import { BICYCLE_RADIUS, advanceBicycle, bicyclePedal, bicycleSetFor } from "./bicycle-motion";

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

it("set Mini: skala seragam, roda lebih kecil, pelana/crank/pemegang ikut skala", () => {
  const mini = bicycleSetFor(true);
  const full = bicycleSetFor(false);
  expect(mini.scale).toBeLessThan(1);
  expect(mini.scale).toBeGreaterThan(0);
  // Semua titik geometri dikali skala yang sama: roda bulat, bukan lonjong.
  expect(mini.radius).toBeCloseTo(full.radius * mini.scale, 6);
  expect(mini.seat.y).toBeCloseTo(full.seat.y * mini.scale, 6);
  expect(mini.crank.y).toBeCloseTo(full.crank.y * mini.scale, 6);
  expect(mini.grip.y).toBeCloseTo(full.grip.y * mini.scale, 6);
  expect(mini.front).toBeCloseTo(full.front * mini.scale, 6);
  expect(mini.rear).toBeCloseTo(full.rear * mini.scale, 6);
  // Set biasa (Quaternius/Kenney) tidak berubah.
  expect(full.scale).toBe(1);
  expect(bicycleSetFor(false)).toBe(full);
});

it("pedal Mini kekal bertentangan dan mengecut ikut skala", () => {
  const mini = bicycleSetFor(true);
  const left = bicyclePedal(1, 0, mini);
  const right = bicyclePedal(-1, 0, mini);
  expect(left.x).toBe(-right.x);
  expect(left.y).toBeCloseTo(right.y);
  expect(left.z - right.z).toBeCloseTo(0.32 * mini.scale, 6);
  // Set biasa kekal seperti dahulu.
  expect(bicyclePedal(1, 0).z - bicyclePedal(1, Math.PI / 2).z).toBeCloseTo(0.16, 6);
});
