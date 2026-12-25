/**
 * Pelan 036 — kenderaan: basikal permulaan, motosikal petrol & elektrik (asas → prestasi tinggi),
 * isi minyak/cas, beli dan tukar kenderaan. Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Logik tulen:
 * - `src/vehicles/catalog.ts` — katalog model kenderaan (data sahaja).
 * - `src/vehicles/energy.ts` — penggunaan tenaga, kos isi semula, jarak, had laju bila kosong.
 * - `src/vehicles/garage.ts` — permainan baharu, migrasi simpanan lama, beli, syarat tukar kenderaan.
 * Rekod kenderaan dimiliki ialah `Vehicle` sedia ada dengan `id` = id model katalog.
 */
import { STARTER_CARGO } from "@/lib/delivery-system";
import type { Vehicle } from "@/types/game";
import {
  PETROL_PRICE_PER_L,
  STARTER_VEHICLE_ID,
  VEHICLE_CATALOG,
  type VehicleModel,
  modelOf,
} from "@/vehicles/catalog";
import { consumeEnergy, energySpeedFactor, rangeKm, refillCost } from "@/vehicles/energy";
import { buyVehicle, canSwitchVehicle, migrateVehicles, newGameVehicles } from "@/vehicles/garage";
import { MOTOR_PHYS } from "@/vehicles/motor-physics";
import {
  BATTERY_PER_KM,
  SCOOTER_BASE_ACCEL,
  batterySpeedFactor,
  chargeCost,
  drainBattery,
} from "@/vehicles/scooter-economy";
import { describe, expect, it } from "vitest";

const SCOOTER_ID = "gen-2-matic";
/** Paket terbesar yang dijana gudang (warehouse-logic): isi padu 6 L, berat 5 kg. */
const LARGEST_PACKET = { volume: 6, weight: 5 };

const must = (id: string): VehicleModel => {
  const m = modelOf(id);
  if (!m) throw new Error(`model tiada: ${id}`);
  return m;
};
const motors = (energy: "petrol" | "elektrik") =>
  // Pindaan perancang 2026-12-07 (Pelan 041): kereta petrol bukan motor; hanya `kind: "motor"` dikira.
  VEHICLE_CATALOG.filter((m) => m.energy === energy && m.kind === "motor").sort((a, b) => a.tier - b.tier);
const costPerKm = (m: VehicleModel) => refillCost(m, 0, m.capacity) / rangeKm(m, m.capacity);

/** Rekod `Vehicle` gaya simpanan lama (sebelum Pelan 036). */
const legacy = (over: Partial<Vehicle> & Pick<Vehicle, "id" | "type">): Vehicle => ({
  name: over.id,
  price: 0,
  specs: {
    maxSpeed: 60,
    acceleration: SCOOTER_BASE_ACCEL,
    handling: 0.8,
    fuelCapacity: 5,
    cargoCapacity: 20,
    cargoWeight: 15,
    fuelEfficiency: 0.8,
    durability: 0.7,
  },
  condition: 100,
  fuel: 5,
  currentLocation: "gudang",
  unlocked: true,
  owned: false,
  ...over,
});
const owned = (vs: readonly Vehicle[]) => vs.filter((v) => v.owned).map((v) => v.id);
const deepFreeze = <T>(vs: T[]): readonly T[] => Object.freeze(vs.map((v) => Object.freeze(v)));

