/** Waktu kerja kurier: 08:00 hingga 21:00. Selepas itu hanya premis 24 jam menerima parsel (syif malam). */
import { BUKA, TUTUP } from "@/online/jam";
import { premiseOf } from "./premises";

export { BUKA, TUTUP };
/** Pemain diberitahu apabila tinggal satu jam. */
export const AMARAN = TUTUP - 60;
/** Pemain yang sampai tepat pada waktu tutup masih sempat mengambil parsel dari kenderaan. */
const TANGGUH = 15;
export const GANDA_MALAM = 1.5;
/** Ganjaran sekali sehari kerana membawa balik parsel yang tidak sempat dihantar. */
export const BONUS_PULANG = 10;
export const TEKS_TUTUP = "Tutup hingga 8 pagi";

export type Syif = "siang" | "akhir" | "malam";

export function syif(minit: number): Syif {
  return minit < BUKA || minit >= TUTUP ? "malam" : minit >= AMARAN ? "akhir" : "siang";
}

const BUKA_MALAM = new Set(["kedai", "klinik", "industri"]);
export const buka24Jam = (zoneId: string): boolean =>
  zoneId.startsWith("zone-industri-") || BUKA_MALAM.has(premiseOf(zoneId));

/** `minit` tidak diberi = waktu tidak dikira. */
export function menerima(zoneId: string, minit?: number, tangguh = TANGGUH): boolean {
  return minit === undefined || (minit >= BUKA && minit < TUTUP + tangguh) || buka24Jam(zoneId);
}
