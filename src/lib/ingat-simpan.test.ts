import type { SaveV1 } from "@/save/save-schema";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { baruBermula, catatIngat, mintaStoranKekal, perluIngat } from "./ingat-simpan";
import { TEMPOH_LAMA_MS, bacaLama, simpanLama } from "./simpanan-lama";

const k = (level: number, hari = 0, motor = false, id = "a") => ({
  player: { id, level },
  hari,
  vehicles: [
    { id: "basikal", owned: true },
    { id: "kapcai-110", owned: motor },
  ],
});

beforeEach(() => localStorage.clear());

describe("peringatan menyimpan kemajuan", () => {
  it("menunggu kenderaan pertama atau hari pertama tamat", () => {
    expect(perluIngat(k(2))).toBeNull();
    expect(perluIngat(k(2, 1))).toBe("mula");
    expect(perluIngat(k(2, 0, true))).toBe("mula");
  });

  it("paling banyak tiga kali, dan peringkat yang terlepas tidak dikumpulkan", () => {
    const muncul: string[] = [];
    for (let level = 1; level <= 30; level++) {
      const p = perluIngat(k(level, level));
      if (!p) continue;
      muncul.push(p);
      catatIngat("a", p);
      expect(perluIngat(k(level, level))).toBeNull();
    }
    expect(muncul).toEqual(["mula", "tahap-5", "tahap-10"]);
    localStorage.clear();
    catatIngat("a", perluIngat(k(12, 9)) ?? "mula");
    expect(perluIngat(k(13, 10))).toBeNull();
  });

  it("permainan baharu diberitahu semula", () => {
    catatIngat("a", "tahap-10");
    expect(perluIngat(k(1, 1, false, "b"))).toBe("mula");
  });

  it("hanya permainan di bawah tiga serahan mengalah kepada akaun", () => {
    const baru = (successfulDeliveries: number, level = 1) => baruBermula({ successfulDeliveries, level });
    expect([0, 2, 3, 40].map((n) => baru(n))).toEqual([true, true, false, false]);
    expect(baru(0, 8)).toBe(false);
  });

  it("storan kekal: pelayar tanpa sokongan atau yang menolak tidak merosakkan permainan", async () => {
    vi.stubGlobal("navigator", {});
    expect(await mintaStoranKekal()).toBe(false);
    const persist = vi.fn(async () => true);
    vi.stubGlobal("navigator", { storage: { persisted: async () => false, persist } });
    expect(await mintaStoranKekal()).toBe(true);
    expect(persist).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});

describe("permainan yang tidak dipilih", () => {
  const simpanan = { player: { id: "a", name: "Ali" } } as unknown as SaveV1;
  it("boleh dibaca semula dalam 30 hari, kemudian dibuang", () => {
    expect(simpanLama("peranti", simpanan, 1000)).toBe(true);
    expect(bacaLama(1000 + TEMPOH_LAMA_MS - 1)?.simpanan.player.name).toBe("Ali");
    expect(bacaLama(1000 + TEMPOH_LAMA_MS)).toBeUndefined();
    expect(localStorage.length).toBe(0);
  });
  it("storan penuh dilaporkan, bukan disembunyikan", () => {
    const tulis = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("penuh", "QuotaExceededError");
    });
    expect(simpanLama("akaun", simpanan)).toBe(false);
    tulis.mockRestore();
  });
});
