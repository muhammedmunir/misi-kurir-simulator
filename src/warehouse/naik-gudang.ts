/** Tiga tahap naik taraf gudang. Tahap 0 ialah gudang asal, jadi simpanan lama tidak berubah. */
import type { Player } from "@/types/game";

export interface TahapGudang {
  nama: string;
  harga: number;
  /** Parsel tambahan dalam setiap kumpulan. */
  tambahan: number;
  /** Peluang setiap parsel menjadi ekspres selepas ekspres terbuka. */
  ekspres: number;
  /** Parsel sudah diimbas apabila sampai ke meja. */
  isihAuto: boolean;
  /** Kerja yang diambil alih oleh pekerja gudang. */
  pekerja: string;
}

export const TAHAP_GUDANG: readonly TahapGudang[] = [
  { nama: "Gudang asal", harga: 0, tambahan: 0, ekspres: 0.2, isihAuto: false, pekerja: "" },
  {
    nama: "Rak dinding",
    harga: 600,
    tambahan: 2,
    ekspres: 0.2,
    isihAuto: false,
    pekerja: "Seorang pekerja memuat dan memunggah kereta dan van",
  },
  {
    nama: "Kaunter ekspres",
    harga: 2000,
    tambahan: 3,
    ekspres: 0.35,
    isihAuto: false,
    pekerja: "Dua pekerja, memuat lebih cepat",
  },
  {
    nama: "Penyisih automatik",
    harga: 4000,
    tambahan: 4,
    ekspres: 0.35,
    isihAuto: true,
    pekerja: "Pekerja memuat dan memunggah palet lori",
  },
];

/** Nombor tahap yang sah walaupun simpanan peranti rosak atau diubah. */
export function nomborTahap(player: Pick<Player, "gudang"> | null | undefined): number {
  const n = player?.gudang;
  return typeof n === "number" && Number.isInteger(n) ? Math.min(TAHAP_GUDANG.length - 1, Math.max(0, n)) : 0;
}

export const tahapGudang = (player: Pick<Player, "gudang"> | null | undefined) => TAHAP_GUDANG[nomborTahap(player)];

/** Apa yang berubah dari satu tahap ke tahap seterusnya. */
export function bezaGudang(kini: TahapGudang, lepas: TahapGudang): string[] {
  const baris: string[] = [lepas.pekerja];
  if (lepas.tambahan !== kini.tambahan)
    baris.push(`Parsel tambahan ${kini.tambahan} → ${lepas.tambahan} setiap kumpulan`);
  if (lepas.ekspres !== kini.ekspres)
    baris.push(`Peluang ekspres ${Math.round(kini.ekspres * 100)}% → ${Math.round(lepas.ekspres * 100)}%`);
  if (lepas.isihAuto && !kini.isihAuto) baris.push("Parsel sudah diimbas apabila sampai ke meja");
  return baris;
}
