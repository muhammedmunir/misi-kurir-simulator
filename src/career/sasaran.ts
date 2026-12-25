/** Sasaran seterusnya yang sentiasa kelihatan, supaya pemain tahu kenapa dia bekerja hari ini. */
import type { Player, Vehicle } from "@/types/game";
import { VEHICLE_CATALOG, type VehicleModel, modelOf } from "@/vehicles/catalog";
import { TAHAP_GUDANG, nomborTahap } from "@/warehouse/naik-gudang";
import { CIRI, kerjayaBaharu } from "./ciri";
import { CAWANGAN } from "./pasukan";
import { LEVEL_MAKS } from "./tahap";

export type IdSasaran =
  | "motor"
  | "gudang1"
  | "kereta"
  | "gudang2"
  | "van"
  | "gudang3"
  | "lori"
  | "cawangan1"
  | "cawangan2"
  | "legenda";

export interface Sasaran {
  id: IdSasaran;
  /** Cukup pendek untuk kad atas pada telefon. */
  nama: string;
  /** Nama penuh dan sebab untuk mengejarnya, bagi Abang Din. */
  penuh: string;
  sebab: string;
  level: number;
  harga: number;
  /** Kenderaan dalam katalog, bagi sasaran yang dibeli daripada Kak Lina. */
  model?: string;
}

export interface KeadaanSasaran {
  player: Pick<Player, "level" | "money" | "kerjaya" | "gudang" | "sasaran">;
  vehicles: readonly Pick<Vehicle, "id" | "owned">[];
  cawangan: number;
}

const TURUTAN: readonly VehicleModel["kind"][] = ["basikal", "motor", "kereta", "van", "lori"];

const kenderaan = (id: IdSasaran, model: string, nama: string, sebab: string): Sasaran => {
  const m = modelOf(model);
  if (!m) throw new Error(`${model} tiada dalam katalog`);
  return { id, nama, penuh: m.name, sebab, level: m.minLevel ?? 1, harga: m.price, model };
};
const gudang = (tahap: 1 | 2 | 3, nama: string, sebab: string): Sasaran => {
  const id = `gudang${tahap}` as const;
  const t = TAHAP_GUDANG[tahap];
  return { id, nama, penuh: t.nama, sebab, level: CIRI[id].level, harga: t.harga };
};
const cawangan = (nombor: 1 | 2, nama: string): Sasaran => {
  const id = `cawangan${nombor}` as const;
  const c = CAWANGAN[nombor - 1];
  return {
    id,
    nama,
    penuh: c.nama,
    sebab: "Tempat untuk seorang lagi kurier upahan",
    level: CIRI[id].level,
    harga: c.harga,
  };
};

/** Mengikut turutan wang dan level sampai bagi pemain biasa (`src/career/kerjaya.test.ts`). */
export const SASARAN: readonly Sasaran[] = [
  kenderaan("motor", "gen-2-matic", "E-Skuter", "Lebih laju, dan muat lebih banyak parsel"),
  gudang(1, "Rak dinding", "Lebih banyak parsel, dan seorang pekerja memuat kereta anda"),
  kenderaan("kereta", "hatchback-13", "Hatchback", "Lapan parsel sekali jalan, dan tidak basah"),
  gudang(2, "Kaunter ekspres", "Parsel ekspres lebih kerap, bayarannya 1.5 kali"),
  kenderaan("van", "van-kargo", "Van", "Kerja kotak pukal, dan kerja kilang waktu malam"),
  gudang(3, "Penyisih", "Parsel diimbas sendiri, dan pekerja memuat palet"),
  kenderaan("lori", "lori-kargo", "Lori", "Kerja palet di kawasan kilang, bayaran tertinggi"),
  cawangan(1, "Cawangan 1"),
  cawangan(2, "Cawangan 2"),
  {
    id: "legenda",
    nama: `Lv.${LEVEL_MAKS}`,
    penuh: "Legenda Kurier",
    sebab: "Gelaran tertinggi dalam bandar ini",
    level: LEVEL_MAKS,
    harga: 0,
  },
];

export function sudahDicapai(s: Sasaran, { player, vehicles, cawangan }: KeadaanSasaran): boolean {
  if (s.id === "legenda") return player.level >= LEVEL_MAKS;
  if (s.id === "cawangan1" || s.id === "cawangan2") return cawangan >= (s.id === "cawangan1" ? 1 : 2);
  if (s.id === "gudang1" || s.id === "gudang2" || s.id === "gudang3")
    return nomborTahap(player) >= Number(s.id.slice(-1));
  // Pemain yang terus membeli van tidak lagi disuruh membeli motor.
  const had = TURUTAN.indexOf(s.id);
  return vehicles.some((v) => v.owned && TURUTAN.indexOf(modelOf(v.id)?.kind ?? "basikal") >= had);
}

export function levelSasaran(s: Sasaran, player: KeadaanSasaran["player"]): number {
  return s.id in CIRI && !kerjayaBaharu(player) ? 1 : s.level;
}

/** Pilihan pemain didahulukan sehingga dicapai, kemudian turutan biasa. */
export function sasaranKini(k: KeadaanSasaran): Sasaran | null {
  const belum = SASARAN.filter((s) => !sudahDicapai(s, k));
  return belum.find((s) => s.id === k.player.sasaran) ?? belum[0] ?? null;
}

/** Kenderaan di sebelah Kak Lina: sasaran semasa, atau yang berikutnya jika sasaran itu bukan kenderaan. */
export function kenderaanPameran(k: KeadaanSasaran): VehicleModel {
  const milik = (id: string) => k.vehicles.some((v) => v.id === id && v.owned);
  const id =
    sasaranKini(k)?.model ??
    SASARAN.find((s) => s.model && !sudahDicapai(s, k))?.model ??
    VEHICLE_CATALOG.filter((m) => !milik(m.id)).sort((a, b) => b.price - a.price)[0]?.id ??
    "lori-kargo";
  return modelOf(id) ?? VEHICLE_CATALOG[0];
}

const rm = (n: number) => `RM${Math.floor(n).toLocaleString("en-MY")}`;

/** Bahagian yang masih kurang sahaja; kosong apabila sasaran itu sudah boleh dibeli. */
export function bakiSasaran(s: Sasaran, player: KeadaanSasaran["player"]): string[] {
  const level = levelSasaran(s, player);
  return [
    ...(player.level < level ? [`Lv.${player.level}/${level}`] : []),
    ...(player.money < s.harga ? [`${rm(player.money)}/${s.harga.toLocaleString("en-MY")}`] : []),
  ];
}
