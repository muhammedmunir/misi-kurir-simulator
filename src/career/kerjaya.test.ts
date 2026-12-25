/**
 * Pemain simulasi bekerja trip demi trip dengan peta, muatan, bayaran, tenaga dan misi sebenar. Wang dan level mesti
 * sampai serentak: level tidak boleh menghalang pemain yang sudah cukup wang, dan tiada pembelian yang terlalu jauh.
 */
import { rollDeliveryReward } from "@/data/economy";
import { BULK_REWARD_MAX, BULK_REWARD_MIN, BULK_ZONE_IDS, bulkBatchFor } from "@/delivery/bulk";
import { rewardWithBonuses } from "@/delivery/express";
import { PALLET_REWARD_MAX, PALLET_REWARD_MIN, PALLET_ZONE_IDS, palletBatchFor } from "@/delivery/pallet";
import { DELIVERY_ZONES, zoneById } from "@/lib/delivery-system";
import { STARTER_VEHICLE_ID, type VehicleModel, modelOf } from "@/vehicles/catalog";
import { refillCost } from "@/vehicles/energy";
import { WAREHOUSE, generateInbound, inboundBatchFor } from "@/warehouse/warehouse-logic";
import { describe, expect, it } from "vitest";
import { dailyMissions } from "./missions";
import { basePay, rank } from "./ranks";
import { naikXP } from "./tahap";

type Titik = { x: number; z: number };
const jalan = (a: Titik, b: Titik) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
const ALAMAT = DELIVERY_ZONES.filter((z) => z.type === "delivery" && !PALLET_ZONE_IDS.includes(z.id));
const model = (id: string) => modelOf(id) as VehicleModel;

/** Andaian yang tidak datang daripada kod: kelajuan purata, saat setiap alamat, dan cubaan yang gagal. */
const LAJU_PURATA = 0.55;
const SAAT_ALAMAT = 22;
const GAGAL = 0.12;
const HARI_SAAT = 720;

