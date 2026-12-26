/** Acara bermusim mengikut tarikh sebenar. Ramadan dan Syawal dikira daripada kalendar Hijrah yang ada dalam pelayar. */
export type Musim = "ramadan" | "raya" | "merdeka" | "tengkujuh" | "krismas" | "cina" | "gawai" | "deepavali";

export const NOTIS_MUSIM: Readonly<Record<Musim, string>> = {
  ramadan: "Bulan Ramadan: gerai membuka pesanan makanan dari 4 petang.",
  raya: "Selamat Hari Raya! Setiap pelanggan memberi duit raya RM2.",
  merdeka: "Bulan Kemerdekaan: Jalur Gemilang berkibar di seluruh bandar. Setiap pelanggan memberi tip RM1.",
  tengkujuh: "Musim tengkujuh: hujan petang lebih lama. Pelanggan memberi tip RM1 ketika hujan.",
  krismas: "Musim Krismas: salji turun di bandar! Setiap pelanggan memberi hadiah Krismas RM2.",
  cina: "Selamat Tahun Baru Cina! Setiap pelanggan memberi ang pau RM2.",
  gawai: "Musim menuai: Kaamatan di Sabah, Gawai di Sarawak. Setiap pelanggan memberi tip RM1.",
  deepavali: "Selamat Hari Deepavali! Setiap pelanggan memberi duit Deepavali RM2.",
};

export const NAMA_MUSIM: Readonly<Record<Musim, string>> = {
  ramadan: "Ramadan",
  raya: "Hari Raya",
  merdeka: "Merdeka",
  tengkujuh: "Tengkujuh",
  krismas: "Krismas",
  cina: "Tahun Baru Cina",
  gawai: "Kaamatan dan Gawai",
  deepavali: "Deepavali",
};

/** Fungsi ini dan `pilihMusim` serta `salamMusim` turut disalin ke dalam index.html (vite.config.ts), jadi ia tidak boleh menyebut apa-apa di luar badannya. */
export function musimPada(d: Date, kalendar?: Intl.DateTimeFormat): Musim | null {
  let hari = 0;
  let bulan = 0;
  try {
    const hijrah =
      kalendar ??
      new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
        day: "numeric",
        month: "numeric",
      });
    const bahagian = hijrah.formatToParts(d);
    hari = Number(bahagian.find((p) => p.type === "day")?.value);
    bulan = Number(bahagian.find((p) => p.type === "month")?.value);
  } catch {
    // Pelayar tanpa kalendar Hijrah: hanya musim mengikut tarikh biasa.
  }
  // 1 Syawal di Malaysia lazimnya sehari selepas kalendar Umm al-Qura.
  if (bulan === 9 || (bulan === 10 && hari === 1)) return "ramadan";
  if (bulan === 10) return "raya";
  const tahun = d.getFullYear();
  // Tahun Baru Cina dan Deepavali mengikut kalendar cuti umum. Kalendar Cina dalam pelayar tersasar sehari pada 2027.
  const perayaan: Record<number, [cina: number, deepavali: number]> = {
    2026: [217, 1108],
    2027: [206, 1028],
    2028: [126, 1017],
    2029: [213, 1105],
    2030: [203, 1025],
  };
  const [cina, deepavali] = perayaan[tahun] ?? [0, 0];
  const lepas = (hariRaya: number) =>
    Math.round(
      (Date.UTC(tahun, d.getMonth(), d.getDate()) - Date.UTC(tahun, Math.floor(hariRaya / 100) - 1, hariRaya % 100)) /
        86_400_000,
    );
  // Dari seminggu sebelum Tahun Baru Cina hingga Chap Goh Mei, dan sepuluh hari sebelum Deepavali.
  if (cina && lepas(cina) >= -8 && lepas(cina) <= 14) return "cina";
  if (deepavali && lepas(deepavali) >= -10 && lepas(deepavali) <= 3) return "deepavali";
  const tarikh = (d.getMonth() + 1) * 100 + d.getDate();
  if (tarikh >= 520 && tarikh <= 605) return "gawai";
  if (tarikh >= 816 && tarikh <= 916) return "merdeka";
  if (tarikh >= 1218 || tarikh === 101) return "krismas";
  // Fasa awal Monsun Timur Laut, ketika hujan paling lebat.
  return tarikh >= 1115 || tarikh <= 131 ? "tengkujuh" : null;
}

