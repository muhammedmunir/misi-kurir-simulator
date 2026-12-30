import { KIRAAN_MS } from "@/bersama/cabaran";
import { langgar } from "@/components/3d/player/langgar";
import { playerMutable } from "@/components/3d/player/state";
import { getWorldState, restoreWorld } from "@/components/3d/player/world-state";
import { useGaya } from "@/gaya/gaya";
import { generateNPCTraffic, setLiveTraffic } from "@/lib/npc-traffic";
import { setProfileOpen } from "@/lib/profile-panel";
import { pantauTamat } from "@/malam/tamat";
import { buildSave } from "@/save/save-schema";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { kenderaanAsal } from "./asal";
import { CABARAN, HENTI, type IdCabaran, KON, MULA, PAGAR, cabaranIni, kiraBintang } from "./laluan-pendek";
import {
  DENDA_KON_MS,
  DENDA_TERLEPAS_MS,
  halangPendek,
  langkahPendek,
  mulaPendek,
  rekodPendek,
  sasaranPendek,
  sediaPendek,
  tamatPendek,
  usePendek,
} from "./pendek";

const game = useGameStateStore.getState;
const { fasa: _, ...sifar } = usePendek.getState();
const berhenti = (t: { x: number; z: number }) => ({ x: t.x, z: t.z, heading: 0, speed: 0 });
const SIMPAN = 9_000_000;

beforeEach(() => {
  localStorage.clear();
  game().createNewGame("Ujian");
  setLiveTraffic(generateNPCTraffic(8));
  restoreWorld({ pos: { x: 33, z: 41 }, onFoot: true, motor: { x: 30, z: 40, heading: 1.2 } });
  useGameStateStore.setState({ worldMinutes: 700.25 });
});
afterEach(() => {
  vi.restoreAllMocks();
  tamatPendek();
  setProfileOpen(false);
  useDeliveryStore.getState().reset();
  game().resetGame();
});

function mula(id: IdCabaran) {
  mulaPendek(id);
  sediaPendek(0);
  langkahPendek({ ...MULA, speed: 0 }, KIRAAN_MS);
  expect(usePendek.getState()).toMatchObject({ id, fasa: "main" });
}
/** Melintasi pagar dengan sisihan `sisi` meter dari tengahnya. */
function lintas(n: number, ms: number, sisi = 0) {
  const g = PAGAR[n];
  for (const d of [-2, 2])
    langkahPendek(
      { x: g.x + g.hx * d - g.hz * sisi, z: g.z + g.hz * d + g.hx * sisi, heading: 0, speed: 8 },
      KIRAAN_MS + ms,
    );
}

describe("permainan sebenar", () => {
  it.each(CABARAN.map((c) => c.id))("%s: dipulangkan tepat, dan simpanan semasa cabaran tidak berubah", (id) => {
    useGaya.setState({ simpanan: 350, berjalan: 100, kombo: 2 });
    const dulu = buildSave(SIMPAN);
    const dunia = getWorldState();
    mula(id);
    expect(game().activeVehicleId).toBe(cabaranIni(id).kenderaan);
    expect(buildSave(SIMPAN)).toEqual(dulu);
    langkahPendek({ x: 5, z: 5, heading: 0, speed: 9 }, KIRAAN_MS + 40_000);
    expect(buildSave(SIMPAN)).toEqual(dulu);
    tamatPendek();
    expect(kenderaanAsal()).toBeNull();
    expect(buildSave(SIMPAN)).toEqual(dulu);
    expect(getWorldState()).toEqual(dunia);
    expect(useGaya.getState().simpanan).toBe(450);
    expect(usePendek.getState()).toMatchObject({ ...sifar, fasa: "tiada" });
  });

  it("cuba lagi selepas tamat masih memulangkan permainan asal", () => {
    const dulu = buildSave(SIMPAN);
    mula("puncak");
    langkahPendek({ ...MULA, speed: 0 }, KIRAAN_MS + 90_000);
    expect(usePendek.getState().fasa).toBe("tamat");
    mula("lorong");
    tamatPendek();
    expect(buildSave(SIMPAN)).toEqual(dulu);
  });

  it("melanggar tidak merosakkan kenderaan, reputasi atau wang", () => {
    const dulu = buildSave(SIMPAN);
    mula("puncak");
    playerMutable.onFoot = false;
    expect(langgar("kenderaan", 80)).not.toBe("sentuh");
    playerMutable.jatuh = null;
    expect(buildSave(SIMPAN)).toEqual(dulu);
  });

  it("jam cabaran tidak menamatkan hari kerja", () => {
    useGameStateStore.setState({ worldMinutes: 1300 });
    const henti = pantauTamat();
    mula("hujan");
    tamatPendek();
    expect(game().worldMinutes).toBe(1300);
    henti();
  });

  it("tidak boleh bermula dengan parsel di tangan", () => {
    const { session } = useDeliveryStore.getState();
    useDeliveryStore.setState({ session: { ...session, panelOpen: true } });
    expect(halangPendek()).toBe("Tutup panel lain dahulu.");
    mulaPendek("hujan");
    expect(usePendek.getState().fasa).toBe("tiada");
  });
});

