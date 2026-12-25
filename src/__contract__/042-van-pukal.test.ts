import { trafficCarSize } from "@/components/3d/car-models";
/**
 * Pelan 042 — van + kerja pukal. Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Antara muka baharu yang dituntut:
 * - `src/vehicles/catalog.ts`: `kind` menerima "van"; tepat satu van petrol tahap 1.
 * - `src/delivery/bulk.ts` (baharu, tulen):
 *   `BULK_ZONE_IDS: readonly string[]` — alamat perniagaan yang menerima kotak pukal;
 *   `BULK_REWARD_MIN`, `BULK_REWARD_MAX` (RM, ganjaran asas sebelum bonus);
 *   `BULK_VOLUME`, `BULK_WEIGHT`: `{ min: number; max: number }` (L, kg);
 *   `isBulk(p: Packet): boolean`;
 *   `generateBulkInbound(count, destinations, senderAddress, deps, now)` → `{ packets, targets }`;
 *   `bulkBatchFor(model?: VehicleModel): number` — van → bilangan kotak pukal; lain → 0.
 * - `Packet.bulk?: boolean` (pilihan; simpanan lama kekal sah).
 * - `interact(..., ctx)`: `ctx.vehicle` menerima "van"; `ctx.bulkBatch?: number`.
 * - `footTargetSpeed(magnitude, sprint, carrying, heavy = false)` — parameter ke-4 baharu.
 * - `src/vehicles/car.ts`: `carBody(kind: "kereta" | "van"): { length: number; width: number }`;
 *   `carCircles(state, body?)` dan `resolveCar(state, rects, body?)` — tanpa `body` = kereta (kontrak 041).
 * - `playerCarFit(vanId)` (041d) memetakan van kepada model trafik `car-kit/delivery`.
 */
import { footTargetSpeed } from "@/components/3d/courier-anim";
import { playerCarFit } from "@/components/3d/player-car-fit";
import { DELIVERY_REWARD_MAX, DELIVERY_REWARD_MIN } from "@/data/economy";
import {
  BULK_REWARD_MAX,
  BULK_REWARD_MIN,
  BULK_VOLUME,
  BULK_WEIGHT,
  BULK_ZONE_IDS,
  bulkBatchFor,
  generateBulkInbound,
  isBulk,
} from "@/delivery/bulk";
import { inHand, takeFromMotor } from "@/delivery/carry";
import { completeHandover, takeProof } from "@/delivery/handover";
import { DELIVERY_ZONES, INBOUND_BATCH, createSession, interact } from "@/lib/delivery-system";
import { DESK, INDUSTRI, deliveringTo, testDeps } from "@/test/delivery-fixtures";
import type { DeliverySession } from "@/types/delivery";
import { carBody, carCircles, resolveCar } from "@/vehicles/car";
import { VEHICLE_CATALOG, type VehicleModel } from "@/vehicles/catalog";
import { rangeKm, refillCost } from "@/vehicles/energy";
import { buyVehicle, migrateVehicles, newGameVehicles } from "@/vehicles/garage";
import { dispatch, inboundBatchFor, loadOntoVehicle, scanPacket } from "@/warehouse/warehouse-logic";
import { describe, expect, it } from "vitest";

// Corak sama seperti kontrak 008/032: tsconfig tiada jenis Node, jadi node:fs diimport secara dinamik.
const NODE_FS = "node:fs";
type NodeFs = { readFileSync(path: string, enc: "latin1"): string };
const { readFileSync } = (await import(/* @vite-ignore */ NODE_FS)) as NodeFs;

const vans = () => VEHICLE_CATALOG.filter((m) => m.kind === "van");
const cars = () => VEHICLE_CATALOG.filter((m) => m.kind === "kereta");
const van = (): VehicleModel => {
  const list = vans();
  if (list.length !== 1) throw new Error(`dijangka tepat satu van, ada ${list.length}`);
  return list[0];
};
const costPerKm = (m: VehicleModel) => refillCost(m, 0, m.capacity) / rangeKm(m, m.capacity);
const RNG_SPREAD = [0, 0.13, 0.27, 0.41, 0.55, 0.69, 0.83, 0.97];
const HOUSES = ["zone-delivery-4", "zone-delivery-9"];

