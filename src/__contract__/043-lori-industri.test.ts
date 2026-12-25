/**
 * Pelan 043 — lori + kawasan industri timur. Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Antara muka baharu yang dituntut:
 * - `src/vehicles/catalog.ts`:
 *   - `kind` menerima "lori"; tepat satu lori petrol tahap 1, id `lori-kargo`;
 *   - `VehicleModel.minLevel?: number` (pilihan; tiada = tiada syarat tahap);
 *   - `isCarLike("lori") === true`.
 * - `src/vehicles/garage.ts`: `buyVehicle(vehicles, money, id, level = 1)`.
 *   Parameter ke-4 baharu. Jika `level < model.minLevel` → `{ ok: false, reason: "Perlu Lv.N" }`.
 * - `src/delivery/pallet.ts` (baharu, tulen):
 *   - `PALLET_ZONE_IDS: readonly string[]` — kilang kawasan industri sahaja;
 *   - `PALLET_REWARD_MIN`, `PALLET_REWARD_MAX` (RM, ganjaran asas setiap palet);
 *   - `PALLET_VOLUME`, `PALLET_WEIGHT`: `{ min: number; max: number }` (L, kg);
 *   - `isPallet(p: Packet): boolean`;
 *   - `generatePalletInbound(count, destinations, senderAddress, deps, now)` → `{ packets, targets }`;
 *   - `palletBatchFor(model?: VehicleModel): number` — lori → bilangan palet; lain → 0.
 * - `Packet.pallet?: boolean` (pilihan; simpanan lama kekal sah).
 * - `src/world/industrial.ts` (baharu, tulen; tiada React/three):
 *   - `INDUSTRIAL_AREA: { minX: number; maxX: number; minZ: number; maxZ: number }`;
 *   - `INDUSTRIAL_ROAD_WIDTH: number`;
 *   - `industrialRoadTiles(): RoadTile[]` (jenis `RoadTile` dari `road-tiles.ts`);
 *   - `INDUSTRIAL_ZONES: DeliveryZone[]` — kilang, id `zone-industri-N`.
 * - `src/lib/delivery-system.ts`:
 *   - `zoneById(id): DeliveryZone | undefined` mencari `DELIVERY_ZONES` dan `INDUSTRIAL_ZONES`;
 *   - `DELIVERY_ZONES` TIDAK berubah (kontrak 005/010).
 * - `interact(..., ctx)`:
 *   - `ctx.vehicle` menerima "lori"; `ctx.palletBatch?: number`;
 *   - di kilang, dalam lori, punggah semua palet kilang itu sekali gus: `action: "deliver"`, `reward` = jumlah.
 * - `src/vehicles/car.ts`: `carBody("lori")`.
 * - `playerCarFit("lori-kargo")` → `car-kit/delivery-flat` (Kenney Car Kit 3.1, CC0; lori kabin + dek rata);
 *   GLB × skala = `trafficCarSize(model)` (±3%), dan saiz itu hampir `carBody("lori")` (±10%).
 */
import { trafficCarSize } from "@/components/3d/car-models";
import { playerCarFit } from "@/components/3d/player-car-fit";
import { getWorldState, restoreWorld } from "@/components/3d/player/world-state";
import { ROAD_WIDTH, type RoadTile, WORLD_RING } from "@/components/3d/road-tiles";
import { resolveCircle, worldBoundary } from "@/components/3d/world-collision";
import { BULK_REWARD_MAX, BULK_ZONE_IDS, bulkBatchFor } from "@/delivery/bulk";
import { inHand, takeFromMotor } from "@/delivery/carry";
import {
  PALLET_REWARD_MAX,
  PALLET_REWARD_MIN,
  PALLET_VOLUME,
  PALLET_WEIGHT,
  PALLET_ZONE_IDS,
  generatePalletInbound,
  isPallet,
  palletBatchFor,
} from "@/delivery/pallet";
import { DELIVERY_ZONES, INBOUND_BATCH, createSession, interact, zoneById } from "@/lib/delivery-system";
import { DESK, deliveringTo, testDeps } from "@/test/delivery-fixtures";
import type { DeliverySession, DeliveryZone } from "@/types/delivery";
import { carBody, resolveCar } from "@/vehicles/car";
import { VEHICLE_CATALOG, type VehicleModel, isCarLike } from "@/vehicles/catalog";
import { rangeKm, refillCost } from "@/vehicles/energy";
import { buyVehicle, migrateVehicles, newGameVehicles } from "@/vehicles/garage";
import { dispatch, inboundBatchFor, loadOntoVehicle, scanPacket } from "@/warehouse/warehouse-logic";
import { INDUSTRIAL_AREA, INDUSTRIAL_ROAD_WIDTH, INDUSTRIAL_ZONES, industrialRoadTiles } from "@/world/industrial";
import { describe, expect, it } from "vitest";

