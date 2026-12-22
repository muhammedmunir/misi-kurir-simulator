/**
 * Rupa dunia (Pelan R2). Semasa dibina, rupa baharu hanya dibuka dengan `?rupa=baharu`; tiada pratetap grafik,
 * telefon atau pemapar perisian yang memilihnya sendiri. Susunan bandar, pelanggaran dan alamat dikongsi.
 */
export function pilihRupa(search: string): "asas" | "baharu" {
  return new URLSearchParams(search).get("rupa") === "baharu" ? "baharu" : "asas";
}

/** Tetap sepanjang halaman: kabus rupa baharu mengubah shader global Three.js. */
export const RUPA_BAHARU = typeof window !== "undefined" && pilihRupa(window.location.search) === "baharu";