describe("katalog", () => {
  it("id unik; setiap model ada nama, harga ≥ 0, kapasiti muatan positif", () => {
    const ids = VEHICLE_CATALOG.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of VEHICLE_CATALOG) {
      expect(m.name.length, m.id).toBeGreaterThan(0);
      expect(m.price, m.id).toBeGreaterThanOrEqual(0);
      expect(m.cargo.maxVolume, m.id).toBeGreaterThan(0);
      expect(m.cargo.maxWeight, m.id).toBeGreaterThan(0);
      expect(modelOf(m.id)).toBe(m);
    }
    expect(modelOf("tiada-model")).toBeUndefined();
  });

  it("basikal permulaan: tenaga manusia, percuma, 5–7.5 m/s, muatan lebih kecil daripada semua motor tetapi muat paket terbesar", () => {
    const bike = must(STARTER_VEHICLE_ID);
    expect(bike.energy).toBe("manusia");
    expect(bike.price).toBe(0);
    expect(bike.perKm).toBe(0);
    expect(bike.topSpeed).toBeGreaterThanOrEqual(5);
    expect(bike.topSpeed).toBeLessThanOrEqual(7.5);
    expect(bike.cargo.maxVolume).toBeGreaterThanOrEqual(LARGEST_PACKET.volume);
    expect(bike.cargo.maxWeight).toBeGreaterThanOrEqual(LARGEST_PACKET.weight);
    for (const m of VEHICLE_CATALOG.filter((x) => x.energy !== "manusia")) {
      expect(bike.cargo.maxVolume, m.id).toBeLessThan(m.cargo.maxVolume);
      expect(bike.cargo.maxWeight, m.id).toBeLessThan(m.cargo.maxWeight);
    }
  });

  it("skuter elektrik sedia ada (gen-2-matic) kekal: tahap 1, laju, pecutan, bateri dan muatan tidak berubah", () => {
    const s = must(SCOOTER_ID);
    expect(s.energy).toBe("elektrik");
    expect(s.tier).toBe(1);
    expect(s.price).toBeGreaterThan(0);
    expect(s.topSpeed).toBe(MOTOR_PHYS.maxSpeed);
    expect(s.accel).toBe(SCOOTER_BASE_ACCEL);
    expect(s.capacity).toBe(5);
    expect(s.perKm).toBe(BATTERY_PER_KM);
    expect(s.cargo).toEqual(STARTER_CARGO);
  });

  it("petrol dan elektrik: tepat 3 tahap (1, 2, 3); tahap lebih tinggi lebih mahal dan tidak lebih lemah", () => {
    for (const energy of ["petrol", "elektrik"] as const) {
      const list = motors(energy);
      expect(
        list.map((m) => m.tier),
        energy,
      ).toEqual([1, 2, 3]);
      for (let i = 1; i < list.length; i++) {
        const [lo, hi] = [list[i - 1], list[i]];
        expect(hi.price, hi.id).toBeGreaterThan(lo.price);
        expect(hi.topSpeed, hi.id).toBeGreaterThanOrEqual(lo.topSpeed);
        expect(hi.accel, hi.id).toBeGreaterThanOrEqual(lo.accel);
        expect(hi.cargo.maxVolume, hi.id).toBeGreaterThanOrEqual(lo.cargo.maxVolume);
        expect(hi.cargo.maxWeight, hi.id).toBeGreaterThanOrEqual(lo.cargo.maxWeight);
      }
      expect(list[2].topSpeed, energy).toBeGreaterThan(list[0].topSpeed);
      expect(list[2].cargo.maxVolume, energy).toBeGreaterThan(list[0].cargo.maxVolume);
    }
  });

  it("had laju motor munasabah untuk bandar (≤ 1.25 × laju skuter); pecutan 0–1", () => {
    for (const m of VEHICLE_CATALOG) {
      expect(m.topSpeed, m.id).toBeLessThanOrEqual(MOTOR_PHYS.maxSpeed * 1.25);
      expect(m.accel, m.id).toBeGreaterThan(0);
      expect(m.accel, m.id).toBeLessThanOrEqual(1);
    }
  });

  it("harga petrol RM1.50–RM4.00 seliter", () => {
    expect(PETROL_PRICE_PER_L).toBeGreaterThanOrEqual(1.5);
    expect(PETROL_PRICE_PER_L).toBeLessThanOrEqual(4);
  });

  it("pertukaran: pada tahap sama, elektrik lebih murah sekilometer; petrol lebih jauh setangki penuh", () => {
    const [petrol, elektrik] = [motors("petrol"), motors("elektrik")];
    for (let i = 0; i < 3; i++) {
      expect(costPerKm(elektrik[i]), `tahap ${i + 1}`).toBeLessThan(costPerKm(petrol[i]));
      expect(rangeKm(petrol[i], petrol[i].capacity), `tahap ${i + 1}`).toBeGreaterThan(
        rangeKm(elektrik[i], elektrik[i].capacity),
      );
    }
  });
});

