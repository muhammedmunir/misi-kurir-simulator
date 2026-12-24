import { expect, it } from "vitest";
import { TALI, letakDaun, padaTali } from "./jalan-contoh";
import { TEPI_ASPAL, tinggiPermukaan } from "./peta-tanah";

it("bunting tidak menyentuh lori di atas aspal", () => {
  for (const tali of TALI)
    for (let i = 0; i <= 60; i++) {
      const [, y, z] = padaTali(tali, i / 60);
      if (Math.abs(z) < TEPI_ASPAL) expect(y - 0.34).toBeGreaterThan(3.6);
    }
});

it("daun kering duduk pada permukaan, di tepi jalan dan bukan di tengah lorong", () => {
  for (const d of letakDaun()) {
    expect(d.y - tinggiPermukaan(d.x, d.z)).toBeCloseTo(0.012);
    expect(Math.abs(d.z)).toBeGreaterThan(3.8);
  }
});
