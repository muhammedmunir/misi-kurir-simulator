/**
 * Pelan 034 — kerjaya & misi: paket ekspres, bonus reputasi, misi harian. Ditulis oleh perancang.
 * C9 TIDAK boleh menyunting fail ini.
 *
 * Logik tulen:
 * - `src/delivery/express.ts` — tarikh akhir ekspres dikira daripada sejarah paket (tiada medan baharu).
 * - `src/career/missions.ts` — misi harian deterministik ikut hari permainan.
 */
import {
  DAILY_MISSION_COUNT,
  type MissionEvent,
  advanceMission,
  dailyMissions,
  isMissionComplete,
} from "@/career/missions";
import { EXPRESS_WINDOW_MS, expressDeadline, expressOutcome, rewardWithBonuses } from "@/delivery/express";
import type { Packet } from "@/types/game";
import { describe, expect, it } from "vitest";

const packet = (over: Partial<Packet> = {}): Packet => ({
  id: "p1",
  trackingNumber: "MSK-1",
  senderName: "Gudang",
  receiverName: "Aminah",
  senderAddress: "Gudang",
  receiverAddress: "Kedai",
  areaCode: "",
  weight: 1,
  dimensions: { length: 1, width: 1, height: 1 },
  volume: 1,
  paymentMethod: "prepaid",
  codAmount: 0,
  priority: "express",
  specialInstructions: "",
  status: "out_for_delivery",
  history: [
    { status: "received", timestamp: 1_000, reason: "" },
    { status: "out_for_delivery", timestamp: 10_000, reason: "" },
  ],
  createdAt: 1_000,
  updatedAt: 10_000,
  ...over,
});

describe("paket ekspres", () => {
  it("tempoh 3–6 minit sebenar", () => {
    expect(EXPRESS_WINDOW_MS).toBeGreaterThanOrEqual(180_000);
    expect(EXPRESS_WINDOW_MS).toBeLessThanOrEqual(360_000);
  });

  it("tarikh akhir = masa berangkat (out_for_delivery pertama) + tempoh; null jika bukan ekspres atau belum berangkat", () => {
    expect(expressDeadline(packet())).toBe(10_000 + EXPRESS_WINDOW_MS);
    expect(expressDeadline(packet({ priority: "normal" }))).toBeNull();
    expect(expressDeadline(packet({ history: [{ status: "received", timestamp: 1_000, reason: "" }] }))).toBeNull();
  });

  it("hasil: tepat pada atau sebelum tarikh akhir, lewat selepasnya; null untuk paket biasa", () => {
    const due = 10_000 + EXPRESS_WINDOW_MS;
    expect(expressOutcome(packet(), due)).toBe("tepat");
    expect(expressOutcome(packet(), due + 1)).toBe("lewat");
    expect(expressOutcome(packet({ priority: "normal" }), due)).toBeNull();
  });
});

describe("ganjaran dengan bonus", () => {
  it("tanpa ekspres dan reputasi 0 = asas", () => {
    expect(rewardWithBonuses(6, { express: null, reputation: 0 })).toBe(6);
  });

  it("ekspres tepat lebih tinggi daripada lewat; lewat tidak kurang daripada asas", () => {
    const tepat = rewardWithBonuses(6, { express: "tepat", reputation: 0 });
    const lewat = rewardWithBonuses(6, { express: "lewat", reputation: 0 });
    expect(tepat).toBeGreaterThan(lewat);
    expect(lewat).toBeGreaterThanOrEqual(6);
    expect(tepat).toBeLessThanOrEqual(6 * 2);
  });

  it("reputasi menaikkan ganjaran secara monoton, maksimum +25% pada 100", () => {
    let prev = 0;
    for (let rep = 0; rep <= 100; rep += 5) {
      const r = rewardWithBonuses(10, { express: null, reputation: rep });
      expect(r).toBeGreaterThanOrEqual(prev);
      prev = r;
    }
    expect(rewardWithBonuses(10, { express: null, reputation: 100 })).toBeLessThanOrEqual(12.5);
    expect(rewardWithBonuses(10, { express: null, reputation: 100 })).toBeGreaterThan(10);
  });

  it("dibundarkan ke sen", () => {
    const r = rewardWithBonuses(6.37, { express: "tepat", reputation: 37 }) * 100;
    expect(Math.abs(r - Math.round(r))).toBeLessThan(1e-6);
  });
});

describe("misi harian", () => {
  it("bilangan tetap, jenis berbeza, ganjaran positif, deterministik ikut hari", () => {
    const a = dailyMissions(3);
    expect(a).toHaveLength(DAILY_MISSION_COUNT);
    expect(DAILY_MISSION_COUNT).toBeGreaterThanOrEqual(2);
    expect(new Set(a.map((m) => m.kind)).size).toBe(a.length);
    for (const m of a) {
      expect(m.target).toBeGreaterThan(0);
      expect(m.rewardMoney).toBeGreaterThan(0);
      expect(m.rewardXp).toBeGreaterThan(0);
      expect(m.progress).toBe(0);
    }
    expect(dailyMissions(3)).toEqual(a);
    const days = Array.from({ length: 7 }, (_, d) => JSON.stringify(dailyMissions(d)));
    expect(new Set(days).size).toBeGreaterThan(1);
  });

  it("acara sepadan menaikkan kemajuan, acara lain tidak; diklamp pada sasaran; input tidak diubah", () => {
    const [m] = dailyMissions(0);
    const other: MissionEvent = m.kind === "delivered" ? "parkedProper" : "delivered";
    const frozen = Object.freeze({ ...m });
    expect(advanceMission(frozen, other).progress).toBe(0);
    let cur = frozen;
    for (let i = 0; i < m.target + 3; i++) cur = advanceMission(cur, m.kind);
    expect(cur.progress).toBe(m.target);
    expect(isMissionComplete(cur)).toBe(true);
    expect(isMissionComplete(frozen)).toBe(false);
    expect(frozen.progress).toBe(0);
  });
});
