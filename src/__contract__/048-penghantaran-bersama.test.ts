import { mergePool, parcelToPacket } from "@/bersama/online-parcel";
import {
  ACT_MAX_AGE_MS,
  ACT_RADIUS,
  ONLINE_DESK,
  ONLINE_DESTINATIONS,
  POOL_REFILL_BELOW,
  POOL_SIZE,
  RoomDelivery,
  type Spot,
} from "@/bersama/room-delivery";
import { DELIVERY_REWARD_MAX, DELIVERY_REWARD_MIN, STARTING_MONEY } from "@/data/economy";
/**
 * Kontrak Pelan 048 — penghantaran bersama dalam bilik online.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Keputusan pemilik (2026-12-13): kolam parsel bilik, siapa cepat dia dapat; aliran biasa + COD (tanpa ekspres,
 * pukal, palet atau mood pelanggan); senarai ringkas parsel + wang setiap pemain; tiada kos tenaga dalam online.
 *
 * API dituntut:
 * - `src/online/protocol.ts` (sempadan 047a S kekal):
 *   jenis `Parcel` `{ id, tn, zone, name, w, v, cod }`, `BoardEntry` `[id, delivered, money]`,
 *   `ActMessage` (`{ t: "act", a: "load", id, vm }` | `{ t: "act", a: "deliver", id, change? }` |
 *   `{ t: "act", a: "drop" }`), `ActError`, `ResultMessage`; `parseClientMessage` menerima `act`;
 *   `ServerMessage` menambah `pool` (`p: Parcel[]`), `board` (`p: BoardEntry[]`) dan `result`;
 *   `actErrorText(e)` → teks BM. `PROTOCOL_VERSION` kekal 1; `welcome` tidak berubah.
 * - `src/bersama/room-delivery.ts` (dikongsi Worker + pelanggan; sempadan H di bawah):
 *   `POOL_SIZE = 10`, `POOL_REFILL_BELOW = 4`, `ACT_RADIUS = 8`, `ACT_MAX_AGE_MS = 10_000`,
 *   `ONLINE_DESK` (kedudukan meja gudang), `ONLINE_DESTINATIONS` (zon penghantaran dengan penerima di rumah),
 *   jenis `Spot` `{ x, z, vk, at }`, kelas `RoomDelivery(seed, snapshot?)` dengan `pool()`, `held(id)`,
 *   `wallet(id)`, `board(ids)`, `act(id, spot, msg, now)` → `{ reply, pool, board }`, `drop(id)`, `snapshot()`.
 * - `src/bersama/online-parcel.ts`: `parcelToPacket(parcel, now)`, `mergePool(session, pool, now)`.
 */
import { codChange } from "@/delivery/cod";
import { createSession, zoneById } from "@/lib/delivery-system";
import {
  type ActError,
  type ActMessage,
  type Parcel,
  type ResultMessage,
  actErrorText,
  parseClientMessage,
} from "@/online/protocol";
import { SCOOTER_ID, STARTER_VEHICLE_ID, modelOf } from "@/vehicles/catalog";
import { describe, expect, it } from "vitest";

const A = "00000000-0000-4000-8000-000000000001";
const B = "00000000-0000-4000-8000-000000000002";
const T = 1_000_000;
const desk = (vk: Spot["vk"] = "kaki", at = T): Spot => ({ x: ONLINE_DESK.x, z: ONLINE_DESK.z, vk, at });
const at = (p: Parcel, vk: Spot["vk"] = "kaki", time = T): Spot => {
  const zone = zoneById(p.zone);
  if (!zone) throw new Error(`zon ${p.zone} tiada`);
  return { x: zone.position.x, z: zone.position.z, vk, at: time };
};
const load = (id: string, vm = SCOOTER_ID) => ({ t: "act", a: "load", id, vm }) as const;
const deliver = (id: string, change?: number): ActMessage =>
  change === undefined ? { t: "act", a: "deliver", id } : { t: "act", a: "deliver", id, change };
const drop = { t: "act", a: "drop" } as const;
const fail = (r: ResultMessage) => (r.ok ? null : r.e);

