// @vitest-environment jsdom
/** Beberapa peranti dengan satu akaun: klien sebenar bercakap dengan logik pelayan sebenar. */
import { PemainKekal, type PemainKekal as Rekod, type StorPemain } from "@/bersama/pemain-kekal";
import { bacaSimpananAwan, jawapanAkaun, selaraskanSolo } from "@/bersama/urus-kekal";
import { careerForMinutes } from "@/career/missions";
import { hashSecret } from "@/online/protocol";
import { saveBackends } from "@/save/backend";
import { loadSaved } from "@/save/save-game";
import { type SaveV1, buildSave } from "@/save/save-schema";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { Scene } from "@/types/scene";
import { MINUTES_PER_DAY } from "@/world/daytime";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAwan } from "./awan";
import { bukaPermainanAkaun, bukaPermainanLama, keluarGoogle, semakAwan, simpanPermainanPeranti } from "./awan-urus";
import { adaIdentiti, adoptIdentity, tandaGoogle } from "./online-identity";
import { selaraskan } from "./selaras";
import { bacaLama } from "./simpanan-lama";

const ID = "33333333-3333-4333-8333-333333333333";
const asal = saveBackends.current;
type Peranti = { rahsia: string; storan: Record<string, string>; simpanan: SaveV1 | null };
let kini: Peranti;
let rekod: Rekod;
let talian = true;
let jawapanHilang = false;

const peranti = (n: number): Peranti => ({ rahsia: String(n).repeat(32), storan: {}, simpanan: null });
/** Tutup permainan pada peranti semasa dan buka peranti lain. */
async function guna(p: Peranti) {
  if (kini) kini.storan = { ...localStorage };
  kini = p;
  localStorage.clear();
  for (const [k, v] of Object.entries(p.storan)) localStorage.setItem(k, v);
  useAwan.setState({ tertunda: false, konflik: undefined, sebab: undefined, masa: undefined });
  useGameStateStore.setState({ player: null });
  useSceneStore.setState({ currentScene: Scene.MENU, nextScene: null });
  if (p.simpanan) await loadSaved(saveBackends.current);
}
async function masuk(p: Peranti) {
  await guna(p);
  rekod.tambahPeranti(await hashSecret(p.rahsia));
  adoptIdentity({ playerId: ID, secret: p.rahsia });
  tandaGoogle();
}
const store = useGameStateStore.getState;
const wang = () => store().player?.money;
function main(hasil: number, hari = store().career.day) {
  store().addMoney(hasil);
  store().updatePlayer((p) => ({ successfulDeliveries: p.successfulDeliveries + 1 }));
  if (hari !== store().career.day) useGameStateStore.setState({ career: careerForMinutes(hari * MINUTES_PER_DAY) });
}
const simpan = async () => {
  await saveBackends.current.write(buildSave(Date.now()));
};

