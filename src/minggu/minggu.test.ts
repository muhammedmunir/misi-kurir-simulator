import { HAD_GOTONG } from "@/bersama/gotong";
import { nomborHujungMinggu, tamatHujungMinggu } from "@/bersama/hujung-minggu";
import { restoreCareer } from "@/career/restore";
import { waktuPesanan, waktuPesananTeks } from "@/delivery/makanan";
import { useOnlineWorld } from "@/lib/online-world";
import { kunciMakanan, pesananGerai, tawaran } from "@/malam/pesanan";
import { GERAI, PASAR, geraiTerdekat, tempatDi } from "@/malam/tempat";
import { useGameStateStore } from "@/store/gamestate";
import { useTutorial } from "@/tutorial/simpanan";
import { mulaMusim } from "@/world/musim";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { jenisMinggu, mingguDepan, mulaMinggu } from "./giliran";
import { ACARA_MINGGU, UPAH_PASAR, daripadaId, idMinggu, mingguAktif, sahMinggu } from "./minggu";

const SABTU = Date.UTC(2026, 11, 26, 10);
const RABU = Date.UTC(2026, 11, 23, 10);
const stor = () => useGameStateStore.getState();
const wang = () => stor().player?.money ?? 0;
const mula = (acara: string) => mulaMinggu(`?acara=${acara}`, false, SABTU);

beforeEach(() => {
  mulaMusim("", true);
  stor().createNewGame("Ujian");
  useGameStateStore.setState({ missionNotice: null });
  useTutorial.setState({ mula: false, selesai: true });
});
afterEach(() => {
  mulaMinggu("", true);
  useOnlineWorld.setState({ active: false });
});

describe("giliran acara", () => {
  it("bertukar setiap minggu, dan Pasar Malam dilangkau semasa musim", () => {
    const n = nomborHujungMinggu(SABTU);
    expect(new Set([0, 1, 2].map((i) => jenisMinggu(n + i, false))).size).toBe(3);
    expect(new Set([0, 1, 2, 3].map((i) => jenisMinggu(n + i, true)))).toEqual(new Set(["jualan", "gotong"]));
  });
  it("hanya pada hujung minggu, dan tidak dalam pelayar automatik", () => {
    mulaMinggu("", false, RABU);
    expect(mingguAktif()).toBeNull();
    mulaMinggu("", false, SABTU);
    expect(mingguAktif()).not.toBeNull();
    mulaMinggu("", true, SABTU);
    expect(mingguAktif()).toBeNull();
  });
  it("menunggu tutorial tamat dan tidak berjalan dalam bilik berkod", () => {
    mula("jualan");
    useTutorial.setState({ mula: true, selesai: false });
    expect(mingguAktif()).toBeNull();
    useTutorial.setState({ mula: false, selesai: true });
    expect(mingguAktif()?.jenis).toBe("jualan");
    useOnlineWorld.setState({ active: true });
    expect(mingguAktif()).toBeNull();
  });
  it("acara minggu depan sama dengan acara yang benar-benar bermula", () => {
    for (let i = 0; i < 60; i++) {
      const now = SABTU + i * 7 * 86_400_000;
      const depan = mingguDepan(now);
      const sabtuDepan = tamatHujungMinggu(nomborHujungMinggu(now) + 1) - 36 * 3_600_000;
      mulaMusim("", false, new Date(sabtuDepan));
      mulaMinggu("", false, sabtuDepan);
      expect(mingguAktif()?.jenis).toBe(depan);
    }
  });
});