describe("A — protokol act", () => {
  it("parseClientMessage menerima load, deliver (dengan/tanpa baki) dan drop", () => {
    expect(parseClientMessage(JSON.stringify(load("p1")))).toEqual(load("p1"));
    expect(parseClientMessage(JSON.stringify(deliver("p1", 4.5)))).toEqual(deliver("p1", 4.5));
    expect(parseClientMessage(JSON.stringify(deliver("p1")))).toEqual(deliver("p1"));
    expect(parseClientMessage(JSON.stringify(drop))).toEqual(drop);
  });

  it("menolak act salah bentuk", () => {
    const bad = [
      { t: "act", a: "curi", id: "p1" },
      { t: "act", a: "load", vm: SCOOTER_ID },
      { t: "act", a: "load", id: "p1" },
      { t: "act", a: "load", id: "p1", vm: 3 },
      { t: "act", a: "load", id: "x".repeat(41), vm: SCOOTER_ID },
      { t: "act", a: "load", id: "p 1<", vm: SCOOTER_ID },
      { t: "act", a: "deliver", id: 7 },
      { t: "act", a: "deliver", id: "p1", change: "4.50" },
      { t: "act", a: "deliver", id: "p1", change: -1 },
      { t: "act", a: "deliver", id: "p1", change: 101 },
      { t: "act", a: "deliver", id: "p1", change: Number.POSITIVE_INFINITY },
    ];
    for (const msg of bad) expect(parseClientMessage(JSON.stringify(msg)), JSON.stringify(msg)).toBeNull();
  });

  it("actErrorText memberi teks BM berbeza untuk setiap kod", () => {
    const codes: ActError[] = ["diambil", "jauh", "penuh", "turun", "baki", "bukan-milik", "kenderaan"];
    const texts = codes.map(actErrorText);
    for (const text of texts) expect(text).toMatch(/\S{3}/);
    expect(new Set(texts).size).toBe(codes.length);
    expect(actErrorText("baki")).toBe("Baki salah — kira semula");
  });
});

describe("B — kolam parsel bilik", () => {
  it("bilik baharu: POOL_SIZE parsel, id unik, alamat hanya zon berpenerima, tanpa ekspres/pukal/palet", () => {
    const room = new RoomDelivery(42);
    const pool = room.pool();
    expect(pool).toHaveLength(POOL_SIZE);
    expect(new Set(pool.map((p) => p.id)).size).toBe(POOL_SIZE);
    const allowed = new Set(ONLINE_DESTINATIONS.map((z) => z.id));
    expect(ONLINE_DESTINATIONS.length).toBeGreaterThanOrEqual(5);
    for (const z of ONLINE_DESTINATIONS) expect(z.type === "delivery" && z.receiverHome !== false).toBe(true);
    for (const p of pool) {
      expect(allowed.has(p.zone), p.zone).toBe(true);
      expect(p.w).toBeGreaterThanOrEqual(0.5);
      expect(p.w).toBeLessThanOrEqual(5);
      expect(p.v).toBeGreaterThanOrEqual(2);
      expect(p.v).toBeLessThanOrEqual(6);
      expect(p.cod === 0 || (p.cod >= 10 && p.cod <= 95.5 && Number.isInteger(p.cod * 2))).toBe(true);
      expect(p.name.length).toBeGreaterThan(0);
      expect(p.tn.length).toBeGreaterThan(0);
    }
  });

  it("benih sama → kolam sama; benih berbeza → kolam berbeza", () => {
    expect(new RoomDelivery(7).pool()).toEqual(new RoomDelivery(7).pool());
    expect(new RoomDelivery(7).pool()).not.toEqual(new RoomDelivery(8).pool());
  });

  it(`kolam diisi semula hingga ${POOL_SIZE} apabila jatuh bawah ${POOL_REFILL_BELOW}; id tidak pernah berulang`, () => {
    const room = new RoomDelivery(3);
    const seen = new Set(room.pool().map((p) => p.id));
    // Pemain berbeza memuat satu parsel setiap seorang supaya had muatan tidak menghalang.
    for (let i = 0; i < 25; i++) {
      const player = `00000000-0000-4000-8000-${String(100 + i).padStart(12, "0")}`;
      const before = room.pool();
      const out = room.act(player, desk(), load(before[0].id), T);
      expect(out.reply.ok).toBe(true);
      expect(out.pool).toBe(true);
      const after = room.pool();
      expect(after.some((p) => p.id === before[0].id)).toBe(false);
      expect(after.length).toBeGreaterThanOrEqual(POOL_REFILL_BELOW);
      expect(after.length).toBeLessThanOrEqual(POOL_SIZE);
      if (before.length - 1 < POOL_REFILL_BELOW) expect(after).toHaveLength(POOL_SIZE);
      else expect(after).toHaveLength(before.length - 1);
      for (const p of after)
        if (!before.some((b) => b.id === p.id)) {
          expect(seen.has(p.id), `id ${p.id} berulang`).toBe(false);
          seen.add(p.id);
        }
    }
  });
});

