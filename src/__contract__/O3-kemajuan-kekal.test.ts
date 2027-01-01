/**
 * Kontrak O3 dan O4: kemajuan online disimpan pada pelayan, kenderaan mesti dibeli, kod pemulihan memindahkan rekod,
 * dan bilik awam mengumpulkan pemain. Pelayan atau klien lama kekal berfungsi sebagai tetamu. Ditulis oleh perancang.
 */
import {
  PemainKekal,
  type RekodPemain,
  type StorPemain,
  buatKod,
  kemasKod,
  paparKod,
  tahapDaripadaXP,
} from "@/bersama/pemain-kekal";
import { ONLINE_DESK } from "@/bersama/room-delivery";
import { RoomHost } from "@/bersama/room-host";
import { SENYAP_MS, SenaraiAwam, TEMPAHAN_MS } from "@/bersama/senarai-awam";
import { bukaProfil, pulihkan, urusAct } from "@/bersama/urus-kekal";
import { codChange } from "@/delivery/cod";
import { zoneById } from "@/lib/delivery-system";
import {
  type HelloMessage,
  MAX_ROOM_PLAYERS,
  type ServerMessage,
  hashSecret,
  parseClientMessage,
} from "@/online/protocol";
import type { Outbound } from "@/online/room-core";
import { SCOOTER_ID, STARTER_VEHICLE_ID, modelOf } from "@/vehicles/catalog";
import { describe, expect, it } from "vitest";

const hello = (n: number, lain: Partial<HelloMessage> = {}): HelloMessage => ({
  t: "hello",
  v: 1,
  playerId: `00000000-0000-4000-8000-00000000000${n}`,
  secret: String(n).repeat(32),
  name: `Pemain ${n}`,
  kekal: true,
  ...lain,
});

function storan() {
  const rekod = new Map<string, RekodPemain>();
  const kod = new Map<string, string>();
  const buka = (id: string) => new PemainKekal(rekod.get(id), (r) => rekod.set(id, r));
  const stor: StorPemain = {
    buka: async (id, hash, look) => buka(id).buka(hash, look),
    selaras: async (id, hash, solo) => buka(id).selaras(hash, solo, 0),
    kredit: async (id, s) => buka(id).kredit(s),
    beli: async (id, k) => buka(id).beli(k),
    haus: async (id, m, spot) => buka(id).haus(m, spot),
    async tetapkanKod(id, hash) {
      kod.set(hash, id);
      const lama = buka(id).tetapkanKod(hash);
      if (lama) kod.delete(lama);
    },
    async pulih(kodHash, hash) {
      const playerId = kod.get(kodHash);
      return playerId && buka(playerId).pindah(hash) ? { playerId } : null;
    },
  };
  return { stor, rekod };
}

async function masuk(room: RoomHost, stor: StorPemain | undefined, soket: string, msg: HelloMessage, now = 1000) {
  const hash = await hashSecret(msg.secret);
  const profil = await bukaProfil(stor, msg, hash);
  return profil === null ? null : room.hello(soket, msg, hash, now, profil);
}
const jumpa = <T extends ServerMessage["t"]>(out: Outbound[] | undefined, t: T) =>
  out?.map((o) => o.msg).find((m): m is Extract<ServerMessage, { t: T }> => m.t === t);

/** Muat dan hantar satu parsel; pulangkan ganjaran. */
async function hantar(
  room: RoomHost,
  stor: StorPemain | undefined,
  soket: string,
  now: number,
  vm = STARTER_VEHICLE_ID,
) {
  const id = room.playerOf(soket) as string;
  const parsel = [...room.deliverySnapshot().pool].sort((a, b) => a.v - b.v || a.w - b.w)[0];
  room.restorePos(soket, { ...ONLINE_DESK, h: 0, s: 0, vk: "kaki", seq: 1, at: now });
  const muat = await urusAct(room, stor, soket, { t: "act", a: "load", id: parsel.id, vm }, now);
  const zon = zoneById(parsel.zone);
  if (!zon) throw new Error("zon");
  room.restorePos(soket, { x: zon.position.x, z: zon.position.z, h: 0, s: 0, vk: "kaki", seq: 2, at: now });
  const change = parsel.cod > 0 ? { change: codChange(parsel.cod) } : {};
  const serah = await urusAct(room, stor, soket, { t: "act", a: "deliver", id: parsel.id, ...change }, now);
  return { muat: jumpa(muat?.out, "result"), serah: jumpa(serah?.out, "result"), id };
}

