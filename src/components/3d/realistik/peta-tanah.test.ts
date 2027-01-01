import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { INDUSTRIAL_ACCESS_Z } from "@/world/industrial";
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

  it("tiada rumput di jalan kilang dan jalan penghubungnya", () => {
    const semak = (x: number, z: number) => expect(bacaPeta(peta, x, z, 2), `${x}, ${z}`).toBeLessThan(0.12);
    for (const sisi of [-6, -3, 0, 3, 6]) {
      for (const z of INDUSTRIAL_ACCESS_Z) for (let x = 178; x < 290; x += 1.7) semak(x, z + sisi);
      for (let z = -120; z <= -40; z += 1.7) semak(240 + sisi, z);
    }
    expect(bacaPeta(peta, 240, -20, 2)).toBeGreaterThan(0.2);
  });

  it("jalan rendah, kaki lima tinggi dan lot hampir rata", () => {
    expect(tinggiPermukaan(0, 20)).toBe(Y.aspal);
    expect(tinggiPermukaan(-5.4, 20)).toBeCloseTo(Y.kakiLima, 3);
    expect(tinggiPermukaan(-20, -20)).toBeCloseTo(Y.lot, 3);
  });

  it("kaki dan tayar berdiri di atas lantai simen setiap stesen", () => {
    for (const { position } of [...FUEL_STATIONS, ...CHARGE_STATIONS])
      for (const [dx, dz] of [
        [0, 0],
        [3.5, 0],
        [0, -3],
      ])
        expect(tinggiPermukaan(position.x + dx, position.z + dz)).toBeCloseTo(0.08, 3);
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
