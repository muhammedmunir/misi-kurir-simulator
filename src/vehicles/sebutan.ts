import type { NamaKenderaan } from "./catalog";

/** Perkataan yang dilihat pemain. Fail lain memakai `NamaKenderaan` sebagai nama dalaman, jadi hanya fail ini diterjemah. */
const SEBUTAN: Record<NamaKenderaan, string> = {
  basikal: "basikal",
  motor: "motor",
  kereta: "kereta",
  van: "van",
  lori: "lori",
};
/** Stor menulis "motor" untuk semua kenderaan; "Motor" di tengah ayat ialah nama tempat dan dikekalkan. */
const UMUM = "motor";

const besar = (teks: string) => teks[0].toUpperCase() + teks.slice(1);

export const sebut = (nama: string): string => SEBUTAN[nama as NamaKenderaan] ?? nama;

export const gantiUmum = (teks: string, nama: string): string => teks.replace(new RegExp(`\\b${UMUM}\\b`), nama);

/** Seperti `gantiUmum`, termasuk apabila perkataan itu memulakan ayat. */
export function gantiSemua(teks: string, nama: string): string {
  return gantiUmum(teks, nama).replace(new RegExp(`^${besar(UMUM)}\\b`), besar(nama));
}