// Corak sama seperti kontrak 008/032/042: tsconfig tiada jenis Node, jadi node:fs diimport secara dinamik.
const NODE_FS = "node:fs";
type NodeFs = { readFileSync(path: string, enc: "latin1"): string };
const { readFileSync } = (await import(/* @vite-ignore */ NODE_FS)) as NodeFs;

const LORI = "lori-kargo";
const lori = (): VehicleModel => {
  const list = VEHICLE_CATALOG.filter((m) => m.kind === "lori");
  if (list.length !== 1) throw new Error(`dijangka tepat satu lori, ada ${list.length}`);
  return list[0];
};
const vanModel = (): VehicleModel => {
  const v = VEHICLE_CATALOG.find((m) => m.kind === "van");
  if (!v) throw new Error("van tiada");
  return v;
};
const costPerKm = (m: VehicleModel) => refillCost(m, 0, m.capacity) / rangeKm(m, m.capacity);
const RNG_SPREAD = [0, 0.13, 0.27, 0.41, 0.55, 0.69, 0.83, 0.97];

function must(o: { ok: true; session: DeliverySession } | { ok: false; error: string }): DeliverySession {
  if (!o.ok) throw new Error(o.error);
  return o.session;
}

const factory = (i = 0): DeliveryZone => {
  const z = INDUSTRIAL_ZONES[i];
  if (!z) throw new Error(`kilang ${i} tiada`);
  return z;
};

/** Sesi menghantar `n` palet ke `zone`, dibina melalui fungsi gudang sebenar. */
function palletRun(n: number, zone = factory(), now = 1_000): DeliverySession {
  const deps = testDeps(RNG_SPREAD);
  const batch = generatePalletInbound(n, [zone], DESK.name, deps, now);
  let s: DeliverySession = { ...createSession(), inbound: batch.packets, targets: batch.targets };
  for (const p of batch.packets) s = must(scanPacket(s, p.id, now));
  for (const p of batch.packets) s = must(loadOntoVehicle(s, p.id, lori().cargo, deps.createId, now));
  return must(dispatch(s, now));
}

/** Segi empat jubin jalan dalam koordinat dunia. */
function tileRect(t: RoadTile) {
  const hx = (t.axis === "z" ? t.w : t.len) / 2;
  const hz = (t.axis === "z" ? t.len : t.w) / 2;
  return { minX: t.x - hx, maxX: t.x + hx, minZ: t.z - hz, maxZ: t.z + hz };
}
type R = ReturnType<typeof tileRect>;
const touches = (a: R, b: R, gap = 0.5) =>
  a.minX <= b.maxX + gap && b.minX <= a.maxX + gap && a.minZ <= b.maxZ + gap && b.minZ <= a.maxZ + gap;
const distTo = (r: R, p: { x: number; z: number }) =>
  Math.hypot(Math.max(r.minX - p.x, 0, p.x - r.maxX), Math.max(r.minZ - p.z, 0, p.z - r.maxZ));

