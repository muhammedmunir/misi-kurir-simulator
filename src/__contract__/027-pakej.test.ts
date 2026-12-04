/// <reference types="vite/client" />
/**
 * Pelan 027 (pakej) — ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * B: larian anak papan kekunci memainkan klip run pada 0.73× (3.5 / 4.78 m/s); kaki nampak gerak perlahan.
 * C: interact() → set({ session }) mencetuskan autosave serentak SEBELUM addMoney(), jadi simpanan
 *    menyimpan wang lama (E2E: 500 ≠ 507 selepas muat semula sejurus serahan).
 */
import { courierClip, footTargetSpeed } from "@/components/3d/courier-anim";
import deliveryStoreSrc from "@/store/delivery.ts?raw";
import { describe, expect, it } from "vitest";

describe("B — larian anak tidak nampak gerak perlahan", () => {
  // Pelan 035 (dikemas kini oleh perancang): larian kini hanya dengan Shift; syarat timeScale kekal.
  it("Shift + input penuh: klip run pada timeScale ≥ 0.85", () => {
    const s = footTargetSpeed(1, true, false);
    const r = courierClip({ riding: false, speed: s, carrying: false });
    expect(r.clip).toBe("run");
    expect(r.timeScale).toBeGreaterThanOrEqual(0.85);
  });
});

describe("C — wang dikreditkan sebelum sesi berubah (autosave melihat wang baharu)", () => {
  it("dalam store/delivery.ts, setiap addMoney( berlaku sebelum set({ session dalam tindakan yang sama", () => {
    for (const name of ["interact", "confirmHandover"]) {
      const start = deliveryStoreSrc.indexOf(`${name}: (`);
      expect(start, name).toBeGreaterThan(-1);
      const body = deliveryStoreSrc.slice(start, deliveryStoreSrc.indexOf("\n    },", start));
      const money = body.indexOf("addMoney(");
      const set = body.indexOf("set({ session");
      expect(money, `${name}: addMoney`).toBeGreaterThan(-1);
      expect(set, `${name}: set`).toBeGreaterThan(-1);
      expect(money, `${name}: addMoney mesti sebelum set({ session`).toBeLessThan(set);
    }
  });
});
