/** Apa yang dibuka pada setiap level (Pelan 022). Yang belum terbuka tetap kelihatan bersama syaratnya. */
import type { Player } from "@/types/game";
import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { TAHAP_GUDANG } from "@/warehouse/naik-gudang";
import { CAWANGAN } from "./pasukan";

export const CIRI = {
  naikKenderaan: { level: 2, nama: "Naik taraf kenderaan di bengkel" },
  makanan: { level: 3, nama: "Hantar makanan waktu malam" },
  lumba: { level: 7, nama: "Lumba Risalah" },
  gudang1: { level: 10, nama: `Gudang: ${TAHAP_GUDANG[1].nama}` },
  gudang2: { level: 15, nama: `Gudang: ${TAHAP_GUDANG[2].nama}` },
  kurier: { level: 15, nama: "Ambil kurier upahan" },
  gudang3: { level: 20, nama: `Gudang: ${TAHAP_GUDANG[3].nama}` },
  cawangan1: { level: 25, nama: CAWANGAN[0].nama },
  cawangan2: { level: 30, nama: CAWANGAN[1].nama },
} as const;
export type Ciri = keyof typeof CIRI;

type Pemain = Pick<Player, "level" | "kerjaya"> | null | undefined;

/** Kurier yang bermula sebelum 0.23.0 tiada tanda `kerjaya`, jadi semua yang sudah biasa dipakainya kekal terbuka. */
export const kerjayaBaharu = (pemain: Pemain): boolean => pemain?.kerjaya === 1;

/** Syarat yang belum dipenuhi, contohnya "Perlu Lv.7"; `null` apabila sudah terbuka. */
export function kunciCiri(pemain: Pemain, ciri: Ciri): string | null {
  const { level } = CIRI[ciri];
  return !pemain || !kerjayaBaharu(pemain) || pemain.level >= level ? null : `Perlu Lv.${level}`;
}
export const ciriGudang = (tahap: number): Ciri => (tahap >= 3 ? "gudang3" : tahap === 2 ? "gudang2" : "gudang1");
export const ciriCawangan = (dibuka: number): Ciri => (dibuka >= 1 ? "cawangan2" : "cawangan1");

/** Gelaran hanya untuk dibanggakan; bayaran datang daripada pangkat dan reputasi. */
const GELARAN = [
  { level: 50, nama: "Legenda Kurier" },
  { level: 35, nama: "Otai Jalanan" },
] as const;
export const gelaran = (level: number): string | null => GELARAN.find((g) => level >= g.level)?.nama ?? null;
export const LEVEL_TOPI_EMAS = 40;

export interface AnakTangga {
  level: number;
  nama: string;
  /** Terbuka kepada kurier lama walaupun levelnya belum sampai. */
  ciri?: Ciri;
}

export const TANGGA: readonly AnakTangga[] = [
  ...VEHICLE_CATALOG.flatMap((m) => (m.minLevel ? [{ level: m.minLevel, nama: m.name }] : [])),
  ...(Object.keys(CIRI) as Ciri[]).map((ciri) => ({ level: CIRI[ciri].level, nama: CIRI[ciri].nama, ciri })),
  ...GELARAN.map((g) => ({ level: g.level, nama: `Gelaran ${g.nama}` })),
  { level: LEVEL_TOPI_EMAS, nama: "Topi keledar emas" },
].sort((a, b) => a.level - b.level);

/** Yang baru terbuka apabila level naik daripada `dari` kepada `ke`; kenderaan disebut dahulu. */
export const dibukaAntara = (dari: number, ke: number, pemain: Pemain): string[] =>
  TANGGA.filter((t) => t.level > dari && t.level <= ke && (!t.ciri || kerjayaBaharu(pemain)))
    .sort((a, b) => Number(!!a.ciri) - Number(!!b.ciri))
    .map((t) => t.nama);
