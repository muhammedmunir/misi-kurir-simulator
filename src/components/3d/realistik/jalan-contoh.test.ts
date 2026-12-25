import { expect, it } from "vitest";
import { DAUN_RUAS, RUAS, daunRuas, posterBandar, ruasDekat, sampahBandar } from "./hias-jalan";
import { TALI, letakDaun, padaTali } from "./jalan-contoh";
import { TEPI_ASPAL, tinggiPermukaan } from "./peta-tanah";

it("bunting tidak menyentuh lori di atas aspal", () => {
  for (const tali of TALI)
    for (let i = 0; i <= 60; i++) {
      const [x, y, z] = padaTali(tali, i / 60);
      const jauh = (v: number) => Math.abs(v - Math.round(v / 40) * 40);
      if (jauh(x) < TEPI_ASPAL || jauh(z) < TEPI_ASPAL) expect(y - 0.34).toBeGreaterThan(3.6);
    }
});

it("daun kering duduk pada permukaan, di tepi jalan dan bukan di tengah lorong", () => {
  for (const d of letakDaun()) {
    expect(d.y - tinggiPermukaan(d.x, d.z)).toBeCloseTo(0.012);
    expect(Math.abs(d.z)).toBeGreaterThan(3.8);
  }
});

it("setiap jalan bandar dihias di tepinya sahaja, sama pada setiap kunjungan", () => {
  expect(RUAS).toHaveLength(143);
  const lintang = (x: number, z: number, r: (typeof RUAS)[number]) => Math.abs((r.paksi === "x" ? z : x) - r.garis);
  for (const r of RUAS) {
    const daun = daunRuas(r);
    expect(daun.length).toBeLessThanOrEqual(DAUN_RUAS);
    for (const d of daun) {
      expect(lintang(d.x, d.z, r)).toBeGreaterThan(3.8);
      expect(lintang(d.x, d.z, r)).toBeLessThan(TEPI_ASPAL + 1.4);
    }
  }
  expect(daunRuas(RUAS[7])).toEqual(daunRuas(RUAS[7]));
  expect(sampahBandar().length).toBeGreaterThan(80);
  expect(posterBandar().length).toBeGreaterThan(30);
});

it("jalan tempat pemain berada sentiasa antara ruas yang dilukis", () => {
  for (const r of RUAS) {
    const p = r.paksi === "x" ? { x: r.tengah + 12, z: r.garis + 3 } : { x: r.garis - 3, z: r.tengah - 12 };
    expect(ruasDekat(p, 9)).toContain(r);
  }
});