function must(o: { ok: true; session: DeliverySession } | { ok: false; error: string }): DeliverySession {
  if (!o.ok) throw new Error(o.error);
  return o.session;
}

/** Sesi menghantar `n` kotak pukal ke `zone`, dibina melalui fungsi gudang sebenar. */
function bulkRun(n: number, zone = INDUSTRI, now = 1_000): DeliverySession {
  const deps = testDeps(RNG_SPREAD);
  const batch = generateBulkInbound(n, [zone], DESK.name, deps, now);
  let s: DeliverySession = { ...createSession(), inbound: batch.packets, targets: batch.targets };
  for (const p of batch.packets) s = must(scanPacket(s, p.id, now));
  for (const p of batch.packets) s = must(loadOntoVehicle(s, p.id, van().cargo, deps.createId, now));
  return must(dispatch(s, now));
}

describe("katalog: van", () => {
  it("tepat satu van: petrol, tahap 1, nama tanpa jenama; bukan kereta dan bukan motor", () => {
    const v = van();
    expect(v.id).toBe("van-kargo");
    expect(v.energy).toBe("petrol");
    expect(v.tier).toBe(1);
    expect(v.name).not.toMatch(/Perodua|Proton|Toyota|Nissan|Hyundai|Isuzu|Ford|Daihatsu/i);
  });

  it("pertukaran: lebih mahal, lebih perlahan, pecutan lebih lemah dan lebih mahal sekilometer daripada SEMUA kereta", () => {
    const v = van();
    for (const c of cars()) {
      expect(v.price, c.id).toBeGreaterThan(c.price);
      expect(v.topSpeed, c.id).toBeLessThan(c.topSpeed);
      expect(v.accel, c.id).toBeLessThan(c.accel);
      expect(costPerKm(v), c.id).toBeGreaterThan(costPerKm(c));
    }
  });

  it("muatan: ≥ 300 L dan ≥ 200 kg; kotak pukal terbesar TIDAK muat dalam mana-mana kenderaan lain", () => {
    const v = van();
    expect(v.cargo.maxVolume).toBeGreaterThanOrEqual(300);
    expect(v.cargo.maxWeight).toBeGreaterThanOrEqual(200);
    // Pindaan perancang 2026-12-11 (Pelan 043): lori lebih besar daripada van tetapi tidak
    // menerima kerja pukal (`bulkBatchFor(lori) === 0`, kontrak 043); semakan muatan lain kekal.
    for (const m of VEHICLE_CATALOG.filter((x) => x.kind !== "van" && x.kind !== "lori"))
      expect(BULK_VOLUME.min, m.id).toBeGreaterThan(m.cargo.maxVolume);
  });

  it("garaj: permainan baharu senarai van belum dimiliki; beli tolak wang tepat; simpanan lama dapat van belum dimiliki", () => {
    const v = van();
    const fresh = newGameVehicles();
    expect(fresh.vehicles.find((x) => x.id === v.id)?.owned).toBe(false);
    const r = buyVehicle(fresh.vehicles, v.price + 123, v.id, v.minLevel);
    if (!r.ok) throw new Error(r.reason);
    expect(r.money).toBe(123);
    const old = fresh.vehicles.filter((x) => x.id !== v.id);
    const migrated = migrateVehicles(old, fresh.activeVehicleId);
    expect(migrated.vehicles.find((x) => x.id === v.id)?.owned).toBe(false);
    expect(migrated.activeVehicleId).toBe(fresh.activeVehicleId);
  });

  it("gudang biasa tidak berubah untuk van (INBOUND_BATCH); kumpulan pukal van 3–6 dan kes terburuk muat", () => {
    const v = van();
    expect(inboundBatchFor(v)).toBe(INBOUND_BATCH);
    const n = bulkBatchFor(v);
    expect(Number.isInteger(n)).toBe(true);
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(6);
    expect(n * BULK_VOLUME.max).toBeLessThanOrEqual(v.cargo.maxVolume);
    expect(n * BULK_WEIGHT.max).toBeLessThanOrEqual(v.cargo.maxWeight);
    expect(bulkBatchFor(undefined)).toBe(0);
    for (const m of VEHICLE_CATALOG.filter((x) => x.kind !== "van")) expect(bulkBatchFor(m), m.id).toBe(0);
  });
});

