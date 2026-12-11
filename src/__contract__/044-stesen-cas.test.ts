/**
 * Pelan 044 — stesen cas dan stesen tukar bateri. Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Keputusan pemilik (2026-12-11):
 * - mengecas mengambil masa; tukar bateri serta-merta tetapi lebih kurang 2× harga;
 * - gudang kekal tempat mengecas yang murah tetapi paling perlahan;
 * - 2 stesen cas di penjuru bertentangan + 1 stesen tukar bateri di tengah bandar;
 * - hanya e-moto sedia ada; tiada kenderaan baharu; pam minyak tidak lagi mengecas.
 *
 * Antara muka baharu yang dituntut:
 * - `src/vehicles/charging.ts` (baharu, tulen):
 *   - `CHARGE_RATE: { stesen: number; gudang: number }` — unit bateri sesaat;
 *   - `chargeSeconds(fuel, capacity, rate): number` — masa hingga penuh;
 *   - `chargeTick({ fuel, capacity, money, rate, dt }): { fuel: number; cost: number }` — satu langkah cas;
 *     kos RM1 seunit (sama kadar dengan `chargeCost`), dihadkan oleh wang dan kapasiti;
 *   - `swapCost(fuel, capacity): number` — harga tukar bateri hingga penuh (sen).
 * - `src/vehicles/charge-stations.ts` (baharu, tulen):
 *   - `CHARGE_STATIONS: readonly ChargeStation[]`,
 *     `ChargeStation = { id: string; name: string; kind: "cas" | "tukar"; position: { x: number; z: number };
 *      halfX: number; halfZ: number }` — lot segi empat paksi-sejajar berpusat di `position`;
 *   - `chargeStationAt(point): ChargeStation | undefined` — stesen yang lotnya mengandungi titik;
 *   - `energyStationFor(model, from): { name: string; position: { x: number; z: number } } | null` —
 *     sasaran navigasi tenaga rendah: petrol → stesen minyak terdekat; elektrik → stesen cas/tukar terdekat;
 *     manusia → null.
 * - `src/vehicles/fuel-stations.ts`: `pumpFor(point, { full, human, electric? })` — `electric: true` → tiada pam.
 * - `src/lib/interact-button.ts`: `MotorContext.atCharger?: "cas" | "tukar"` → "CAS BATERI" / "TUKAR BATERI".
 * - `src/store/gamestate.ts`:
 *   - `chargeActive(rate: number, dt: number): number` — cas kenderaan aktif elektrik selama `dt` saat; tolak wang;
 *     pulangkan kos (0 jika tiada apa berlaku);
 *   - `swapBattery(): { ok: true; cost: number } | { ok: false; reason: string }` — motor elektrik sahaja;
 *   - `refillActive()` untuk kenderaan elektrik → false (tiada cas serta-merta di mana-mana lagi);
 *     petrol tidak berubah.
 * Stesen tidak menambah `cameraObstacles()`, `worldColliders()` atau `blockPlacements()` (kontrak 005/023).
 */
import { blockPlacements, placementFootprint } from "@/components/3d/city-blocks";
import { ROAD_LINES, ROAD_WIDTH, WORLD_RING } from "@/components/3d/road-tiles";
import { type Rect, worldColliders } from "@/components/3d/world-collision";
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { getActionButton } from "@/lib/interact-button";
import { useGameStateStore } from "@/store/gamestate";
import { VEHICLE_CATALOG, type VehicleModel, modelOf } from "@/vehicles/catalog";
import { CHARGE_STATIONS, chargeStationAt, energyStationFor } from "@/vehicles/charge-stations";
import { CHARGE_RATE, chargeSeconds, chargeTick, swapCost } from "@/vehicles/charging";
import { FUEL_STATIONS, pumpFor } from "@/vehicles/fuel-stations";
import { activeVehicleOf, buyVehicle, newGameVehicles } from "@/vehicles/garage";
import { chargeCost } from "@/vehicles/scooter-economy";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { beforeEach, describe, expect, it } from "vitest";

const electric = VEHICLE_CATALOG.filter((m) => m.energy === "elektrik");
const petrolMotor = VEHICLE_CATALOG.find((m) => m.energy === "petrol" && m.kind === "motor") as VehicleModel;
const EMOTO = "e-moto-pantas";

