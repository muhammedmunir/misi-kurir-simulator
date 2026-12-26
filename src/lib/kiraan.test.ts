import { nomborHari, tandaDenyut } from "@/bersama/kiraan";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ISNIN = Date.parse("2026-12-21T09:00:00+08:00");
const HARI = 24 * 60 * 60 * 1000;

describe("tanda denyut", () => {
  it("menandakan hari, minggu dan bulan baharu mengikut waktu Malaysia", () => {
    expect(tandaDenyut(null, ISNIN)).toEqual({ hari: true, minggu: true, bulan: true, baharu: true });
    const semalam = nomborHari(ISNIN - HARI);
    expect(tandaDenyut(nomborHari(ISNIN), ISNIN)).toEqual({ hari: false, minggu: false, bulan: false, baharu: false });
    expect(tandaDenyut(semalam, ISNIN)).toEqual({ hari: true, minggu: true, bulan: false, baharu: false });
    const januari = Date.parse("2027-01-01T00:10:00+08:00");
    expect(tandaDenyut(nomborHari(januari - HARI), januari)).toMatchObject({ hari: true, minggu: false, bulan: true });
  });
});

describe("denyut dari peranti", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers({ now: ISNIN });
    vi.stubEnv("VITE_ONLINE_URL", "https://pelayan.test");
    localStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("menghantar tanda sekali sehari, mengulang selepas gagal, dan tidak membawa pengenalan", async () => {
    const badan: Record<string, unknown>[] = [];
    let ok = false;
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      badan.push(JSON.parse(String(init.body)));
      return { ok };
    });
    const { mulaKiraan } = await import("./kiraan");
    const henti = mulaKiraan();
    await vi.advanceTimersByTimeAsync(0);
    ok = true;
    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
    henti();
    await vi.advanceTimersByTimeAsync(20 * 60 * 1000);
    expect(badan.map((b) => [b.hari, b.baharu])).toEqual([
      [true, true],
      [true, true],
      [false, false],
    ]);
    expect(Object.keys(badan[0]).sort()).toEqual(["baharu", "bulan", "hari", "minggu", "mod", "telefon"]);
    // Modul dimuat semula dalam ujian ini; pada komputer yang sibuk itu sahaja melebihi 5 saat.
  }, 20_000);

  it("tidak menghantar apa-apa tanpa pelayan", async () => {
    vi.stubEnv("VITE_ONLINE_URL", "");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const { mulaKiraan } = await import("./kiraan");
    mulaKiraan()();
    expect(fetch).not.toHaveBeenCalled();
  });
});
