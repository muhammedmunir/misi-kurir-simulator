/**
 * Waktu kerja kurier: gudang buka 08:00 hingga 21:00. Rumah dan kedai berhenti menerima pada 20:00 supaya kurier
 * sempat pulang. Selepas 21:00 hanya kilang dan stor menerima, dan hanya van atau lori mengambil kerja itu.
 */
import { BUKA, TUTUP } from "@/online/jam";
import { premiseOf } from "./premises";

export { BUKA, TUTUP };
/** Rumah dan kedai tutup; tinggal satu jam untuk pulang ke gudang. */
export const ALAMAT_TUTUP = TUTUP - 60;
/** Pemain yang sampai tepat pada waktu tutup masih sempat mengambil parsel dari kenderaan. */
export const TANGGUH = 15;
export const GANDA_MALAM = 1.5;
export const TEKS_TUTUP = "Tutup hingga 8 pagi";

export type Syif = "siang" | "akhir" | "malam";

export function syif(minit: number): Syif {
  return minit < BUKA || minit >= TUTUP ? "malam" : minit >= ALAMAT_TUTUP ? "akhir" : "siang";
}

/** Satu minit yang mewakili setiap syif, untuk komponen yang melanggan syif dan bukan jam. */
export const MINIT_SYIF: Record<Syif, number> = { siang: BUKA, akhir: ALAMAT_TUTUP, malam: 0 };

const BUKA_MALAM = new Set(["industri", "bengkel"]);
/** Kilang dan stor alat ganti. */
export const buka24Jam = (zoneId: string): boolean =>
  zoneId.startsWith("zone-industri-") || BUKA_MALAM.has(premiseOf(zoneId));

/** `minit` tidak diberi = waktu tidak dikira. */
export function menerima(zoneId: string, minit?: number, tangguh = TANGGUH): boolean {
  return minit === undefined || (minit >= BUKA && minit < ALAMAT_TUTUP + tangguh) || buka24Jam(zoneId);
}

export const kenderaanMalam = (jenis?: string): boolean => jenis === "van" || jenis === "lori";

/** Muatan kilang di dalam van atau lori diteruskan selepas 21:00; semua yang lain mesti selesai atau dipulangkan. */
export const kerjaMalam = (zoneId: string, jenis?: string): boolean => kenderaanMalam(jenis) && buka24Jam(zoneId);

export function bolehMuat(zoneId: string, minit: number, jenis?: string): boolean {
  return menerima(zoneId, minit, 0) && (syif(minit) !== "malam" || kerjaMalam(zoneId, jenis));
}

export type TahapPulang = "hijau" | "kuning" | "merah";
/** Masa dari pelataran ke meja isihan: berhenti, turun dan berjalan. */
const JALAN_KE_MEJA = 10;

/**
 * Baki masa pulang selepas ditolak masa perjalanan, supaya pemain yang jauh atau berbasikal diberi amaran lebih awal.
 * `jarak` dalam meter mengikut jalan, `laju` ialah kelajuan tertinggi kenderaan dalam meter sesaat.
 */
export function tahapPulang(minit: number, jarak: number, laju: number): { tahap: TahapPulang; perlu: number } | null {
  if (syif(minit) === "malam") return null;
  const perlu = Math.ceil(jarak / (laju * 0.55)) + JALAN_KE_MEJA;
  const lebih = TUTUP - minit - perlu;
  if (lebih >= 120) return null;
  return { tahap: lebih < 15 ? "merah" : lebih < 50 ? "kuning" : "hijau", perlu };
}