describe("C — muat (load)", () => {
  it("berjaya di meja gudang: parsel berpindah dari kolam ke muatan pemain; baki wang tidak berubah", () => {
    const room = new RoomDelivery(11);
    const first = room.pool()[0];
    const out = room.act(A, desk(), load(first.id), T);
    expect(out.reply).toEqual({ t: "result", a: "load", id: first.id, ok: true, money: STARTING_MONEY, xp: 0 });
    expect(out).toMatchObject({ pool: true, board: false });
    expect(room.held(A)).toEqual([first]);
    expect(room.pool().some((p) => p.id === first.id)).toBe(false);
  });

  it("siapa cepat dia dapat: pemain kedua menerima 'diambil'", () => {
    const room = new RoomDelivery(11);
    const first = room.pool()[0];
    expect(room.act(A, desk(), load(first.id), T).reply.ok).toBe(true);
    const out = room.act(B, desk(), load(first.id), T);
    expect(out.reply).toEqual({ t: "result", a: "load", id: first.id, ok: false, e: "diambil" });
    expect(out).toMatchObject({ pool: false, board: false });
    expect(room.held(B)).toEqual([]);
  });

  it(`jauh: tiada kedudukan, kedudukan basi (> ${ACT_MAX_AGE_MS} ms) atau > ${ACT_RADIUS} m dari meja`, () => {
    const room = new RoomDelivery(11);
    const id = room.pool()[0].id;
    const far = { ...desk(), x: ONLINE_DESK.x + ACT_RADIUS + 0.5 };
    const stale = desk("kaki", T - ACT_MAX_AGE_MS - 1);
    for (const spot of [undefined, far, stale]) {
      expect(fail(room.act(A, spot, load(id), T).reply), JSON.stringify(spot)).toBe("jauh");
    }
    const edge = { ...desk(), x: ONLINE_DESK.x + ACT_RADIUS - 0.5 };
    expect(room.act(A, edge, load(id), T).reply.ok).toBe(true);
  });

  it("memuat dibenarkan dari atas kenderaan (tiada syarat berjalan kaki)", () => {
    const room = new RoomDelivery(11);
    expect(room.act(A, desk("motor"), load(room.pool()[0].id), T).reply.ok).toBe(true);
  });

  it("kenderaan tidak dikenali → 'kenderaan'", () => {
    const room = new RoomDelivery(11);
    expect(fail(room.act(A, desk(), load(room.pool()[0].id, "kereta-terbang"), T).reply)).toBe("kenderaan");
    expect(room.held(A)).toEqual([]);
  });

  it("had berat/isi padu kenderaan dari katalog: basikal penuh sebelum kolam habis", () => {
    const room = new RoomDelivery(5);
    const cargo = modelOf(STARTER_VEHICLE_ID)?.cargo;
    if (!cargo) throw new Error("basikal tiada");
    let refused: Parcel | undefined;
    for (let i = 0; i < 20 && !refused; i++) {
      const next = room.pool()[0];
      const out = room.act(A, desk(), load(next.id, STARTER_VEHICLE_ID), T);
      if (!out.reply.ok) {
        expect(out.reply.e).toBe("penuh");
        refused = next;
      }
    }
    if (!refused) throw new Error("basikal tidak pernah penuh");
    const held = room.held(A);
    const w = held.reduce((s, p) => s + p.w, 0);
    const v = held.reduce((s, p) => s + p.v, 0);
    expect(w).toBeLessThanOrEqual(cargo.maxWeight + 1e-9);
    expect(v).toBeLessThanOrEqual(cargo.maxVolume);
    expect(w + refused.w > cargo.maxWeight + 1e-9 || v + refused.v > cargo.maxVolume).toBe(true);
    expect(room.pool().some((p) => p.id === refused?.id)).toBe(true);
  });
});