/** `?musim=raya` memaparkan satu musim. Pelayar automatik tidak bermusim supaya ujian tidak bergantung pada tarikh. */
export function pilihMusim(carian: string, automatik: boolean, kini: Date): Musim | null {
  const pilihan = new URLSearchParams(carian).get("musim");
  if (pilihan !== null)
    return (
      (["ramadan", "raya", "merdeka", "tengkujuh", "krismas", "cina", "gawai", "deepavali"] as const).find(
        (m) => m === pilihan,
      ) ?? null
    );
  return automatik ? null : musimPada(kini);
}

/** Ucapan di bawah tajuk pada skrin pembuka dan menu. */
export function salamMusim(musim: Musim | null, kini: Date): string {
  if (musim === "krismas")
    return kini.getMonth() === 11 && kini.getDate() <= 26 ? "Selamat Hari Krismas" : "Selamat Tahun Baharu";
  if (musim === "raya") return "Selamat Hari Raya";
  if (musim === "ramadan") return "Selamat berpuasa";
  if (musim === "cina") return "Selamat Tahun Baru Cina";
  if (musim === "gawai") return "Selamat Kaamatan dan Gawai";
  if (musim === "deepavali") return "Selamat Hari Deepavali";
  return musim === "merdeka" ? "Selamat Hari Merdeka" : "Sampai selamat";
}

const BULAN = [
  "Januari",
  "Februari",
  "Mac",
  "April",
  "Mei",
  "Jun",
  "Julai",
  "Ogos",
  "September",
  "Oktober",
  "November",
  "Disember",
] as const;
export const tarikhMusim = (d: Date): string => `${d.getDate()} ${BULAN[d.getMonth()]}`;

/** Membina satu kalendar mengambil kira-kira 0.5 ms pada telefon lama, jadi pengiraan berhari-hari berkongsi satu. */
let kalendar: Intl.DateTimeFormat | undefined;
function musimHari(kini: Date, i: number): { hari: Date; musim: Musim | null } {
  kalendar ??= new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric" });
  const hari = new Date(kini.getFullYear(), kini.getMonth(), kini.getDate() + i, 12);
  return { hari, musim: musimPada(hari, kalendar) };
}

type JadualMusim = { musim: Musim; mula: Date; tamat: Date };
/** Kali seterusnya bagi setiap musim, bermula dengan musim yang sedang berlangsung. */
export function jadualMusim(kini: Date): JadualMusim[] {
  const jadual: JadualMusim[] = [];
  let terbuka: JadualMusim | undefined;
  // Kalendar Hijrah bergerak kira-kira 11 hari setahun, jadi setahun dan sebulan pasti memuatkan setiap musim.
  for (let i = 0; i < 396; i++) {
    const { hari, musim } = musimHari(kini, i);
    if (terbuka && terbuka.musim === musim) {
      terbuka.tamat = hari;
      continue;
    }
    terbuka = musim && !jadual.some((j) => j.musim === musim) ? { musim, mula: hari, tamat: hari } : undefined;
    if (terbuka) jadual.push(terbuka);
  }
  return jadual;
}

/** Tarikh tamat hanya disebut apabila musim itu memang sedang berlangsung, bukan ketika dipratonton. */
export function notisMusim(musim: Musim, kini: Date): string {
  if (musimPada(kini) !== musim) return NOTIS_MUSIM[musim];
  let tamat = kini;
  for (let i = 1; i < 90; i++) {
    const esok = musimHari(kini, i);
    if (esok.musim !== musim) break;
    tamat = esok.hari;
  }
  return `${NOTIS_MUSIM[musim]} Hingga ${tarikhMusim(tamat)}.`;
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
  if (semasa === "cina") return { nama: "ang pau", jumlah: 2 };
  if (semasa === "deepavali") return { nama: "duit Deepavali", jumlah: 2 };
  if (semasa === "gawai") return { nama: "tip musim menuai", jumlah: 1 };
  if (semasa === "merdeka") return { nama: "tip Merdeka", jumlah: 1 };
  return semasa === "tengkujuh" && hujan ? { nama: "tip hujan", jumlah: 1 } : null;
}
