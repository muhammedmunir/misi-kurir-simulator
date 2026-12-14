import { parcelToPacket, sameHeld } from "@/bersama/online-parcel";
import { ONLINE_DESK, RoomDelivery } from "@/bersama/room-delivery";
import { type AwayEntry, HOLD_MS, RoomHost } from "@/bersama/room-host";
import { STARTING_MONEY } from "@/data/economy";
/**
 * Kontrak Pelan 049 — sambung semula, tahan muatan 60 s, kedudukan bersih selepas lobi, mesej pelayan.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Keputusan pemilik (2026-12-13): putus sambungan → klien cuba semula secara automatik (~30 s) dan kekal di
 * bandar; pelayan menahan parsel dan kedudukan pemain 60 s; isu terbuka 047b/048 (papan landskap, label nama,
 * aksesibiliti lobi/papan, serah senyap) diselesaikan; ujian sebenar Redmi 9 oleh Claude selepas merge.
 *
 * API dituntut:
 * - `src/online/protocol.ts`: `ActMessage` menambah `{ t: "act", a: "lobi" }` (pemain tiada di bandar: lepaskan
 *   muatan + padam kedudukan); `ServerMessage` menambah `{ t: "held", p: Parcel[] }` (muatan pemain yang dipegang
 *   pelayan, dihantar kepada soket itu sahaja selepas setiap `welcome`); `ErrorCode` menambah `"pelayan"`.
 *   `PROTOCOL_VERSION` kekal 1; kontrak 047a/047b/048 tidak berubah.
 * - `src/online/reconnect.ts` (sempadan 047a S): `RECONNECT_DELAYS_MS`, `reconnectDelay(n)` → ms atau `null`.
 * - `src/bersama/room-host.ts`: `HOLD_MS = 60_000`; jenis `AwayEntry = [playerId, until, pos | null]`;
 *   `new RoomHost(code, createdAt, snapshot?, delivery?, away?)`; `awaySnapshot()`; `sweep(now)` → `Outbound[]`;
 *   `leave(socket, now, keep = false)` — `keep` = putus tidak bersih (kod tutup selain 1000) → tahan 60 s;
 *   `act(..., { a: "lobi" })`; `hello` menghantar `held` dan menggunakan entri `away` yang belum tamat.
 * - `src/bersama/online-parcel.ts`: `sameHeld(session, held)`.
 */
import { createSession } from "@/lib/delivery-system";
import type { PosMessage } from "@/online/presence";
import {
  type HelloMessage,
  PROTOCOL_VERSION,
  type Parcel,
  type ServerMessage,
  errorText,
  parseClientMessage,
} from "@/online/protocol";
import { RECONNECT_DELAYS_MS, reconnectDelay } from "@/online/reconnect";
import type { Outbound } from "@/online/room-core";
import { SCOOTER_ID } from "@/vehicles/catalog";
import { describe, expect, it } from "vitest";

const A = "00000000-0000-4000-8000-000000000001";
const B = "00000000-0000-4000-8000-000000000002";
const T = 1_000_000;
const hello = (playerId: string, name: string): HelloMessage => ({
  t: "hello",
  v: PROTOCOL_VERSION,
  playerId,
  secret: "1".repeat(32),
  name,
});
const pos = (x: number, z: number, seq: number, vk: PosMessage["vk"] = "kaki"): PosMessage => ({
  t: "pos",
  x,
  z,
  h: 0,
  vk,
  s: 0,
  seq,
});
const to = (out: Outbound[], socket: string): ServerMessage[] =>
  out.filter((o) => o.to.includes(socket)).map((o) => o.msg);
const pools = (out: Outbound[], socket: string) => to(out, socket).flatMap((m) => (m.t === "pool" ? [m.p] : []));