describe("D — hantar (deliver)", () => {
  /** Bilik dengan A memegang satu parsel COD dan satu parsel prabayar (jika wujud dalam kolam awal). */
  function loaded(seed: number) {
    const room = new RoomDelivery(seed);
    const cod = room.pool().find((p) => p.cod > 0);
    const prepaid = room.pool().find((p) => p.cod === 0);
    if (!cod || !prepaid) return null;
    for (const p of [cod, prepaid]) expect(room.act(A, desk(), load(p.id, "van-kargo"), T).reply.ok).toBe(true);
    return { room, cod, prepaid };
  }
  const setup = () => {
    for (let seed = 1; seed < 50; seed++) {
      const s = loaded(seed);
      if (s) return s;
    }
    throw new Error("tiada benih dengan parsel COD dan prabayar");
  };

  it("prabayar: berjalan kaki di zon sasaran → ganjaran RM3–8 bulat, XP 25–49, wang dan kiraan dikemas kini", () => {
    const { room, prepaid } = setup();
    const out = room.act(A, at(prepaid), deliver(prepaid.id), T + 5000);
    expect(out).toMatchObject({ pool: false, board: true });
    const r = out.reply;
    if (!r.ok) throw new Error(`gagal: ${r.e}`);
    expect(r).toMatchObject({ t: "result", a: "deliver", id: prepaid.id });
    expect(Number.isInteger(r.reward)).toBe(true);
    expect(r.reward).toBeGreaterThanOrEqual(DELIVERY_REWARD_MIN);
    expect(r.reward).toBeLessThanOrEqual(DELIVERY_REWARD_MAX);
    expect(r.xpReward).toBeGreaterThanOrEqual(25);
    expect(r.xpReward).toBeLessThanOrEqual(49);
    expect(r.money).toBe(STARTING_MONEY + (r.reward ?? 0));
    expect(r.xp).toBe(r.xpReward);
    expect(room.wallet(A)).toEqual({ money: r.money, xp: r.xp, delivered: 1 });
    expect(room.held(A).some((p) => p.id === prepaid.id)).toBe(false);
    expect(room.board([A, B])).toEqual([
      [A, 1, r.money],
      [B, 0, STARTING_MONEY],
    ]);
  });

  it("COD: tanpa baki atau baki salah → 'baki' (parsel kekal); baki betul → berjaya", () => {
    const { room, cod } = setup();
    const right = codChange(cod.cod);
    for (const change of [undefined, Math.round((right + 1) * 100) / 100]) {
      const out = room.act(A, at(cod), deliver(cod.id, change), T + 5000);
      expect(fail(out.reply), String(change)).toBe("baki");
      expect(out).toMatchObject({ pool: false, board: false });
    }
    expect(room.held(A).some((p) => p.id === cod.id)).toBe(true);
    expect(room.act(A, at(cod), deliver(cod.id, right), T + 5000).reply.ok).toBe(true);
  });

  it("masih di atas kenderaan → 'turun'; jauh dari zon → 'jauh'; parsel orang lain → 'bukan-milik'", () => {
    const { room, prepaid } = setup();
    expect(fail(room.act(A, at(prepaid, "motor"), deliver(prepaid.id), T).reply)).toBe("turun");
    expect(fail(room.act(A, desk(), deliver(prepaid.id), T).reply)).toBe("jauh");
    const stale = at(prepaid, "kaki", T - ACT_MAX_AGE_MS - 1);
    expect(fail(room.act(A, stale, deliver(prepaid.id), T).reply)).toBe("jauh");
    expect(fail(room.act(B, at(prepaid), deliver(prepaid.id), T).reply)).toBe("bukan-milik");
    expect(fail(room.act(A, at(prepaid), deliver("p-tiada"), T).reply)).toBe("bukan-milik");
    expect(room.wallet(A)).toEqual({ money: STARTING_MONEY, xp: 0, delivered: 0 });
  });

  it("parsel yang sudah dihantar tidak boleh dihantar dua kali", () => {
    const { room, prepaid } = setup();
    expect(room.act(A, at(prepaid), deliver(prepaid.id), T).reply.ok).toBe(true);
    expect(fail(room.act(A, at(prepaid), deliver(prepaid.id), T).reply)).toBe("bukan-milik");
    expect(room.wallet(A).delivered).toBe(1);
  });
});

