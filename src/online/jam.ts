const MINIT_SEHARI = 24 * 60;

/** Satu saat pelayan ialah satu minit permainan, jadi semua bilik berkongsi satu hari yang sama. */
export function minitPelayan(ms: number): number {
  return (ms / 1000) % MINIT_SEHARI;
}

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