describe("katalog: lori", () => {
  it("tepat satu lori: petrol, tahap 1, id lori-kargo, nama tanpa jenama; serupa kereta", () => {
    const l = lori();
    expect(l.id).toBe(LORI);
    expect(l.energy).toBe("petrol");
    expect(l.tier).toBe(1);
    expect(l.name).not.toMatch(/Isuzu|Hino|Mitsubishi|Fuso|Daihatsu|Toyota|Nissan|Volvo|Scania/i);
    expect(isCarLike("lori")).toBe(true);
  });

  it("pertukaran: lebih mahal, lebih perlahan, pecutan lebih lemah dan lebih mahal sekilometer daripada van", () => {
    const l = lori();
    const v = vanModel();
    expect(l.price).toBeGreaterThan(v.price);
    expect(l.topSpeed).toBeLessThan(v.topSpeed);
    expect(l.accel).toBeLessThan(v.accel);
    expect(costPerKm(l)).toBeGreaterThan(costPerKm(v));
  });

  it("muatan ≥ 2000 L dan ≥ 1500 kg; palet terkecil TIDAK muat dalam mana-mana kenderaan lain", () => {
    const l = lori();
    expect(l.cargo.maxVolume).toBeGreaterThanOrEqual(2000);
    expect(l.cargo.maxWeight).toBeGreaterThanOrEqual(1500);
    for (const m of VEHICLE_CATALOG.filter((x) => x.kind !== "lori"))
      expect(PALLET_VOLUME.min, m.id).toBeGreaterThan(m.cargo.maxVolume);
  });

  it("syarat tahap (Pelan 022): basikal 1 < motor < kereta < van < lori ≤ 20", () => {
    const tahap = (kind: string) => VEHICLE_CATALOG.filter((m) => m.kind === kind).map((m) => m.minLevel ?? 1);
    const susunan = ["basikal", "motor", "kereta", "van", "lori"].map(tahap);
    expect(susunan[0]).toEqual([1]);
    for (let i = 1; i < susunan.length; i++)
      expect(Math.min(...susunan[i])).toBeGreaterThan(Math.max(...susunan[i - 1]));
    expect(lori().minLevel).toBeLessThanOrEqual(20);
  });

  it("garaj: beli ditolak di bawah tahap ('Perlu Lv.N') walaupun wang cukup; lulus pada tahap itu", () => {
    const l = lori();
    const need = l.minLevel ?? 1;
    const fresh = newGameVehicles();
    expect(fresh.vehicles.find((x) => x.id === LORI)?.owned).toBe(false);
    const low = buyVehicle(fresh.vehicles, l.price * 2, LORI, need - 1);
    expect(low).toEqual({ ok: false, reason: `Perlu Lv.${need}` });
    // Tanpa tahap = Lv.1: lori ditolak; van tidak memerlukan tahap lori.
    expect(buyVehicle(fresh.vehicles, l.price * 2, LORI).ok).toBe(false);
    expect(buyVehicle(fresh.vehicles, vanModel().price, vanModel().id, need - 1).ok).toBe(true);
    const ok = buyVehicle(fresh.vehicles, l.price + 77, LORI, need);
    if (!ok.ok) throw new Error(ok.reason);
    expect(ok.money).toBe(77);
    expect(ok.vehicles.find((x) => x.id === LORI)?.owned).toBe(true);
  });

  it("simpanan lama tanpa lori: lori ditambah belum dimiliki; kenderaan aktif kekal", () => {
    const fresh = newGameVehicles();
    const old = fresh.vehicles.filter((x) => x.id !== LORI);
    const migrated = migrateVehicles(old, fresh.activeVehicleId);
    expect(migrated.vehicles.find((x) => x.id === LORI)?.owned).toBe(false);
    expect(migrated.activeVehicleId).toBe(fresh.activeVehicleId);
  });

  it("kumpulan gudang: lori 4–8 palet (kes terburuk muat); parsel biasa kekal INBOUND_BATCH; tiada kotak pukal", () => {
    const l = lori();
    const n = palletBatchFor(l);
    expect(Number.isInteger(n)).toBe(true);
    expect(n).toBeGreaterThanOrEqual(4);
    expect(n).toBeLessThanOrEqual(8);
    expect(n * PALLET_VOLUME.max).toBeLessThanOrEqual(l.cargo.maxVolume);
    expect(n * PALLET_WEIGHT.max).toBeLessThanOrEqual(l.cargo.maxWeight);
    expect(inboundBatchFor(l)).toBe(INBOUND_BATCH);
    expect(bulkBatchFor(l)).toBe(0);
    expect(palletBatchFor(undefined)).toBe(0);
    for (const m of VEHICLE_CATALOG.filter((x) => x.kind !== "lori")) expect(palletBatchFor(m), m.id).toBe(0);
  });
});

