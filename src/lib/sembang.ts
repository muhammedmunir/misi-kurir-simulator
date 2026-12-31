/** Sembang bilik berkod pada peranti ini. Tiada apa-apa disimpan: ia hilang apabila pemain keluar dari bilik. */
import { SEMBANG_MAKS } from "@/online/tapis-sembang";
import { create } from "zustand";

export interface BarisSembang {
  no: number;
  id: string;
  /** Disimpan pada baris kerana penulisnya mungkin sudah keluar. */
  nama: string;
  teks: string;
}

const BARIS_MAKS = 50;
const NOTIS_MAKS = 2;
let no = 0;

type Keadaan = {
  /** Pelayan membenarkan teks bebas dalam bilik ini. */
  boleh: boolean;
  baris: BarisSembang[];
  /** Baris yang masih terpapar di atas kepala dan sebagai notis. */
  baharu: BarisSembang[];
  /** Pemain yang disenyapkan oleh pemain ini. */
  senyap: string[];
};
const mula: Keadaan = { boleh: false, baris: [], baharu: [], senyap: [] };
export const useSembang = create<Keadaan>(() => mula);

export function bukaSembang(boleh: boolean): void {
  // Sambungan semula ke bilik yang sama mengekalkan perbualan dan senarai senyap.
  useSembang.setState(boleh ? { boleh } : mula);
}

export const kosongkanSembang = (): void => useSembang.setState(mula);

/** Ayat panjang perlukan masa membaca yang lebih lama. */
export const paparMs = (teks: string): number => 4_000 + Math.min(teks.length, SEMBANG_MAKS) * 50;

export function terimaSembang(id: string, nama: string, teks: string): void {
  if (useSembang.getState().senyap.includes(id)) return;
  const satu = { no: ++no, id, nama, teks };
  useSembang.setState(({ baris, baharu }) => ({
    baris: [...baris, satu].slice(-BARIS_MAKS),
    baharu: [...baharu.filter((b) => b.id !== id), satu],
  }));
  setTimeout(() => useSembang.setState(({ baharu }) => ({ baharu: baharu.filter((b) => b !== satu) })), paparMs(teks));
}

export function togolSenyap(id: string): void {
  useSembang.setState(({ senyap, baris, baharu }) =>
    senyap.includes(id)
      ? { senyap: senyap.filter((s) => s !== id) }
      : {
          senyap: [...senyap, id],
          baris: baris.filter((b) => b.id !== id),
          baharu: baharu.filter((b) => b.id !== id),
        },
  );
}

export const kataSembang = (id: string): string | undefined =>
  useSembang.getState().baharu.find((b) => b.id === id)?.teks;

export const notisSembang = (baharu: BarisSembang[]): BarisSembang[] => baharu.slice(-NOTIS_MAKS);
