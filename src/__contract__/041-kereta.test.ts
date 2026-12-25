/**
 * Pelan 041 — kereta tahap 1–2 di atas garaj Pelan 036. Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Logik tulen:
 * - `src/vehicles/catalog.ts` — medan baharu `kind` ("basikal" | "motor" | "kereta") dan dua kereta petrol.
 * - `src/vehicles/motor-physics.ts` — pilihan `chassis: "kereta"` pada `stepMotor` (tanpa condong, belok lebih lebar, undur lebih laju).
 * - `src/vehicles/car.ts` — badan kereta dua bulatan, resolusi perlanggaran, kedudukan keluar (pintu pemandu kanan).
 * - `src/warehouse/warehouse-logic.ts` — `inboundBatchFor(model)`: saiz kumpulan parsel gudang ikut kenderaan aktif.
 * - `src/lib/delivery-system.ts` — `interact` menerima `ctx.inboundBatch` dan `ctx.vehicle: "kereta"`.
 */
import { type Rect, resolveCircle } from "@/components/3d/world-collision";
import { INBOUND_BATCH, createSession, interact } from "@/lib/delivery-system";
import { DESK, SHOP, deliveringTo, testDeps } from "@/test/delivery-fixtures";
import type { Vehicle } from "@/types/game";
import { CAR_RADIUS, carCircles, carExitPosition, resolveCar } from "@/vehicles/car";
import { STARTER_VEHICLE_ID, VEHICLE_CATALOG, type VehicleModel, modelOf } from "@/vehicles/catalog";
import { consumeEnergy, energySpeedFactor, rangeKm, refillCost } from "@/vehicles/energy";
import { buyVehicle, canSwitchVehicle, migrateVehicles, newGameVehicles } from "@/vehicles/garage";
import { MOTOR_PHYS, type MotorPhysState, stepMotor } from "@/vehicles/motor-physics";
import { inboundBatchFor } from "@/warehouse/warehouse-logic";
import { describe, expect, it } from "vitest";

/** Paket terbesar yang dijana gudang (warehouse-logic): isi padu 6 L, berat 5 kg. */
const LARGEST_PACKET = { volume: 6, weight: 5 };
const MAX_BATCH = 10;

const cars = () => VEHICLE_CATALOG.filter((m) => m.kind === "kereta").sort((a, b) => a.tier - b.tier);
const motors = () => VEHICLE_CATALOG.filter((m) => m.kind === "motor");
const costPerKm = (m: VehicleModel) => refillCost(m, 0, m.capacity) / rangeKm(m, m.capacity);
const owned = (vs: readonly Vehicle[]) => vs.filter((v) => v.owned).map((v) => v.id);
const deepFreeze = <T>(vs: T[]): readonly T[] => Object.freeze(vs.map((v) => Object.freeze(v)));

/** Jalankan `stepMotor` selama `seconds` dengan input tetap. */
function drive(
  start: MotorPhysState,
  input: { throttle: number; steer: number; handBrake?: boolean },
  seconds: number,
  chassis?: "motor" | "kereta",
): MotorPhysState {
  let s = start;
  for (let t = 0; t < seconds; t += 1 / 60) {
    s = stepMotor(s, { handBrake: false, ...input }, 1 / 60, false, chassis ? { chassis } : {});
  }
  return s;
}
const rest: MotorPhysState = { speed: 0, heading: 0, steer: 0, lean: 0 };