describe("kotak pukal", () => {
  it("alamat pukal = premis perniagaan sahaja (bukan rumah/flat), termasuk sekurang-kurangnya satu zon industri", () => {
    const ids = DELIVERY_ZONES.filter((z) => z.type === "delivery").map((z) => z.id);
    for (const id of BULK_ZONE_IDS) expect(ids).toContain(id);
    for (const h of HOUSES) expect(BULK_ZONE_IDS).not.toContain(h);
    expect(BULK_ZONE_IDS).toContain(INDUSTRI.id);
    expect(BULK_ZONE_IDS.length).toBeGreaterThanOrEqual(5);
  });

  it("generateBulkInbound: semua pukal, prabayar tanpa COD, isi padu dan berat dalam julat, status received", () => {
    expect(BULK_VOLUME.min).toBeLessThan(BULK_VOLUME.max);
    expect(BULK_WEIGHT.min).toBeGreaterThanOrEqual(15);
    expect(BULK_WEIGHT.max).toBeLessThanOrEqual(50);
    const zones = DELIVERY_ZONES.filter((z) => BULK_ZONE_IDS.includes(z.id));
    const { packets, targets } = generateBulkInbound(40, zones, DESK.name, testDeps(RNG_SPREAD), 1_000);
    expect(packets).toHaveLength(40);
    for (const p of packets) {
      expect(isBulk(p), p.id).toBe(true);
      expect(p.status).toBe("received");
      expect(p.paymentMethod).toBe("prepaid");
      expect(p.codAmount).toBe(0);
      expect(p.volume).toBeGreaterThanOrEqual(BULK_VOLUME.min);
      expect(p.volume).toBeLessThanOrEqual(BULK_VOLUME.max);
      expect(p.weight).toBeGreaterThanOrEqual(BULK_WEIGHT.min);
      expect(p.weight).toBeLessThanOrEqual(BULK_WEIGHT.max);
      expect(BULK_ZONE_IDS).toContain(targets[p.id]);
    }
    expect(new Set(Object.values(targets)).size).toBeGreaterThan(1);
  });

  it("parsel biasa bukan pukal (rekod lama tanpa medan `bulk` kekal parsel biasa)", () => {
    for (const p of deliveringTo([INDUSTRI]).cargo) expect(isBulk(p)).toBe(false);
  });

  it("ganjaran asas pukal RM18–45, jauh melebihi parsel biasa; satu jalan van berbaloi berbanding Sedan", () => {
    expect(BULK_REWARD_MIN).toBeGreaterThanOrEqual(18);
    expect(BULK_REWARD_MAX).toBeLessThanOrEqual(45);
    expect(BULK_REWARD_MIN).toBeGreaterThan(DELIVERY_REWARD_MAX * 2);
    const sedan = [...cars()].sort((a, b) => b.tier - a.tier)[0];
    const bulkTrip = bulkBatchFor(van()) * ((BULK_REWARD_MIN + BULK_REWARD_MAX) / 2);
    const carTrip = inboundBatchFor(sedan) * ((DELIVERY_REWARD_MIN + DELIVERY_REWARD_MAX) / 2);
    expect(bulkTrip).toBeGreaterThanOrEqual(carTrip * 1.5);
  });
});

