import { minitPelayan } from "@/online/jam";
import type { Parcel } from "@/online/protocol";
import { BUKA, TUTUP, buka24Jam } from "@/world/waktu-kerja";
import { describe, expect, it } from "vitest";
import { ONLINE_DESK, ONLINE_DESTINATIONS, POOL_24_JAM, RoomDelivery } from "./room-delivery";

const HARI = 1_000_000;
/** Milisaat pelayan bagi minit waktu kerja; 21:00 ialah saat ke-780. */
const pukul = (minit: number) => 5 * HARI + (minit - BUKA) * 1000;
const spot = (p: { x: number; z: number }, at: number, vk: "kaki" | "van" = "kaki") => ({ ...p, vk, at });
const muat = (r: RoomDelivery, id: string, p: Parcel, vm: string, now: number) =>
  r.act(id, spot(ONLINE_DESK, now), { t: "act", a: "load", id: p.id, vm }, now);
const hantar = (r: RoomDelivery, id: string, p: Parcel, now: number) => {
  const zon = ONLINE_DESTINATIONS.find((z) => z.id === p.zone);
  if (!zon) throw new Error(p.zone);
  const change = p.cod > 0 ? Math.ceil(p.cod / 50) * 50 - p.cod : undefined;
  return r.act(id, spot(zon.position, now), { t: "act", a: "deliver", id: p.id, ...(change ? { change } : {}) }, now);
};
const cari = (r: RoomDelivery, malam: boolean) => {
  const p = r.pool().find((x) => buka24Jam(x.zone) === malam && x.cod === 0);
  if (!p) throw new Error("tiada parsel sesuai");
  return p;
};

describe("waktu kerja di pelayan bilik", () => {
  it("jam ujian betul", () => {
    expect(minitPelayan(pukul(12 * 60))).toBe(12 * 60);
    expect(minitPelayan(pukul(TUTUP))).toBe(TUTUP);
  });

  it("selepas 8 malam alamat biasa ditolak; selepas 9 malam hanya van dan lori memuat kerja kilang", () => {
    const r = new RoomDelivery(3);
    expect(muat(r, "a", cari(r, false), "van-kargo", pukul(20 * 60 + 5)).reply).toMatchObject({
      ok: false,
      e: "tutup",
    });
    const malam = pukul(TUTUP) + 5_000;
    expect(muat(r, "a", cari(r, true), "gen-2-matic", malam).reply).toMatchObject({ ok: false, e: "malam" });
    expect(muat(r, "a", cari(r, true), "van-kargo", malam).reply).toMatchObject({ ok: true });
  });

  it("parsel siang kembali ke rak sekali selepas tangguh; muatan kilang dalam van kekal", () => {
    const r = new RoomDelivery(3);
    const siang = cari(r, false);
    const kilang = cari(r, true);
    expect(muat(r, "a", siang, "van-kargo", pukul(18 * 60)).reply.ok).toBe(true);
    expect(muat(r, "a", kilang, "van-kargo", pukul(18 * 60)).reply.ok).toBe(true);
    expect(r.tutupHari(pukul(TUTUP) + 80_000)).toBe(false);
    expect(r.held("a")).toHaveLength(2);
    expect(r.tutupHari(pukul(TUTUP) + 91_000)).toBe(true);
    expect(r.held("a").map((p) => p.id)).toEqual([kilang.id]);
    expect(r.pool().some((p) => p.id === siang.id)).toBe(true);
    expect(r.tutupHari(pukul(TUTUP) + 92_000)).toBe(false);
  });

  it("muatan kilang di atas motor tidak dikira kerja malam", () => {
    const r = new RoomDelivery(3);
    const kilang = cari(r, true);
    muat(r, "a", kilang, "gen-2-matic", pukul(18 * 60));
    expect(r.tutupHari(pukul(TUTUP) + 91_000)).toBe(true);
    expect(r.held("a")).toEqual([]);
  });

  it("tanda kerja malam dan hari yang sudah ditutup kekal selepas pelayan dimulakan semula", () => {
    const r = new RoomDelivery(3);
    muat(r, "a", cari(r, true), "van-kargo", pukul(18 * 60));
    const semula = new RoomDelivery(3, JSON.parse(JSON.stringify(r.snapshot())));
    semula.tutupHari(pukul(TUTUP) + 91_000);
    expect(semula.held("a")).toHaveLength(1);
    semula.drop("a");
    expect(semula.pool().every((p) => !("malam" in p))).toBe(true);
    expect(new RoomDelivery(3, semula.snapshot()).tutupHari(pukul(TUTUP) + 95_000)).toBe(false);
  });

  it("bayaran malam +50% hanya untuk kerja malam van atau lori", () => {
    const bayar = (waktu: number) => {
      const r = new RoomDelivery(3);
      const p = cari(r, true);
      muat(r, "a", p, "van-kargo", waktu);
      return hantar(r, "a", p, waktu + 1000).reply;
    };
    const siang = bayar(pukul(12 * 60));
    const malam = bayar(pukul(TUTUP) + 10_000);
    if (!siang.ok || !malam.ok) throw new Error("serahan gagal");
    expect(malam.reward).toBe((siang.reward ?? 0) * 1.5);
  });

  it("rak sentiasa mempunyai kerja malam", () => {
    const r = new RoomDelivery(9);
    const kerja = () => r.pool().filter((p) => buka24Jam(p.zone));
    for (let i = 0; i < 12; i++) {
      expect(muat(r, `p${i}`, kerja()[0], "van-kargo", pukul(TUTUP) + 5_000).reply.ok).toBe(true);
      expect(kerja().length).toBeGreaterThanOrEqual(POOL_24_JAM);
    }
  });
});
