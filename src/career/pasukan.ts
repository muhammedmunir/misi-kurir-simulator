/**
 * Perniagaan sendiri (Pelan 063): kurier upahan bekerja dengan kenderaan pemain yang sedang tidak dipakai.
 *
 * Setiap petang pukul 9 hasil hari itu dikira sekali. Hasil mengikut jenis kenderaan, gaji tetap, dan kenderaan
 * susut seperti biasa: kenderaan yang rosak atau sedang dipandu pemain tidak keluar bekerja, jadi gajinya pun tiada.
 */
import type { Vehicle } from "@/types/game";
import { modelOf } from "@/vehicles/catalog";

export interface Kurier {
  id: string;
  nama: string;
  sifat: string;
  /** Pengganda hasil dan susut kenderaan. */
  hasil: number;
  susut: number;
  gaji: number;
}

export const CALON: readonly Kurier[] = [
  { id: "aiman", nama: "Aiman", sifat: "Cermat, kenderaan kurang susut", hasil: 0.95, susut: 0.6, gaji: 14 },
  { id: "devi", nama: "Devi", sifat: "Kenal semua jalan, hasil lebih tinggi", hasil: 1.15, susut: 1, gaji: 20 },
  { id: "jun-wei", nama: "Jun Wei", sifat: "Laju, tetapi kenderaan cepat susut", hasil: 1.3, susut: 1.7, gaji: 22 },
  { id: "salmah", nama: "Salmah", sifat: "Gaji rendah, hasil sederhana", hasil: 0.85, susut: 0.9, gaji: 8 },
  { id: "rizal", nama: "Rizal", sifat: "Bekas pemandu lori, sesuai muatan besar", hasil: 1.1, susut: 0.8, gaji: 24 },
];

export interface Tugasan {
  id: string;
  kenderaan: string;
  /** Hari kerja pertama ialah hari selepas diambil. */
  sejak: number;
}
export interface Pasukan {
  kurier: Tugasan[];
  cawangan: number;
  /** Hari terakhir hasil dikira. */
  dikira?: number;
}

export const YURAN_AMBIL = 150;
export const CAWANGAN = [
  { nama: "Cawangan Industri", harga: 12000 },
  { nama: "Cawangan Utara", harga: 25000 },
] as const;
/** Di bawah tahap ini kenderaan perlu diservis sebelum boleh dipakai kurier. */
export const KEADAAN_MIN = 30;

/** Hasil kasar sehari selepas minyak. Kira-kira satu perlima daripada hasil pemain dengan kenderaan yang sama. */
const HASIL = { basikal: 26, motor: 48, kereta: 80, van: 130, lori: 240 } as const;

export const tempatKurier = (tahapGudang: number, cawangan: number): number => tahapGudang + cawangan;
export const calonOleh = (id: string): Kurier | undefined => CALON.find((c) => c.id === id);
export const hasilBiasa = (k: Kurier, kenderaan: string): number =>
  Math.round(HASIL[modelOf(kenderaan)?.kind ?? "basikal"] * k.hasil);

/** Tetap bagi kurier dan hari yang sama supaya muat semula tidak mengubah hasilnya. */
function undi(id: string, hari: number): number {
  let h = 2166136261;
  for (const c of `${id}:${hari}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}

export interface HasilKurier {
  id: string;
  nama: string;
  /** Hasil tolak gaji; boleh negatif pada hari yang buruk. */
  untung: number;
  nota?: string;
}

/** Hasil sehari bagi seluruh pasukan, dan susut kenderaan yang dipakai. */
export function kiraHari(p: Pasukan, hari: number, vehicles: readonly Vehicle[], dipandu: string) {
  const hasil: HasilKurier[] = [];
  const susut: Record<string, number> = {};
  for (const t of p.kurier) {
    const k = calonOleh(t.id);
    if (!k || t.sejak >= hari) continue;
    const v = vehicles.find((x) => x.id === t.kenderaan && x.owned);
    const cuti = !v
      ? "tiada kenderaan"
      : v.id === dipandu
        ? "anda memakai kenderaannya"
        : v.condition < KEADAAN_MIN
          ? "kenderaan perlu diservis"
          : null;
    if (cuti || !v) {
      hasil.push({ id: k.id, nama: k.nama, untung: 0, nota: `Tidak keluar: ${cuti}` });
      continue;
    }
    const u = undi(k.id, hari);
    const pancit = u < 0.12;
    const kasar = hasilBiasa(k, v.id) * (pancit ? 0.5 : 0.85 + 0.3 * u);
    susut[v.id] = Math.round((pancit ? 8 : 4) * k.susut);
    hasil.push({
      id: k.id,
      nama: k.nama,
      untung: Math.round(kasar) - k.gaji,
      ...(pancit && { nota: "Tayar pancit, separuh hari sahaja" }),
    });
  }
  return { hasil, susut, jumlah: hasil.reduce((n, h) => n + h.untung, 0) };
}

export function sahPasukan(v: unknown): Pasukan | undefined {
  if (typeof v !== "object" || v === null) return undefined;
  const { kurier, cawangan, dikira } = v as Partial<Pasukan>;
  const hari = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  const guna = new Set<string>();
  const sah = (Array.isArray(kurier) ? kurier : []).filter((t) => {
    if (!t || !calonOleh(t.id) || !modelOf(t.kenderaan) || !hari(t.sejak)) return false;
    if (guna.has(t.id) || guna.has(t.kenderaan)) return false;
    guna.add(t.id).add(t.kenderaan);
    return true;
  });
  return {
    kurier: sah.map(({ id, kenderaan, sejak }) => ({ id, kenderaan, sejak })),
    cawangan: hari(cawangan) ? Math.min(CAWANGAN.length, cawangan) : 0,
    ...(hari(dikira) && { dikira }),
  };
}