describe("Sebelum hujan", () => {
  it("mengira alamat mengikut giliran, hanya apabila berhenti", () => {
    mula("hujan");
    langkahPendek(berhenti(HENTI[1]), KIRAAN_MS + 1000);
    langkahPendek({ ...berhenti(HENTI[0]), speed: 6 }, KIRAAN_MS + 2000);
    expect(usePendek.getState().siap).toBe(0);
    HENTI.forEach((h, i) => {
      expect(sasaranPendek()?.name).toBe(h.nama);
      langkahPendek(berhenti(h), KIRAAN_MS + 10_000 * (i + 1));
    });
    expect(usePendek.getState()).toMatchObject({ fasa: "tamat", skor: 50_000, bintang: 3, rekodBaharu: true });
    expect(rekodPendek()).toEqual({ hujan: 50_000 });
  });

  it("hujan turun tepat apabila masa habis", () => {
    mula("hujan");
    const p = { ...MULA, speed: 0 };
    langkahPendek(p, KIRAAN_MS + 89_000);
    expect(game().worldMinutes).toBeLessThan(960);
    langkahPendek(p, KIRAAN_MS + 90_000);
    expect(game().worldMinutes).toBe(960);
    expect(usePendek.getState()).toMatchObject({ fasa: "tamat", skor: null, bintang: 0 });
    expect(rekodPendek()).toEqual({});
  });
});

describe("Lorong sempit", () => {
  it("denda untuk kon jatuh dan pasangan terlepas, sekali sahaja setiap satu", () => {
    mula("lorong");
    lintas(0, 1000);
    expect(usePendek.getState()).toMatchObject({ siap: 1, dendaMs: 0 });
    for (const ms of [2000, 2100]) langkahPendek({ ...KON[2], heading: 0, speed: 5 }, KIRAAN_MS + ms);
    expect(usePendek.getState()).toMatchObject({ dendaMs: DENDA_KON_MS, jatuh: [2] });
    const siap = usePendek.getState().siap;
    lintas(siap, 3000, 3);
    expect(usePendek.getState()).toMatchObject({ siap: siap + 1, dendaMs: DENDA_KON_MS + DENDA_TERLEPAS_MS });
  });

  it("masa akhir termasuk denda, dan rekod lama yang lebih laju kekal", () => {
    for (const [akhir, terbaik] of [
      [40_000, 40_000],
      [50_000, 40_000],
      [35_000, 35_000],
    ]) {
      mula("lorong");
      PAGAR.forEach((_g, i) => lintas(i, i === PAGAR.length - 1 ? akhir : 100 * i));
      expect(usePendek.getState()).toMatchObject({ fasa: "tamat", skor: akhir, rekodBaharu: akhir === terbaik });
      expect(rekodPendek()).toEqual({ lorong: terbaik });
      tamatPendek();
    }
  });
});

it("Waktu puncak: melanggar mengekalkan mata, dan skor diambil apabila masa habis", () => {
  mula("puncak");
  useGaya.setState({ simpanan: 3000, berjalan: 2500, kombo: 5 });
  playerMutable.onFoot = false;
  // Hentaman dalam 1.8 saat selepas ujian terdahulu dikira kemalangan yang sama.
  const kini = performance.now() + 10_000;
  vi.spyOn(performance, "now").mockReturnValue(kini);
  langgar("kenderaan", 80);
  playerMutable.jatuh = null;
  expect(useGaya.getState()).toMatchObject({ simpanan: 5500, kombo: 0 });
  langkahPendek({ ...MULA, speed: 0 }, KIRAAN_MS + 90_000);
  expect(usePendek.getState()).toMatchObject({ skor: 5500, bintang: 2 });
});

it("ambang bintang tersusun, dan setiap motor wujud dalam katalog", () => {
  for (const c of CABARAN) {
    expect(modelOf(c.kenderaan)).toBeDefined();
    expect(c.bintang.map((b) => kiraBintang(c, b))).toEqual([1, 2, 3]);
    if (c.masa) expect(c.bintang[0]).toBe(c.hadMs);
  }
  expect(HENTI).toHaveLength(5);
});
