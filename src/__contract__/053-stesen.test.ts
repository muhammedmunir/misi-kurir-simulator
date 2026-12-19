/**
 * Pelan 053 — isi minyak RM10, RM20 atau penuh. Ditulis oleh perancang. Pelaksana TIDAK boleh menyunting fail ini.
 *
 * API yang dituntut:
 * - `src/vehicles/energy.ts`: `fuelQuote(model, fuel, capacity, money, choice)` dengan `choice: 10 | 20 | "penuh"`
 *   → `{ cost: number; litres: number; allowed: boolean }`.
 *   10/20: dibenarkan hanya jika baki ≥ jumlah dan kos penuh > jumlah itu.
 *   "penuh": kos = kos penuh, atau semua baki (sen penuh) jika wang tidak cukup; tidak dibenarkan jika tangki penuh atau tiada wang.
 * - `refillActive(partial?: boolean, maxSpend?: number)`: `maxSpend` mengehadkan belanja; tanpanya tingkah laku lama kekal.
 *
 * Ujian dilangkau sehingga `fuelQuote` wujud, supaya komit 054a tidak tersekat. Selepas Langkah A semuanya mesti berjalan.
 */
import { useGameStateStore } from "@/store/gamestate";
import { PETROL_PRICE_PER_L, modelOf } from "@/vehicles/catalog";
import * as energy from "@/vehicles/energy";
import { describe, expect, it } from "vitest";

type Quote = (
  model: NonNullable<ReturnType<typeof modelOf>>,
  fuel: number,
  capacity: number,
  money: number,
  choice: 10 | 20 | "penuh",
) => { cost: number; litres: number; allowed: boolean };
const fuelQuote = (energy as unknown as { fuelQuote?: Quote }).fuelQuote;
const CAR = "hatchback-13";
const car = modelOf(CAR);
if (!car) throw new Error(`Model ${CAR} tiada`);

describe.skipIf(!fuelQuote)("053 sebut harga", () => {
  const quote = (fuel: number, money: number, choice: 10 | 20 | "penuh") =>
    (fuelQuote as Quote)(car, fuel, car.capacity, money, choice);
  const fullCost = energy.refillCost(car, 0, car.capacity);

  it("RM10 dan RM20 membeli liter yang tepat", () => {
    expect(fullCost).toBeGreaterThan(20);
    for (const amount of [10, 20] as const) {
      const q = quote(0, 500, amount);
      expect(q).toMatchObject({ cost: amount, allowed: true });
      expect(q.litres).toBeCloseTo(amount / PETROL_PRICE_PER_L, 6);
    }
  });

  it("RM10 dan RM20 tidak dibenarkan jika wang kurang atau tangki hampir penuh", () => {
    expect(quote(0, 9.99, 10).allowed).toBe(false);
    expect(quote(0, 10, 10).allowed).toBe(true);
    expect(quote(car.capacity - 1, 500, 10).allowed).toBe(false);
  });

  it("penuh: kos penuh, separa ikut baki, atau tidak dibenarkan", () => {
    expect(quote(0, 500, "penuh")).toMatchObject({ cost: fullCost, allowed: true });
    expect(quote(0, 500, "penuh").litres).toBeCloseTo(car.capacity, 1);
    expect(quote(0, 5.119, "penuh")).toMatchObject({ cost: 5.11, allowed: true });
    expect(quote(car.capacity, 500, "penuh").allowed).toBe(false);
    expect(quote(0, 0, "penuh").allowed).toBe(false);
  });

  it("stor: refillActive(true, 10) menolak RM10 sahaja; had lebih besar daripada kos mengisi penuh", () => {
    const game = useGameStateStore.getState();
    game.createNewGame("Stesen");
    const set = (fuel: number, money: number) => {
      useGameStateStore.setState(({ vehicles }) => ({
        vehicles: vehicles.map((v) => (v.id === CAR ? { ...v, owned: true, fuel } : v)),
        activeVehicleId: CAR,
      }));
      game.updatePlayer(() => ({ money }));
    };
    const tank = () => useGameStateStore.getState().vehicles.find((v) => v.id === CAR)?.fuel;
    const money = () => useGameStateStore.getState().player?.money;
    const refill = game.refillActive as (partial?: boolean, maxSpend?: number) => boolean;
    set(0, 100);
    expect(refill(true, 10)).toBe(true);
    expect(money()).toBeCloseTo(90, 6);
    expect(tank()).toBeCloseTo(10 / PETROL_PRICE_PER_L, 6);
    set(car.capacity - 1, 100);
    expect(refill(true, 20)).toBe(true);
    expect(tank()).toBe(car.capacity);
    expect(money()).toBeCloseTo(100 - energy.refillCost(car, car.capacity - 1, car.capacity), 6);
    for (const bad of [0, -5, Number.NaN]) {
      set(0, 100);
      expect(refill(true, bad)).toBe(false);
      expect(money()).toBe(100);
    }
    game.resetGame();
  });
});