describe("kawasan industri timur", () => {
  it("kawasan di luar jalan lingkar timur, cukup luas, tidak terlalu jauh", () => {
    const a = INDUSTRIAL_AREA;
    expect(a.minX).toBeGreaterThanOrEqual(WORLD_RING + ROAD_WIDTH / 2);
    expect(a.maxX).toBeLessThanOrEqual(WORLD_RING + 180);
    expect(a.maxX - a.minX).toBeGreaterThanOrEqual(100);
    expect(a.maxZ - a.minZ).toBeGreaterThanOrEqual(120);
    expect(a.minZ).toBeGreaterThanOrEqual(-WORLD_RING - ROAD_WIDTH / 2);
    expect(a.maxZ).toBeLessThanOrEqual(WORLD_RING + ROAD_WIDTH / 2);
  });

  it("jalan industri ≥ 18 m (≥ 1.5 × jalan bandar); semua jubin dalam kawasan atau menyambung jalan lingkar", () => {
    const tiles = industrialRoadTiles();
    expect(tiles.length).toBeGreaterThan(0);
    expect(INDUSTRIAL_ROAD_WIDTH).toBeGreaterThanOrEqual(18);
    expect(INDUSTRIAL_ROAD_WIDTH).toBeGreaterThanOrEqual(ROAD_WIDTH * 1.5);
    for (const t of tiles) {
      expect(t.w, `${t.x},${t.z}`).toBe(INDUSTRIAL_ROAD_WIDTH);
      const r = tileRect(t);
      expect(r.minX, `${t.x},${t.z}`).toBeGreaterThanOrEqual(WORLD_RING - ROAD_WIDTH / 2 - 0.5);
      expect(r.maxX, `${t.x},${t.z}`).toBeLessThanOrEqual(INDUSTRIAL_AREA.maxX + 0.5);
    }
  });

  it("rangkaian jalan industri bersambung ke jalan lingkar dan sampai ke setiap kilang", () => {
    const rects = industrialRoadTiles().map(tileRect);
    const ring = { minX: WORLD_RING - ROAD_WIDTH / 2, maxX: WORLD_RING + ROAD_WIDTH / 2, minZ: -999, maxZ: 999 };
    const seen = new Set<number>();
    const queue = rects.flatMap((r, i) => (touches(r, ring) ? [i] : []));
    expect(queue.length, "tiada jubin menyentuh jalan lingkar").toBeGreaterThan(0);
    for (const i of queue) seen.add(i);
    while (queue.length) {
      const i = queue.shift() as number;
      rects.forEach((r, j) => {
        if (!seen.has(j) && touches(rects[i], r)) {
          seen.add(j);
          queue.push(j);
        }
      });
    }
    expect(seen.size, "jubin terasing").toBe(rects.length);
    for (const z of INDUSTRIAL_ZONES) {
      const d = Math.min(...rects.map((r) => distTo(r, z.position)));
      expect(d, `${z.id}: jarak pintu ke jalan`).toBeLessThanOrEqual(12);
    }
  });

  it("setiap kilang ada dok (`parking`) muat lori, dalam kawasan, dekat jalan dan tidak disekat sempadan", () => {
    const rects = industrialRoadTiles().map(tileRect);
    const body = carBody("lori");
    for (const z of INDUSTRIAL_ZONES) {
      const p = z.parking;
      expect(p, `${z.id}: dok`).toBeDefined();
      if (!p) continue;
      const long = 2 * Math.max(p.halfX, p.halfZ);
      const short = 2 * Math.min(p.halfX, p.halfZ);
      expect(long, `${z.id}: panjang dok`).toBeGreaterThanOrEqual(body.length);
      expect(short, `${z.id}: lebar dok`).toBeGreaterThanOrEqual(body.width);
      expect(p.x - p.halfX, z.id).toBeGreaterThanOrEqual(INDUSTRIAL_AREA.minX);
      expect(p.x + p.halfX, z.id).toBeLessThanOrEqual(INDUSTRIAL_AREA.maxX);
      expect(p.z - p.halfZ, z.id).toBeGreaterThanOrEqual(INDUSTRIAL_AREA.minZ);
      expect(p.z + p.halfZ, z.id).toBeLessThanOrEqual(INDUSTRIAL_AREA.maxZ);
      expect(Math.min(...rects.map((r) => distTo(r, p))), `${z.id}: dok ke jalan`).toBeLessThanOrEqual(14);
      expect(resolveCircle(p, 1, worldBoundary()).hit, `${z.id}: dok`).toBe(false);
    }
  });

  it("≥ 3 kilang: id zone-industri-N, alamat penghantaran industri tanpa penerima di rumah, dalam kawasan", () => {
    expect(INDUSTRIAL_ZONES.length).toBeGreaterThanOrEqual(3);
    const ids = new Set<string>();
    for (const z of INDUSTRIAL_ZONES) {
      expect(z.id).toMatch(/^zone-industri-\d+$/);
      expect(z.type).toBe("delivery");
      expect(z.areaCode).toBe("industri");
      expect(z.receiverHome).toBe(false);
      expect(z.position.x).toBeGreaterThan(INDUSTRIAL_AREA.minX);
      expect(z.position.x).toBeLessThan(INDUSTRIAL_AREA.maxX);
      expect(z.position.z).toBeGreaterThan(INDUSTRIAL_AREA.minZ);
      expect(z.position.z).toBeLessThan(INDUSTRIAL_AREA.maxZ);
      ids.add(z.id);
      expect(zoneById(z.id)).toBe(z);
    }
    expect(ids.size).toBe(INDUSTRIAL_ZONES.length);
    expect(zoneById("zone-delivery-3")).toBe(DELIVERY_ZONES.find((z) => z.id === "zone-delivery-3"));
    expect(zoneById("tiada")).toBeUndefined();
    // Kilang bukan sebahagian DELIVERY_ZONES (kontrak 005/010 kekal) dan bukan alamat pukal (kontrak 042).
    for (const z of INDUSTRIAL_ZONES) {
      expect(DELIVERY_ZONES.map((d) => d.id)).not.toContain(z.id);
      expect(BULK_ZONE_IDS).not.toContain(z.id);
    }
  });

  it("sempadan dunia: jalan dan kilang industri boleh dicapai; luar kawasan kekal tertutup", () => {
    const walls = worldBoundary();
    for (const t of industrialRoadTiles()) {
      expect(resolveCircle({ x: t.x, z: t.z }, 1.2, walls).hit, `jalan ${t.x},${t.z}`).toBe(false);
    }
    for (const z of INDUSTRIAL_ZONES) expect(resolveCircle(z.position, 0.4, walls).hit, z.id).toBe(false);
    const a = INDUSTRIAL_AREA;
    expect(resolveCircle({ x: a.maxX + 25, z: (a.minZ + a.maxZ) / 2 }, 1, walls).hit).toBe(true);
    // Timur jalan lingkar tetapi di luar kawasan industri (utara atau selatan): tertutup.
    const outsideZ = a.maxZ + 25 < WORLD_RING ? a.maxZ + 25 : a.minZ - 25;
    expect(resolveCircle({ x: (a.minX + a.maxX) / 2, z: outsideZ }, 1, walls).hit).toBe(true);
    // Sempadan barat, utara dan selatan bandar tidak berubah.
    expect(resolveCircle({ x: -(WORLD_RING + 25), z: 0 }, 1, walls).hit).toBe(true);
    expect(resolveCircle({ x: 0, z: WORLD_RING + 25 }, 1, walls).hit).toBe(true);
  });

  it("muat semula di kawasan industri: kedudukan kenderaan tidak dikepit ke bandar", () => {
    const z = factory();
    const before = getWorldState();
    try {
      restoreWorld({ pos: { ...z.position }, onFoot: false, motor: { x: z.position.x, z: z.position.z, heading: 1 } });
      const w = getWorldState();
      expect(w.motor.x).toBeCloseTo(z.position.x, 6);
      expect(w.motor.z).toBeCloseTo(z.position.z, 6);
      // Kedudukan mustahil (jauh di luar dunia) masih dikepit.
      restoreWorld({ pos: { x: 0, z: 0 }, onFoot: true, motor: { x: 5000, z: 0, heading: 0 } });
      expect(getWorldState().motor.x).toBeLessThanOrEqual(INDUSTRIAL_AREA.maxX);
    } finally {
      restoreWorld(before);
    }
  });
});

