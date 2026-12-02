/// <reference types="vite/client" />
/**
 * Pelan 029 (pakej kerjaya) — ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Player.reputation, totalDeliveries, successfulDeliveries dan failedDeliveries wujud dalam simpanan
 * sejak v1 tetapi tidak pernah dikemas kini. lastParking dicatat "untuk reputasi nanti" tanpa kesan.
 * Kontrak ini mengunci logik tulen dalam `src/career/reputation.ts` dan susunan panggilan dalam stor.
 */
import { REPUTATION_MAX, applyDeliveryOutcome, reputationDelta, reputationStars } from "@/career/reputation";
import deliveryStoreSrc from "@/store/delivery.ts?raw";
import { createPlayer } from "@/store/gamestate";
import { describe, expect, it } from "vitest";

const here = "zone-delivery-3";
const inBox = { zoneId: here, proper: true };
const outBox = { zoneId: here, proper: false };

describe("reputationDelta — ganjaran reputasi setiap cubaan serahan", () => {
  it("serahan terus kepada penerima atau jiran: +2; titip: +1", () => {
    expect(reputationDelta({ outcome: "home", zoneId: here, parking: null })).toBe(2);
    expect(reputationDelta({ outcome: "neighbour", zoneId: here, parking: null })).toBe(2);
    expect(reputationDelta({ outcome: "titip", zoneId: here, parking: null })).toBe(1);
  });

  it("penerima tiada atau menolak bukan salah kurier: 0", () => {
    expect(reputationDelta({ outcome: "absent", zoneId: here, parking: null })).toBe(0);
    expect(reputationDelta({ outcome: "refuse", zoneId: here, parking: null })).toBe(0);
  });

  it("parkir di alamat ini: dalam kotak +1, luar kotak −2", () => {
    expect(reputationDelta({ outcome: "home", zoneId: here, parking: inBox })).toBe(3);
    expect(reputationDelta({ outcome: "home", zoneId: here, parking: outBox })).toBe(0);
    expect(reputationDelta({ outcome: "absent", zoneId: here, parking: outBox })).toBe(-2);
  });

  it("parkir di alamat lain atau jauh dari mana-mana alamat tidak dikira", () => {
    const elsewhere = { zoneId: "zone-delivery-7", proper: false };
    expect(reputationDelta({ outcome: "home", zoneId: here, parking: elsewhere })).toBe(2);
    expect(reputationDelta({ outcome: "home", zoneId: here, parking: { zoneId: null, proper: true } })).toBe(2);
  });
});

describe("applyDeliveryOutcome — statistik pemain", () => {
  it("berjaya: total dan berjaya +1, reputasi bertambah", () => {
    const p = createPlayer("Uji");
    const next = applyDeliveryOutcome(p, { success: true, reputation: 3 });
    expect(next.totalDeliveries).toBe(p.totalDeliveries + 1);
    expect(next.successfulDeliveries).toBe(p.successfulDeliveries + 1);
    expect(next.failedDeliveries).toBe(p.failedDeliveries);
    expect(next.reputation).toBe(p.reputation + 3);
    expect(next.money).toBe(p.money); // wang diuruskan addMoney, bukan di sini
  });

  it("gagal: total dan gagal +1", () => {
    const p = createPlayer("Uji");
    const next = applyDeliveryOutcome(p, { success: false, reputation: 0 });
    expect(next.totalDeliveries).toBe(1);
    expect(next.failedDeliveries).toBe(1);
    expect(next.successfulDeliveries).toBe(0);
  });

  it("reputasi diklamp 0..REPUTATION_MAX dan tidak mengubah objek asal", () => {
    const p = createPlayer("Uji");
    expect(REPUTATION_MAX).toBe(100);
    expect(applyDeliveryOutcome({ ...p, reputation: 1 }, { success: false, reputation: -2 }).reputation).toBe(0);
    expect(applyDeliveryOutcome({ ...p, reputation: 99 }, { success: true, reputation: 3 }).reputation).toBe(100);
    const frozen = Object.freeze({ ...p });
    expect(() => applyDeliveryOutcome(frozen, { success: true, reputation: 2 })).not.toThrow();
    expect(frozen.totalDeliveries).toBe(0);
  });
});

describe("reputationStars — paparan 0–5 bintang", () => {
  it("setiap 20 mata = 1 bintang, dibundarkan ke bawah, maksimum 5", () => {
    expect(reputationStars(0)).toBe(0);
    expect(reputationStars(19)).toBe(0);
    expect(reputationStars(20)).toBe(1);
    expect(reputationStars(59)).toBe(2);
    expect(reputationStars(100)).toBe(5);
    expect(reputationStars(250)).toBe(5);
  });
});

describe("stor — setiap cubaan serahan dicatat SEBELUM sesi berubah (autosave melihat statistik baharu)", () => {
  // lastIndexOf: pelaksanaan datang selepas pengisytiharan antara muka dalam fail yang sama.
  for (const name of ["interact", "confirmHandover", "reportAbsent"]) {
    it(name, () => {
      const start = deliveryStoreSrc.lastIndexOf(`${name}: (`);
      expect(start, name).toBeGreaterThan(-1);
      const body = deliveryStoreSrc.slice(start, deliveryStoreSrc.indexOf("\n    },", start));
      const record = body.indexOf("recordDeliveryOutcome(");
      const set = body.indexOf("set({ session");
      expect(record, `${name}: recordDeliveryOutcome`).toBeGreaterThan(-1);
      expect(set, `${name}: set({ session`).toBeGreaterThan(-1);
      expect(record, `${name}: recordDeliveryOutcome mesti sebelum set({ session`).toBeLessThan(set);
    });
  }
});