describe("katalog: jenis kenderaan", () => {
  it("setiap model ada `kind`; hanya basikal permulaan berjenis basikal; motor kekal 6 model (3 petrol + 3 elektrik)", () => {
    // Pindaan perancang 2026-12-10 (Pelan 042): van ialah jenis keempat.
    // Pindaan perancang 2026-12-11 (Pelan 043): lori ialah jenis kelima.
    for (const m of VEHICLE_CATALOG) expect(["basikal", "motor", "kereta", "van", "lori"], m.id).toContain(m.kind);
    expect(VEHICLE_CATALOG.filter((m) => m.kind === "basikal").map((m) => m.id)).toEqual([STARTER_VEHICLE_ID]);
    expect(motors()).toHaveLength(6);
    expect(motors().filter((m) => m.energy === "petrol")).toHaveLength(3);
    expect(motors().filter((m) => m.energy === "elektrik")).toHaveLength(3);
  });

  it("tepat dua kereta petrol, tahap 1 dan 2; tahap 2 lebih mahal dan tidak lebih lemah", () => {
    const list = cars();
    expect(list.map((m) => m.tier)).toEqual([1, 2]);
    for (const m of list) expect(m.energy, m.id).toBe("petrol");
    const [lo, hi] = list;
    expect(hi.price).toBeGreaterThan(lo.price);
    expect(hi.topSpeed).toBeGreaterThanOrEqual(lo.topSpeed);
    expect(hi.accel).toBeGreaterThanOrEqual(lo.accel);
    expect(hi.cargo.maxVolume).toBeGreaterThan(lo.cargo.maxVolume);
    expect(hi.cargo.maxWeight).toBeGreaterThan(lo.cargo.maxWeight);
  });

  it("kereta ialah langkah seterusnya selepas motor: lebih mahal, muatan dan jarak setangki lebih besar daripada SEMUA motor", () => {
    const maxMotor = (f: (m: VehicleModel) => number) => Math.max(...motors().map(f));
    for (const c of cars()) {
      expect(c.price, c.id).toBeGreaterThan(maxMotor((m) => m.price));
      expect(c.cargo.maxVolume, c.id).toBeGreaterThan(maxMotor((m) => m.cargo.maxVolume));
      expect(c.cargo.maxWeight, c.id).toBeGreaterThan(maxMotor((m) => m.cargo.maxWeight));
      expect(rangeKm(c, c.capacity), c.id).toBeGreaterThan(maxMotor((m) => rangeKm(m, m.capacity)));
    }
  });

  it("pertukaran: kereta lebih mahal sekilometer daripada setiap motor; laju dan pecutan dalam had bandar", () => {
    const maxMotorCost = Math.max(...motors().map(costPerKm));
    for (const c of cars()) {
      expect(costPerKm(c), c.id).toBeGreaterThan(maxMotorCost);
      expect(c.topSpeed, c.id).toBeLessThanOrEqual(MOTOR_PHYS.maxSpeed * 1.25);
      expect(c.topSpeed, c.id).toBeGreaterThanOrEqual(MOTOR_PHYS.maxSpeed * 0.9);
      expect(c.accel, c.id).toBeGreaterThan(0);
      expect(c.accel, c.id).toBeLessThanOrEqual(1);
    }
    // Kereta tahap 1 lebih lambat memecut daripada motor petrol tahap 3 (motor kekal pilihan lincah).
    const sport = motors()
      .filter((m) => m.energy === "petrol")
      .sort((a, b) => b.tier - a.tier)[0];
    expect(cars()[0].accel).toBeLessThan(sport.accel);
  });
});

describe("tenaga kereta (petrol, fungsi Pelan 036)", () => {
  it("minyak berkurang ikut jarak; kos isi = baki × harga seliter; tangki kosong = tolak perlahan (> 0, ≤ 1.6 m/s)", () => {
    for (const c of cars()) {
      expect(consumeEnergy(c, c.capacity, 1000)).toBeCloseTo(c.capacity - c.perKm, 9);
      expect(refillCost(c, c.capacity, c.capacity)).toBe(0);
      expect(refillCost(c, 0, c.capacity)).toBeGreaterThan(0);
      expect(energySpeedFactor(c, 0.1, c.capacity), c.id).toBe(1);
      const pushed = c.topSpeed * energySpeedFactor(c, 0, c.capacity);
      expect(pushed, c.id).toBeGreaterThan(0);
      expect(pushed, c.id).toBeLessThanOrEqual(1.6);
    }
  });
});

