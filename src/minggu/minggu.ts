/** Acara hujung minggu yang bergilir: Jualan Mega, Gotong-royong dan Pasar Malam (Pelan 025). */
import { HAD_GOTONG, PERINGKAT_GOTONG, hujungMinggu, nomborHujungMinggu, tamatHujungMinggu } from "@/bersama/gotong";
import type { Career } from "@/career/missions";
import { useOnlineWorld } from "@/lib/online-world";
import { useTutorial } from "@/tutorial/simpanan";
import { musimKini, musimPada } from "@/world/musim";

export type JenisMinggu = "jualan" | "gotong" | "pasar";
export interface Anak {
  perlu: number;
  wang: number;
}
export interface AcaraMinggu {
  jenis: JenisMinggu;
  tajuk: string;
  ajakan: string;
  /** Ayat pendek bagi notis. */
  notis: string;
  kira: string;
  tahap: readonly Anak[];
}

export const WANG_GOTONG = 25;
/** Hantaran sendiri sebelum hadiah bandar dikongsi. */
export const SYARAT_GOTONG = 3;
/** Parsel tambahan di meja isihan semasa Jualan Mega. */
export const TAMBAHAN_JUALAN = 3;
/** Upah tambahan setiap pesanan dari Pasar Malam (RM). */
export const UPAH_PASAR = 5;

export const ACARA_MINGGU: Readonly<Record<JenisMinggu, AcaraMinggu>> = {
  jualan: {
    jenis: "jualan",
    tajuk: "Jualan Mega",
    ajakan: `Semua orang membeli-belah hujung minggu ini. Gudang menerima ${TAMBAHAN_JUALAN} parsel lebih setiap kali, dan setiap hantaran membawa anda kepada bonus.`,
    notis: "Jualan Mega: lebih banyak parsel, dan bonus tunai untuk hantaran anda.",
    kira: "hantaran",
    tahap: [
      { perlu: 5, wang: 20 },
      { perlu: 12, wang: 40 },
      { perlu: 25, wang: 90 },
    ],
  },
  gotong: {
    jenis: "gotong",
    tajuk: "Gotong-royong",
    ajakan: `Semua kurier di bandar mengejar satu jumlah bersama. Buat sekurang-kurangnya ${SYARAT_GOTONG} hantaran untuk berkongsi hadiahnya.`,
    notis: "Gotong-royong: hantaran semua kurier dikira bersama, dan hadiahnya dikongsi.",
    kira: "hantaran anda",
    tahap: PERINGKAT_GOTONG.map((perlu) => ({ perlu, wang: WANG_GOTONG })),
  },
  pasar: {
    jenis: "pasar",
    tajuk: "Pasar Malam",
    ajakan: `Gerai dibuka di Dataran, sebelah gudang. Ambil pesanan makanan dari 5 petang dengan basikal atau motor. Upahnya tambah RM${UPAH_PASAR}.`,
    notis: "Pasar Malam dibuka di Dataran. Pesanan makanan bermula pukul 5 petang.",
    kira: "pesanan dihantar",
    tahap: [
      { perlu: 3, wang: 15 },
      { perlu: 7, wang: 30 },
      { perlu: 12, wang: 60 },
    ],
  },
};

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
  const minggu = hujungMinggu(now);
  if (pilihan !== null)
    semasa = Object.hasOwn(ACARA_MINGGU, pilihan)
      ? { jenis: pilihan as JenisMinggu, minggu: nomborHujungMinggu(now) }
      : null;
  else semasa = automatik || minggu === null ? null : { minggu, jenis: jenisMinggu(minggu, musimKini() !== null) };
}