function rawak(benih: number) {
  let a = benih;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function trip(m: VehicleModel, rep: number, grade: number, rng: () => number) {
  const palet = palletBatchFor(m);
  const pukal = bulkBatchFor(m);
  const antara = (a: number, b: number) => a + rng() * (b - a);
  const satu = (ids: readonly string[]) => ids[Math.floor(rng() * ids.length)];
  const kerja: { zon: string; upah: number; xp: number; ekspres?: boolean }[] = [];
  for (let i = 0; i < palet; i++)
    kerja.push({
      zon: satu(PALLET_ZONE_IDS),
      upah: antara(PALLET_REWARD_MIN, PALLET_REWARD_MAX),
      xp: antara(120, 179),
    });
  for (let i = 0; i < pukal; i++)
    kerja.push({ zon: satu(BULK_ZONE_IDS), upah: antara(BULK_REWARD_MIN, BULK_REWARD_MAX), xp: antara(60, 89) });
  if (!kerja.length) {
    let id = 0;
    const deps = { rng, createId: () => `p${id++}`, createTrackingNumber: (p: string) => p + id };
    const { packets, targets } = generateInbound(inboundBatchFor(m), ALAMAT, "Gudang", deps, 0, rep);
    let isi = 0;
    let berat = 0;
    for (const p of packets) {
      if (isi + p.volume > m.cargo.maxVolume || berat + p.weight > m.cargo.maxWeight) continue;
      isi += p.volume;
      berat += p.weight;
      kerja.push({
        zon: targets[p.id],
        upah: rollDeliveryReward(rng),
        xp: antara(25, 49),
        ekspres: p.priority === "express",
      });
    }
  }
  const zon = [...new Set(kerja.map((k) => k.zon))];
  const baki = zon.map((z) => (zoneById(z) as { position: Titik }).position);
  let kini: Titik = WAREHOUSE.center;
  let meter = 0;
  while (baki.length) {
    baki.sort((a, b) => jalan(kini, a) - jalan(kini, b));
    const lepas = baki.shift() as Titik;
    meter += jalan(kini, lepas);
    kini = lepas;
  }
  meter += jalan(kini, WAREHOUSE.center);
  let wang = -refillCost(m, 1000 - (meter / 1000) * m.perKm, 1000);
  let xp = 0;
  let siap = 0;
  for (const k of kerja) {
    if (!palet && !pukal && rng() < GAGAL) continue;
    wang += rewardWithBonuses(basePay(k.upah, grade), { express: k.ekspres ? "tepat" : null, reputation: rep });
    xp += k.xp;
    siap++;
  }
  const angkat = kerja.length * (pukal ? 16 : 2);
  return { wang, xp, siap, saat: meter / (m.topSpeed * LAJU_PURATA) + zon.length * SAAT_ALAMAT + 25 + angkat };
}

/** Purata jam pembelian dan minit menunggu level bagi setiap kenderaan dalam laluan. */
function kerjaya(laluan: readonly string[], pemain = 24) {
  const hasil = laluan.map((id) => ({ id, jam: 0, tunggu: 0, level: 0 }));
  const misi = dailyMissions(0);
  for (let n = 0; n < pemain; n++) {
    const rng = rawak(n + 1);
    let p = { level: 1, xp: 0 };
    let wang = 500;
    let rep = 0;
    let saat = 0;
    let hari = 0;
    let kini = model(STARTER_VEHICLE_ID);
    let cukup: number | null = null;
    for (let i = 0; i < laluan.length && saat < 3600 * 60; ) {
      const t = trip(kini, rep, rank({ level: p.level, reputation: rep }), rng);
      saat += t.saat;
      rep = Math.min(100, rep + t.siap * 2.5);
      let xp = t.xp;
      wang += t.wang;
      while (Math.floor(saat / HARI_SAAT) > hari) {
        hari++;
        for (const m of misi) {
          wang += m.rewardMoney;
          xp += m.rewardXp;
        }
      }
      const naik = naikXP(p, xp);
      wang += naik.hadiah;
      p = naik;
      for (; i < laluan.length; i++) {
        const m = model(laluan[i]);
        if (wang < m.price) break;
        cukup ??= saat;
        if (p.level < (m.minLevel ?? 1)) break;
        wang -= m.price;
        kini = m;
        hasil[i].jam += saat / 3600 / pemain;
        hasil[i].tunggu += (saat - cukup) / 60 / pemain;
        hasil[i].level += p.level / pemain;
        cukup = null;
      }
    }
  }
  return hasil;
}

const LALUAN = {
  biasa: ["kapcai-110", "hatchback-13", "van-kargo", "lori-kargo"],
  skuter: ["gen-2-matic", "hatchback-13", "van-kargo", "lori-kargo"],
  "beli semua": ["kapcai-110", "motor-150", "hatchback-13", "sedan-16", "van-kargo", "lori-kargo"],
  "terus ke van": ["kapcai-110", "van-kargo", "lori-kargo"],
};

describe("tangga kenderaan", () => {
  for (const [nama, laluan] of Object.entries(LALUAN))
    it(`${nama}: wang dan level sampai serentak`, () => {
      const hasil = kerjaya(laluan);
      const teks = hasil.map((h) => `${h.id} ${h.jam.toFixed(1)}j Lv${h.level.toFixed(1)} +${h.tunggu.toFixed(1)}min`);
      let lepas = 0;
      for (const h of hasil) {
        expect(h.jam, teks.join(", ")).toBeGreaterThan(0);
        expect(h.tunggu, teks.join(", ")).toBeLessThan(5);
        expect(h.jam - lepas, teks.join(", ")).toBeLessThan(5);
        lepas = h.jam;
      }
      expect(hasil[0].jam, teks.join(", ")).toBeLessThan(0.6);
      expect(lepas, teks.join(", ")).toBeLessThan(14);
      if (process.env.UKUR) expect(teks.join("\n")).toBe("");
    });
});