describe("garaj: kereta", () => {
  it("permainan baharu: kereta tersenarai tetapi tidak dimiliki; basikal kekal satu-satunya milik", () => {
    const { vehicles, activeVehicleId } = newGameVehicles();
    for (const c of cars()) {
      const rec = vehicles.find((v) => v.id === c.id);
      expect(rec, c.id).toBeDefined();
      expect(rec?.owned, c.id).toBe(false);
    }
    expect(owned(vehicles)).toEqual([STARTER_VEHICLE_ID]);
    expect(activeVehicleId).toBe(STARTER_VEHICLE_ID);
  });

  it("beli kereta: wang ditolak tepat, tangki penuh, muatan rekod = katalog; boleh ditukar di gudang tanpa muatan", () => {
    const car = cars()[0];
    const r = buyVehicle(deepFreeze(newGameVehicles().vehicles), car.price + 25, car.id, car.minLevel);
    if (!r.ok) throw new Error(r.reason);
    expect(r.money).toBe(25);
    const rec = r.vehicles.find((v) => v.id === car.id);
    expect(rec?.owned).toBe(true);
    expect(rec?.fuel).toBe(car.capacity);
    expect(rec?.specs.fuelCapacity).toBe(car.capacity);
    expect(rec?.specs.cargoCapacity).toBe(car.cargo.maxVolume);
    expect(rec?.specs.cargoWeight).toBe(car.cargo.maxWeight);
    expect(new Set(r.vehicles.map((v) => v.id)).size).toBe(r.vehicles.length);
    expect(canSwitchVehicle(r.vehicles, car.id, { atWarehouse: true, cargo: 0 }).ok).toBe(true);
    expect(canSwitchVehicle(r.vehicles, car.id, { atWarehouse: true, cargo: 2 }).ok).toBe(false);
    expect(buyVehicle(r.vehicles, 1e7, car.id, car.minLevel).ok).toBe(false);
    expect(buyVehicle(newGameVehicles().vehicles, cars()[1].price - 0.01, cars()[1].id, 50).ok).toBe(false);
  });

  it("simpanan sebelum 041 (tiada rekod kereta): kereta ditambah sebagai belum dimiliki; pemilikan lain dan kenderaan aktif kekal; idempoten", () => {
    const fresh = newGameVehicles();
    const bought = buyVehicle(fresh.vehicles, 1e6, "kapcai-110", 50);
    if (!bought.ok) throw new Error(bought.reason);
    const pre041 = bought.vehicles.filter((v) => modelOf(v.id)?.kind !== "kereta");
    const once = migrateVehicles(deepFreeze(pre041), "kapcai-110");
    expect(once.activeVehicleId).toBe("kapcai-110");
    expect(owned(once.vehicles).sort()).toEqual([STARTER_VEHICLE_ID, "kapcai-110"].sort());
    for (const c of cars()) expect(once.vehicles.find((v) => v.id === c.id)?.owned, c.id).toBe(false);
    expect(new Set(once.vehicles.map((v) => v.id)).size).toBe(once.vehicles.length);
    expect(migrateVehicles(once.vehicles, once.activeVehicleId)).toEqual(once);
  });

  it("kereta dimiliki dan aktif bertahan melalui migrasi (simpan → muat semula)", () => {
    const car = cars()[1];
    const r = buyVehicle(newGameVehicles().vehicles, 1e6, car.id, car.minLevel);
    if (!r.ok) throw new Error(r.reason);
    const half = r.vehicles.map((v) => (v.id === car.id ? { ...v, fuel: car.capacity / 2 } : v));
    const loaded = migrateVehicles(deepFreeze(half), car.id);
    expect(loaded.activeVehicleId).toBe(car.id);
    expect(loaded.vehicles.find((v) => v.id === car.id)?.fuel).toBe(car.capacity / 2);
  });
});