describe("palet", () => {
  it("alamat palet = kilang industri sahaja (≥ 3)", () => {
    expect(PALLET_ZONE_IDS.length).toBeGreaterThanOrEqual(3);
    const factories = INDUSTRIAL_ZONES.map((z) => z.id);
    for (const id of PALLET_ZONE_IDS) expect(factories).toContain(id);
  });

  it("generatePalletInbound: semua palet, prabayar tanpa COD, isi padu dan berat dalam julat, ke kilang", () => {
    expect(PALLET_VOLUME.min).toBeLessThan(PALLET_VOLUME.max);
    expect(PALLET_WEIGHT.min).toBeGreaterThanOrEqual(100);
    expect(PALLET_WEIGHT.max).toBeLessThanOrEqual(500);
    const zones = INDUSTRIAL_ZONES.filter((z) => PALLET_ZONE_IDS.includes(z.id));
    const { packets, targets } = generatePalletInbound(40, zones, DESK.name, testDeps(RNG_SPREAD), 1_000);
    expect(packets).toHaveLength(40);
    for (const p of packets) {
      expect(isPallet(p), p.id).toBe(true);
      expect(p.bulk === true, p.id).toBe(false);
      expect(p.status).toBe("received");
      expect(p.paymentMethod).toBe("prepaid");
      expect(p.codAmount).toBe(0);
      expect(p.volume).toBeGreaterThanOrEqual(PALLET_VOLUME.min);
      expect(p.volume).toBeLessThanOrEqual(PALLET_VOLUME.max);
      expect(p.weight).toBeGreaterThanOrEqual(PALLET_WEIGHT.min);
      expect(p.weight).toBeLessThanOrEqual(PALLET_WEIGHT.max);
      expect(PALLET_ZONE_IDS).toContain(targets[p.id]);
    }
    expect(new Set(Object.values(targets)).size).toBeGreaterThan(1);
  });

  it("parsel biasa dan simpanan lama bukan palet", () => {
    for (const p of deliveringTo([DELIVERY_ZONES[1]]).cargo) expect(isPallet(p)).toBe(false);
  });

  it("ganjaran asas palet sentiasa melebihi kotak pukal, ≤ RM100 (Pelan 022: lori tidak lagi 5 kali van)", () => {
    expect(PALLET_REWARD_MIN).toBeGreaterThan(BULK_REWARD_MAX);
    expect(PALLET_REWARD_MAX).toBeGreaterThanOrEqual(PALLET_REWARD_MIN);
    expect(PALLET_REWARD_MAX).toBeLessThanOrEqual(100);
  });
});

