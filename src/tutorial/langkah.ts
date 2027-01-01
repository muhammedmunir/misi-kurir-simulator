/** Langkah tutorial dipilih daripada keadaan permainan sebenar, jadi ia tidak tersangkut jika pemain mengubah turutan. */
import type { DeliveryPhase } from "@/types/delivery";
import { sebut } from "@/vehicles/sebutan";

export interface Keadaan {
  phase: DeliveryPhase;
  /** Kurier sudah berjalan beberapa langkah sejak tutorial bermula. */
  bergerak: boolean;
  /** Berdiri di meja isihan, atau di pintu pelanggan. */
  diMeja?: boolean;
  diPintu?: boolean;
  meja: { diimbas: number; dimuat: number } | null;
  tangan: boolean;
  menunggang: boolean;
  /** Parsel di tangan ditolak atau tiada penerima, jadi ia perlu disimpan semula. */
  gagal?: boolean;
  /** Alamat sudah tutup dan baki muatan perlu dibawa balik. */
  pulang?: boolean;
  /** Di gudang dengan parsel pulangan: masih dalam kenderaan, atau sedia untuk diserahkan di meja. */
  pulangan?: "ambil" | "serah";
  /** Jarak (m) kenderaan ke petak parkir, dan ke pintu parsel yang dipegang atau boleh diambil. */
  keParkir: number;
  kePintu: number;
  /** Meja isihan terlalu jauh untuk berjalan kaki. */
  jauhMeja?: boolean;
  /** Laluan membelok di simpang yang sudah dekat. */
  belok?: "kiri" | "kanan";
  serahan: { cod: boolean; bukti: boolean; terima: boolean; tolak?: boolean } | null;
  ringkasan: boolean;
  /** Nama kenderaan aktif: "basikal", "van"… */
  kenderaan: string;
}

export const JUMLAH_LANGKAH = 8;
/** Kenderaan sudah sampai ke alamat; jarak yang sama membolehkan parsel diambil. */
const SAMPAI = 30;
const NAMPAK_PETAK = 16;

export type Sasaran = "meja" | "kenderaan" | "pintu" | "jalan";

export interface Langkah {
  nombor: number;
  /** Kata-kata Abang Din: satu ayat pendek. */
  teks: string;
  /** Cara membuatnya, disebut hanya apabila pemain kelihatan tersangkut. */
  bantu: string;
  sasaran?: Sasaran;
  /** Butang yang menyala: butang tindakan, atau permulaan nama butang dalam panel. */
  tekan?: "tindakan" | "Imbas" | "Muat" | "Bertolak" | "Ambil bukti" | "Serahkan" | "Pelanggan menolak" | "Manifest";
  /** Tunjukkan cara bergerak: menolak kayu kawalan, atau memijak pedal gas. */
  kayu?: boolean;
}

/** Disebut sebelum simpang, kerana selekoh dimulakan sebelum kenderaan sampai ke situ. */
const arahBelok = (ke: "kiri" | "kanan", sentuh: boolean) =>
  ke === "kiri"
    ? sentuh
      ? "Simpang depan: leret ke kiri."
      : "Simpang depan: tahan A ke kiri."
    : sentuh
      ? "Simpang depan: leret ke kanan."
      : "Simpang depan: tahan D ke kanan.";

