import { expect, it } from "vitest";
import { BICYCLE_RADIUS, advanceBicycle, bicyclePedal, bicycleSetFor } from "./bicycle-motion";

it("menggolek roda mengikut jarak dan engkol pada nisbah gear tetap", () => {
  expect(advanceBicycle(0, 0, BICYCLE_RADIUS * 4)).toEqual({ wheel: 4, crank: 2 });
  expect(advanceBicycle(4, 2, 0)).toEqual({ wheel: 4, crank: 2 });
});

it("engkol Mini berputar sekali bagi setiap tiga pusingan roda", () => {
  const mini = bicycleSetFor(true);
  const metres = mini.radius * 3;
  expect(advanceBicycle(0, 0, metres, mini)).toEqual({ wheel: 3, crank: 1 });
  expect(advanceBicycle(3, 1, -metres, mini)).toEqual({ wheel: 0, crank: 0 });
});

it("meletakkan pedal bertentangan pada bulatan engkol", () => {
  const left = bicyclePedal(1, 0);
  const right = bicyclePedal(-1, 0);
  const quarterTurn = bicyclePedal(1, Math.PI / 2);
  expect(left.x).toBe(-right.x);
  expect(left.y).toBeCloseTo(right.y);
  expect(left.z - right.z).toBeCloseTo(0.32);
  expect(left.z - quarterTurn.z).toBeCloseTo(0.16);
  expect(left.y - quarterTurn.y).toBeCloseTo(0.16);
});

it("set Mini: geometri sendiri (041d) — roda lebih besar, pelana/engkol/pemegang lebih rendah", () => {
  const mini = bicycleSetFor(true);
  const full = bicycleSetFor(false);
  // Roda lebih besar daripada skala seragam lama (0.33 × 0.55 = 0.1815) tetapi
  // kekal lebih kecil daripada basikal penuh, dan cukup besar untuk kontrak 041d.
  expect(mini.radius).toBeGreaterThan(full.radius * 0.55);
  expect(mini.radius).toBeLessThan(full.radius);
  // Engkol lebih rendah daripada titik penuh × 0.55. Pelana 0.31 m: paras duduk
  // Mini ialah seat.y + 0.065 = 0.375 m, supaya bulatan engkol muat dalam
  // jangkauan IK kaki Mini (0.318 m, tools/measure-mini-leg-reach.mjs) pada
  // SEMUA sudut engkol — paras lama 0.52 gagal e2e pedalGap (0.21 m).
  // Pemegang 0.68 m = paras tangan selesa untuk penunggang 1.45 m (jangkauan
  // lengan 0.497 m), lebih rendah daripada 1.02 × 0.55 yang dulu.
  expect(mini.crank.y).toBeLessThan(full.crank.y * 0.55);
  expect(mini.seat.y).toBeCloseTo(0.31, 6);
  expect(mini.grip.y).toBeGreaterThan(0.55);
  expect(mini.grip.y).toBeLessThan(0.8);
  expect(mini.grip.y).toBeLessThan(full.grip.y);
  // Engkol terus di bawah pelana (z sama) supaya pedal atas menghampiri kaki
  // yang duduk di belakang; jarak mendatar pelana→engkol lebih dekat daripada
  // basikal penuh supaya kayuhan tidak menjadi gaya "mainan".
  expect(mini.seat.z).toBeCloseTo(-0.16, 6);
  expect(mini.crank.z).toBeCloseTo(mini.seat.z, 6);
  expect(Math.abs(mini.seat.z - mini.crank.z)).toBeLessThan(Math.abs(full.seat.z - full.crank.z));
  expect(mini.grip.z).toBeLessThan(full.grip.z);
  // Lengan engkol lebih pendek daripada skala lama (0.16 × 0.55 = 0.088).
  expect(mini.crankArm).toBeLessThan(0.088);
  // Set biasa (Quaternius/Kenney) tidak berubah.
  expect(full.scale).toBe(1);
  expect(bicycleSetFor(false)).toBe(full);
});

it("pedal Mini kekal bertentangan pada bulatan engkol setnya sendiri", () => {
  const mini = bicycleSetFor(true);
  const left = bicyclePedal(1, 0, mini);
  const right = bicyclePedal(-1, 0, mini);
  const quarterTurn = bicyclePedal(1, Math.PI / 2, mini);
  expect(left.x).toBe(-right.x);
  expect(left.y).toBeCloseTo(right.y);
  expect(left.z - right.z).toBeCloseTo(2 * mini.crankArm, 6);
  expect(left.y - quarterTurn.y).toBeCloseTo(mini.crankArm, 6);
  // Set biasa kekal seperti dahulu.
  expect(bicyclePedal(1, 0).z - bicyclePedal(1, Math.PI / 2).z).toBeCloseTo(0.16, 6);
});