describe("gudang: kumpulan palet", () => {
  it("lori di meja gudang kosong: kumpulan palet palletBatch, semua ke kilang", () => {
    const n = palletBatchFor(lori());
    const r = interact(createSession(), DESK, 1_000, testDeps(RNG_SPREAD), {
      onFoot: true,
      vehicle: "lori",
      palletBatch: n,
    });
    expect(r.result.action).toBe("open_warehouse");
    const pallets = r.session.inbound.filter(isPallet);
    expect(pallets).toHaveLength(n);
    for (const p of pallets) expect(PALLET_ZONE_IDS).toContain(r.session.targets[p.id]);
  });

  it("tukar dari lori ke motor dengan palet tertinggal: parsel biasa dijana, palet kekal (tiada kebuntuan)", () => {
    const deps = testDeps(RNG_SPREAD);
    const withPallets = interact(createSession(), DESK, 1_000, deps, { onFoot: true, vehicle: "lori", palletBatch: 5 });
    const closed = { ...withPallets.session, panelOpen: false, cooldownUntil: 0 };
    const r = interact(closed, DESK, 2_000, deps, { onFoot: true, vehicle: "motor" });
    expect(r.session.inbound.filter((p) => !isPallet(p))).toHaveLength(INBOUND_BATCH);
    expect(r.session.inbound.filter(isPallet)).toHaveLength(5);
  });

  it("parsel biasa tidak pernah dihantar ke kilang industri", () => {
    const r = interact(createSession(), DESK, 1_000, testDeps(RNG_SPREAD), { onFoot: true, vehicle: "motor" });
    for (const id of Object.values(r.session.targets)) expect(id).not.toMatch(/^zone-industri-/);
  });
});