describe("gudang: kumpulan ikut kenderaan", () => {
  it("van di meja gudang kosong: kumpulan pukal bulkBatch, semua ke alamat perniagaan", () => {
    const n = bulkBatchFor(van());
    const r = interact(createSession(), DESK, 1_000, testDeps(RNG_SPREAD), {
      onFoot: true,
      vehicle: "van",
      bulkBatch: n,
    });
    expect(r.result.action).toBe("open_warehouse");
    expect(r.session.inbound).toHaveLength(n);
    for (const p of r.session.inbound) {
      expect(isBulk(p)).toBe(true);
      expect(BULK_ZONE_IDS).toContain(r.session.targets[p.id]);
    }
  });

  it("tukar dari van ke motor dengan kotak pukal tertinggal: parsel biasa dijana, kotak pukal kekal (tiada kebuntuan)", () => {
    const deps = testDeps(RNG_SPREAD);
    const withBulk = interact(createSession(), DESK, 1_000, deps, { onFoot: true, vehicle: "van", bulkBatch: 4 });
    const closed = { ...withBulk.session, panelOpen: false, cooldownUntil: 0 };
    const r = interact(closed, DESK, 2_000, deps, { onFoot: true, vehicle: "motor" });
    const normal = r.session.inbound.filter((p) => !isBulk(p));
    expect(normal).toHaveLength(INBOUND_BATCH);
    expect(r.session.inbound.filter(isBulk)).toHaveLength(4);
  });

  it("van dengan parsel biasa tertinggal tetapi tiada kotak pukal: kumpulan pukal dijana", () => {
    const deps = testDeps(RNG_SPREAD);
    const normal = interact(createSession(), DESK, 1_000, deps, { onFoot: true, vehicle: "motor" });
    const closed = { ...normal.session, panelOpen: false, cooldownUntil: 0 };
    const r = interact(closed, DESK, 2_000, deps, { onFoot: true, vehicle: "van", bulkBatch: 3 });
    expect(r.session.inbound.filter(isBulk)).toHaveLength(3);
    expect(r.session.inbound.filter((p) => !isBulk(p))).toHaveLength(INBOUND_BATCH);
  });
});

describe("mengangkat dan menyerah kotak pukal", () => {
  it("bertolak: kotak pukal kekal dalam van (tidak diangkat semua sekali)", () => {
    const s = bulkRun(3);
    expect(s.phase).toBe("delivering");
    expect(inHand(s)).toEqual([]);
  });

  it("satu kotak pukal sahaja di tangan; tidak boleh dicampur dengan parsel lain", () => {
    const s = bulkRun(3);
    const one = takeFromMotor(s, INDUSTRI.position, 2_000);
    expect(inHand(one)).toHaveLength(1);
    const two = takeFromMotor(one, INDUSTRI.position, 2_100);
    expect(inHand(two)).toHaveLength(1);
  });

  it("berjalan sambil mengangkat kotak pukal lebih perlahan (≤ 75% laju membawa biasa), tiada lari", () => {
    const carry = footTargetSpeed(1, true, true);
    const heavy = footTargetSpeed(1, true, true, true);
    expect(heavy).toBeGreaterThan(0);
    expect(heavy).toBeLessThanOrEqual(carry * 0.75);
    expect(footTargetSpeed(1, false, true, true)).toBeCloseTo(heavy, 6);
    expect(footTargetSpeed(1, true, true, false)).toBeCloseTo(carry, 6);
  });

  it("zon industri: kotak pukal diterima pekerja (bukan 'tiada orang'); ganjaran dalam julat pukal", () => {
    const deps = testDeps(RNG_SPREAD);
    const held = takeFromMotor(bulkRun(1), INDUSTRI.position, 2_000);
    const opened = interact(held, INDUSTRI, 3_000, deps, { onFoot: true, vehicle: "van" });
    expect(opened.result.action).toBe("open_handover");
    expect(opened.session.handover?.mood).not.toBe("absent");
    const done = completeHandover(takeProof(opened.session, 3_100), 3_200, deps, 0);
    expect(done.result.action).toBe("deliver");
    expect(done.result.reward ?? 0).toBeGreaterThanOrEqual(BULK_REWARD_MIN);
    expect(done.result.reward ?? 0).toBeLessThanOrEqual(BULK_REWARD_MAX);
    expect(inHand(done.session)).toEqual([]);
  });

  it("parsel biasa ke zon industri kekal 'tiada orang' (tingkah laku sedia ada tidak berubah)", () => {
    const s = deliveringTo([INDUSTRI]);
    const r = interact(s, INDUSTRI, 5_000, testDeps(), { onFoot: true, vehicle: "motor" });
    expect(r.session.handover?.mood).toBe("absent");
  });

  it("dalam van di alamat: mesej 'Keluar dari van dahulu'", () => {
    const s = bulkRun(1);
    const r = interact(s, INDUSTRI, 5_000, testDeps(), { onFoot: false, vehicle: "van" });
    expect(r.result.message).toBe("Keluar dari van dahulu");
  });
});

