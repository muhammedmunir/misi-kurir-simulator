const MINIT_SEHARI = 24 * 60;
/** Waktu kerja 08:00 hingga 21:00, dikongsi oleh pelayan dan permainan. */
export const BUKA = 8 * 60;
export const TUTUP = 21 * 60;

/** Jam online tidak boleh dilangkau, jadi malam berlalu lebih laju daripada waktu kerja. */
export const LAJU_MALAM = 3;
const SIANG = TUTUP - BUKA;
const PUSINGAN = SIANG + (MINIT_SEHARI - SIANG) / LAJU_MALAM;

/** Satu saat pelayan ialah satu minit waktu kerja, atau tiga minit malam. Semua bilik berkongsi satu hari yang sama. */
export function minitPelayan(ms: number): number {
  const saat = (ms / 1000) % PUSINGAN;
  return saat < SIANG ? BUKA + saat : (TUTUP + (saat - SIANG) * LAJU_MALAM) % MINIT_SEHARI;
}

/** Bilangan kali 21:00 sudah berlalu; bertambah satu apabila waktu kerja tamat. */
export const hariTamat = (ms: number): number => Math.floor((ms / 1000 - SIANG) / PUSINGAN);

export type JamBilik = { pelayan: number; lokal: number };

/** `lokal` ialah jam berterusan peranti; mengubah jam komputer semasa bermain tidak memberi kesan. */
export function minitBilik(jam: JamBilik, lokal: number): number {
  return minitPelayan(jam.pelayan + lokal - jam.lokal);
}

/** Minit ke hadapan dari `dari` ke `ke`. Pembetulan kecil ke belakang selepas sambung semula diabaikan. */
export function majuKe(dari: number, ke: number): number {
  const beza = (((ke - dari) % MINIT_SEHARI) + MINIT_SEHARI) % MINIT_SEHARI;
  return beza > MINIT_SEHARI - 5 ? 0 : beza;
}