describe("bonus", () => {
  it("Jualan Mega membayar setiap tangga sekali sahaja", () => {
    mula("jualan");
    const asal = wang();
    stor().catatMinggu(4);
    expect(wang()).toBe(asal);
    stor().catatMinggu(1);
    expect(wang()).toBe(asal + 20);
    expect(stor().missionNotice?.text).toContain("Jualan Mega");
    stor().catatMinggu(30);
    expect(wang()).toBe(asal + 150);
    stor().catatMinggu(30);
    expect(wang()).toBe(asal + 150);
  });
  it("Pasar Malam mengira pesanan makanan sahaja", () => {
    mula("pasar");
    stor().catatMinggu(5);
    expect(stor().career.minggu).toBeUndefined();
    const asal = wang();
    for (let i = 0; i < 3; i++) stor().catatMinggu(1, true);
    expect(wang()).toBe(asal + 15);
  });
  it("Gotong-royong membayar selepas kiraan bandar, kepada penyumbang sahaja", () => {
    mula("gotong");
    const asal = wang();
    stor().catatMinggu(2);
    const { id, kod } = stor().career.minggu ?? {};
    expect(kod).toMatch(/^[0-9a-f-]{36}$/);
    stor().kiraGotong(id ?? "", 90, { lepas: false });
    expect(wang()).toBe(asal);
    stor().catatMinggu(1);
    expect(stor().career.minggu?.kod).toBe(kod);
    stor().kiraGotong(id ?? "", 90, { dihantar: 3, lepas: false });
    expect(wang()).toBe(asal + 50);
    stor().kiraGotong(id ?? "", 95, { lepas: false });
    expect(wang()).toBe(asal + 50);
    stor().kiraGotong("gotong-1", 9999, { lepas: false });
    expect(wang()).toBe(asal + 50);
    stor().catatMinggu(500);
    expect(stor().career.minggu?.siap).toBe(HAD_GOTONG);
  });
  it("hantaran yang masuk semasa menunggu pelayan tidak hilang", () => {
    mula("gotong");
    stor().catatMinggu(3);
    const { id } = stor().career.minggu ?? {};
    stor().catatMinggu(2);
    stor().kiraGotong(id ?? "", 10, { dihantar: 3, lepas: false });
    expect(stor().career.minggu).toMatchObject({ siap: 5, dihantar: 3 });
  });
});

describe("Pasar Malam", () => {
  it("menambah satu gerai, dibuka lebih awal, untuk semua level, dengan upah lebih", () => {
    const asas = pesananGerai(GERAI[0], 3);
    expect(tempatDi(PASAR.position, false)?.nama).not.toBe("Pasar Malam");
    expect(waktuPesanan(17 * 60)).toBe(false);
    expect(kunciMakanan({ level: 1, kerjaya: 1 })).not.toBeNull();
    mula("pasar");
    expect(tempatDi(PASAR.position, false)).toBe(PASAR);
    expect(geraiTerdekat({ x: 0, z: 20 })).toBe(PASAR);
    expect(waktuPesanan(17 * 60)).toBe(true);
    expect(waktuPesanan(16 * 60)).toBe(false);
    expect(waktuPesananTeks()).toBe("5 petang hingga 1 pagi");
    expect(kunciMakanan({ level: 1, kerjaya: 1 })).toBeNull();
    expect(pesananGerai(GERAI[0], 3)).toEqual(asas);
    const t = tawaran({ x: 0, z: 20 }, 3).find((x) => x.gerai === PASAR);
    expect(t?.pesanan.upah).toBeGreaterThan(UPAH_PASAR);
  });
});

describe("simpanan", () => {
  it("dipulihkan jika sah, dan dibuang jika rosak", () => {
    mula("gotong");
    stor().catatMinggu(3);
    const { career } = stor();
    expect(restoreCareer(JSON.parse(JSON.stringify(career)), 0, 0).minggu).toEqual(career.minggu);
    expect(daripadaId(idMinggu({ jenis: "pasar", minggu: 2973 }))).toEqual({ jenis: "pasar", minggu: 2973 });
    for (const v of [null, 1, {}, { id: "lain-1", siap: 1, dibayar: 0 }, { id: "jualan-1", siap: -1, dibayar: 0 }])
      expect(sahMinggu(v)).toBeUndefined();
    expect(sahMinggu({ id: "jualan-1", siap: 2, dibayar: 99, kod: "<x>" })).toEqual({
      id: "jualan-1",
      siap: 2,
      dibayar: ACARA_MINGGU.jualan.tahap.length,
    });
  });
});
