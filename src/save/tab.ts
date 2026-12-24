/** Simpanan milik tab yang terakhir bermain solo, supaya tab lama tidak menindih kemajuan tab yang lebih baharu. */
import { fullMode } from "@/dev/full-mode";

export const TAB_LAIN = "Permainan dibuka di tab lain. Muat semula untuk menyambung";

const KUNCI = fullMode ? "mks-tab-ujian-penuh" : "mks-tab";

/** Tanda semasa keadaan dalam memori dimuat atau diambil alih; `undefined` sebelum itu. */
let dilihat: string | null | undefined;
/** Tanda terakhir yang ditulis oleh tab ini. */
let milik: string | null | undefined;

/** Segerak kerana ia disemak semasa `pagehide`. Storan yang disekat dianggap tiada tab lain. */
export function tandaTab(): string | null {
  try {
    return localStorage.getItem(KUNCI);
  } catch {
    return null;
  }
}

/** Dipanggil selepas simpanan dimuat; `tanda` dibaca sebelum bacaan itu bermula. */
export function ingatTanda(tanda: string | null): void {
  // Tab ini sendiri menyimpan semasa memuat: ia masih pemilik dan tidak boleh menyekat dirinya.
  if (milik === undefined || tandaTab() !== milik) dilihat = tanda;
}

/** Benar apabila tab lain bermain atau memadam simpanan selepas keadaan tab ini dimuat. */
export function diambilTabLain(): boolean {
  const kini = tandaTab();
  return kini !== null && dilihat !== undefined && kini !== dilihat;
}

export function ambilSimpanan(): void {
  try {
    localStorage.setItem(KUNCI, `${Date.now()}-${Math.random()}`);
  } catch {}
  milik = dilihat = tandaTab();
}