beforeEach(async () => {
  vi.stubEnv("VITE_ONLINE_URL", "https://contoh.test");
  rekod = new PemainKekal(undefined, () => {});
  talian = true;
  jawapanHilang = false;
  const stor = { selaras: async (_id, h, s, a) => rekod.selaras(h, s, Date.now(), a) } as StorPemain;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (!talian) throw new TypeError("putus");
    const badan = init.body as string;
    const { status, isi } = jawapanAkaun(
      url.endsWith("/pemain/simpanan")
        ? await bacaSimpananAwan(async (_id, h, rev) => rekod.bacaAwan(h, rev), badan)
        : await selaraskanSolo(stor, badan, async () => {}),
    );
    if (jawapanHilang) throw new TypeError("putus");
    return new Response(isi ? JSON.stringify(isi) : null, { status });
  });
  saveBackends.current = {
    read: async () => structuredClone(kini.simpanan),
    write: async (data) => {
      kini.simpanan = structuredClone(data) as SaveV1;
    },
    clear: async () => {
      kini.simpanan = null;
    },
  };
  localStorage.clear();
  const telefon = peranti(1);
  rekod.buka(await hashSecret(telefon.rahsia));
  rekod.tetapkanGoogle("g");
});
afterEach(() => {
  saveBackends.current = asal;
  useGameStateStore.setState({ player: null });
  localStorage.clear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** Telefon dengan permainan hari ke-5 yang sudah disimpan dalam akaun. */
async function telefonBermain() {
  const telefon = peranti(1);
  await masuk(telefon);
  store().createNewGame("Aina");
  main(250, 4);
  await simpan();
  expect(await selaraskan()).toBe(true);
  return telefon;
}

describe("satu permainan, banyak peranti", () => {
  it("peranti baharu membuka seluruh permainan, dan tetapan peranti tidak ikut", async () => {
    await telefonBermain();
    localStorage.setItem("mks.audio.v1", JSON.stringify({ masterVolume: 0.1 }));
    const laptop = peranti(2);
    laptop.storan["mks.audio.v1"] = JSON.stringify({ masterVolume: 0.9 });
    await masuk(laptop);
    expect(await semakAwan()).toBe("dibuka");
    expect(store().player?.name).toBe("Aina");
    expect(store().career.day).toBe(4);
    expect(wang()).toBe(750);
    expect(store().settings.masterVolume).toBe(0.9);
    expect(laptop.simpanan?.career?.day).toBe(4);
  });

  it("bergilir antara peranti tidak bertanya dan tidak menggandakan wang", async () => {
    const telefon = await telefonBermain();
    const laptop = peranti(2);
    await masuk(laptop);
    await semakAwan();
    for (const [p, jumlah] of [
      [laptop, 760],
      [telefon, 770],
      [laptop, 780],
      [telefon, 790],
    ] as const) {
      await guna(p);
      expect(["dibuka", "sama"]).toContain(await semakAwan());
      main(10);
      await simpan();
      expect(await selaraskan()).toBe(true);
      expect(wang()).toBe(jumlah);
    }
    expect(rekod.profil()?.money).toBe(790);
    expect(useAwan.getState().konflik).toBeUndefined();
  });

  it("kemajuan berbeza pada dua peranti ditanya, dan pilihan akaun dibuka", async () => {
    const telefon = await telefonBermain();
    const laptop = peranti(2);
    await masuk(laptop);
    await semakAwan();
    main(50, 5);
    await simpan();
    await selaraskan();
    await guna(telefon);
    main(5);
    await simpan();
    expect(await selaraskan(), "tulisan ditolak").toBe(false);
    expect(await semakAwan()).toBe("pilih");
    expect(useAwan.getState().konflik).toMatchObject({
      serumpun: true,
      ringkas: { nama: "Aina", hari: 5, wang: 800 },
      peranti: { hari: 4, wang: 755 },
    });
    expect(wang(), "belum ada yang diganti").toBe(755);
    expect(await bukaPermainanAkaun()).toBe(true);
    expect([wang(), store().career.day]).toEqual([800, 5]);
    expect(await selaraskan()).toBe(true);
    expect(rekod.profil()?.money).toBe(800);
  });

  it("pilihan peranti ini menggantikan simpanan akaun, walaupun talian putus ketika memilih", async () => {
    const telefon = await telefonBermain();
    const laptop = peranti(2);
    await masuk(laptop);
    await semakAwan();
    main(50);
    await simpan();
    await selaraskan();
    await guna(telefon);
    main(5);
    await simpan();
    await semakAwan();
    talian = false;
    expect(await simpanPermainanPeranti()).toBe(false);
    talian = true;
    expect(await selaraskan()).toBe(true);
    expect(rekod.ringkasAwan()?.wang).toBe(755);
    await guna(laptop);
    expect(await semakAwan()).toBe("dibuka");
    expect(wang()).toBe(755);
  });

  it("tetamu yang sudah bermain ditanya semasa log masuk; wang akaun kekal", async () => {
    await telefonBermain();
    const laptop = peranti(2);
    await guna(laptop);
    store().createNewGame("Badrul");
    store().updatePlayer(() => ({ successfulDeliveries: 3 }));
    main(20);
    await simpan();
    await masuk(laptop);
    expect(await semakAwan()).toBe("pilih");
    expect(useAwan.getState().konflik).toMatchObject({ serumpun: false, peranti: { nama: "Badrul" } });
    expect(await simpanPermainanPeranti()).toBe(true);
    expect([store().player?.name, wang()]).toEqual(["Badrul", 750]);
    expect(rekod.ringkasAwan()?.nama).toBe("Badrul");
    expect(bacaLama()).toMatchObject({ asal: "akaun", simpanan: { player: { name: "Aina" } } });
    expect(await bukaPermainanLama()).toBe(true);
    expect(store().player?.name).toBe("Aina");
    expect(bacaLama()?.simpanan.player.name).toBe("Badrul");
  });

  it("permainan yang baru bermula mengalah kepada akaun tanpa soalan, dan boleh dibuka semula", async () => {
    await telefonBermain();
    const laptop = peranti(2);
    await guna(laptop);
    store().createNewGame("Chong");
    await simpan();
    await masuk(laptop);
    expect(await semakAwan()).toBe("dibuka");
    expect([store().player?.name, wang()]).toEqual(["Aina", 750]);
    expect(useAwan.getState().konflik).toBeUndefined();
    expect(bacaLama()).toMatchObject({ asal: "peranti", simpanan: { player: { name: "Chong" } } });
  });

  it("storan penuh: tiada permainan yang dibuang tanpa salinan", async () => {
    await telefonBermain();
    const laptop = peranti(2);
    await guna(laptop);
    store().createNewGame("Devi");
    await simpan();
    await masuk(laptop);
    const tulis = vi.spyOn(Storage.prototype, "setItem").mockImplementation((k) => {
      if (k === "mks-simpanan-lama") throw new Error("penuh");
    });
    expect(await semakAwan()).toBe("pilih");
    expect(await bukaPermainanAkaun()).toBe(false);
    tulis.mockRestore();
    expect(store().player?.name).toBe("Devi");
  });

  it("halaman ditutup sebelum jawapan sampai: peranti sendiri tidak ditanya", async () => {
    const telefon = await telefonBermain();
    main(30);
    await simpan();
    jawapanHilang = true;
    expect(await selaraskan()).toBe(false);
    jawapanHilang = false;
    main(1);
    await simpan();
    await guna(telefon);
    expect(await semakAwan()).toBe("sama");
    expect(wang()).toBe(781);
    expect(await selaraskan()).toBe(true);
    expect(rekod.profil()?.money).toBe(781);
  });

  it("muatan parsel dari peranti lain tidak hilang walaupun belum ada penghantaran baharu", async () => {
    const telefon = await telefonBermain();
    const laptop = peranti(2);
    await masuk(laptop);
    await semakAwan();
    useGameStateStore.setState({ worldMinutes: 700 });
    await simpan();
    await selaraskan();
    await guna(telefon);
    expect(await semakAwan()).toBe("dibuka");
    expect(store().worldMinutes).toBe(700);
  });

  it("permainan yang sedang dimainkan tidak ditukar", async () => {
    await telefonBermain();
    const laptop = peranti(2);
    await masuk(laptop);
    useSceneStore.setState({ currentScene: Scene.GAME });
    expect(await semakAwan()).toBe("tiada");
    expect(store().player).toBeNull();
  });

  it("luar talian: permainan peranti kekal dan boleh dimainkan", async () => {
    await telefonBermain();
    talian = false;
    expect(await semakAwan()).toBe("gagal");
    expect(wang()).toBe(750);
    expect(useAwan.getState().tertunda).toBe(false);
  });

  it("simpanan daripada versi yang lebih baharu tidak ditindih", async () => {
    await telefonBermain();
    const hash = await hashSecret("9".repeat(32));
    rekod.tambahPeranti(hash);
    const salasilah = store().player?.akaun?.salasilah ?? "";
    const laporan = { salasilah, wang: 1, xp: 0, bersihWang: 1, bersihXp: 0, serahan: 0, hasil: 0, kenderaan: [] };
    const ringkas = { nama: "Aina", hari: 9, tahap: 2, wang: 1 };
    rekod.selaras(hash, laporan, 1, { asas: 1, data: JSON.stringify({ version: 2 }), ringkas });
    expect(await semakAwan()).toBe("gagal");
    expect(useAwan.getState()).toMatchObject({ tertunda: true, sebab: "versi" });
    main(5);
    expect(await selaraskan()).toBe(false);
    expect(rekod.ringkasAwan()?.hari).toBe(9);
  });

  it("akaun yang dipadam dari peranti lain melupakan akaun sahaja", async () => {
    const telefon = await telefonBermain();
    rekod.padam(await hashSecret(telefon.rahsia));
    expect(await semakAwan()).toBe("gagal");
    expect(adaIdentiti()).toBe(false);
    expect(wang()).toBe(750);
  });

  it("log keluar menghantar kemajuan terakhir dan mengekalkan permainan", async () => {
    await telefonBermain();
    main(15);
    await keluarGoogle();
    expect(rekod.ringkasAwan()?.wang).toBe(765);
    expect([adaIdentiti(), wang()]).toEqual([false, 765]);
  });

  it("jejak akaun lama tidak membenarkan akaun baharu ditimpa", async () => {
    await telefonBermain();
    adoptIdentity({ playerId: "44444444-4444-4444-8444-444444444444", secret: "7".repeat(32) });
    expect(localStorage.getItem("mks-online-awan")).toBeNull();
  });
});
