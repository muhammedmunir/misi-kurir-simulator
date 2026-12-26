import { sudahMilik } from "@/bengkel/kedai-topi";
import { restoreCareer } from "@/career/restore";
import { ialahMakanan } from "@/delivery/carry";
import { pendingCargo } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { mulaMusim } from "@/world/musim";
import { afterEach, beforeEach, expect, it } from "vitest";
import {
  ACARA,
  ALAMAT_ACARA,
  JUMLAH_ACARA,
  SEKALI_JALAN,
  acaraKini,
  alamatSeterusnya,
  catatSampai,
  idAcara,
  kemajuanAcara,
  namaKenangan,
  sahAcara,
  sahKenangan,
} from "./acara";

const game = () => useGameStateStore.getState();
const stor = () => useDeliveryStore.getState();

beforeEach(() => {
  mulaMusim("?musim=krismas", false, new Date(2026, 11, 26));
  game().createNewGame("Kurier Ujian");
  stor().reset();
});
afterEach(() => {
  mulaMusim("", true);
  game().resetGame();
});

it("setiap alamat ada kata-kata sendiri dan dilawati sekali dalam tiga perjalanan", () => {
  for (const a of Object.values(ACARA))
    expect(Object.keys(a.terima).sort()).toEqual(ALAMAT_ACARA.map((z) => z.id).sort());
  let siap: string[] = [];
  let perjalanan = 0;
  for (; siap.length < JUMLAH_ACARA; perjalanan++) {
    const kini = alamatSeterusnya(siap);
    expect(kini.length).toBeLessThanOrEqual(SEKALI_JALAN);
    siap = [...siap, ...kini.map((z) => z.id)];
  }
  expect(new Set(siap).size).toBe(JUMLAH_ACARA);
  expect(perjalanan).toBe(3);
});

it("Januari masih acara tahun sebelumnya", () => {
  expect(idAcara("krismas", new Date(2026, 11, 26))).toBe("krismas-2026");
  expect(idAcara("krismas", new Date(2027, 0, 1))).toBe("krismas-2026");
  expect(idAcara("raya", new Date(2027, 2, 12))).toBe("raya-2027");
  expect(namaKenangan("krismas-2026")).toBe("Krismas 2026");
});

it("alamat yang sama tidak dikira dua kali, dan acara tahun lain bermula semula", () => {
  const k = { id: "krismas-2026", siap: ["zone-delivery-1"] };
  expect(catatSampai(k, "zone-delivery-1")).toBeNull();
  expect(catatSampai(k, "zone-industri")).toBeNull();
  expect(kemajuanAcara({ acara: { ...k, id: "krismas-2025" } }, "krismas", new Date(2026, 11, 26)).siap).toEqual([]);
});

it("tengkujuh yang ditutup sebelum Krismas tidak dibuka semula pada Januari", () => {
  const { career } = game();
  const krismas = { id: "krismas-2026", siap: ["zone-delivery-1"] };
  const januari = new Date(2027, 0, 5);
  const sudah = kemajuanAcara({ ...career, acara: krismas, kenangan: ["tengkujuh-2026"] }, "tengkujuh", januari);
  expect(sudah.tamat).toBe(true);
  expect(sudah.siap).toHaveLength(JUMLAH_ACARA);
  expect(catatSampai(sudah, "zone-delivery-1")).toBeNull();
  expect(kemajuanAcara({ ...career, acara: krismas, kenangan: [] }, "tengkujuh", januari)).toEqual({
    id: "tengkujuh-2026",
    siap: [],
  });
});