describe("rekod pemain", () => {
  it("wang, XP dan watak kekal merentas bilik; watak tidak boleh ditukar", async () => {
    const { stor, rekod } = storan();
    const a = new RoomHost("AAAAAA", 0);
    await masuk(a, stor, "s", hello(1, { look: "perempuan-merah" }));
    const watak = rekod.get(hello(1).playerId)?.look;
    const { serah, id } = await hantar(a, stor, "s", 1000);
    if (!serah?.ok) throw new Error("serahan gagal");
    expect(rekod.get(id)).toMatchObject({ money: serah.money, xp: serah.xp, delivered: 1 });

    const b = new RoomHost("BBBBBB", 0);
    const semula = await masuk(b, stor, "s2", hello(1, { look: "lelaki-biru" }));
    expect(jumpa(semula?.out, "profil")).toMatchObject({ money: serah.money, xp: serah.xp });
    expect(jumpa(semula?.out, "board")?.p).toEqual([[id, 1, serah.money]]);
    expect(rekod.get(id)?.look).toBe(watak);
  });

  it("kunci peranti yang salah ditolak", async () => {
    const { stor } = storan();
    await masuk(new RoomHost("AAAAAA", 0), stor, "s", hello(1));
    expect(await masuk(new RoomHost("BBBBBB", 0), stor, "s", hello(1, { secret: "9".repeat(32) }))).toBeNull();
  });

  it("kredit dengan resit yang sama dibayar sekali", () => {
    let r: RekodPemain | undefined;
    const p = new PemainKekal(undefined, (baharu) => {
      r = baharu;
    });
    p.buka("h");
    for (let i = 0; i < 3; i++) p.kredit({ resit: "x", money: 5, xp: 30 });
    expect(r).toMatchObject({ money: 505, xp: 30, delivered: 1 });
  });
});

describe("kenderaan mesti dibeli", () => {
  it("bermula dengan basikal; muat dengan kenderaan lain ditolak sehingga dibeli", async () => {
    const { stor, rekod } = storan();
    const room = new RoomHost("AAAAAA", 0);
    const m = await masuk(room, stor, "s", hello(1));
    expect(jumpa(m?.out, "profil")?.vehicles).toEqual([STARTER_VEHICLE_ID]);
    const { muat, id } = await hantar(room, stor, "s", 1000, SCOOTER_ID);
    expect(muat).toMatchObject({ ok: false, e: "belum-beli" });

    const beli = () => urusAct(room, stor, "s", { t: "kekal", a: "beli", id: SCOOTER_ID }, 1000);
    expect(jumpa((await beli())?.out, "tolak")?.e).toBe("tahap");
    const r = { ...(rekod.get(id) as RekodPemain), xp: 10_000 };
    rekod.set(id, r);
    expect(jumpa((await beli())?.out, "tolak")?.e).toBe("wang");
    const harga = modelOf(SCOOTER_ID)?.price ?? 0;
    rekod.set(id, { ...r, money: harga + 10 });
    expect(jumpa((await beli())?.out, "profil")).toMatchObject({
      money: 10,
      vehicles: [STARTER_VEHICLE_ID, SCOOTER_ID],
    });
    expect(jumpa((await beli())?.out, "tolak")?.e).toBe("sudah-ada");
    expect((await hantar(room, stor, "s", 2000, SCOOTER_ID)).muat?.ok).toBe(true);
  });

  it("lori perlu tahapnya", () => {
    const p = new PemainKekal({ hash: "h", money: 1e6, xp: 0, delivered: 0, vehicles: [] }, () => {});
    expect(p.beli("lori-kargo")).toEqual({ ok: false, e: "tahap" });
    expect(p.beli("tiada")).toEqual({ ok: false, e: "kenderaan" });
    let xp = 0;
    while (tahapDaripadaXP(xp) < (modelOf("lori-kargo")?.minLevel ?? 1)) xp += 50;
    p.kredit({ resit: "a", money: 0, xp });
    expect(p.beli("lori-kargo").ok).toBe(true);
  });

  it("pemilikan bertahan selepas bilik dimuat semula daripada storan", async () => {
    const { stor } = storan();
    const asal = new RoomHost("AAAAAA", 0);
    await masuk(asal, stor, "s", hello(1));
    const semula = new RoomHost(
      "AAAAAA",
      0,
      asal.snapshot(),
      asal.deliverySnapshot(),
      asal.awaySnapshot(),
      asal.profilSnapshot(),
    );
    expect((await hantar(semula, stor, "s", 1000, SCOOTER_ID)).muat).toMatchObject({ ok: false, e: "belum-beli" });
  });
});