describe("badan van", () => {
  it("kereta tidak berubah (4.4 × 1.8 m); van 4.7–4.9 × 1.85–1.95 m", () => {
    expect(carBody("kereta")).toEqual({ length: 4.4, width: 1.8 });
    const b = carBody("van");
    expect(b.length).toBeGreaterThanOrEqual(4.7);
    expect(b.length).toBeLessThanOrEqual(4.9);
    expect(b.width).toBeGreaterThanOrEqual(1.85);
    expect(b.width).toBeLessThanOrEqual(1.95);
  });

  it("dinding 2.3 m di hadapan: kereta bebas, van berlanggar; tanpa `body` = kereta", () => {
    const state = { x: 0, z: 0, heading: 0 };
    const wall = { minX: -1, maxX: 1, minZ: 2.3, maxZ: 3 };
    expect(resolveCar(state, [wall]).hit).toBe(false);
    expect(resolveCar(state, [wall], carBody("kereta")).hit).toBe(false);
    expect(resolveCar(state, [wall], carBody("van")).hit).toBe(true);
    expect(carCircles(state)).toEqual(carCircles(state, carBody("kereta")));
  });
});

describe("van pemain sama saiz dengan van trafik", () => {
  it("playerCarFit(van) → car-kit/delivery; GLB × skala = trafficCarSize (±3%)", () => {
    const fit = playerCarFit(van().id);
    expect(fit.model).toBe("car-kit/delivery");
    const bin = readFileSync(`public/models/${fit.model}.glb`, "latin1");
    const u32 = (o: number) =>
      (bin.charCodeAt(o) |
        (bin.charCodeAt(o + 1) << 8) |
        (bin.charCodeAt(o + 2) << 16) |
        (bin.charCodeAt(o + 3) << 24)) >>>
      0;
    type N = { mesh?: number; translation?: number[] };
    type G = {
      nodes: N[];
      meshes: { primitives: { attributes: { POSITION: number } }[] }[];
      accessors: { min?: number[]; max?: number[] }[];
    };
    const json = JSON.parse(bin.slice(20, 20 + u32(12))) as G;
    const min = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
    const max = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
    for (const node of json.nodes) {
      if (node.mesh === undefined) continue;
      const t = node.translation ?? [0, 0, 0];
      for (const p of json.meshes[node.mesh].primitives) {
        const a = json.accessors[p.attributes.POSITION];
        for (let i = 0; i < 3; i++) {
          min[i] = Math.min(min[i], (a.min?.[i] ?? 0) + t[i]);
          max[i] = Math.max(max[i], (a.max?.[i] ?? 0) + t[i]);
        }
      }
    }
    const target = trafficCarSize(fit.model);
    const shown = [0, 1, 2].map((i) => (max[i] - min[i]) * fit.scale[i]);
    const want = [target.w, target.h, target.d];
    for (let i = 0; i < 3; i++) expect(Math.abs(shown[i] - want[i]) / want[i], `paksi ${i}`).toBeLessThanOrEqual(0.03);
  });
});
