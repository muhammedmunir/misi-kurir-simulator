import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { INDUSTRIAL_ACCESS_Z } from "@/world/industrial";
import { describe, expect, it } from "vitest";
import { ARAS, arasAsas } from "./aras-asas";

const { aspal, kakiLima } = ARAS;

describe("arasAsas", () => {
  it("aspal di jalan dan simpang, kaki lima di tepi dan bucu", () => {
    for (const [x, z] of [
      [0, 0],
      [3.9, 20],
      [-83, 62],
      [164, 20],
      [5.4, 3],
    ] as const)
      expect(arasAsas(x, z)).toBe(aspal);
    for (const [x, z] of [
      [5.4, 10],
      [10, -5.4],
      [125.4, -70],
      [165.4, 20],
      [5.4, 5.4],
    ] as const)
      expect(arasAsas(x, z)).toBeCloseTo(kakiLima, 9);
  });

  it("rumput rata, dan bebendul dinaiki tanpa lompatan", () => {
    expect(arasAsas(20, -20)).toBe(0);
    expect(arasAsas(-28, 47)).toBe(0);
    let lama = arasAsas(4, 10);
    for (let x = 4.01; x < 6.5; x += 0.01) {
      const kini = arasAsas(x, 10);
      expect(Math.abs(kini - lama)).toBeLessThan(0.012);
      expect(kini).toBeLessThanOrEqual(kakiLima);
      lama = kini;
    }
  });

  it("lantai gudang, pelataran dan jalan kilang", () => {
    const { center, depth } = WAREHOUSE;
    expect(arasAsas(center.x, center.z)).toBe(ARAS.gudang);
    expect(arasAsas(center.x, center.z - depth / 2 - 3)).toBe(ARAS.pelataran);
    expect(arasAsas(200, INDUSTRIAL_ACCESS_Z[0])).toBe(aspal);
    expect(arasAsas(200, 0)).toBe(0);
    for (const { position: p } of [...FUEL_STATIONS, ...CHARGE_STATIONS]) expect(arasAsas(p.x, p.z)).toBe(ARAS.stesen);
  });
});