describe("gudang: saiz kumpulan parsel ikut kenderaan aktif", () => {
  it("tanpa kenderaan, basikal dan SEMUA motor: kekal INBOUND_BATCH (ekonomi sedia ada tidak berubah)", () => {
    expect(inboundBatchFor(undefined)).toBe(INBOUND_BATCH);
    for (const m of VEHICLE_CATALOG.filter((x) => x.kind !== "kereta"))
      expect(inboundBatchFor(m), m.id).toBe(INBOUND_BATCH);
  });

  it("kereta: lebih banyak parsel (> INBOUND_BATCH, ≤ 10), tahap 2 ≥ tahap 1, dan kes terburuk tetap muat dalam kereta", () => {
    const [lo, hi] = cars();
    for (const c of cars()) {
      const n = inboundBatchFor(c);
      expect(Number.isInteger(n), c.id).toBe(true);
      expect(n, c.id).toBeGreaterThan(INBOUND_BATCH);
      expect(n, c.id).toBeLessThanOrEqual(MAX_BATCH);
      expect(n * LARGEST_PACKET.volume, c.id).toBeLessThanOrEqual(c.cargo.maxVolume);
      expect(n * LARGEST_PACKET.weight, c.id).toBeLessThanOrEqual(c.cargo.maxWeight);
    }
    expect(inboundBatchFor(hi)).toBeGreaterThanOrEqual(inboundBatchFor(lo));
  });

  it("interact di meja gudang menjana `ctx.inboundBatch` parsel; tanpa medan itu kekal INBOUND_BATCH", () => {
    const base = interact(createSession(), DESK, 5000, testDeps(), { onFoot: true });
    expect(base.session.inbound).toHaveLength(INBOUND_BATCH);
    const n = inboundBatchFor(cars()[0]);
    const big = interact(createSession(), DESK, 5000, testDeps(), { onFoot: true, inboundBatch: n });
    expect(big.session.inbound).toHaveLength(n);
    expect(new Set(big.session.inbound.map((p) => p.id)).size).toBe(n);
  });

  it("di alamat dalam kereta: mesej 'Keluar dari kereta dahulu'; tanpa ctx kenderaan kekal 'Turun dari motor dahulu'", () => {
    const car = interact(deliveringTo([SHOP]), SHOP, 5000, testDeps(), { onFoot: false, vehicle: "kereta" });
    expect(car.result.message).toBe("Keluar dari kereta dahulu");
    const plain = interact(deliveringTo([SHOP]), SHOP, 5000, testDeps());
    expect(plain.result.message).toBe("Turun dari motor dahulu");
  });
});

describe("fizik: casis kereta", () => {
  it("tanpa pilihan / chassis motor: sama tepat seperti sebelum 041 (kontrak 009 dilindungi)", () => {
    const s: MotorPhysState = { speed: 12, heading: 0.3, steer: 0.2, lean: 0.1 };
    const input = { throttle: 1, steer: -0.7, handBrake: false };
    expect(stepMotor(s, input, 1 / 60, true, { chassis: "motor" })).toEqual(stepMotor(s, input, 1 / 60, true));
    expect(stepMotor(s, input, 1 / 60, false, { chassis: "motor", speedFactor: 1.1 })).toEqual(
      stepMotor(s, input, 1 / 60, false, { speedFactor: 1.1 }),
    );
  });

  it("kereta tidak condong; motor condong pada belokan yang sama", () => {
    const cruising: MotorPhysState = { speed: 15, heading: 0, steer: 0, lean: 0 };
    const car = drive(cruising, { throttle: 0.5, steer: 1 }, 2, "kereta");
    const bike = drive(cruising, { throttle: 0.5, steer: 1 }, 2, "motor");
    expect(Math.abs(car.lean)).toBeLessThan(1e-9);
    expect(Math.abs(bike.lean)).toBeGreaterThan(0.1);
  });

  it("kereta membelok lebih lebar (kadar belok lebih rendah) daripada motor pada laju dan stereng sama", () => {
    const cruising: MotorPhysState = { speed: 10, heading: 0, steer: 1, lean: 0 };
    const car = drive(cruising, { throttle: 0.3, steer: 1 }, 1, "kereta");
    const bike = drive(cruising, { throttle: 0.3, steer: 1 }, 1, "motor");
    expect(Math.abs(car.heading)).toBeGreaterThan(0.3);
    expect(Math.abs(car.heading)).toBeLessThan(Math.abs(bike.heading));
  });

  it("kereta boleh mengundur lebih laju daripada motor, tetapi terhad (≤ 8 m/s)", () => {
    const car = drive(rest, { throttle: -1, steer: 0 }, 8, "kereta");
    const bike = drive(rest, { throttle: -1, steer: 0 }, 8, "motor");
    expect(car.speed).toBeLessThan(-MOTOR_PHYS.maxReverse);
    expect(car.speed).toBeGreaterThanOrEqual(-8);
    expect(bike.speed).toBeGreaterThanOrEqual(-MOTOR_PHYS.maxReverse);
  });
});

