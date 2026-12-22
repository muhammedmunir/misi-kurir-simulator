import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { describe, expect, it } from "vitest";
import { PUSAT_BLOK } from "./jalan";
import { TEPI_BANDAR, Y, bacaPeta, buatPetaTanah, pokokTepiJalan, tinggiBentuk, tinggiPermukaan } from "./peta-tanah";

const peta = buatPetaTanah();

describe("tanah realistik", () => {
  it("tiada rumput di jalan atau kaki lima", () => {
    for (let v = -160; v <= 160; v += 40)
      for (let s = -160; s <= 160; s += 1.7)
        for (const sisi of [-5.6, -4, 0, 4, 5.6]) {
          expect(bacaPeta(peta, v + sisi, s, 2), `${v + sisi}, ${s}`).toBeLessThan(0.12);
        }
  });

  it("jalan rendah, kaki lima tinggi dan lot hampir rata", () => {
    expect(tinggiPermukaan(0, 20)).toBe(Y.aspal);
    expect(tinggiPermukaan(-5.4, 20)).toBeCloseTo(Y.kakiLima, 3);
    expect(tinggiPermukaan(-20, -20)).toBeCloseTo(Y.lot, 3);
  });

  it("laluan gudang rendah supaya kenderaan masuk tanpa melompat", () => {
    expect(tinggiPermukaan(20, 5.4)).toBeLessThan(0.05);
  });

  it("rupa bumi bersambung rata dengan tepi bandar", () => {
    for (let v = -150; v <= 150; v += 7) {
      expect(Math.abs(tinggiBentuk(-TEPI_BANDAR - 0.5, v))).toBeLessThan(0.05);
      expect(Math.abs(tinggiBentuk(v, TEPI_BANDAR + 0.5))).toBeLessThan(0.05);
    }
  });

  it("pokok tepi jalan tidak menutup laluan ke pintu penghantaran", () => {
    const pintu = DELIVERY_ZONES.map((z) => z.position);
    const pokok = pokokTepiJalan(peta, PUSAT_BLOK, pintu);
    expect(pokok.length).toBeGreaterThan(80);
    for (const p of pokok) {
      expect(bacaPeta(peta, p.x, p.z, 0), `${p.x}, ${p.z}`).toBeLessThan(0.31);
      for (const d of pintu) expect(Math.hypot(d.x - p.x, d.z - p.z)).toBeGreaterThan(3.5);
    }
  });
});