type Lot = { minX: number; maxX: number; minZ: number; maxZ: number };
const lotOf = (s: (typeof CHARGE_STATIONS)[number]): Lot => ({
  minX: s.position.x - s.halfX,
  maxX: s.position.x + s.halfX,
  minZ: s.position.z - s.halfZ,
  maxZ: s.position.z + s.halfZ,
});
const overlaps = (a: Lot | Rect, b: Lot | Rect) =>
  a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;
const LINES = [...ROAD_LINES, -WORLD_RING, WORLD_RING];
const HALF = ROAD_WIDTH / 2;
const onRoad = (min: number, max: number) => LINES.some((l) => min < l + HALF && max > l - HALF);
/** Jarak terdekat (m) dari julat [min, max] ke tepi jalan berhampiran (bukan bertindih). */
const roadGap = (min: number, max: number) =>
  Math.min(...LINES.map((l) => Math.max(min - (l + HALF), l - HALF - max)).filter((g) => g >= 0));
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const FUEL_LOT = (p: { x: number; z: number }): Lot => ({ minX: p.x - 7, maxX: p.x + 7, minZ: p.z - 6, maxZ: p.z + 6 });

describe("A — stesen: bilangan, id dan jenis", () => {
  it("tepat 2 stesen cas + 1 stesen tukar bateri, id tetap", () => {
    expect(CHARGE_STATIONS.map((s) => s.id).sort()).toEqual(["stesen-cas-1", "stesen-cas-2", "stesen-tukar-1"]);
    expect(CHARGE_STATIONS.filter((s) => s.kind === "cas")).toHaveLength(2);
    expect(CHARGE_STATIONS.filter((s) => s.kind === "tukar")).toHaveLength(1);
    for (const s of CHARGE_STATIONS) {
      expect(s.id.startsWith(s.kind === "cas" ? "stesen-cas-" : "stesen-tukar-")).toBe(true);
      expect(s.name.trim().length).toBeGreaterThan(3);
      expect(s.halfX).toBeGreaterThanOrEqual(4);
      expect(s.halfZ).toBeGreaterThanOrEqual(3);
    }
    expect(new Set(CHARGE_STATIONS.map((s) => s.name)).size).toBe(CHARGE_STATIONS.length);
  });
});

