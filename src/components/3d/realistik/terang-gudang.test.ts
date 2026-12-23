import { expect, it } from "vitest";
import { dalamGudang } from "./terang-gudang";

it("lampu gudang menerangi orang di dalam sahaja, dan pudar di ambang pintu", () => {
  expect(dalamGudang(20, 20)).toBe(1);
  expect(dalamGudang(29.9, 13.1)).toBe(1);
  expect(dalamGudang(20, 12.2)).toBeGreaterThan(0);
  expect(dalamGudang(20, 12.2)).toBeLessThan(1);
  expect(dalamGudang(20, 9)).toBe(0);
});
