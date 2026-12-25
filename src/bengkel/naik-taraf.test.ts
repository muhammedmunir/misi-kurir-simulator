import type { Vehicle } from "@/types/game";
import { modelOf } from "@/vehicles/catalog";
import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { newGameVehicles } from "@/vehicles/garage";
import { applyScooterUpgrade, upgradeLevel } from "@/vehicles/scooter-economy";
import { inboundBatchFor } from "@/warehouse/warehouse-logic";
import { describe, expect, it } from "vitest";
import {
  JENIS_NAIK,
  PERLU_SERVIS,
  faktorServis,
  hauskan,
  kosServis,
  modelBermuatan,
  naikTaraf,
  tahapKini,
  tahapNaik,
} from "./naik-taraf";

const milik = (id: string): Vehicle => {
  const v = newGameVehicles().vehicles.find((x) => x.id === id);
  if (!v) throw new Error(id);
  return { ...v, owned: true };
};

describe("naik taraf semua kenderaan", () => {
  it.each(VEHICLE_CATALOG.map((m) => [m.id, m] as const))(
    "%s: tiga tahap, setiap satu lebih baik dan lebih mahal",
    (id, m) => {
      for (const jenis of JENIS_NAIK) {
        const tahap = tahapNaik(m, jenis);
        expect(tahap).toHaveLength(jenis === "bateri" && m.energy === "manusia" ? 0 : 3);
        let v = milik(id);
        let harga = 0;
        for (let i = 0; i < tahap.length; i++) {
          expect(tahapKini(v, jenis)).toBe(i);
          const n = naikTaraf(v, jenis);
          if (!n.ok) throw new Error(n.reason);
          expect(n.price).toBeGreaterThan(harga);
          for (const k of Object.keys(tahap[i].specs) as (keyof Vehicle["specs"])[])
            expect(n.vehicle.specs[k]).toBeGreaterThan(v.specs[k]);
          harga = n.price;
          v = n.vehicle;
        }
        expect(naikTaraf(v, jenis)).toMatchObject({ ok: false });
      }
    },
  );

  it("jenis lain tidak berubah, dan kenderaan yang belum dimiliki ditolak", () => {
    const n = naikTaraf(milik("sedan-16"), "pecutan");
    if (!n.ok) throw new Error(n.reason);
    expect(tahapKini(n.vehicle, "kapasiti")).toBe(0);
    expect(tahapKini(n.vehicle, "bateri")).toBe(0);
    expect(naikTaraf({ ...milik("sedan-16"), owned: false }, "pecutan").ok).toBe(false);
  });

  it("naik taraf E-Skuter yang sudah dibeli dikenali pada tahap yang sama", () => {
    const lama = applyScooterUpgrade(milik("gen-2-matic"), "kapasiti");
    if (!lama.ok) throw new Error(lama.reason);
    expect(tahapKini(lama.vehicle, "kapasiti")).toBe(upgradeLevel(lama.vehicle, "kapasiti"));
    expect(tahapKini(lama.vehicle, "kapasiti")).toBe(1);
  });

  it("kereta yang dibesarkan muatannya mendapat lebih banyak parsel dari gudang", () => {
    const v = milik("hatchback-13");
    const n = naikTaraf(v, "kapasiti");
    if (!n.ok) throw new Error(n.reason);
    expect(inboundBatchFor(modelBermuatan(v))).toBe(8);
    expect(inboundBatchFor(modelBermuatan(n.vehicle))).toBeGreaterThan(8);
  });
});

describe("servis", () => {
  it("haus ikut jarak, prestasi hanya turun di bawah paras servis dan tidak pernah berhenti", () => {
    expect(hauskan(100, 0)).toBe(100);
    expect(hauskan(100, 4000)).toBeCloseTo(90);
    expect(hauskan(1, 1e6)).toBe(0);
    expect(faktorServis(PERLU_SERVIS)).toBe(1);
    expect(faktorServis(0)).toBeCloseTo(0.7);
  });
  it("kos ikut keausan; kenderaan sempurna percuma", () => {
    const v = milik("basikal");
    expect(kosServis(v)).toBe(0);
    expect(kosServis({ ...v, condition: 50 })).toBe(8);
    expect(kosServis({ ...milik("lori-kargo"), condition: 50 })).toBe((modelOf("lori-kargo")?.price ?? 0) * 0.02);
  });
});