describe("B — tapak stesen", () => {
  const obstacles = [...worldColliders(), ...blockPlacements().map(placementFootprint)];

  it("setiap lot: dalam lingkar, tidak di atas jalan, menghadap jalan (≤ 1 m), tiada halangan", () => {
    for (const s of CHARGE_STATIONS) {
      const lot = lotOf(s);
      expect(Math.max(Math.abs(lot.minX), Math.abs(lot.maxX)), s.id).toBeLessThanOrEqual(WORLD_RING - HALF);
      expect(Math.max(Math.abs(lot.minZ), Math.abs(lot.maxZ)), s.id).toBeLessThanOrEqual(WORLD_RING - HALF);
      expect(onRoad(lot.minX, lot.maxX) || onRoad(lot.minZ, lot.maxZ), s.id).toBe(false);
      expect(Math.min(roadGap(lot.minX, lot.maxX), roadGap(lot.minZ, lot.maxZ)), s.id).toBeLessThanOrEqual(1);
      expect(
        obstacles.filter((o) => overlaps(lot, o)),
        s.id,
      ).toEqual([]);
      for (const f of FUEL_STATIONS) expect(overlaps(lot, FUEL_LOT(f.position)), s.id).toBe(false);
      for (const z of DELIVERY_ZONES) expect(dist(s.position, z.position), s.id).toBeGreaterThanOrEqual(16);
    }
  });

  it("lot stesen tidak bertindih antara satu sama lain", () => {
    for (const a of CHARGE_STATIONS)
      for (const b of CHARGE_STATIONS) if (a !== b) expect(overlaps(lotOf(a), lotOf(b))).toBe(false);
  });

  it("dua stesen cas di penjuru bertentangan, jauh dari gudang dan pam minyak", () => {
    const [a, b] = CHARGE_STATIONS.filter((s) => s.kind === "cas");
    expect(Math.sign(a.position.x)).toBe(-Math.sign(b.position.x));
    expect(Math.sign(a.position.z)).toBe(-Math.sign(b.position.z));
    for (const s of [a, b]) {
      expect(Math.abs(s.position.x)).toBeGreaterThanOrEqual(80);
      expect(Math.abs(s.position.z)).toBeGreaterThanOrEqual(80);
      expect(dist(s.position, WAREHOUSE.center)).toBeGreaterThanOrEqual(60);
      for (const f of FUEL_STATIONS) expect(dist(s.position, f.position)).toBeGreaterThanOrEqual(60);
    }
  });

  it("stesen tukar di tengah bandar, bukan di gudang", () => {
    const t = CHARGE_STATIONS.find((s) => s.kind === "tukar");
    expect(t).toBeDefined();
    if (!t) return;
    expect(Math.abs(t.position.x)).toBeLessThanOrEqual(80);
    expect(Math.abs(t.position.z)).toBeLessThanOrEqual(80);
    expect(dist(t.position, WAREHOUSE.center)).toBeGreaterThanOrEqual(30);
  });

  it("chargeStationAt: pusat lot → stesen itu; di luar lot → tiada", () => {
    for (const s of CHARGE_STATIONS) {
      expect(chargeStationAt(s.position)).toBe(s);
      expect(chargeStationAt({ x: s.position.x + s.halfX - 0.5, z: s.position.z })).toBe(s);
      expect(chargeStationAt({ x: s.position.x + s.halfX + 3, z: s.position.z })).toBeUndefined();
    }
    expect(chargeStationAt(WAREHOUSE.center)).toBeUndefined();
    expect(chargeStationAt(FUEL_STATIONS[0].position)).toBeUndefined();
  });
});

describe("C — kadar cas", () => {
  it("stesen cas: penuh dari kosong dalam 15–45 s untuk setiap e-moto katalog", () => {
    expect(electric.length).toBeGreaterThanOrEqual(3);
    for (const m of electric) {
      const s = chargeSeconds(0, m.capacity, CHARGE_RATE.stesen);
      expect(s, m.id).toBeGreaterThanOrEqual(15);
      expect(s, m.id).toBeLessThanOrEqual(45);
    }
  });

  it("gudang lebih perlahan: 1.8–2.5 × masa stesen cas", () => {
    const ratio = CHARGE_RATE.stesen / CHARGE_RATE.gudang;
    expect(ratio).toBeGreaterThanOrEqual(1.8);
    expect(ratio).toBeLessThanOrEqual(2.5);
  });

  it("chargeSeconds: penuh → 0; separuh → separuh masa", () => {
    expect(chargeSeconds(8, 8, CHARGE_RATE.stesen)).toBe(0);
    expect(chargeSeconds(4, 8, CHARGE_RATE.stesen)).toBeCloseTo(chargeSeconds(0, 8, CHARGE_RATE.stesen) / 2, 5);
  });
});

