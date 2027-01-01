import { useGameStateStore } from "@/store/gamestate";
import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { describe, expect, it } from "vitest";
import { kosServis } from "./naik-taraf";
import {
  KEADAAN_TUMPANG,
  ROSAK,
  amaranBaharu,
  bolehDorong,
  bolehTumpang,
  hantarPetrol,
  kosTunda,
  resitServis,
  tahapKeadaan,
} from "./rosak";

const asas = useGameStateStore.getState().vehicles[0];
const semua = VEHICLE_CATALOG.map((m) => ({
  model: m,
  v: { ...asas, id: m.id, owned: true, fuel: 0, specs: { ...asas.specs, fuelCapacity: m.capacity } },
}));

describe("kenderaan rosak", () => {
  it("tidak rosak sebelum tiga serahan berjaya", () => {
    expect(tahapKeadaan(0, 2)).toBe("teruk");
    expect(tahapKeadaan(ROSAK, 3)).toBe("rosak");
    expect([6, 15, 16, 30, 31].map((k) => tahapKeadaan(k, 9))).toEqual(["teruk", "teruk", "amaran", "amaran", "baik"]);
  });

  it("setiap amaran muncul sekali semasa keadaan menurun", () => {
    const muncul: number[] = [];
    for (let k = 100; k > 0; k -= 0.7) {
      const a = amaranBaharu(k, k - 0.7);
      if (a) muncul.push(a);
    }
    expect(muncul).toEqual([30, 15]);
    expect(amaranBaharu(40, 4)).toBe(15);
    expect(amaranBaharu(20, 100)).toBeNull();
  });

  it("resit setiap kenderaan berjumlah tepat dengan harga servis, tanpa baris negatif", () => {
    for (const { v } of semua)
      for (let condition = 0; condition <= 100; condition += 1) {
        const resit = resitServis({ ...v, condition });
        const jumlah = resit.reduce((n, r) => n + Math.round(r.harga * 100), 0);
        expect(jumlah, `${v.id} ${condition}`).toBe(Math.round(kosServis({ ...v, condition }) * 100));
        for (const r of resit) expect(r.harga).toBeGreaterThanOrEqual(0);
      }
  });

  it("minyak hitam hanya untuk enjin, rantai basikal hanya untuk basikal", () => {
    for (const { model, v } of semua) {
      const nama = resitServis({ ...v, condition: 0 }).map((r) => r.nama);
      expect(
        nama.some((n) => n.startsWith("Minyak hitam")),
        model.id,
      ).toBe(model.energy === "petrol");
      expect(nama.includes("Rantai dan gear"), model.id).toBe(model.kind === "basikal");
    }
  });

  it("tanpa wang, pemain sentiasa ada jalan keluar", () => {
    for (const { model, v } of semua) {
      expect(kosTunda(model.kind, 0)).toBe(0);
      expect(kosTunda(model.kind, 1000)).toBeGreaterThan(0);
      expect(bolehTumpang({ ...v, condition: 2 }, 0)).toBe(true);
      expect(bolehTumpang({ ...v, condition: KEADAAN_TUMPANG }, 0)).toBe(false);
      expect(bolehTumpang({ ...v, condition: 2 }, 100_000)).toBe(false);
      const petrol = hantarPetrol(v, 0);
      if (model.energy === "petrol") expect(petrol).toEqual({ liter: 0.5, kos: 0 });
      else expect(petrol).toBeNull();
      expect(bolehDorong(model.kind)).toBe(["basikal", "motor"].includes(model.kind));
    }
  });

  it("petrol yang dihantar tidak melebihi ruang tangki", () => {
    const { v } = semua.find((s) => s.model.id === "kapcai-110") ?? semua[0];
    const q = hantarPetrol({ ...v, fuel: v.specs.fuelCapacity - 0.3 }, 1000);
    expect(q?.liter).toBeCloseTo(0.3);
  });
});
