import { CORAK_TOPI, GAYA_ASAL, KOD_ASAL, VISOR_TOPI, WARNA_TOPI, isKodTopi, kodTopi } from "@/online/gaya-topi";
import { useGameStateStore } from "@/store/gamestate";
import { afterEach, beforeEach, expect, it } from "vitest";
import { KEDAI_TOPI, bacaTopi, kosTopi, topiPeranti } from "./kedai-topi";

const game = () => useGameStateStore.getState();
const wang = (money: number) => game().updatePlayer(() => ({ money }));
const MERAH = { warna: "merah", corak: "jalur", visor: "emas" } as const;

beforeEach(() => {
  localStorage.clear();
  game().createNewGame("Kurier Ujian");
});
afterEach(() => game().resetGame());

it("setiap pilihan ada nama dan harga, dan pilihan asal percuma", () => {
  expect(Object.keys(KEDAI_TOPI.warna)).toEqual([...WARNA_TOPI]);
  expect(Object.keys(KEDAI_TOPI.corak)).toEqual([...CORAK_TOPI]);
  expect(Object.keys(KEDAI_TOPI.visor)).toEqual([...VISOR_TOPI]);
  expect(kosTopi(undefined, GAYA_ASAL)).toEqual({ harga: 0, baharu: [] });
});

it("hanya bahagian yang belum dimiliki dibayar", () => {
  wang(1000);
  expect(game().pakaiTopi(MERAH)).toBe(true);
  expect(game().player?.money).toBe(1000 - 40 - 80 - 180);
  expect(game().player?.topi).toEqual({
    gaya: "merah-jalur-emas",
    milik: ["warna:merah", "corak:jalur", "visor:emas"],
  });
  expect(topiPeranti()).toBe("merah-jalur-emas");
  expect(game().pakaiTopi(GAYA_ASAL)).toBe(true);
  expect(game().pakaiTopi({ ...MERAH, corak: "polos" })).toBe(true);
  expect(game().player?.money).toBe(700);
});

it("wang tidak cukup: tiada apa-apa berubah", () => {
  wang(299);
  const sebelum = game().vehicleSaveRevision;
  expect(game().pakaiTopi(MERAH)).toBe(false);
  expect(game().player?.money).toBe(299);
  expect(game().player?.topi).toBeUndefined();
  expect(game().vehicleSaveRevision).toBe(sebelum);
});

it("pembelian mencetuskan simpanan automatik", () => {
  wang(1000);
  const sebelum = game().vehicleSaveRevision;
  game().pakaiTopi(MERAH);
  expect(game().vehicleSaveRevision).toBe(sebelum + 1);
});

it("simpanan yang rosak atau diubah tidak memberi gaya percuma", () => {
  expect(bacaTopi(undefined)).toBeUndefined();
  expect(bacaTopi("merah-jalur-emas")).toBeUndefined();
  expect(bacaTopi({ gaya: "merah-jalur-emas", milik: ["warna:merah"] })).toEqual({
    gaya: KOD_ASAL,
    milik: ["warna:merah"],
  });
  expect(
    bacaTopi({ gaya: 7, milik: ["warna:toString", "constructor:x", "visor", 3, "visor:biru", "visor:biru"] }),
  ).toEqual({
    gaya: KOD_ASAL,
    milik: ["visor:biru"],
  });
  const sah = { gaya: "merah-jalur-emas", milik: ["warna:merah", "corak:jalur", "visor:emas"] };
  expect(bacaTopi(sah)).toEqual(sah);
});

it("kod gaya yang tidak dikenali ditolak", () => {
  expect(isKodTopi(kodTopi(MERAH))).toBe(true);
  for (const x of ["", "merah", "merah-jalur", "merah-jalur-emas-x", "__proto__", null, {}])
    expect(isKodTopi(x)).toBe(false);
});

it("topi emas ialah ganjaran Lv.40, bukan barang jualan", () => {
  const EMAS = { warna: "emas", corak: "polos", visor: "asal" } as const;
  wang(9999);
  expect(game().pakaiTopi(EMAS)).toBe(false);
  game().updatePlayer(() => ({ level: 40 }));
  expect(game().pakaiTopi(EMAS)).toBe(true);
  expect(game().player?.money).toBe(9999);
});