describe("D — chargeTick (langkah cas)", () => {
  const rate = CHARGE_RATE.stesen;

  it("naik ikut kadar × masa, kos RM1 seunit", () => {
    const r = chargeTick({ fuel: 2, capacity: 8, money: 100, rate, dt: 1 });
    expect(r.fuel).toBeCloseTo(2 + rate, 6);
    expect(r.cost).toBeCloseTo(rate, 6);
  });

  it("dihadkan kapasiti; penuh, dt ≤ 0 atau kadar ≤ 0 → tiada perubahan", () => {
    const r = chargeTick({ fuel: 7.99, capacity: 8, money: 100, rate, dt: 10 });
    expect(r.fuel).toBe(8);
    expect(r.cost).toBeCloseTo(0.01, 6);
    for (const args of [
      { fuel: 8, capacity: 8, money: 100, rate, dt: 1 },
      { fuel: 2, capacity: 8, money: 100, rate, dt: 0 },
      { fuel: 2, capacity: 8, money: 100, rate, dt: -1 },
      { fuel: 2, capacity: 8, money: 100, rate: 0, dt: 1 },
    ]) {
      expect(chargeTick(args)).toEqual({ fuel: args.fuel, cost: 0 });
    }
  });

  it("dihadkan wang: tidak pernah melebihi baki", () => {
    const r = chargeTick({ fuel: 0, capacity: 8, money: 0.05, rate, dt: 10 });
    expect(r.cost).toBeLessThanOrEqual(0.05);
    expect(r.fuel).toBeCloseTo(r.cost, 6);
    expect(chargeTick({ fuel: 0, capacity: 8, money: 0, rate, dt: 1 })).toEqual({ fuel: 0, cost: 0 });
  });

  it("cas penuh dalam langkah 1/60 s: jumlah kos ≈ chargeCost (±RM0.02), masa ≈ chargeSeconds", () => {
    for (const m of electric) {
      let fuel = 0;
      let cost = 0;
      let frames = 0;
      while (fuel < m.capacity && frames < 100_000) {
        const r = chargeTick({ fuel, capacity: m.capacity, money: 1e6, rate, dt: 1 / 60 });
        fuel = r.fuel;
        cost += r.cost;
        frames++;
      }
      expect(fuel, m.id).toBe(m.capacity);
      expect(Math.abs(cost - chargeCost(0, m.capacity)), m.id).toBeLessThanOrEqual(0.02);
      expect(frames / 60, m.id).toBeCloseTo(chargeSeconds(0, m.capacity, rate), 0);
    }
  });
});

describe("E — swapCost (tukar bateri)", () => {
  it("penuh → 0; selainnya 1.5–3 × kos cas, dalam sen", () => {
    expect(swapCost(8, 8)).toBe(0);
    for (const m of electric) {
      for (const fuel of [0, m.capacity * 0.25, m.capacity * 0.5, m.capacity - 0.5]) {
        const charge = chargeCost(fuel, m.capacity);
        const swap = swapCost(fuel, m.capacity);
        expect(swap, `${m.id} ${fuel}`).toBeGreaterThanOrEqual(charge * 1.5 - 0.01);
        expect(swap, `${m.id} ${fuel}`).toBeLessThanOrEqual(charge * 3 + 0.01);
        expect(swap).toBeGreaterThan(charge);
        expect(Math.round(swap * 100) / 100).toBe(swap);
      }
    }
  });
});

describe("F — pam minyak dan butang tindakan", () => {
  const pump = FUEL_STATIONS[0].position;
  const idle = { label: "—", enabled: false };

  it("pumpFor: elektrik → tiada pam; petrol tidak berubah", () => {
    expect(pumpFor(pump, { full: false, human: false, electric: true })).toBeUndefined();
    expect(pumpFor(pump, { full: false, human: false, electric: false })).toBe(FUEL_STATIONS[0]);
    expect(pumpFor(pump, { full: false, human: false })).toBe(FUEL_STATIONS[0]);
  });

  it("butang: di stesen → CAS BATERI / TUKAR BATERI; barang di tangan dan ambil parsel didahulukan", () => {
    const ctx = { onFoot: true, nearMotor: true, speed: 0 };
    expect(getActionButton(idle, { ...ctx, atCharger: "cas" })).toEqual({ label: "CAS BATERI", enabled: true });
    expect(getActionButton(idle, { ...ctx, atCharger: "tukar" })).toEqual({ label: "TUKAR BATERI", enabled: true });
    expect(getActionButton(idle, { ...ctx, atCharger: "cas", carrying: true }).label).toBe("LETAK DALAM MOTOR");
    expect(getActionButton(idle, { ...ctx, atCharger: "tukar", canTake: true }).label).toBe("AMBIL PARSEL");
    expect(getActionButton(idle, { ...ctx, onFoot: false, atCharger: "cas" }).label).not.toMatch(/BATERI/);
    expect(getActionButton(idle, ctx).label).toBe("NAIK MOTOR");
  });
});

