/** Acara bermusim mengikut tarikh sebenar. Ramadan dan Syawal dikira daripada kalendar Hijrah yang ada dalam pelayar. */
export type Musim = "ramadan" | "raya" | "merdeka" | "tengkujuh" | "krismas";

export const NOTIS_MUSIM: Readonly<Record<Musim, string>> = {
  ramadan: "Bulan Ramadan: gerai membuka pesanan makanan dari 4 petang.",
  raya: "Selamat Hari Raya! Setiap pelanggan memberi duit raya RM2.",
  merdeka: "Bulan Kemerdekaan: Jalur Gemilang berkibar di seluruh bandar.",
  tengkujuh: "Musim tengkujuh: hujan petang lebih lama. Pelanggan memberi tip RM1 ketika hujan.",
  krismas: "Musim Krismas: salji turun di bandar! Setiap pelanggan memberi hadiah Krismas RM2.",
};

function hijrah(d: Date): { hari: number; bulan: number } | null {
  try {
    const bahagian = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
      day: "numeric",
      month: "numeric",
    }).formatToParts(d);
    const ambil = (jenis: string) => Number(bahagian.find((p) => p.type === jenis)?.value);
    return { hari: ambil("day"), bulan: ambil("month") };
  } catch {
    return null;
  }
}

export function musimPada(d: Date): Musim | null {
  const h = hijrah(d);
  // 1 Syawal di Malaysia lazimnya sehari selepas kalendar Umm al-Qura.
  if (h?.bulan === 9 || (h?.bulan === 10 && h.hari === 1)) return "ramadan";
  if (h?.bulan === 10) return "raya";
  const tarikh = (d.getMonth() + 1) * 100 + d.getDate();
  if (tarikh >= 816 && tarikh <= 916) return "merdeka";
  if (tarikh >= 1218 || tarikh === 101) return "krismas";
  // Fasa awal Monsun Timur Laut, ketika hujan paling lebat.
  return tarikh >= 1115 || tarikh <= 131 ? "tengkujuh" : null;
}

let semasa: Musim | null = null;
export const musimKini = (): Musim | null => semasa;

let bersama = false;
/** Cuaca dalam bilik online mesti sama pada semua peranti, jadi ia tidak mengikut tarikh peranti. */
export const cuacaBersama = (aktif: boolean): void => {
  bersama = aktif;
};
export const musimCuaca = (): Musim | null => (bersama ? null : semasa);

/** `?musim=raya` memaparkan satu musim. Pelayar automatik tidak bermusim supaya ujian tidak bergantung pada tarikh. */
export function mulaMusim(carian: string, automatik: boolean, kini = new Date()): void {
  const pilihan = new URLSearchParams(carian).get("musim");
  semasa =
    pilihan !== null
      ? Object.hasOwn(NOTIS_MUSIM, pilihan)
        ? (pilihan as Musim)
        : null
      : automatik
        ? null
        : musimPada(kini);
}

/** Wang tambahan daripada pelanggan solo yang menerima parselnya sendiri. Hujan yang dihidupkan dalam Tetapan tidak dikira. */
export function tipMusim(hujan: boolean): { nama: string; jumlah: number } | null {
  if (semasa === "raya") return { nama: "duit raya", jumlah: 2 };
  if (semasa === "krismas") return { nama: "hadiah Krismas", jumlah: 2 };
  return semasa === "tengkujuh" && hujan ? { nama: "tip hujan", jumlah: 1 } : null;
}