export function langkahKini(k: Keadaan, sentuh: boolean): Langkah | null {
  const tekan = sentuh ? "ketik butang kuning" : "tekan E";
  const nama = sebut(k.kenderaan);
  const bekas = k.kenderaan === "basikal" ? "bakul" : nama;
  const memandu = sentuh
    ? ["kereta", "van", "lori"].includes(k.kenderaan)
      ? "Tahan pedal kanan untuk jalan, leret stereng di kiri untuk belok, BREK untuk berhenti."
      : "Tolak hendal di kiri ke atas untuk jalan, leret ke sisi untuk belok, tarik ke bawah untuk brek."
    : "W untuk jalan, S untuk brek, A dan D untuk belok.";
  const jalan = k.belok && arahBelok(k.belok, sentuh);
  if (k.ringkasan)
    return {
      nombor: 8,
      teks: "Kerja pertama selesai. Syabas!",
      bantu: "Tekan Manifest baharu untuk mengambil parsel seterusnya.",
      tekan: "Manifest",
    };
  if (k.serahan) {
    if (k.serahan.tolak)
      return {
        nombor: 7,
        teks: "Dia tak nak pula. Biasalah.",
        bantu: `Tekan Pelanggan menolak, kemudian simpan semula parsel dalam ${bekas}.`,
        tekan: "Pelanggan menolak",
      };
    if (!k.serahan.terima)
      return {
        nombor: 7,
        teks: "Tak ada orang. Cuba jiran?",
        bantu: "Tinggalkan pada jiran jika ada, atau simpan semula parsel.",
      };
    if (k.serahan.cod)
      return {
        nombor: 7,
        teks: "Dia bayar tunai. Kira bakinya.",
        bantu: "Tolak harga parsel daripada wang yang dia beri, kemudian pilih bakinya.",
      };
    return k.serahan.bukti
      ? { nombor: 7, teks: "Cantik. Serahkan parsel.", bantu: "Tekan Serahkan parsel.", tekan: "Serahkan" }
      : {
          nombor: 7,
          teks: "Ambil gambar sebagai bukti.",
          bantu: "Tekan Ambil bukti untuk mengambil gambar parsel.",
          tekan: "Ambil bukti",
        };
  }
  if (k.meja) {
    if (k.meja.dimuat > 0)
      return {
        nombor: 3,
        teks: "Satu dah cukup. Tekan Bertolak!",
        bantu: "Tekan Bertolak untuk mengambil parsel ini.",
        tekan: "Bertolak",
      };
    if (k.meja.diimbas > 0)
      return {
        nombor: 3,
        teks: "Bagus. Sekarang tekan Muat.",
        bantu: "Muat bermaksud anda akan membawa parsel ini.",
        tekan: "Muat",
      };
    return {
      nombor: 3,
      teks: "Pilih satu parsel. Tekan Imbas.",
      bantu: "Tekan butang Imbas yang menyala. Alamat dan berat parsel tertulis di situ.",
      tekan: "Imbas",
    };
  }
  if (k.pulangan === "ambil")
    return {
      nombor: 8,
      teks: `Ambil parsel dari ${bekas}.`,
      bantu: `Berdiri di sebelah ${nama}, kemudian ${tekan}. Semua parsel diangkat sekali jalan.`,
      sasaran: "kenderaan",
      tekan: "tindakan",
    };
  if (k.pulangan === "serah")
    return {
      nombor: 8,
      teks: "Pulangkan parsel di meja isihan.",
      bantu: `Berdiri di meja isihan, kemudian ${tekan}, sebelum 9 malam.`,
      sasaran: "meja",
      tekan: k.diMeja ? "tindakan" : undefined,
    };
  if (k.gagal)
    return {
      nombor: 7,
      teks: `Tak apa. Simpan semula dalam ${bekas}.`,
      bantu: `Bawa parsel ke ${nama}, kemudian ${tekan}.`,
      sasaran: "kenderaan",
      tekan: "tindakan",
    };
  if (k.phase === "delivering") {
    if (k.menunggang)
      return k.keParkir < NAMPAK_PETAK
        ? {
            nombor: 6,
            teks: "Dah sampai! Berhenti dalam petak putih.",
            bantu: `Berhenti, kemudian ${tekan} untuk turun. Parkir dalam petak menambah reputasi.`,
            sasaran: "jalan",
            tekan: "tindakan",
          }
        : {
            nombor: 5,
            teks: jalan || "Ikut jejak kuning di jalan.",
            bantu: jalan || memandu,
            sasaran: "jalan",
            kayu: true,
          };
    const sampai = k.kePintu < SAMPAI;
    if (k.tangan) {
      if (!sampai)
        return {
          nombor: 4,
          teks: `Bawa parsel ini ke ${nama}.`,
          bantu: `Berdiri di sebelah ${nama}, kemudian ${tekan} untuk meletakkannya dalam ${bekas}.`,
          sasaran: "kenderaan",
          tekan: "tindakan",
        };
      return k.diPintu
        ? {
            nombor: 7,
            teks: "Serahkan kepada pelanggan.",
            bantu: `${tekan[0].toUpperCase()}${tekan.slice(1)} untuk menyerahkan parsel.`,
            tekan: "tindakan",
          }
        : {
            nombor: 7,
            teks: "Bawa ke pintu rumah.",
            bantu: `Berdiri dalam bulatan kuning, kemudian ${tekan}.`,
            sasaran: "pintu",
          };
    }
    if (sampai)
      return {
        nombor: 7,
        teks: `Ambil parsel dari ${bekas}.`,
        bantu: `Berdiri di sebelah ${nama}, kemudian ${tekan}.`,
        sasaran: "kenderaan",
        tekan: "tindakan",
      };
    if (k.pulang)
      return {
        nombor: 8,
        teks: "Alamat dah tutup. Balik ke gudang.",
        bantu: `Naik ${nama} dan pulang sebelum 9 malam.`,
        sasaran: "kenderaan",
        tekan: "tindakan",
      };
    return {
      nombor: 5,
      teks: `Naik ${nama}. Kita hantar sekarang!`,
      bantu: `Berdiri di sebelah ${nama}, kemudian ${tekan}.`,
      sasaran: "kenderaan",
      tekan: "tindakan",
    };
  }
  if (k.phase === "returning" && !k.menunggang && k.jauhMeja)
    return {
      nombor: 8,
      teks: `Hebat! Naik ${nama}, balik ke gudang.`,
      bantu: `Berdiri di sebelah ${nama}, kemudian ${tekan}.`,
      sasaran: "kenderaan",
      tekan: "tindakan",
    };
  if (k.phase === "returning" && k.menunggang && k.jauhMeja === false)
    return {
      nombor: 8,
      teks: "Dah sampai! Berhenti depan gudang.",
      bantu: `Berhenti, kemudian ${tekan} untuk turun.`,
      sasaran: "jalan",
      tekan: "tindakan",
    };
  if (k.phase === "returning")
    return k.diMeja
      ? {
          nombor: 8,
          teks: "Lapor di meja isihan. Siap kerja!",
          bantu: `${tekan[0].toUpperCase()}${tekan.slice(1)} untuk menutup senarai parsel hari ini.`,
          tekan: "tindakan",
        }
      : {
          nombor: 8,
          teks: (k.menunggang && jalan) || "Hebat! Balik ke gudang sekarang.",
          bantu: k.menunggang ? jalan || memandu : `Pergi ke meja isihan, kemudian ${tekan} untuk melapor kerja siap.`,
          sasaran: k.menunggang ? "jalan" : "meja",
        };
  if (k.menunggang)
    return {
      nombor: 2,
      teks: `Letak ${nama} dulu. Kita ambil parsel.`,
      bantu: `Berhenti di petak putih di hadapan gudang, kemudian ${tekan} untuk turun.`,
      tekan: "tindakan",
    };
  if (!k.bergerak)
    return {
      nombor: 1,
      teks: "Hai! Saya Abang Din. Jom ikut saya.",
      bantu: sentuh
        ? "Tolak kayu kawalan di kiri untuk berjalan. Seret skrin untuk melihat sekeliling."
        : "Tekan W, A, S dan D untuk berjalan. Seret tetikus untuk melihat sekeliling.",
      sasaran: "meja",
      kayu: true,
    };
  return k.diMeja
    ? {
        nombor: 2,
        teks: "Ini meja isihan. Bukalah.",
        bantu: `Di meja isihan, ${tekan}.`,
        tekan: "tindakan",
      }
    : {
        nombor: 2,
        teks: "Parsel pertama anda di meja sana.",
        bantu: `Masuk ke gudang, berdiri dalam bulatan hijau di meja isihan, kemudian ${tekan}.`,
        sasaran: "meja",
      };
}