describe("punggah palet di kilang", () => {
  it("bertolak: palet kekal dalam lori; tidak boleh diangkat dengan tangan", () => {
    const s = palletRun(4);
    expect(s.phase).toBe("delivering");
    expect(inHand(s)).toEqual([]);
    expect(inHand(takeFromMotor(s, factory().position, 2_000))).toEqual([]);
  });

  it("dalam lori di kilang: semua palet kilang itu dipunggah sekali gus; ganjaran = jumlah dalam julat", () => {
    const deps = testDeps(RNG_SPREAD);
    const here = palletRun(3, factory(0));
    const r = interact(here, factory(0), 3_000, deps, { onFoot: false, vehicle: "lori" });
    expect(r.result.action).toBe("deliver");
    const pallets = r.session.cargo.filter(isPallet);
    expect(pallets).toHaveLength(3);
    for (const p of pallets) expect(p.status, p.id).toBe("delivered");
    expect(r.result.reward ?? 0).toBeGreaterThanOrEqual(3 * PALLET_REWARD_MIN);
    expect(r.result.reward ?? 0).toBeLessThanOrEqual(3 * PALLET_REWARD_MAX);
    expect(r.session.handover ?? null).toBeNull();
  });

  it("palet ke kilang lain tidak dipunggah di sini", () => {
    const deps = testDeps(RNG_SPREAD);
    const batch = generatePalletInbound(2, [factory(1)], DESK.name, deps, 1_000);
    let s: DeliverySession = { ...createSession(), inbound: batch.packets, targets: batch.targets };
    for (const p of batch.packets) s = must(scanPacket(s, p.id, 1_000));
    for (const p of batch.packets) s = must(loadOntoVehicle(s, p.id, lori().cargo, deps.createId, 1_000));
    s = must(dispatch(s, 1_000));
    const r = interact(s, factory(0), 3_000, deps, { onFoot: false, vehicle: "lori" });
    expect(r.result.action).not.toBe("deliver");
    for (const p of r.session.cargo) expect(p.status).toBe("out_for_delivery");
  });

  it("berjalan kaki di kilang dengan palet dalam lori: mesej 'Naik lori untuk punggah palet'", () => {
    const r = interact(palletRun(2), factory(0), 3_000, testDeps(), { onFoot: true, vehicle: "lori" });
    expect(r.result.action).not.toBe("deliver");
    expect(r.result.message).toBe("Naik lori untuk punggah palet");
  });

  it("dalam lori di alamat bandar: mesej 'Keluar dari lori dahulu'", () => {
    const s = deliveringTo([DELIVERY_ZONES[1]]);
    const r = interact(s, DELIVERY_ZONES[1], 5_000, testDeps(), { onFoot: false, vehicle: "lori" });
    expect(r.result.message).toBe("Keluar dari lori dahulu");
  });
});

describe("badan dan model lori", () => {
  it("lori 6.5–8.0 × 2.2–2.5 m; kereta dan van tidak berubah", () => {
    expect(carBody("kereta")).toEqual({ length: 4.4, width: 1.8 });
    const van = carBody("van");
    expect(van.length).toBeGreaterThanOrEqual(4.7);
    expect(van.length).toBeLessThanOrEqual(4.9);
    const b = carBody("lori");
    expect(b.length).toBeGreaterThanOrEqual(6.5);
    expect(b.length).toBeLessThanOrEqual(8.0);
    expect(b.width).toBeGreaterThanOrEqual(2.2);
    expect(b.width).toBeLessThanOrEqual(2.5);
  });

  it("dinding 3.2 m di hadapan: van bebas, lori berlanggar", () => {
    const state = { x: 0, z: 0, heading: 0 };
    const wall = { minX: -1, maxX: 1, minZ: 3.2, maxZ: 4 };
    expect(resolveCar(state, [wall], carBody("van")).hit).toBe(false);
    expect(resolveCar(state, [wall], carBody("lori")).hit).toBe(true);
  });

  it("playerCarFit(lori) → car-kit/delivery-flat; GLB × skala = trafficCarSize (±3%); panjang hampir badan fizik", () => {
    const fit = playerCarFit(LORI);
    expect(fit.model).toBe("car-kit/delivery-flat");
    const bin = readFileSync(`public/models/${fit.model}.glb`, "latin1");
    const u32 = (o: number) =>
      (bin.charCodeAt(o) |
        (bin.charCodeAt(o + 1) << 8) |
        (bin.charCodeAt(o + 2) << 16) |
        (bin.charCodeAt(o + 3) << 24)) >>>
      0;
    type N = { mesh?: number; translation?: number[]; children?: number[] };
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
    const body = carBody("lori");
    expect(Math.abs(target.d - body.length) / body.length).toBeLessThanOrEqual(0.1);
    expect(Math.abs(target.w - body.width) / body.width).toBeLessThanOrEqual(0.1);
  });
});