describe("E — lepas (drop) dan papan", () => {
  it("act drop memulangkan semua muatan pemain ke kolam", () => {
    const room = new RoomDelivery(21);
    const [p1, p2] = room.pool();
    room.act(A, desk(), load(p1.id), T);
    room.act(A, desk(), load(p2.id), T);
    const out = room.act(A, undefined, drop, T);
    expect(out.reply).toEqual({ t: "result", a: "drop", ok: true, money: STARTING_MONEY, xp: 0 });
    expect(out).toMatchObject({ pool: true, board: false });
    expect(room.held(A)).toEqual([]);
    const ids = room.pool().map((p) => p.id);
    expect(ids).toContain(p1.id);
    expect(ids).toContain(p2.id);
    expect(room.act(A, undefined, drop, T)).toMatchObject({ pool: false });
  });

  it("drop(id) (soket keluar bilik) memulangkan muatan; wang dan kiraan kekal", () => {
    const room = new RoomDelivery(21);
    const p = room.pool()[0];
    room.act(A, desk(), load(p.id), T);
    expect(room.drop(A)).toBe(true);
    expect(room.drop(A)).toBe(false);
    expect(room.pool().some((x) => x.id === p.id)).toBe(true);
    expect(room.wallet(A)).toEqual({ money: STARTING_MONEY, xp: 0, delivered: 0 });
  });

  it("papan mengikut susunan id yang diberi; pemain baharu bermula RM500 dan 0 parsel", () => {
    const room = new RoomDelivery(21);
    expect(room.board([B, A])).toEqual([
      [B, 0, STARTING_MONEY],
      [A, 0, STARTING_MONEY],
    ]);
    expect(room.board([])).toEqual([]);
  });
});

describe("F — snapshot untuk hibernasi", () => {
  it("JSON pergi-balik: kolam, muatan, dompet dan rng diteruskan tepat", () => {
    const original = new RoomDelivery(99);
    const first = original.pool()[0];
    original.act(A, desk(), load(first.id, "van-kargo"), T);
    const json = JSON.parse(JSON.stringify(original.snapshot()));
    const copy = new RoomDelivery(12345, json);
    expect(copy.pool()).toEqual(original.pool());
    expect(copy.held(A)).toEqual(original.held(A));
    // Tindakan seterusnya (termasuk isian semula dan gulungan ganjaran) sama pada kedua-duanya.
    for (const room of [original, copy]) {
      for (let i = 0; i < 8; i++) room.act(B, desk(), load(room.pool()[0].id, "van-kargo"), T);
    }
    expect(copy.pool()).toEqual(original.pool());
    const target = original.held(A)[0];
    const change = target.cod > 0 ? codChange(target.cod) : undefined;
    const a = original.act(A, at(target), deliver(target.id, change), T);
    const b = copy.act(A, at(target), deliver(target.id, change), T);
    expect(b).toEqual(a);
    expect(copy.snapshot()).toEqual(original.snapshot());
  });

  it("snapshot kecil (< 16 KB) walaupun 8 pemain memegang muatan", () => {
    const room = new RoomDelivery(4);
    for (let i = 0; i < 8; i++) {
      const player = `00000000-0000-4000-8000-${String(200 + i).padStart(12, "0")}`;
      room.act(player, desk(), load(room.pool()[0].id), T);
    }
    expect(JSON.stringify(room.snapshot()).length).toBeLessThan(16_384);
  });
});

