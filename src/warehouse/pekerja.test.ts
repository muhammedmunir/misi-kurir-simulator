import { PETAK_BESAR } from "@/components/3d/player/petak-gudang";
import { describe, expect, it } from "vitest";
import { TEMPAT, bilPekerja, diPetakMuat, gayaPekerja, rancangMuat, tamatMuat } from "./pekerja";
import { WAREHOUSE } from "./warehouse-logic";

const petak = { x: PETAK_BESAR.x, z: PETAK_BESAR.z, heading: PETAK_BESAR.heading };
const muatan = (kotak: number, pukal = 0, palet = 0) => ({ kotak, pukal, palet });

describe("pekerja gudang", () => {
  it("membantu kereta, van dan lori sahaja, mengikut tahap", () => {
    for (const tahap of [0, 1, 2, 3])
      for (const kind of ["basikal", "skuter", "motor"] as never[]) expect(bilPekerja(tahap, kind)).toBe(0);
    expect([0, 1, 2, 3].map((t) => bilPekerja(t, "kereta"))).toEqual([0, 1, 2, 2]);
    expect([0, 1, 2, 3].map((t) => bilPekerja(t, "lori"))).toEqual([0, 0, 0, 2]);
  });

  it("hanya memuat kenderaan di petak bertanda yang selari dengan jalan", () => {
    expect(diPetakMuat(petak)).toBe(true);
    expect(diPetakMuat({ ...petak, heading: Math.PI / 2 })).toBe(true);
    expect(diPetakMuat({ ...petak, heading: 0 })).toBe(false);
    expect(rancangMuat(1, "kereta", { ...petak, x: 30 }, muatan(4))).toBeNull();
    expect(rancangMuat(1, "kereta", petak, muatan(0))).toBeNull();
  });

  it.each([
    ["kereta", 1, muatan(5)],
    ["kereta", 1, muatan(14)],
    ["van", 2, muatan(3, 3)],
    ["lori", 3, muatan(0, 0, 4)],
  ] as const)("%s tahap %i siap dalam 5 hingga 26 s", (kind, tahap, isi) => {
    const r = rancangMuat(tahap, kind, petak, isi);
    if (!r) throw new Error("tiada rancangan");
    expect(r.siap).toBeGreaterThan(5);
    expect(r.siap).toBeLessThan(26);
    expect(
      r.pekerja
        .flat()
        .filter((p) => p.jenis === "kotak")
        .reduce((n, p) => n + p.bil, 0),
    ).toBe(isi.kotak);
  });

  it("dua pekerja lebih cepat daripada seorang", () => {
    const [a, b] = [1, 2].map((t) => rancangMuat(t, "kereta", petak, muatan(10))?.siap ?? 0);
    expect(b).toBeLessThan(a * 0.75);
  });

  it.each([-Math.PI / 2, Math.PI / 2])(
    "bergerak tanpa lompatan, melalui pintu, dan tidak menembusi kenderaan (%f)",
    (heading) => {
      const r = rancangMuat(2, "van", { ...petak, heading }, muatan(12, 1));
      if (!r) throw new Error("tiada rancangan");
      const pintu = WAREHOUSE.center.z - WAREHOUSE.depth / 2;
      for (const i of [0, 1]) {
        let lama = gayaPekerja(r, i, 0);
        for (let t = 0; t < tamatMuat(r) + 1; t += 0.05) {
          const kini = gayaPekerja(r, i, t);
          expect(Math.hypot(kini.x - lama.x, kini.z - lama.z)).toBeLessThan(0.13);
          if (Math.abs(kini.z - pintu) < 0.3) expect(Math.abs(kini.x - WAREHOUSE.center.x)).toBeLessThan(2.6);
          const dalamBadan = Math.abs(kini.x - petak.x) < 2.4 && Math.abs(kini.z - petak.z) < 0.95;
          expect(dalamBadan).toBe(false);
          lama = kini;
        }
        expect(lama).toMatchObject({ ...TEMPAT[i], babak: "tunggu", bawa: null });
      }
    },
  );

  it("semua barang masuk pada saat siap, dan seorang sahaja memberi isyarat", () => {
    const r = rancangMuat(2, "kereta", petak, muatan(9));
    if (!r) throw new Error("tiada rancangan");
    const selepas = [0, 1].map((i) => gayaPekerja(r, i, r.siap + 0.05));
    expect(selepas.every((p) => p.bawa === null)).toBe(true);
    expect(selepas.filter((p) => p.babak === "siap")).toHaveLength(1);
  });
});
