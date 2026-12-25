/** Acara bermusim mengikut tarikh sebenar. Ramadan dan Syawal dikira daripada kalendar Hijrah yang ada dalam pelayar. */
export type Musim = "ramadan" | "raya" | "merdeka" | "tengkujuh" | "krismas";

export const NOTIS_MUSIM: Readonly<Record<Musim, string>> = {
  ramadan: "Bulan Ramadan: gerai membuka pesanan makanan dari 4 petang.",
  raya: "Selamat Hari Raya! Setiap pelanggan memberi duit raya RM2.",
  merdeka: "Bulan Kemerdekaan: Jalur Gemilang berkibar di seluruh bandar. Setiap pelanggan memberi tip RM1.",
  tengkujuh: "Musim tengkujuh: hujan petang lebih lama. Pelanggan memberi tip RM1 ketika hujan.",
  krismas: "Musim Krismas: salji turun di bandar! Setiap pelanggan memberi hadiah Krismas RM2.",
};

/** Fungsi ini dan `pilihMusim` serta `salamMusim` turut disalin ke dalam index.html (vite.config.ts), jadi ia tidak boleh menyebut apa-apa di luar badannya. */
export function musimPada(d: Date): Musim | null {
  let hari = 0;
  let bulan = 0;
  try {
    const bahagian = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
      day: "numeric",
      month: "numeric",
    }).formatToParts(d);
    hari = Number(bahagian.find((p) => p.type === "day")?.value);
    bulan = Number(bahagian.find((p) => p.type === "month")?.value);
  } catch {
    // Pelayar tanpa kalendar Hijrah: hanya musim mengikut tarikh biasa.
  }
  // 1 Syawal di Malaysia lazimnya sehari selepas kalendar Umm al-Qura.
  if (bulan === 9 || (bulan === 10 && hari === 1)) return "ramadan";
  if (bulan === 10) return "raya";
  const tarikh = (d.getMonth() + 1) * 100 + d.getDate();
  if (tarikh >= 816 && tarikh <= 916) return "merdeka";
  if (tarikh >= 1218 || tarikh === 101) return "krismas";
  // Fasa awal Monsun Timur Laut, ketika hujan paling lebat.
  return tarikh >= 1115 || tarikh <= 131 ? "tengkujuh" : null;
}

/** `?musim=raya` memaparkan satu musim. Pelayar automatik tidak bermusim supaya ujian tidak bergantung pada tarikh. */
export function pilihMusim(carian: string, automatik: boolean, kini: Date): Musim | null {
  const pilihan = new URLSearchParams(carian).get("musim");
  if (pilihan !== null)
    return (["ramadan", "raya", "merdeka", "tengkujuh", "krismas"] as const).find((m) => m === pilihan) ?? null;
  return automatik ? null : musimPada(kini);
}

/** Ucapan di bawah tajuk pada skrin pembuka dan menu. */
export function salamMusim(musim: Musim | null, kini: Date): string {
  if (musim === "krismas")
    return kini.getMonth() === 11 && kini.getDate() <= 26 ? "Selamat Hari Krismas" : "Selamat Tahun Baharu";
  if (musim === "raya") return "Selamat Hari Raya";
  if (musim === "ramadan") return "Selamat berpuasa";
  return musim === "merdeka" ? "Selamat Hari Merdeka" : "Sampai selamat";
}

let semasa: Musim | null = null;
export const musimKini = (): Musim | null => semasa;

let bersama = false;
/** Cuaca dalam bilik online mesti sama pada semua peranti, jadi ia tidak mengikut tarikh peranti. */
export const cuacaBersama = (aktif: boolean): void => {
  bersama = aktif;
};
export const musimCuaca = (): Musim | null => (bersama ? null : semasa);

export function mulaMusim(carian: string, automatik: boolean, kini = new Date()): void {
  semasa = pilihMusim(carian, automatik, kini);
}

/** Gambar utama skrin pembuka dan menu; setiap musim ada versinya sendiri. */
export const gambarUtama = (akhir: "" | "-1280" | "-tegak" = ""): string =>
  `aset/menu/${semasa ?? "utama"}${akhir}.webp`;

/** Wang tambahan daripada pelanggan solo yang menerima parselnya sendiri. Hujan yang dihidupkan dalam Tetapan tidak dikira. */
export function tipMusim(hujan: boolean): { nama: string; jumlah: number } | null {
  if (semasa === "raya") return { nama: "duit raya", jumlah: 2 };
  if (semasa === "krismas") return { nama: "hadiah Krismas", jumlah: 2 };
  if (semasa === "merdeka") return { nama: "tip Merdeka", jumlah: 1 };
  return semasa === "tengkujuh" && hujan ? { nama: "tip hujan", jumlah: 1 } : null;
}
