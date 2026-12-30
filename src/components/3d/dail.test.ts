import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { describe, expect, it } from "vitest";
import { GEAR, gearDan } from "./dail";

describe("gear dan putaran pada panel meter", () => {
  it("berhenti ialah gear neutral dengan enjin melahu", () => {
    expect(gearDan(0, 100, 5)).toEqual({ gear: 0, putaran: 0.13 });
  });

  it.each(Object.entries(GEAR))("%s: gear naik satu demi satu dan putaran jatuh setiap kali bertukar", (_, n) => {
    let lalu = gearDan(1, 100, n);
    expect(lalu.gear).toBe(1);
    for (let v = 1.5; v <= 100; v += 0.5) {
      const kini = gearDan(v, 100, n);
      expect(kini.gear - lalu.gear).toBeGreaterThanOrEqual(0);
      expect(kini.gear - lalu.gear).toBeLessThanOrEqual(1);
      if (kini.gear === lalu.gear) expect(kini.putaran).toBeGreaterThanOrEqual(lalu.putaran);
      else expect(kini.putaran).toBeLessThan(lalu.putaran);
      lalu = kini;
    }
    expect(lalu.gear).toBe(n);
  });

  it("kekal sah melebihi laju tertinggi dan bagi model tanpa laju", () => {
    for (const { topSpeed } of VEHICLE_CATALOG)
      for (const laju of [0, 1, 40, 500]) {
        const { gear, putaran } = gearDan(laju, topSpeed * 3.6, 6);
        expect(gear).toBeLessThanOrEqual(6);
        expect(putaran).toBeGreaterThan(0);
        expect(putaran).toBeLessThan(1);
      }
  });
});
