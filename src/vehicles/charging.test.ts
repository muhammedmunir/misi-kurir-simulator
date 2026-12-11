import { expect, it } from "vitest";
import { CHARGE_RATE, chargeSeconds, chargeTick, swapCost } from "./charging";

it("cas separa mengenakan bayaran setakat baki tanpa membundarkan setiap bingkai", () => {
  const { fuel, cost } = chargeTick({ fuel: 1, capacity: 5, money: 0.003, rate: CHARGE_RATE.stesen, dt: 1 });
  expect(fuel).toBeCloseTo(1.003, 8);
  expect(cost).toBe(0.003);
});

it("gudang mengambil dua kali masa stesen; tukar berharga dua kali cas", () => {
  expect(chargeSeconds(2, 5, CHARGE_RATE.gudang)).toBe(2 * chargeSeconds(2, 5, CHARGE_RATE.stesen));
  expect(swapCost(2, 5)).toBe(6);
});
