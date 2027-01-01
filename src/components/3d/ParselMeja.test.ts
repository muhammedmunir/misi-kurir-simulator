import { copSlip, mulaSlip, useSlip } from "@/delivery/slip-pulangan";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { timbunanMeja } from "./ParselMeja";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("setiap nasib mendapat timbunan dan copnya sendiri, paling banyak tiga kotak setiap satu", () => {
  const t = (esok: number, pulang: number, diMeja = esok + pulang) => timbunanMeja({ esok, pulang, diMeja });
  expect(t(1, 0)).toEqual([{ bil: 1, jenis: "esok" }]);
  expect(t(0, 5)).toEqual([
    { bil: 3, jenis: "pulang" },
    { bil: 2, jenis: "pulang" },
  ]);
  expect(t(4, 1)).toEqual([
    { bil: 3, jenis: "esok" },
    { bil: 1, jenis: "pulang" },
  ]);
  expect(t(2, 1, 0)).toEqual([]);
});

it("slip dicop sekali sahaja apabila parsel diletak, dan tetap dicop jika gerakan terganggu", () => {
  const bip = vi.fn();
  const slip = { esok: 1, pulang: 0, diMeja: 1 };
  mulaSlip(slip, true, bip);
  vi.advanceTimersByTime(900);
  copSlip();
  copSlip();
  vi.advanceTimersByTime(1600);
  expect(useSlip.getState()).toMatchObject({ slip, tertulis: true });
  vi.advanceTimersByTime(200);
  expect(useSlip.getState()).toMatchObject({ slip: null, tertulis: false });
  expect(bip).toHaveBeenCalledTimes(1);

  mulaSlip(slip, true, bip);
  vi.advanceTimersByTime(4400);
  expect(useSlip.getState().slip).toBeNull();
  expect(bip).toHaveBeenCalledTimes(2);
});
