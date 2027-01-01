/** Kedai gaya topi keledar di bengkel. Topi asas percuma; hanya rupanya dijual, tanpa sebarang kelebihan. */
import { LEVEL_TOPI_EMAS } from "@/career/ciri";
import {
  type CORAK_TOPI,
  GAYA_ASAL,
  type GayaTopi,
  type VISOR_TOPI,
  type WARNA_TOPI,
  gayaTopiDari,
  isKodTopi,
  kodTopi,
} from "@/online/gaya-topi";
import type { TopiPemain } from "@/types/game";

/** `level`: ganjaran kerjaya. `acara`: kenangan acara bermusim. `penyokong`: terima kasih kepada penyumbang. `akaun`: untuk pemain yang menyimpan permainan dalam akaun. Tidak dijual. */
export type Barang = { nama: string; harga: number; level?: number; acara?: string; penyokong?: true; akaun?: true };

export const KEDAI_TOPI: {
  warna: Record<(typeof WARNA_TOPI)[number], Barang>;
  corak: Record<(typeof CORAK_TOPI)[number], Barang>;
  visor: Record<(typeof VISOR_TOPI)[number], Barang>;
} = {
  warna: {
    asal: { nama: "Asal", harga: 0 },
    merah: { nama: "Merah", harga: 40 },
    biru: { nama: "Biru", harga: 40 },
    hijau: { nama: "Hijau", harga: 40 },
    jingga: { nama: "Jingga", harga: 40 },
    putih: { nama: "Putih", harga: 40 },
    hitam: { nama: "Hitam", harga: 60 },
    emas: { nama: "Emas", harga: 0, level: LEVEL_TOPI_EMAS },
  },
  corak: {
    polos: { nama: "Polos", harga: 0 },
    jalur: { nama: "Jalur", harga: 80 },
    petak: { nama: "Petak", harga: 120 },
    songket: { nama: "Songket", harga: 220 },
    bunga: { nama: "Bunga raya", harga: 260 },
    salji: { nama: "Kepingan salji", harga: 0, acara: "Krismas" },
    hujan: { nama: "Titisan hujan", harga: 0, acara: "Tengkujuh" },
    bulan: { nama: "Bulan sabit", harga: 0, acara: "Ramadan" },
    ketupat: { nama: "Anyaman ketupat", harga: 0, acara: "Hari Raya" },
    gemilang: { nama: "Jalur Merdeka", harga: 0, acara: "Merdeka" },
    hati: { nama: "Hati", harga: 0, penyokong: true },
    plum: { nama: "Bunga plum", harga: 0, acara: "Tahun Baru Cina" },
    manik: { nama: "Anyaman manik", harga: 0, acara: "Kaamatan dan Gawai" },
    kolam: { nama: "Corak kolam", harga: 0, acara: "Deepavali" },
    cop: { nama: "Cop pos", harga: 0, akaun: true },
  },
  visor: {
    asal: { nama: "Gelap", harga: 0 },
    jernih: { nama: "Jernih", harga: 30 },
    biru: { nama: "Cermin biru", harga: 150 },
    emas: { nama: "Cermin emas", harga: 180 },
  },
};

export type BahagianTopi = keyof GayaTopi;
export const BAHAGIAN_TOPI = Object.keys(KEDAI_TOPI) as BahagianTopi[];

const barang = (b: BahagianTopi, id: string): Barang | undefined =>
  Object.hasOwn(KEDAI_TOPI[b], id) ? (KEDAI_TOPI[b] as Record<string, Barang>)[id] : undefined;
export function sudahMilik(topi: TopiPemain | undefined, b: BahagianTopi, id: string): boolean {
  const b1 = barang(b, id);
  return (b1?.harga === 0 && !b1.acara && !b1.penyokong && !b1.akaun) || !!topi?.milik.includes(`${b}:${id}`);
}

/** Benar jika gaya ini memakai hadiah penyokong yang belum diterima. */
export const kunciPenyokong = (topi: TopiPemain | undefined, gaya: GayaTopi): boolean =>
  BAHAGIAN_TOPI.some((b) => barang(b, gaya[b])?.penyokong && !sudahMilik(topi, b, gaya[b]));

/** Benar jika gaya ini memakai hadiah akaun yang belum diterima. */
export const kunciAkaun = (topi: TopiPemain | undefined, gaya: GayaTopi): boolean =>
  BAHAGIAN_TOPI.some((b) => barang(b, gaya[b])?.akaun && !sudahMilik(topi, b, gaya[b]));

/** Acara yang perlu ditamatkan dahulu untuk memakai gaya ini, atau `null`. */
export const kunciAcara = (topi: TopiPemain | undefined, gaya: GayaTopi): string | null =>
  BAHAGIAN_TOPI.map((b) => (sudahMilik(topi, b, gaya[b]) ? undefined : barang(b, gaya[b])?.acara)).find(Boolean) ??
  null;

/** Level yang masih diperlukan untuk memakai gaya ini, atau `null`. */
export function kunciTopi(level: number, gaya: GayaTopi): number | null {
  const perlu = Math.max(...BAHAGIAN_TOPI.map((b) => barang(b, gaya[b])?.level ?? 0));
  return level < perlu ? perlu : null;
}

/** Bahagian yang belum dimiliki dan jumlah harganya. */
export function kosTopi(topi: TopiPemain | undefined, gaya: GayaTopi): { harga: number; baharu: string[] } {
  const baharu = BAHAGIAN_TOPI.filter((b) => !sudahMilik(topi, b, gaya[b]));
  return {
    harga: baharu.reduce((n, b) => n + (barang(b, gaya[b])?.harga ?? 0), 0),
    baharu: baharu.map((b) => `${b}:${gaya[b]}`),
  };
}

/** Topi dalam simpanan: barang yang tidak dikenali dibuang, dan gaya yang tidak dimiliki kembali kepada asal. */
export function bacaTopi(raw: unknown): TopiPemain | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const { gaya, milik } = raw as Record<string, unknown>;
  const sah = Array.isArray(milik)
    ? milik.filter((m): m is string => {
        const [b, id] = typeof m === "string" ? m.split(":") : [];
        return BAHAGIAN_TOPI.includes(b as BahagianTopi) && !!barang(b as BahagianTopi, id);
      })
    : [];
  const topi = { gaya: kodTopi(GAYA_ASAL), milik: [...new Set(sah)] };
  return isKodTopi(gaya) && kosTopi(topi, gayaTopiDari(gaya)).baharu.length === 0 ? { ...topi, gaya } : topi;
}

const KUNCI = "mks-topi";
/** Gaya terakhir dipakai pada peranti ini; bandar online memakainya tanpa memuatkan simpanan solo. */
export function topiPeranti(): string | undefined {
  try {
    const kod = localStorage.getItem(KUNCI);
    return isKodTopi(kod) ? kod : undefined;
  } catch {
    return undefined;
  }
}
export function ingatTopi(kod: string): void {
  try {
    localStorage.setItem(KUNCI, kod);
  } catch {
    // Storan tidak tersedia: topi masih dipakai dalam permainan solo.
  }
}