describe("tenaga", () => {
  it("basikal: tidak menggunakan tenaga, jarak tanpa had, isi semula percuma, laju penuh", () => {
    const bike = must(STARTER_VEHICLE_ID);
    expect(consumeEnergy(bike, 0, 5000)).toBe(0);
    expect(rangeKm(bike, 0)).toBe(Number.POSITIVE_INFINITY);
    expect(refillCost(bike, 0, 0)).toBe(0);
    expect(energySpeedFactor(bike, 0, 0)).toBe(1);
  });

  it("elektrik = fungsi skuter Pelan 033 (tiada perubahan untuk pemain sedia ada)", () => {
    const s = must(SCOOTER_ID);
    for (const [fuel, metres] of [
      [5, 1000],
      [0.3, 5000],
      [2, 0],
    ]) {
      expect(consumeEnergy(s, fuel, metres)).toBeCloseTo(drainBattery(fuel, metres), 9);
    }
    for (const fuel of [0, 0.5, 1, 2.5, 5]) {
      expect(refillCost(s, fuel, 5)).toBe(chargeCost(fuel, 5));
      expect(energySpeedFactor(s, fuel, 5)).toBeCloseTo(batterySpeedFactor(fuel, 5), 9);
    }
  });

  it("petrol: berkurang ikut jarak, tidak negatif; kos = baki tangki × harga seliter (sen)", () => {
    for (const m of motors("petrol")) {
      const full = m.capacity;
      expect(consumeEnergy(m, full, 1000)).toBeCloseTo(full - m.perKm, 9);
      expect(consumeEnergy(m, full, 0)).toBe(full);
      expect(consumeEnergy(m, 0.01, 1e6)).toBe(0);
      expect(consumeEnergy(m, full, -50)).toBe(full);
      expect(refillCost(m, full, full)).toBe(0);
      const cost = refillCost(m, 1.234, full);
      expect(cost).toBeCloseTo((full - 1.234) * PETROL_PRICE_PER_L, 2);
      expect(Math.abs(cost * 100 - Math.round(cost * 100))).toBeLessThan(1e-6);
      expect(rangeKm(m, full)).toBeCloseTo(full / m.perKm, 9);
    }
  });

  it("petrol: laju penuh selagi ada minyak; tangki kosong = tolak motor (> 0 dan ≤ 1.6 m/s)", () => {
    for (const m of motors("petrol")) {
      expect(energySpeedFactor(m, 0.05, m.capacity), m.id).toBe(1);
      const pushed = m.topSpeed * energySpeedFactor(m, 0, m.capacity);
      expect(pushed, m.id).toBeGreaterThan(0);
      expect(pushed, m.id).toBeLessThanOrEqual(1.6);
    }
  });
});