/** A (soket a1) di meja gudang memegang satu parsel; B (b1) di lobi. Seed tetap supaya kolam deterministik. */
function setup() {
  const h = new RoomHost("ABCDEF", 0, undefined, new RoomDelivery(42).snapshot());
  expect(h.hello("a1", hello(A, "Ali"), "hA", T).ok).toBe(true);
  expect(h.hello("b1", hello(B, "Siti"), "hB", T).ok).toBe(true);
  expect(to(h.pos("a1", pos(ONLINE_DESK.x, ONLINE_DESK.z, 1), T), "a1")).toEqual([]);
  const parcel = [...h.deliverySnapshot().pool].sort((x, y) => x.w - y.w)[0];
  const r = h.act("a1", { t: "act", a: "load", id: parcel.id, vm: SCOOTER_ID }, T + 100);
  expect(r && to(r.out, "a1")[0]).toMatchObject({ t: "result", a: "load", ok: true });
  return { h, parcel };
}

describe("A — protokol", () => {
  it("act lobi diterima; mesej lain kekal", () => {
    expect(parseClientMessage(JSON.stringify({ t: "act", a: "lobi" }))).toEqual({ t: "act", a: "lobi" });
    expect(parseClientMessage(JSON.stringify({ t: "act", a: "drop" }))).toEqual({ t: "act", a: "drop" });
    expect(parseClientMessage(JSON.stringify({ t: "act", a: "lobi2" }))).toBeNull();
    expect(PROTOCOL_VERSION).toBe(1);
  });

  it("held ialah mesej pelayan; ralat pelayan menerangkan had harian dan mod solo", () => {
    const held: ServerMessage = { t: "held", p: [] };
    expect(held.t).toBe("held");
    const text = errorText("pelayan");
    expect(text).toMatch(/had harian/i);
    expect(text).toMatch(/8:00/);
    expect(text).toMatch(/solo/i);
  });
});

