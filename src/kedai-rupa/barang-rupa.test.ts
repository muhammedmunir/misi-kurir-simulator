import {
  BAJU,
  CORAK_BAJU,
  COURIER_COLORS,
  GAYA_MULA,
  JANGGUT,
  RAMBUT,
  WARNA_RAMBUT,
  WARNA_TUDUNG,
  courierLookOf,
  isLookCode,
  lookCode,
  ubahGaya,
} from "@/data/courier-look";
import { useGameStateStore } from "@/store/gamestate";
import { afterEach, beforeEach, expect, it } from "vitest";
import { bacaRupa, hargaRupa, kosRupa, ubahBaju } from "./barang-rupa";

const game = () => useGameStateStore.getState();
const wang = (money: number) => game().updatePlayer(() => ({ money }));
const LELAKI = lookCode({ model: "lelaki", color: "biru", gaya: GAYA_MULA.lelaki });
const cuba = (kod: string, g: Parameters<typeof ubahGaya>[1]) => lookCode(ubahGaya(courierLookOf(kod), g));

beforeEach(() => {
  localStorage.clear();
  game().createNewGame("Kurier Ujian", LELAKI);
});
afterEach(() => game().resetGame());

it("setiap pilihan mempunyai harga, dan seragam asal percuma", () => {
  for (const r of [...RAMBUT.lelaki, ...RAMBUT.perempuan]) expect(hargaRupa("rambut", r)).toBeGreaterThanOrEqual(0);
  for (const w of WARNA_RAMBUT) expect(hargaRupa("warna", w)).toBeGreaterThanOrEqual(0);
  for (const w of WARNA_TUDUNG) expect(hargaRupa("tudung", w)).toBeGreaterThan(0);
  for (const j of JANGGUT) expect(hargaRupa("janggut", j)).toBeGreaterThanOrEqual(0);
  for (const b of BAJU.filter((b) => b !== "seragam")) expect(hargaRupa("baju", b)).toBeGreaterThan(0);
  for (const c of COURIER_COLORS) expect(hargaRupa("baju", c)).toBe(0);
  for (const c of CORAK_BAJU) expect(hargaRupa("corak", c)).toBeGreaterThanOrEqual(0);
  expect(hargaRupa("rambut", "constructor")).toBeUndefined();
});

it("kod pakaian pulang kepada rupa yang sama, dan kod lama tidak berubah", () => {
  expect(LELAKI).toBe("lelaki-biru-20000");
  const batik = cuba(LELAKI, { baju: "ungu", corak: "batik" });
  expect(batik).toBe("lelaki-biru-2000033");
  expect(lookCode(courierLookOf(batik))).toBe(batik);
  for (const salah of ["lelaki-biru-2000000", "lelaki-biru-200003", "lelaki-biru-2000073", "lelaki-biru-2000004"])
    expect(isLookCode(salah), salah).toBe(false);
  expect(lookCode(ubahBaju(courierLookOf(batik), "merah"))).toBe("lelaki-merah-2000003");
});

it("bayar sekali; rupa lama dan yang pernah dibeli kekal milik pemain", () => {
  wang(1000);
  const bob = cuba(LELAKI, { rambut: "jambul", janggut: "misai" });
  expect(game().pakaiRupa(bob)).toBe(true);
  expect(game().player).toMatchObject({ look: bob, money: 1000 - 70 - 25 });
  expect(game().pakaiRupa(LELAKI)).toBe(true);
  expect(game().pakaiRupa(bob)).toBe(true);
  expect(game().player?.money).toBe(905);
});

it("wang tidak cukup, kod palsu atau watak lain: tiada apa-apa berubah", () => {
  wang(10);
  const { player } = game();
  for (const kod of [cuba(LELAKI, { rambut: "pacak" }), "lelaki-biru-99999", "perempuan-biru-20000"])
    expect(game().pakaiRupa(kod)).toBe(false);
  expect(game().player).toEqual(player);
});

it("warna kulit tidak pernah dijual", () => {
  const kini = courierLookOf(LELAKI);
  expect(kosRupa(undefined, kini, ubahGaya(kini, { kulit: "gelap" })).harga).toBe(0);
});

it("main bersama mengikut kedai hanya bagi watak yang sama", () => {
  wang(1000);
  localStorage.setItem("mks-online-look", "lelaki-hijau");
  const baharu = cuba(LELAKI, { baju: "kuning" });
  game().pakaiRupa(baharu);
  expect(localStorage.getItem("mks-online-look")).toBe(baharu);
  localStorage.setItem("mks-online-look", "perempuan-merah");
  game().pakaiRupa(LELAKI);
  expect(localStorage.getItem("mks-online-look")).toBe("perempuan-merah");
});

it("simpanan rosak: hanya barang sebenar yang dijual kekal", () => {
  expect(bacaRupa({ milik: ["rambut:bob", "rambut:bob", "rambut:tudung", "x:y", 3, "corak:batik"] })).toEqual({
    milik: ["rambut:bob", "corak:batik"],
  });
  expect(bacaRupa("rosak")).toBeUndefined();
});

it("almari: set disimpan, dipakai semula tanpa bayaran, dan kekal selepas membeli baju lain", () => {
  wang(1000);
  game().simpanSet(1);
  game().simpanSet(7);
  game().pakaiRupa(cuba(LELAKI, { baju: "hitam" }));
  expect(game().player?.rupa?.set).toEqual([null, LELAKI, null]);
  const { money } = game().player ?? {};
  expect(game().pakaiRupa(LELAKI)).toBe(true);
  expect(game().player?.money).toBe(money);
  expect(bacaRupa({ milik: [], set: ["x", LELAKI] })).toEqual({ milik: [], set: [null, LELAKI, null] });
});
