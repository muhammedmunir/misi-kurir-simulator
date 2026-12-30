/** Tiga cabaran pendek: tempat, had masa dan ambang bintang. Data sahaja, tanpa keadaan. */
import { GARISAN, HALA_MULA } from "@/bersama/cabaran";
import { zoneById } from "@/lib/delivery-system";

export type IdCabaran = "hujan" | "puncak" | "lorong";
type Titik = { x: number; z: number };
export type Henti = Titik & { nama: string };
/** Dua kon di kiri dan kanan `x, z`; `hx, hz` ialah hala tunggangan. */
export type Pagar = Titik & { hx: number; hz: number; separuh: number };

export interface Cabaran {
  id: IdCabaran;
  nama: string;
  ayat: string;
  kenderaan: string;
  /** Jam bandar semasa cabaran bermula, dalam minit. */
  minit: number;
  hadMs: number;
  /** Skor untuk satu, dua dan tiga bintang. Masa dalam ms, atau mata gaya. */
  bintang: readonly [number, number, number];
  /** Skor ialah masa, jadi yang lebih kecil lebih baik. */
  masa: boolean;
}

export const CABARAN: readonly Cabaran[] = [
  {
    id: "hujan",
    nama: "Sebelum hujan",
    ayat: "Hantar ke lima alamat sebelum hujan turun. Berhenti di dalam gelang kuning untuk menyerahkan parsel.",
    kenderaan: "motor-150",
    minit: 926,
    hadMs: 90_000,
    bintang: [90_000, 72_000, 58_000],
    masa: true,
  },
  {
    id: "puncak",
    nama: "Waktu puncak",
    ayat: "Kumpul mata gaya dalam 90 saat: selit di celah kereta dan ambil selekoh dengan kemas.",
    kenderaan: "sport-250",
    minit: 1_075,
    hadMs: 90_000,
    bintang: [1_500, 5_000, 10_000],
    masa: false,
  },
  {
    id: "lorong",
    nama: "Lorong sempit",
    ayat: "Lalu di antara setiap pasang kon. Kon jatuh +2 saat, pasangan terlepas +3 saat.",
    kenderaan: "kapcai-110",
    minit: 560,
    hadMs: 90_000,
    bintang: [90_000, 60_000, 44_000],
    masa: true,
  },
];

export const cabaranIni = (id: IdCabaran): Cabaran => CABARAN.find((c) => c.id === id) as Cabaran;

export const MULA = { ...GARISAN, heading: HALA_MULA };

/** Mengikut arah jam mengelilingi blok barat dan selatan, supaya tiada patah balik. */
export const HENTI: readonly Henti[] = [4, 5, 9, 1, 7].flatMap((n) => {
  const zon = zoneById(`zone-delivery-${n}`);
  return zon?.parking ? [{ nama: zon.name, x: zon.parking.x, z: zon.parking.z }] : [];
});

const SUDUT: readonly Titik[] = [
  { x: 17, z: 0 },
  { x: -80, z: 0 },
  { x: -80, z: 80 },
  { x: 0, z: 80 },
  { x: 0, z: 14 },
];
const JARAK_PAGAR = 11.5;
/** Ruang kosong di simpang untuk membelok. */
const DARI_SUDUT = 13;

/** Pagar kon di sepanjang jalan: semakin jauh, semakin sempit dan semakin berselang-seli. */
export const PAGAR: readonly Pagar[] = (() => {
  const senarai: Omit<Pagar, "separuh">[] = [];
  for (let i = 1; i < SUDUT.length; i++) {
    const [a, b] = [SUDUT[i - 1], SUDUT[i]];
    const panjang = Math.hypot(b.x - a.x, b.z - a.z);
    const [hx, hz] = [(b.x - a.x) / panjang, (b.z - a.z) / panjang];
    const hujung = panjang - (i < SUDUT.length - 1 ? DARI_SUDUT : 0);
    for (let s = DARI_SUDUT + 4; s <= hujung; s += JARAK_PAGAR)
      senarai.push({ x: a.x + hx * s, z: a.z + hz * s, hx, hz });
  }
  return senarai.map((p, i) => {
    const k = i / (senarai.length - 1);
    const sisi = (i % 2 ? 1 : -1) * (0.9 + 1.3 * k);
    return { ...p, x: p.x - p.hz * sisi, z: p.z + p.hx * sisi, separuh: 1.45 - 0.4 * k };
  });
})();

/** Kon ke-`2i` di kiri dan ke-`2i + 1` di kanan pagar `i`. */
export const KON: readonly Titik[] = PAGAR.flatMap((p) =>
  [-1, 1].map((s) => ({ x: p.x - p.hz * p.separuh * s, z: p.z + p.hx * p.separuh * s })),
);

export function kiraBintang({ bintang, masa }: Cabaran, skor: number): number {
  return bintang.filter((b) => (masa ? skor <= b : skor >= b)).length;
}
