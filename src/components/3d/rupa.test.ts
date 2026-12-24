import { afterEach, beforeEach, expect, it, vi } from "vitest";

const CUBA = "mks.rupa.cuba";
const PILIHAN = "mks.rupa.v2";

async function buka() {
  vi.resetModules();
  return import("./rupa");
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    getExtension: () => null,
    getParameter: () => "Adreno (TM) 610",
  } as unknown as null);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("telefon yang ditutup paksa semasa memuat Realistik pilihan pemain kembali ke Automatik", async () => {
  localStorage.setItem(PILIHAN, "baharu");
  expect((await buka()).RUPA_BAHARU).toBe(true);
  expect(localStorage.getItem(CUBA)).toBe("1");
  // Halaman mati tanpa pagehide, jadi penanda tertinggal.
  expect((await buka()).RUPA_BAHARU).toBe(false);
  expect(localStorage.getItem(PILIHAN)).toBeNull();
  expect(localStorage.getItem(CUBA)).toBeNull();
});

it("pilihan Realistik kekal selepas pemain keluar sendiri", async () => {
  localStorage.setItem(PILIHAN, "baharu");
  await buka();
  window.dispatchEvent(new Event("pagehide"));
  expect((await buka()).RUPA_BAHARU).toBe(true);
  expect(localStorage.getItem(PILIHAN)).toBe("baharu");
});
