/**
 * Bahasa permainan. Teks dalam `src/` ditulis dalam Bahasa Melayu; binaan menambah terjemahan Inggerisnya
 * (`portal/terjemah.ts`). `index.html` memilih bahasa sebelum apa-apa dilukis, jadi pertukaran memuat semula halaman.
 */
export type Bahasa = "ms" | "en";

const KUNCI = "mks.bahasa";

export const INGGERIS = (globalThis as { __EN?: boolean }).__EN === true;
export const BAHASA: Bahasa = INGGERIS ? "en" : "ms";

export function tukarBahasa(bahasa: Bahasa, muatSemula = () => window.location.reload()): void {
  if (bahasa === BAHASA) return;
  try {
    localStorage.setItem(KUNCI, bahasa);
  } catch {
    // Tanpa storan, pilihan tidak dapat diingati selepas halaman dimuat semula.
    return;
  }
  muatSemula();
}