describe("badan kereta: perlanggaran dan pintu", () => {
  const heading = 0.6;
  const fwd = { x: Math.sin(heading), z: Math.cos(heading) };
  const state = { x: 10, z: -4, heading };

  it("dua bulatan pada paksi kereta; panjang 3.8–4.8 m, lebar 1.6–2.0 m", () => {
    const circles = carCircles(state);
    expect(circles).toHaveLength(2);
    const [a, b] = circles;
    const along = (p: { x: number; z: number }) => (p.x - state.x) * fwd.x + (p.z - state.z) * fwd.z;
    const across = (p: { x: number; z: number }) => (p.x - state.x) * fwd.z - (p.z - state.z) * fwd.x;
    expect(Math.abs(across(a))).toBeLessThan(1e-9);
    expect(Math.abs(across(b))).toBeLessThan(1e-9);
    expect(along(a) + along(b)).toBeCloseTo(0, 9);
    const length = Math.abs(along(a) - along(b)) + 2 * CAR_RADIUS;
    expect(length).toBeGreaterThanOrEqual(3.8);
    expect(length).toBeLessThanOrEqual(4.8);
    expect(2 * CAR_RADIUS).toBeGreaterThanOrEqual(1.6);
    expect(2 * CAR_RADIUS).toBeLessThanOrEqual(2);
  });

  it("dinding di hadapan: selepas resolveCar, tiada bulatan badan menembusi dinding; tiada dinding = tidak berubah", () => {
    const wall: Rect = { minX: -10, maxX: 10, minZ: 1.5, maxZ: 3 };
    const car = { x: 0, z: 0, heading: 0 };
    const solved = resolveCar(car, [wall]);
    expect(solved.hit).toBe(true);
    for (const c of carCircles({ ...car, x: solved.x, z: solved.z })) {
      expect(resolveCircle(c, CAR_RADIUS - 1e-6, [wall]).hit).toBe(false);
    }
    const free = resolveCar(car, []);
    expect(free).toEqual({ x: 0, z: 0, hit: false });
  });

  it("keluar di sebelah kanan (pintu pemandu, pandu kiri Malaysia), di luar badan kereta", () => {
    const p = carExitPosition(state);
    const right = { x: -Math.cos(heading), z: Math.sin(heading) };
    const dx = p.x - state.x;
    const dz = p.z - state.z;
    expect(dx * right.x + dz * right.z).toBeGreaterThanOrEqual(CAR_RADIUS + 0.3);
    expect(Math.hypot(dx, dz)).toBeLessThanOrEqual(2.6);
    for (const c of carCircles(state)) expect(Math.hypot(p.x - c.x, p.z - c.z)).toBeGreaterThan(CAR_RADIUS);
  });
});