describe("B — RoomHost: tahan muatan dan kedudukan 60 s", () => {
  it("HOLD_MS", () => {
    expect(HOLD_MS).toBe(60_000);
  });

  it("putus tidak bersih: muatan ditahan (tiada pool), entri away dengan kedudukan terakhir", () => {
    const { h, parcel } = setup();
    const out = h.leave("a1", T + 1000, true);
    expect(to(out, "b1")).toContainEqual({ t: "leave", id: A });
    expect(out.some((o) => o.msg.t === "pool")).toBe(false);
    expect(h.deliverySnapshot().pool.some((p) => p.id === parcel.id)).toBe(false);
    expect(h.awaySnapshot()).toEqual([
      [A, T + 1000 + HOLD_MS, expect.objectContaining({ x: ONLINE_DESK.x, z: ONLINE_DESK.z, seq: 1 })],
    ]);
  });

  it("tutup bersih (keep tiada) kekal seperti 048: muatan terus ke kolam, tiada entri away", () => {
    const { h, parcel } = setup();
    const out = h.leave("a1", T + 1000);
    expect(pools(out, "b1").some((p) => p.some((x) => x.id === parcel.id))).toBe(true);
    expect(h.awaySnapshot()).toEqual([]);
  });

  it("kembali dalam 60 s: welcome, held dengan parsel, kedudukan dipulihkan, seq diteruskan", () => {
    const { h, parcel } = setup();
    h.leave("a1", T + 1000, true);
    const r = h.hello("a2", hello(A, "Ali"), "hA", T + 30_000);
    expect(r.ok).toBe(true);
    const mine = to(r.out, "a2");
    expect(mine[0]).toMatchObject({ t: "welcome", you: A });
    expect(mine).toContainEqual({ t: "held", p: [parcel] });
    expect(to(r.out, "b1")).not.toContainEqual(expect.objectContaining({ t: "held" }));
    expect(h.posOf("a2")).toMatchObject({ x: ONLINE_DESK.x, z: ONLINE_DESK.z, seq: 1 });
    expect(h.awaySnapshot()).toEqual([]);
    expect(to(h.pos("a2", pos(ONLINE_DESK.x, ONLINE_DESK.z, 2), T + 30_100), "a2")).toEqual([]);
    expect(h.posOf("a2")?.seq).toBe(2);
    expect(h.deliverySnapshot().pool.some((p) => p.id === parcel.id)).toBe(false);
  });

  it("pemain baharu atau tanpa muatan: held kosong tetap dihantar", () => {
    const h = new RoomHost("ABCDEF", 0, undefined, new RoomDelivery(7).snapshot());
    const r = h.hello("a1", hello(A, "Ali"), "hA", T);
    expect(to(r.out, "a1")).toContainEqual({ t: "held", p: [] });
  });

  it("sweep: tamat tepat pada until → muatan ke kolam untuk ahli bersambung, entri dipadam", () => {
    const { h, parcel } = setup();
    h.leave("a1", T, true);
    expect(h.sweep(T + HOLD_MS - 1)).toEqual([]);
    const out = h.sweep(T + HOLD_MS);
    expect(out).toHaveLength(1);
    expect(out[0].to).toEqual(["b1"]);
    expect(out[0].msg.t).toBe("pool");
    expect(pools(out, "b1")[0].some((p) => p.id === parcel.id)).toBe(true);
    expect(h.awaySnapshot()).toEqual([]);
    expect(h.sweep(T + HOLD_MS + 1)).toEqual([]);

    const r = h.hello("a2", hello(A, "Ali"), "hA", T + HOLD_MS + 5);
    expect(to(r.out, "a2")).toContainEqual({ t: "held", p: [] });
    expect(h.posOf("a2")).toBeUndefined();
  });

  it("hello selepas tamat tanpa sweep: hello sendiri melepaskan muatan (held kosong, pool memuatkannya)", () => {
    const { h, parcel } = setup();
    h.leave("a1", T, true);
    const r = h.hello("a2", hello(A, "Ali"), "hA", T + HOLD_MS + 5);
    expect(to(r.out, "a2")).toContainEqual({ t: "held", p: [] });
    expect(pools(r.out, "a2").some((p) => p.some((x) => x.id === parcel.id))).toBe(true);
    expect(pools(r.out, "b1").some((p) => p.some((x) => x.id === parcel.id))).toBe(true);
    expect(h.posOf("a2")).toBeUndefined();
    expect(h.awaySnapshot()).toEqual([]);
  });

  it("sweep tanpa ahli bersambung: muatan tetap dilepaskan, tiada outbound", () => {
    const { h, parcel } = setup();
    h.leave("b1", T + 10);
    h.leave("a1", T + 20, true);
    expect(h.sweep(T + 20 + HOLD_MS)).toEqual([]);
    expect(h.deliverySnapshot().pool.some((p) => p.id === parcel.id)).toBe(true);
    expect(h.awaySnapshot()).toEqual([]);
  });

  it("lobi: muatan ke kolam, kedudukan dipadam, pos seterusnya diuji dengan radius mula", () => {
    const { h, parcel } = setup();
    const r = h.act("a1", { t: "act", a: "lobi" }, T + 200);
    expect(r?.changed).toBe(true);
    expect(r && to(r.out, "a1")).toContainEqual({ t: "result", a: "lobi", ok: true, money: STARTING_MONEY, xp: 0 });
    expect(r && pools(r.out, "b1").some((p) => p.some((x) => x.id === parcel.id))).toBe(true);
    expect(h.posOf("a1")).toBeUndefined();
    // 29 m dalam 50 ms tidak munasabah dari meja, tetapi sah sebagai kemunculan semula di titik mula.
    expect(to(h.pos("a1", pos(0, 0, 2), T + 250), "a1")).toEqual([]);
    expect(h.posOf("a1")).toMatchObject({ x: 0, z: 0, seq: 2 });
  });

  it("lobi tanpa muatan: tiada pool; leave tidak bersih selepas lobi tanpa kedudukan → tiada entri away", () => {
    const h = new RoomHost("ABCDEF", 0, undefined, new RoomDelivery(42).snapshot());
    h.hello("a1", hello(A, "Ali"), "hA", T);
    h.hello("b1", hello(B, "Siti"), "hB", T);
    const r = h.act("a1", { t: "act", a: "lobi" }, T + 10);
    expect(r?.out.some((o) => o.msg.t === "pool")).toBe(false);
    expect(r?.changed).toBe(false);
    h.leave("a1", T + 20, true);
    expect(h.awaySnapshot()).toEqual([]);
  });

  it("soket separuh terbuka diganti oleh soket baharu: held dan kedudukan dibawa ke soket baharu", () => {
    const { h, parcel } = setup();
    const r = h.hello("a2", hello(A, "Ali"), "hA", T + 5000);
    expect(r.close).toEqual(["a1"]);
    expect(to(r.out, "a2")).toContainEqual({ t: "held", p: [parcel] });
    expect(h.posOf("a2")).toMatchObject({ x: ONLINE_DESK.x, z: ONLINE_DESK.z, seq: 1 });
    expect(h.leave("a1", T + 5100, true)).toEqual([]);
    expect(h.awaySnapshot()).toEqual([]);
  });

  it("snapshot untuk hibernasi: away bertahan JSON dan digunakan oleh hello", () => {
    const { h, parcel } = setup();
    h.leave("a1", T + 1000, true);
    const room = JSON.parse(JSON.stringify(h.snapshot()));
    const delivery = JSON.parse(JSON.stringify(h.deliverySnapshot()));
    const away = JSON.parse(JSON.stringify(h.awaySnapshot())) as AwayEntry[];
    const copy = new RoomHost("ABCDEF", 0, room, delivery, away);
    expect(copy.awaySnapshot()).toEqual(h.awaySnapshot());
    const r = copy.hello("a2", hello(A, "Ali"), "hA", T + 2000);
    expect(to(r.out, "a2")).toContainEqual({ t: "held", p: [parcel] });
    expect(copy.posOf("a2")).toMatchObject({ x: ONLINE_DESK.x, z: ONLINE_DESK.z });
  });
});

