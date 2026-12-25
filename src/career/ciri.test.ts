import { useGameStateStore } from "@/store/gamestate";
import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CIRI, TANGGA, dibukaAntara, gelaran, kunciCiri } from "./ciri";
import { type KeadaanSasaran, SASARAN, bakiSasaran, sasaranKini } from "./sasaran";
import { LEVEL_MAKS } from "./tahap";
import { ambilKurier } from "./urus-pasukan";

const game = useGameStateStore.getState;
const pemain = () => {
  const { player } = game();
  if (!player) throw new Error("tiada pemain");
  return player;
};
beforeEach(() => game().createNewGame("Kurier"));
afterEach(() => game().resetGame());

describe("ciri mengikut level", () => {
  it("kurier baharu bermula dengan semuanya terkunci, dan setiap ciri terbuka tepat pada levelnya", () => {
    for (const ciri of Object.keys(CIRI) as (keyof typeof CIRI)[]) {
      const { level } = CIRI[ciri];
      expect(kunciCiri({ kerjaya: 1, level: 1 }, ciri)).toBe(`Perlu Lv.${level}`);
      expect(kunciCiri({ kerjaya: 1, level: level - 1 }, ciri)).not.toBeNull();
      expect(kunciCiri({ kerjaya: 1, level }, ciri)).toBeNull();
    }
  });

  it("kurier yang bermula sebelum 0.23.0 tidak kehilangan apa-apa", () => {
    const { kerjaya: _, ...lama } = pemain();
    for (const ciri of Object.keys(CIRI) as (keyof typeof CIRI)[]) expect(kunciCiri(lama, ciri)).toBeNull();
    expect(dibukaAntara(1, 3, lama)).toEqual(["E-Skuter Gen-2"]);
  });

  it("stor menolak ciri yang terkunci walaupun wang mencukupi", () => {
    game().updatePlayer(() => ({ money: 99_999, gudang: 0 }));
    expect(game().naikTarafAktif("pecutan")).toBe(false);
    expect(game().naikGudang()).toBe(false);
    game().updatePlayer(() => ({ gudang: 3 }));
    expect(ambilKurier("aiman", "basikal")).toBe(false);
    expect(pemain().money).toBe(99_999);
    game().updatePlayer(() => ({ level: 2 }));
    expect(game().naikTarafAktif("pecutan")).toBe(true);
  });

  it("setiap kenderaan berlevel ada dalam tangga, dan tiada anak tangga di atas level tertinggi", () => {
    for (const m of VEHICLE_CATALOG.filter((v) => v.minLevel))
      expect(TANGGA).toContainEqual({ level: m.minLevel, nama: m.name });
    expect(Math.max(...TANGGA.map((t) => t.level))).toBe(LEVEL_MAKS);
    expect([34, 35, 49, 50].map(gelaran)).toEqual([null, "Otai Jalanan", "Otai Jalanan", "Legenda Kurier"]);
  });
});

describe("garis sasaran", () => {
  const keadaan = (ubah: Partial<KeadaanSasaran["player"]> = {}, milik: string[] = ["basikal"], cawangan = 0) => ({
    player: { ...pemain(), ...ubah },
    vehicles: milik.map((id) => ({ id, owned: true })),
    cawangan,
  });
  const nama = (k: KeadaanSasaran) => sasaranKini(k)?.nama;

  it("bergerak daripada skuter hingga ke level tertinggi", () => {
    const k = keadaan({ money: 50 });
    expect(nama(k)).toBe("E-Skuter");
    expect(bakiSasaran(SASARAN[0], k.player)).toEqual(["Lv.1/3", "RM50/650"]);
    expect(bakiSasaran(SASARAN[0], { ...k.player, level: 3, money: 650 })).toEqual([]);
    expect(nama(keadaan({}, ["basikal", "kapcai-110"]))).toBe("Rak dinding");
    expect(nama(keadaan({ gudang: 1 }, ["kapcai-110"]))).toBe("Hatchback");
    expect(nama(keadaan({ gudang: 1 }, ["van-kargo"]))).toBe("Kaunter ekspres");
    expect(nama(keadaan({ gudang: 3 }, ["lori-kargo"], 1))).toBe("Cawangan 2");
    expect(nama(keadaan({ gudang: 3 }, ["lori-kargo"], 2))).toBe("Lv.50");
    expect(sasaranKini(keadaan({ gudang: 3, level: 50 }, ["lori-kargo"], 2))).toBeNull();
  });

  it("pilihan pemain didahulukan sehingga dicapai", () => {
    expect(nama(keadaan({ sasaran: "van" }))).toBe("Van");
    expect(nama(keadaan({ sasaran: "van" }, ["van-kargo"]))).toBe("Rak dinding");
    expect(nama(keadaan({ sasaran: "entah" }))).toBe("E-Skuter");
  });

  it("kurier lama tidak diminta level bagi gudang yang sudah terbuka baginya", () => {
    const gudang = SASARAN[1];
    expect(bakiSasaran(gudang, { ...pemain(), money: 100 })).toEqual(["Lv.1/10", "RM100/600"]);
    expect(bakiSasaran(gudang, { ...pemain(), kerjaya: undefined, money: 100 })).toEqual(["RM100/600"]);
  });
});