/** Acara yang berjalan sekarang. Bilik online berkod tidak beracara, dan kurier baharu menghabiskan tutorialnya dahulu. */
export function mingguAktif(): MingguIni | null {
  if (!semasa || useOnlineWorld.getState().active) return null;
  const { mula, selesai } = useTutorial.getState();
  return mula && !selesai ? null : semasa;
}
/** Tanpa mengira tutorial, bagi binaan di Dataran. */
export const mingguDipilih = (): MingguIni | null => semasa;
export const pasarBuka = (): boolean => mingguAktif()?.jenis === "pasar";

/** Acara pada hujung minggu berikutnya. */
export function mingguDepan(now: number): JenisMinggu {
  const minggu = nomborHujungMinggu(now) + 1;
  return jenisMinggu(minggu, musimPada(new Date(tamatHujungMinggu(minggu) - 36 * 60 * 60 * 1000)) !== null);
}

export interface KemajuanMinggu {
  /** Contohnya `jualan-2973`. */
  id: string;
  siap: number;
  /** Bilangan anak tangga yang sudah dibayar. */
  dibayar: number;
  /** Gotong-royong: nombor rawak untuk minggu ini sahaja, supaya kiraan tidak dikaitkan dengan pemain. */
  kod?: string;
  /** Gotong-royong: jumlah yang sudah diterima pelayan. */
  dihantar?: number;
  /** Gotong-royong minggu lepas yang keputusannya sudah diambil. */
  tutup?: boolean;
}

export const idMinggu = ({ jenis, minggu }: MingguIni): string => `${jenis}-${minggu}`;
export function daripadaId(id: string): MingguIni {
  const [jenis, minggu] = id.split("-");
  return { jenis: jenis as JenisMinggu, minggu: Number(minggu) };
}

export function kemajuanMinggu(career: Pick<Career, "minggu">, kini: MingguIni): KemajuanMinggu {
  const id = idMinggu(kini);
  return career.minggu?.id === id ? career.minggu : { id, siap: 0, dibayar: 0 };
}

/** Jualan Mega dan Pasar Malam tamat apabila anak tangga terakhir dibayar; Gotong-royong berjalan hingga Ahad. */
export const mingguSelesai = (k: KemajuanMinggu, { jenis }: MingguIni): boolean =>
  jenis !== "gotong" && k.dibayar >= ACARA_MINGGU[jenis].tahap.length;

/** Tambah hantaran dan kira bonus yang baru dicapai. Hadiah Gotong-royong bergantung pada kiraan pelayan. */
export function tambahMinggu(
  k: KemajuanMinggu,
  { jenis }: MingguIni,
  bil: number,
  kod: () => string,
): { k: KemajuanMinggu; wang: number } {
  if (jenis === "gotong") {
    const siap = Math.min(HAD_GOTONG, k.siap + bil);
    return { k: { ...k, siap, kod: k.kod ?? kod() }, wang: 0 };
  }
  const { tahap } = ACARA_MINGGU[jenis];
  const siap = k.siap + bil;
  const dibayar = Math.max(k.dibayar, tahap.filter((t) => siap >= t.perlu).length);
  return { k: { ...k, siap, dibayar }, wang: tahap.slice(k.dibayar, dibayar).reduce((n, t) => n + t.wang, 0) };
}

const ID_SAH = /^(jualan|gotong|pasar)-\d{1,6}$/;
const KOD_SAH = /^[0-9a-f-]{36}$/;
export function sahMinggu(v: unknown): KemajuanMinggu | undefined {
  if (typeof v !== "object" || v === null) return undefined;
  const { id, siap, dibayar, kod, dihantar, tutup } = v as Record<string, unknown>;
  const nombor = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  if (typeof id !== "string" || !ID_SAH.test(id) || !nombor(siap) || !nombor(dibayar)) return undefined;
  return {
    id,
    siap,
    dibayar: Math.min(dibayar, ACARA_MINGGU[daripadaId(id).jenis].tahap.length),
    ...(typeof kod === "string" && KOD_SAH.test(kod) && { kod }),
    ...(nombor(dihantar) && { dihantar }),
    ...(tutup === true && { tutup: true }),
  };
}