describe("C — jadual sambung semula", () => {
  it("1, 2, 4, 8, 15 s; jumlah ≤ 30 s dan dalam tempoh tahan pelayan", () => {
    expect(RECONNECT_DELAYS_MS).toEqual([1000, 2000, 4000, 8000, 15000]);
    expect(RECONNECT_DELAYS_MS.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(30_000);
    expect(RECONNECT_DELAYS_MS.reduce((a, b) => a + b, 0)).toBeLessThan(HOLD_MS);
    expect(reconnectDelay(0)).toBe(1000);
    expect(reconnectDelay(4)).toBe(15000);
    expect(reconnectDelay(5)).toBeNull();
    expect(reconnectDelay(-1)).toBeNull();
  });
});

describe("D — sameHeld: muatan tempatan sepadan dengan pelayan", () => {
  const parcel = (id: string): Parcel => ({
    id,
    tn: `MKS${id}`,
    zone: "zone-delivery-1",
    name: "N",
    w: 1,
    v: 1,
    cod: 0,
  });
  const withCargo = (...packets: ReturnType<typeof parcelToPacket>[]) => ({ ...createSession(), cargo: packets });

  it("set id kargo belum dihantar = set id held (susunan tidak penting)", () => {
    const p1 = parcelToPacket(parcel("p1"), T);
    const p2 = parcelToPacket(parcel("p2"), T);
    const done = { ...parcelToPacket(parcel("p3"), T), status: "delivered" as const };
    expect(sameHeld(withCargo(p1, p2, done), [parcel("p2"), parcel("p1")])).toBe(true);
    expect(sameHeld(withCargo(p1, done), [parcel("p1")])).toBe(true);
    expect(sameHeld(withCargo(), [])).toBe(true);
    expect(sameHeld(withCargo(done), [])).toBe(true);
  });

  it("berbeza → false", () => {
    const p1 = parcelToPacket(parcel("p1"), T);
    expect(sameHeld(withCargo(p1), [])).toBe(false);
    expect(sameHeld(withCargo(), [parcel("p1")])).toBe(false);
    expect(sameHeld(withCargo(p1), [parcel("p1"), parcel("p2")])).toBe(false);
    expect(sameHeld(withCargo(p1), [parcel("p2")])).toBe(false);
  });
});

describe("E — sempadan reconnect.ts", () => {
  const sources = import.meta.glob("../online/reconnect.ts", { query: "?raw", import: "default", eager: true });

  it("tiada import di luar src/online", () => {
    const src = Object.values(sources)[0] as string;
    expect(src).toBeTruthy();
    for (const [, spec] of src.matchAll(/from\s+["']([^"']+)["']/g)) {
      expect(spec.startsWith("./") || spec.startsWith("@/online/"), spec).toBe(true);
    }
    expect(src).not.toMatch(/\b(window|document|localStorage)\./);
  });
});