describe("garaj", () => {
  it("permainan baharu: hanya basikal dimiliki dan aktif", () => {
    const { vehicles, activeVehicleId } = newGameVehicles();
    expect(owned(vehicles)).toEqual([STARTER_VEHICLE_ID]);
    expect(activeVehicleId).toBe(STARTER_VEHICLE_ID);
  });

  it("beli: wang cukup → ditolak tepat harga, dimiliki sekali, tangki/bateri penuh; input tidak diubah", () => {
    const start = newGameVehicles().vehicles;
    const frozen = deepFreeze(start);
    const target = motors("petrol")[0];
    const r = buyVehicle(frozen, target.price + 10, target.id, target.minLevel);
    if (!r.ok) throw new Error(r.reason);
    expect(r.money).toBe(10);
    const mine = r.vehicles.filter((v) => v.id === target.id);
    expect(mine).toHaveLength(1);
    expect(mine[0].owned).toBe(true);
    expect(mine[0].fuel).toBe(target.capacity);
    expect(mine[0].specs.fuelCapacity).toBe(target.capacity);
    expect(new Set(r.vehicles.map((v) => v.id)).size).toBe(r.vehicles.length);
    expect(owned(r.vehicles)).toContain(STARTER_VEHICLE_ID);
    expect(owned(frozen)).toEqual([STARTER_VEHICLE_ID]);

    const again = buyVehicle(r.vehicles, 1e6, target.id, target.minLevel);
    expect(again.ok).toBe(false);
  });

  it("beli ditolak: wang tidak cukup, model tidak wujud, atau sudah dimiliki", () => {
    const vs = newGameVehicles().vehicles;
    const target = motors("elektrik")[2];
    expect(buyVehicle(vs, target.price - 0.01, target.id, target.minLevel).ok).toBe(false);
    expect(buyVehicle(vs, 1e6, "tiada-model", 50).ok).toBe(false);
    expect(buyVehicle(vs, 1e6, STARTER_VEHICLE_ID, 50).ok).toBe(false);
  });

  it("tukar: hanya kenderaan dimiliki, di gudang, tanpa paket dalam kenderaan atau di tangan", () => {
    const bought = buyVehicle(newGameVehicles().vehicles, 1e6, SCOOTER_ID, 50);
    if (!bought.ok) throw new Error(bought.reason);
    const vs = bought.vehicles;
    expect(canSwitchVehicle(vs, SCOOTER_ID, { atWarehouse: true, cargo: 0 }).ok).toBe(true);
    expect(canSwitchVehicle(vs, STARTER_VEHICLE_ID, { atWarehouse: true, cargo: 0 }).ok).toBe(true);
    expect(canSwitchVehicle(vs, SCOOTER_ID, { atWarehouse: false, cargo: 0 }).ok).toBe(false);
    expect(canSwitchVehicle(vs, SCOOTER_ID, { atWarehouse: true, cargo: 1 }).ok).toBe(false);
    expect(canSwitchVehicle(vs, motors("petrol")[2].id, { atWarehouse: true, cargo: 0 }).ok).toBe(false);
    expect(canSwitchVehicle(vs, "tiada-model", { atWarehouse: true, cargo: 0 }).ok).toBe(false);
  });
});

describe("migrasi simpanan lama (SAVE_VERSION kekal 1)", () => {
  const upgradedScooter = legacy({
    id: SCOOTER_ID,
    type: "matic",
    owned: true,
    fuel: 3.2,
    specs: { ...legacy({ id: "x", type: "matic" }).specs, cargoCapacity: 32, cargoWeight: 25, fuelCapacity: 8 },
  });
  const oldSave = [
    upgradedScooter,
    legacy({ id: "bebek-classic", type: "bebek", owned: true }),
    legacy({ id: "kargo-up", type: "kargo" }),
  ];

  it("skuter lama kekal dimiliki dengan upgrade dan baki bateri; basikal ditambah; tiada id pendua atau luar katalog", () => {
    const { vehicles, activeVehicleId } = migrateVehicles(deepFreeze(oldSave));
    const scooter = vehicles.find((v) => v.id === SCOOTER_ID);
    expect(scooter?.owned).toBe(true);
    expect(scooter?.fuel).toBe(3.2);
    expect(scooter?.specs).toEqual(upgradedScooter.specs);
    expect(owned(vehicles)).toContain(STARTER_VEHICLE_ID);
    expect(new Set(vehicles.map((v) => v.id)).size).toBe(vehicles.length);
    for (const v of vehicles) expect(modelOf(v.id), v.id).toBeDefined();
    expect(activeVehicleId).toBe(SCOOTER_ID);
  });

  it("kenderaan aktif yang sah dikekalkan; tidak sah → skuter jika dimiliki, jika tidak basikal", () => {
    expect(migrateVehicles(oldSave, STARTER_VEHICLE_ID).activeVehicleId).toBe(STARTER_VEHICLE_ID);
    expect(migrateVehicles(oldSave, "bebek-classic").activeVehicleId).toBe(SCOOTER_ID);
    const noScooter = [legacy({ id: SCOOTER_ID, type: "matic", owned: false })];
    expect(migrateVehicles(noScooter).activeVehicleId).toBe(STARTER_VEHICLE_ID);
    expect(owned(migrateVehicles(noScooter).vehicles)).toEqual([STARTER_VEHICLE_ID]);
  });

  it("idempoten: migrasi kali kedua tidak mengubah apa-apa", () => {
    const once = migrateVehicles(oldSave);
    expect(migrateVehicles(once.vehicles, once.activeVehicleId)).toEqual(once);
    const fresh = newGameVehicles();
    expect(migrateVehicles(fresh.vehicles, fresh.activeVehicleId)).toEqual(fresh);
  });
});