describe("G — parsel pelanggan", () => {
  const parcel: Parcel = {
    id: "p7",
    tn: "MSK00000007",
    zone: "zone-delivery-1",
    name: "Aminah",
    w: 2.5,
    v: 4,
    cod: 12.5,
  };

  it("parcelToPacket: paket gudang 'received' dengan alamat zon dan COD", () => {
    const packet = parcelToPacket(parcel, T);
    const zone = zoneById("zone-delivery-1");
    expect(packet).toMatchObject({
      id: "p7",
      trackingNumber: "MSK00000007",
      receiverName: "Aminah",
      receiverAddress: zone?.name,
      areaCode: zone?.areaCode,
      weight: 2.5,
      volume: 4,
      paymentMethod: "cod",
      codAmount: 12.5,
      priority: "normal",
      status: "received",
    });
    expect(parcelToPacket({ ...parcel, cod: 0 }, T)).toMatchObject({ paymentMethod: "prepaid", codAmount: 0 });
  });

  it("mergePool: inbound = kolam (susunan kolam), status imbasan tempatan dikekalkan, kargo tidak disentuh", () => {
    const other: Parcel = { ...parcel, id: "p8", zone: "zone-delivery-2" };
    const gone: Parcel = { ...parcel, id: "p6", zone: "zone-delivery-4" };
    let s = mergePool(createSession(), [gone, parcel], T);
    expect(s.inbound.map((p) => p.id)).toEqual(["p6", "p7"]);
    expect(s.targets).toEqual({ p6: "zone-delivery-4", p7: "zone-delivery-1" });
    // Imbasan tempatan p7.
    s = { ...s, inbound: s.inbound.map((p) => (p.id === "p7" ? { ...p, status: "ready_to_dispatch" as const } : p)) };
    const cargoPacket = {
      ...parcelToPacket({ ...parcel, id: "p5", zone: "zone-delivery-5" }, T),
      status: "loaded" as const,
    };
    s = { ...s, cargo: [cargoPacket], targets: { ...s.targets, p5: "zone-delivery-5" } };
    const next = mergePool(s, [other, parcel], T + 1);
    expect(next.inbound.map((p) => p.id)).toEqual(["p8", "p7"]);
    expect(next.inbound[1].status).toBe("ready_to_dispatch");
    expect(next.cargo).toBe(s.cargo);
    expect(next.targets).toEqual({ p8: "zone-delivery-2", p7: "zone-delivery-1", p5: "zone-delivery-5" });
  });
});

describe("H — sempadan kod dikongsi src/bersama", () => {
  const sources = import.meta.glob<string>(
    ["../**/*.ts", "../**/*.tsx", "!../**/*.test.ts", "!../**/*.test.tsx", "!../__contract__/**"],
    { query: "?raw", import: "default", eager: true },
  );
  const resolve = (from: string, spec: string): string | null => {
    let base: string;
    if (spec.startsWith("@/")) base = `../${spec.slice(2)}`;
    else if (spec.startsWith(".")) {
      const parts = from.split("/").slice(0, -1);
      for (const seg of spec.split("/")) {
        if (seg === "..") parts.pop();
        else if (seg !== ".") parts.push(seg);
      }
      base = parts.join("/");
    } else return null;
    for (const ext of ["", ".ts", ".tsx", "/index.ts"]) if (`${base}${ext}` in sources) return `${base}${ext}`;
    throw new Error(`${from}: tidak dapat menyelesaikan ${spec}`);
  };
  const imports = (src: string) =>
    [
      ...src.matchAll(
        /^\s*(import|export)\s+(?!type\b)[^;]*?\bfrom\s+["']([^"']+)["']|^\s*import\s+["']([^"']+)["']/gm,
      ),
    ].map((m) => m[2] ?? m[3]);

  it("src/bersama mengandungi room-delivery.ts dan online-parcel.ts", () => {
    expect("../bersama/room-delivery.ts" in sources).toBe(true);
    expect("../bersama/online-parcel.ts" in sources).toBe(true);
  });

  it("rantai import (transitif) tiada React, three, zustand, @/store atau DOM", () => {
    const queue = Object.keys(sources).filter((p) => p.startsWith("../bersama/"));
    const seen = new Set<string>();
    while (queue.length) {
      const file = queue.pop() as string;
      if (seen.has(file)) continue;
      seen.add(file);
      const src = sources[file];
      expect(src, `${file} menyentuh DOM`).not.toMatch(/\b(window|document|localStorage)\./);
      for (const spec of imports(src)) {
        expect(spec, `${file} mengimport ${spec}`).not.toMatch(
          /^(react|react-dom|three|zustand|@react-three\/|@\/store\/)/,
        );
        const next = resolve(file, spec);
        if (next) queue.push(next);
        else expect(spec, `${file} mengimport pakej luar ${spec}`).toMatch(/^$/);
      }
    }
    expect(seen.size).toBeGreaterThan(2);
  });
});
