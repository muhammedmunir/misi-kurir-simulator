/** Kalendar acara hujung minggu, waktu Malaysia. Dikongsi oleh permainan dan pelayan. */
const HARI_MS = 24 * 60 * 60 * 1000;
const UTC8_MS = 8 * 60 * 60 * 1000;
/** 3 Januari 1970, Sabtu pertama. */
const SABTU = 2;

const hari = (now: number): number => Math.floor((now + UTC8_MS) / HARI_MS);

/** Nombor minggu yang bermula pada Sabtu, waktu Malaysia. */
export const nomborHujungMinggu = (now: number): number => Math.floor((hari(now) - SABTU) / 7);
/** Nombor minggu jika hari ini Sabtu atau Ahad, atau `null`. */
export const hujungMinggu = (now: number): number | null =>
  (hari(now) - SABTU) % 7 < 2 ? nomborHujungMinggu(now) : null;
/** Tengah malam Ahad, waktu Malaysia. */
export const tamatHujungMinggu = (minggu: number): number => (minggu * 7 + SABTU + 2) * HARI_MS - UTC8_MS;