describe("G — navigasi tenaga rendah", () => {
  it("elektrik → stesen cas/tukar terdekat; petrol → stesen minyak; basikal → tiada", () => {
    const emoto = modelOf(EMOTO) as VehicleModel;
    for (const s of CHARGE_STATIONS) {
      const near = { x: s.position.x + 1, z: s.position.z + 1 };
      expect(energyStationFor(emoto, near)?.position).toEqual(s.position);
      expect(energyStationFor(petrolMotor, near)?.position).toEqual(FUEL_STATIONS[0].position);
    }
    const bike = VEHICLE_CATALOG.find((m) => m.energy === "manusia") as VehicleModel;
    expect(energyStationFor(bike, { x: 0, z: 0 })).toBeNull();
  });
});

describe("H — store: chargeActive, swapBattery, refillActive", () => {
  function prepare(id: string, fuel: number, money: number) {
    useGameStateStore.getState().createNewGame("Ujian 044");
    const bought = buyVehicle(newGameVehicles().vehicles, 1e6, id, 99);
    if (!bought.ok) throw new Error(bought.reason);
    useGameStateStore.setState((s) => ({
      vehicles: bought.vehicles.map((v) => (v.id === id ? { ...v, fuel } : v)),
      activeVehicleId: id,
      player: s.player && { ...s.player, money },
    }));
  }
  const active = () => {
    const s = useGameStateStore.getState();
    return activeVehicleOf(s.vehicles, s.activeVehicleId);
  };
  const money = () => useGameStateStore.getState().player?.money ?? Number.NaN;

  beforeEach(() => useGameStateStore.getState().resetGame());

  it("chargeActive: elektrik naik ikut kadar, wang ditolak sama dengan kos", () => {
    prepare(EMOTO, 1, 100);
    const cost = useGameStateStore.getState().chargeActive(CHARGE_RATE.stesen, 2);
    expect(active()?.fuel).toBeCloseTo(1 + 2 * CHARGE_RATE.stesen, 6);
    expect(cost).toBeCloseTo(2 * CHARGE_RATE.stesen, 6);
    expect(money()).toBeCloseTo(100 - cost, 6);
  });

  it("chargeActive: petrol → 0 dan tiada perubahan; wang 0 → 0", () => {
    prepare(petrolMotor.id, 1, 100);
    expect(useGameStateStore.getState().chargeActive(CHARGE_RATE.stesen, 2)).toBe(0);
    expect(active()?.fuel).toBe(1);
    expect(money()).toBe(100);
    prepare(EMOTO, 1, 0);
    expect(useGameStateStore.getState().chargeActive(CHARGE_RATE.stesen, 2)).toBe(0);
    expect(active()?.fuel).toBe(1);
  });

  it("swapBattery: serta-merta penuh, wang ditolak swapCost", () => {
    prepare(EMOTO, 1, 1000);
    const cap = active()?.specs.fuelCapacity ?? 0;
    const expected = swapCost(1, cap);
    const r = useGameStateStore.getState().swapBattery();
    expect(r).toEqual({ ok: true, cost: expected });
    expect(active()?.fuel).toBe(cap);
    expect(money()).toBeCloseTo(1000 - expected, 6);
  });

  it("swapBattery ditolak: wang tidak cukup, sudah penuh, atau bukan elektrik — tiada perubahan", () => {
    prepare(EMOTO, 1, 0.5);
    expect(useGameStateStore.getState().swapBattery().ok).toBe(false);
    expect(active()?.fuel).toBe(1);
    expect(money()).toBe(0.5);
    const cap = (modelOf(EMOTO) as VehicleModel).capacity;
    prepare(EMOTO, cap, 1000);
    expect(useGameStateStore.getState().swapBattery().ok).toBe(false);
    expect(money()).toBe(1000);
    prepare(petrolMotor.id, 1, 1000);
    expect(useGameStateStore.getState().swapBattery().ok).toBe(false);
    expect(active()?.fuel).toBe(1);
  });

  it("refillActive: elektrik tidak lagi dicas serta-merta; petrol kekal", () => {
    prepare(EMOTO, 1, 1000);
    expect(useGameStateStore.getState().refillActive()).toBe(false);
    expect(active()?.fuel).toBe(1);
    expect(money()).toBe(1000);
    prepare(petrolMotor.id, 1, 1000);
    expect(useGameStateStore.getState().refillActive()).toBe(true);
    expect(active()?.fuel).toBe(active()?.specs.fuelCapacity);
  });
});
