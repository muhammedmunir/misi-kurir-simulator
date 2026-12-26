/** Giliran acara hujung minggu. Dimuat bersama skrin pembuka, jadi ia tidak mengimport stor permainan. */
import { hujungMinggu, nomborHujungMinggu, tamatHujungMinggu } from "@/bersama/hujung-minggu";
import { musimKini, musimPada } from "@/world/musim";

const JENIS = ["jualan", "gotong", "pasar"] as const;
export type JenisMinggu = (typeof JENIS)[number];

/** Semasa musim, Dataran dipakai oleh binaan musim, jadi Pasar Malam dilangkau. */
export const jenisMinggu = (minggu: number, bermusim: boolean): JenisMinggu =>
  bermusim ? (["jualan", "gotong"] as const)[minggu % 2] : (["jualan", "gotong", "pasar"] as const)[minggu % 3];

export interface MingguIni {
  jenis: JenisMinggu;
  minggu: number;
}
let semasa: MingguIni | null = null;

/** `?acara=pasar` memaparkan satu acara. Pelayar automatik tidak beracara supaya ujian tidak bergantung pada hari. */
export function mulaMinggu(carian: string, automatik: boolean, now = Date.now()): void {
  const pilihan = new URLSearchParams(carian).get("acara");
  if (pilihan !== null) {
    const jenis = JENIS.find((j) => j === pilihan);
    semasa = jenis ? { jenis, minggu: nomborHujungMinggu(now) } : null;
    return;
  }
  const minggu = automatik ? null : hujungMinggu(now);
  semasa = minggu === null ? null : { minggu, jenis: jenisMinggu(minggu, musimKini() !== null) };
}

/** Acara yang dipilih hari ini, tanpa mengira tutorial atau bilik online. */
export const mingguDipilih = (): MingguIni | null => semasa;

/** Acara pada hujung minggu berikutnya. */
export function mingguDepan(now: number): JenisMinggu {
  const minggu = nomborHujungMinggu(now) + 1;
  return jenisMinggu(minggu, musimPada(new Date(tamatHujungMinggu(minggu) - 36 * 60 * 60 * 1000)) !== null);
}
