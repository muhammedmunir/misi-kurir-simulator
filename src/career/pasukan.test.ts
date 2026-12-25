import { pantauTamat, useTamat } from "@/malam/tamat";
import { useGameStateStore } from "@/store/gamestate";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CALON, CAWANGAN, YURAN_AMBIL, kiraHari, sahPasukan } from "./pasukan";
import { restoreCareer } from "./restore";
import { ambilKurier, bukaCawangan, kiraPasukan, lepasKurier, pasukanKini, tukarKenderaanKurier } from "./urus-pasukan";

const game = useGameStateStore.getState;
const milik = (...ids: string[]) =>
  useGameStateStore.setState((s) => ({
    vehicles: s.vehicles.map((v) => (ids.includes(v.id) ? { ...v, owned: true } : v)),
  }));
const jam = (day: number, worldMinutes: number) =>
  useGameStateStore.setState((s) => ({ worldMinutes, career: { ...s.career, day } }));
const wang = () => game().player?.money ?? 0;

beforeEach(() => {
  game().createNewGame("Bos");
  game().updatePlayer(() => ({ money: 50_000, gudang: 3, level: 30 }));
  milik("kapcai-110", "van-kargo", "motor-150");
});
afterEach(() => game().resetGame());

describe("kurier upahan", () => {
  it("tempat mengikut tahap gudang; kurier dan kenderaan tidak boleh berganda", () => {
    game().updatePlayer(() => ({ gudang: 0 }));
    expect(ambilKurier("aiman", "kapcai-110")).toBe(false);
    game().updatePlayer(() => ({ gudang: 2 }));
    const sebelum = wang();
    expect(ambilKurier("aiman", "kapcai-110")).toBe(true);
    expect(wang()).toBe(sebelum - YURAN_AMBIL);
    expect(ambilKurier("aiman", "van-kargo")).toBe(false);
    expect(ambilKurier("devi", "kapcai-110")).toBe(false);
    expect(ambilKurier("devi", "sedan-16")).toBe(false);
    expect(ambilKurier("devi", "van-kargo")).toBe(true);
    expect(ambilKurier("salmah", "motor-150")).toBe(false);
    expect(tukarKenderaanKurier("devi", "kapcai-110")).toBe(false);
    expect(tukarKenderaanKurier("devi", "motor-150")).toBe(true);
    lepasKurier("aiman");
    expect(pasukanKini().kurier).toEqual([{ id: "devi", kenderaan: "motor-150", sejak: 0 }]);
  });

  it("hasil masuk sekali sahaja setiap hari kerja, mulai hari selepas diambil", () => {
    ambilKurier("devi", "van-kargo");
    const mula = wang();
    jam(0, 21 * 60);
    expect(kiraPasukan()).toBeNull();
    expect(wang()).toBe(mula);
    jam(1, 21 * 60);
    const [h] = kiraPasukan() ?? [];
    expect(h.untung).toBeGreaterThan(0);
    expect(wang()).toBe(mula + h.untung);
    expect(game().vehicles.find((v) => v.id === "van-kargo")?.condition).toBeLessThan(100);
    // Selepas tengah malam masih hari kerja yang sama.
    jam(2, 60);
    expect(kiraPasukan()).toBeNull();
    expect(wang()).toBe(mula + h.untung);
  });

  it("kenderaan yang dipandu pemain atau rosak tidak keluar bekerja dan tiada gaji", () => {
    ambilKurier("aiman", "kapcai-110");
    useGameStateStore.setState({ activeVehicleId: "kapcai-110" });
    jam(1, 21 * 60);
    expect(kiraPasukan()?.[0]).toMatchObject({ untung: 0, nota: "Tidak keluar: anda memakai kenderaannya" });
    useGameStateStore.setState((s) => ({
      activeVehicleId: "basikal",
      vehicles: s.vehicles.map((v) => (v.id === "kapcai-110" ? { ...v, condition: 20 } : v)),
    }));
    jam(2, 21 * 60);
    expect(kiraPasukan()?.[0]).toMatchObject({ untung: 0, nota: "Tidak keluar: kenderaan perlu diservis" });
  });

  it("ringkasan pukul 9 malam membawa hasil pasukan", () => {
    ambilKurier("devi", "van-kargo");
    jam(1, 20 * 60 + 59);
    const henti = pantauTamat();
    useGameStateStore.setState({ worldMinutes: 21 * 60 });
    expect(useTamat.getState().ringkasan?.pasukan?.[0].nama).toBe("Devi");
    henti();
  });

  it("cawangan hanya selepas gudang penuh, mengikut turutan", () => {
    game().updatePlayer(() => ({ gudang: 2 }));
    expect(bukaCawangan()).toBe(false);
    game().updatePlayer(() => ({ gudang: 3 }));
    const sebelum = wang();
    expect(CAWANGAN.map(() => bukaCawangan())).toEqual([true, true]);
    expect(bukaCawangan()).toBe(false);
    expect(wang()).toBe(sebelum - CAWANGAN.reduce((n, c) => n + c.harga, 0));
  });

  it("setiap kurier memberi untung purata yang positif dengan motor, dan tidak melebihi separuh hasil pemain dengan van", () => {
    const purata = (id: string, kenderaan: string) => {
      let n = 0;
      for (let hari = 1; hari <= 200; hari++)
        n += kiraHari({ kurier: [{ id, kenderaan, sejak: 0 }], cawangan: 0 }, hari, game().vehicles, "basikal").jumlah;
      return n / 200;
    };
    for (const k of CALON) {
      expect(purata(k.id, "motor-150"), k.nama).toBeGreaterThan(10);
      expect(purata(k.id, "van-kargo"), k.nama).toBeLessThan(200);
    }
  });

  it("simpanan yang diubah dibersihkan, dan simpanan lama tidak berubah", () => {
    expect(sahPasukan(undefined)).toBeUndefined();
    expect(
      sahPasukan({
        kurier: [
          { id: "aiman", kenderaan: "van-kargo", sejak: 1, untung: 9e9 },
          { id: "devi", kenderaan: "van-kargo", sejak: 1 },
          { id: "entah", kenderaan: "basikal", sejak: 1 },
          { id: "rizal", kenderaan: "basikal", sejak: -4 },
          null,
        ],
        cawangan: 99,
        dikira: "x",
      }),
    ).toEqual({ kurier: [{ id: "aiman", kenderaan: "van-kargo", sejak: 1 }], cawangan: CAWANGAN.length });
    expect(restoreCareer(undefined, 480, 0)).not.toHaveProperty("pasukan");
    ambilKurier("aiman", "kapcai-110");
    expect(restoreCareer(game().career, 480, 0).pasukan).toEqual(pasukanKini());
  });
});