describe("kod pemulihan", () => {
  it("16 aksara, dikemas daripada taipan pemain, dan hash sahaja disimpan", async () => {
    const { stor, rekod } = storan();
    const room = new RoomHost("AAAAAA", 0);
    await masuk(room, stor, "s", hello(1));
    const minta = async () =>
      jumpa((await urusAct(room, stor, "s", { t: "kekal", a: "kod" }, 1000))?.out, "kod")?.kod as string;
    const pertama = await minta();
    const kod = await minta();
    expect(kod).toHaveLength(16);
    expect(kemasKod(paparKod(kod).toLowerCase())).toBe(kod);
    expect(JSON.stringify([...rekod.values()])).not.toContain(kod);

    const baharu = "7".repeat(32);
    expect(await pulihkan(stor, JSON.stringify({ kod: pertama, secret: baharu })), "kod lama terbatal").toBeNull();
    const hasil = await pulihkan(stor, JSON.stringify({ kod: paparKod(kod), secret: baharu }));
    expect(hasil?.playerId).toBe(hello(1).playerId);
    const lain = new RoomHost("BBBBBB", 0);
    expect(await masuk(lain, stor, "lama", hello(1))).toBeNull();
    expect((await masuk(lain, stor, "baru", hello(1, { secret: baharu })))?.ok).toBe(true);
  });

  it("peranti yang memulihkan kemajuan boleh kembali ke bilik yang sama; peranti lama tidak", async () => {
    const { stor } = storan();
    const room = new RoomHost("AAAAAA", 0);
    await masuk(room, stor, "s", hello(1));
    const kod = jumpa((await urusAct(room, stor, "s", { t: "kekal", a: "kod" }, 1000))?.out, "kod")?.kod as string;
    room.leave("s", 2000, false);
    const baharu = "7".repeat(32);
    await pulihkan(stor, JSON.stringify({ kod, secret: baharu }));
    const semula = await masuk(room, stor, "baru", hello(1, { secret: baharu }));
    expect(semula?.ok).toBe(true);
    expect(jumpa(semula?.out, "profil")).toBeDefined();
    expect(await masuk(room, stor, "lama", hello(1))).toBeNull();
  });

  it("tempat tetamu tidak boleh diambil dengan membuka rekod baharu atas nombor pemainnya", async () => {
    const { stor } = storan();
    const room = new RoomHost("AAAAAA", 0);
    await masuk(room, stor, "tetamu", hello(1, { kekal: undefined }));
    const cuba = await masuk(room, stor, "lain", hello(1, { secret: "9".repeat(32) }));
    expect(cuba?.ok).toBe(false);
    expect(room.playerOf("tetamu")).toBe(hello(1).playerId);
  });

  it("badan yang rosak ditolak dan setiap simbol boleh muncul", async () => {
    const { stor } = storan();
    for (const b of ["", "{", "null", "[]", JSON.stringify({ kod: "A".repeat(16), secret: "x" }), "x".repeat(600)])
      expect(await pulihkan(stor, b)).toBeNull();
    let i = 0;
    const kod = buatKod((n) => Uint8Array.from({ length: n }, () => i++ % 256));
    expect(new Set(kod).size).toBe(16);
  });
});

describe("tetamu dan pelayan lama", () => {
  it("tanpa `kekal` atau tanpa storan, semua kenderaan terbuka seperti sebelum O3", async () => {
    const { stor, rekod } = storan();
    for (const [s, msg] of [
      [stor, hello(1, { kekal: undefined })],
      [undefined, hello(2)],
    ] as const) {
      const room = new RoomHost("AAAAAA", 0);
      const m = await masuk(room, s, "s", msg);
      expect(jumpa(m?.out, "profil")).toBeUndefined();
      expect((await hantar(room, s, "s", 1000, SCOOTER_ID)).serah?.ok).toBe(true);
      const beli = await urusAct(room, s, "s", { t: "kekal", a: "beli", id: SCOOTER_ID }, 1000);
      expect(jumpa(beli?.out, "tolak")?.e).toBe("tetamu");
    }
    expect(rekod.size).toBe(0);
  });

  it("mesej baharu disemak bentuknya", () => {
    const baca = (o: object) => parseClientMessage(JSON.stringify(o));
    expect(baca({ t: "kekal", a: "kod", lebih: 1 })).toEqual({ t: "kekal", a: "kod" });
    expect(baca({ t: "kekal", a: "beli", id: "van-kargo" })).toEqual({ t: "kekal", a: "beli", id: "van-kargo" });
    expect(baca({ t: "kekal", a: "beli", id: "../x" })).toBeNull();
    expect(baca({ t: "kekal", a: "wang", id: "x" })).toBeNull();
    expect(baca({ ...hello(1), kekal: "ya" })).not.toHaveProperty("kekal");
  });
});

describe("bilik awam", () => {
  it("mengisi bilik paling ramai dahulu dan tidak melebihi had", () => {
    const s = new SenaraiAwam();
    expect(s.pilih(0)).toBeNull();
    s.tambah("AAAAAA", 0);
    s.tambah("BBBBBB", 0);
    s.lapor("AAAAAA", 2, 0);
    s.lapor("BBBBBB", 5, 0);
    for (let i = 5; i < MAX_ROOM_PLAYERS; i++) expect(s.pilih(1)).toBe("BBBBBB");
    expect(s.pilih(1)).toBe("AAAAAA");
    // Tempahan yang tidak dipakai dilepaskan.
    expect(s.pilih(1 + TEMPAHAN_MS)).toBe("BBBBBB");
  });

  it("bilik senyap dan bilik yang dibuang tidak ditawarkan", () => {
    const s = new SenaraiAwam();
    s.tambah("AAAAAA", 0);
    s.tambah("BBBBBB", SENYAP_MS);
    expect(s.pilih(SENYAP_MS + 1)).toBe("BBBBBB");
    s.buang("BBBBBB");
    expect(s.pilih(SENYAP_MS + 1)).toBeNull();
  });
});
