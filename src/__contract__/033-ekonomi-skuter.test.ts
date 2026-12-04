/**
 * Pelan 033 — ekonomi skuter: bateri, cas dan bengkel upgrade. Ditulis oleh perancang.
 * C9 TIDAK boleh menyunting fail ini.
 *
 * Data kenderaan (`vehicles`) sudah disimpan sejak simpanan v1 tetapi tidak digunakan dalam permainan.
 * Skuter pemain = kenderaan `matic` pertama yang dimiliki. Spesifikasi asasnya (cargoCapacity 20,
 * cargoWeight 15) sama dengan STARTER_CARGO, jadi tahap 0 tidak mengubah permainan sedia ada.
 * Logik tulen dalam `src/vehicles/scooter-economy.ts`; tiada medan simpanan baharu.
 */
import { STARTER_CARGO } from "@/lib/delivery-system";
import { DEFAULT_VEHICLES } from "@/store/gamestate";
import {
  BATTERY_PER_KM,
  SCOOTER_UPGRADES,
  type ScooterUpgradeKind,
  applyScooterUpgrade,
  batterySpeedFactor,
  cargoLimitsOf,
  chargeCost,
  drainBattery,
  scooterOf,
  upgradeLevel,
} from "@/vehicles/scooter-economy";
import { describe, expect, it } from "vitest";

// Pelan 036 (dikemas kini oleh perancang): permainan baharu bermula dengan basikal, jadi skuter dalam
// DEFAULT_VEHICLES tidak lagi semestinya dimiliki. Ujian menganggap skuter dimiliki secara eksplisit.
const ownedScooter = (vs: typeof DEFAULT_VEHICLES) => vs.map((v) => ({ ...v, owned: v.type === "matic" }));
const base = () => {
  const s = scooterOf(ownedScooter(DEFAULT_VEHICLES));
  if (!s) throw new Error("tiada skuter");
  return s;
};
const KINDS: ScooterUpgradeKind[] = ["kapasiti", "pecutan", "bateri"];

describe("skuter pemain", () => {
  it("= kenderaan matic pertama yang dimiliki (id dijana semula semasa permainan baharu)", () => {
    const vs = ownedScooter(DEFAULT_VEHICLES).map((v, i) => ({ ...v, id: `x${i}` }));
    const s = scooterOf(vs);
    expect(s?.type).toBe("matic");
    expect(s?.owned).toBe(true);
  });

  it("tahap 0: had muatan = STARTER_CARGO (permainan sedia ada tidak berubah)", () => {
    expect(cargoLimitsOf(base())).toEqual(STARTER_CARGO);
  });
});

describe("bengkel upgrade", () => {
  it("setiap jenis ada tepat 3 tahap; harga positif dan meningkat", () => {
    for (const k of KINDS) {
      const levels = SCOOTER_UPGRADES[k];
      expect(levels, k).toHaveLength(3);
      for (let i = 0; i < 3; i++) {
        expect(levels[i].price, k).toBeGreaterThan(0);
        if (i > 0) expect(levels[i].price, k).toBeGreaterThan(levels[i - 1].price);
      }
    }
  });

  it("tahap dikira daripada spesifikasi; 3 kali naik tahap, kali ke-4 ditolak; input tidak diubah", () => {
    for (const k of KINDS) {
      let v = base();
      const original = JSON.stringify(v);
      expect(upgradeLevel(v, k)).toBe(0);
      for (let level = 1; level <= 3; level++) {
        const r = applyScooterUpgrade(v, k);
        if (!r.ok) throw new Error(`${k} tahap ${level} ditolak`);
        expect(r.price).toBe(SCOOTER_UPGRADES[k][level - 1].price);
        expect(upgradeLevel(r.vehicle, k), k).toBe(level);
        v = r.vehicle;
      }
      expect(applyScooterUpgrade(v, k).ok, `${k} melebihi tahap 3`).toBe(false);
      expect(JSON.stringify(base())).toBe(original);
    }
  });

  it("kesan: kapasiti menaikkan had muatan; pecutan menaikkan acceleration; bateri menaikkan fuelCapacity", () => {
    const up = (k: ScooterUpgradeKind) => {
      const r = applyScooterUpgrade(base(), k);
      if (!r.ok) throw new Error(k);
      return r.vehicle;
    };
    const cap = cargoLimitsOf(up("kapasiti"));
    expect(cap.maxVolume).toBeGreaterThan(STARTER_CARGO.maxVolume);
    expect(cap.maxWeight).toBeGreaterThan(STARTER_CARGO.maxWeight);
    expect(up("pecutan").specs.acceleration).toBeGreaterThan(base().specs.acceleration);
    expect(up("bateri").specs.fuelCapacity).toBeGreaterThan(base().specs.fuelCapacity);
    // Upgrade satu jenis tidak mengubah tahap jenis lain.
    expect(upgradeLevel(up("bateri"), "kapasiti")).toBe(0);
  });
});

describe("bateri", () => {
  it("julat bateri penuh skuter asas 10–30 km", () => {
    const range = base().specs.fuelCapacity / BATTERY_PER_KM;
    expect(range).toBeGreaterThanOrEqual(10);
    expect(range).toBeLessThanOrEqual(30);
  });

  it("drainBattery mengikut jarak dan tidak di bawah 0", () => {
    expect(drainBattery(5, 1000)).toBeCloseTo(5 - BATTERY_PER_KM, 6);
    expect(drainBattery(5, 0)).toBe(5);
    expect(drainBattery(0.01, 100_000)).toBe(0);
  });

  it("bateri ≥ 20%: laju penuh; 0%: 30–50% laju (pemain masih boleh pulang); monoton", () => {
    expect(batterySpeedFactor(5, 5)).toBe(1);
    expect(batterySpeedFactor(1, 5)).toBe(1);
    const empty = batterySpeedFactor(0, 5);
    expect(empty).toBeGreaterThanOrEqual(0.3);
    expect(empty).toBeLessThanOrEqual(0.5);
    let prev = empty;
    for (let f = 0.05; f <= 5; f += 0.05) {
      const x = batterySpeedFactor(f, 5);
      expect(x).toBeGreaterThanOrEqual(prev);
      prev = x;
    }
  });

  it("kos cas: 0 bila penuh; cas penuh skuter asas RM3–RM8; meningkat dengan baki kosong", () => {
    expect(chargeCost(5, 5)).toBe(0);
    const full = chargeCost(0, 5);
    expect(full).toBeGreaterThanOrEqual(3);
    expect(full).toBeLessThanOrEqual(8);
    expect(chargeCost(2.5, 5)).toBeLessThan(full);
    expect(chargeCost(2.5, 5)).toBeGreaterThan(0);
    const sen = chargeCost(1.234, 5) * 100;
    expect(Math.abs(sen - Math.round(sen))).toBeLessThan(1e-6); // dibundarkan ke sen
  });
});