it("simpanan yang rosak dibuang, yang sah dikekalkan", () => {
  expect(sahAcara({ id: "krismas-2026", siap: ["zone-delivery-1", "zone-delivery-1", "x", 3], tamat: true })).toEqual({
    id: "krismas-2026",
    siap: ["zone-delivery-1"],
  });
  for (const v of [null, 3, {}, { id: "x-2026", siap: [] }, { id: "raya-2027" }]) expect(sahAcara(v)).toBeUndefined();
  expect(sahKenangan(["krismas-2026", "krismas-2026", "<b>", 1])).toEqual(["krismas-2026"]);
  const { career } = game();
  const penuh = { ...career, acara: { id: "krismas-2026", siap: ["zone-delivery-2"] }, kenangan: ["krismas-2025"] };
  expect(restoreCareer(JSON.parse(JSON.stringify(penuh)), 480, 0)).toMatchObject({
    acara: penuh.acara,
    kenangan: penuh.kenangan,
  });
});

it("tiga hadiah muat pada basikal, bukan beg makanan, dan menghala ke alamat terdekat", () => {
  expect(stor().ambilAcara(1000)).toBe(true);
  const muatan = pendingCargo(stor().session);
  expect(muatan).toHaveLength(SEKALI_JALAN);
  expect(muatan.some(ialahMakanan)).toBe(false);
  expect(muatan.map((p) => stor().session.targets[p.id])).toEqual(alamatSeterusnya([]).map((z) => z.id));
  // Muatan lama mesti selesai dahulu.
  expect(stor().ambilAcara(2000)).toBe(false);
});

it("bintang hanya selepas semua hadiah sampai; ganjaran sekali sahaja", () => {
  const acara = acaraKini();
  if (!acara) throw new Error("Acara krismas tiada");
  expect(game().tamatAcara()).toBe(false);
  // Barang yang tertinggal dari musim lain tidak mengisi acara ini.
  game().catatAcara(ALAMAT_ACARA[0].id, "merdeka");
  expect(game().career.acara?.siap ?? []).toEqual([]);
  for (const z of ALAMAT_ACARA) game().catatAcara(z.id, "krismas");
  const wang = game().player?.money ?? 0;
  expect(sudahMilik(game().player?.topi, "corak", "salji")).toBe(false);
  expect(game().pakaiTopi({ warna: "merah", corak: "salji", visor: "asal" })).toBe(false);
  expect(game().tamatAcara()).toBe(true);
  expect(game().tamatAcara()).toBe(false);
  expect(game().player?.money).toBe(wang + acara.hadiah.wang);
  expect(game().career.kenangan).toEqual([idAcara("krismas", new Date())]);
  expect(sudahMilik(game().player?.topi, "corak", "salji")).toBe(true);
});

it("sembilan hadiah diserahkan di pintu, termasuk premis tanpa penghuni, dan manifest ditutup setiap perjalanan", () => {
  let kini = 1000;
  for (let sampai = 0; sampai < JUMLAH_ACARA; ) {
    expect(stor().ambilAcara(kini)).toBe(true);
    const tuju = alamatSeterusnya(game().career.acara?.siap ?? []);
    for (const [i, zon] of tuju.entries()) {
      const parsel = pendingCargo(stor().session).find((p) => stor().session.targets[p.id] === zon.id);
      if (!parsel) throw new Error(`Tiada hadiah untuk ${zon.id}`);
      useDeliveryStore.setState((s) => ({ session: { ...s.session, carry: [parsel.id] } }));
      stor().setNearbyZone(zon);
      kini += 5000;
      stor().interact(kini, { onFoot: true, vehicle: "basikal" });
      expect([zon.id, stor().session.handover?.mood]).toEqual([zon.id, "home"]);
      stor().takeProof();
      kini += 5000;
      stor().confirmHandover(kini);
      sampai += 1;
      expect(game().career.acara?.siap).toHaveLength(sampai);
      expect(pendingCargo(stor().session)).toHaveLength(tuju.length - i - 1);
    }
    expect(stor().session.phase).toBe("idle");
    expect(stor().session.completeMessage).toContain("Hadiah sampai!");
    kini += 5000;
  }
  expect(game().tamatAcara()).toBe(true);
});
