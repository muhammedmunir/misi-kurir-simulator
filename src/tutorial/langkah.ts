/** Langkah tutorial dipilih daripada keadaan permainan sebenar, jadi ia tidak tersangkut jika pemain mengubah turutan. */
import type { DeliveryPhase } from "@/types/delivery";

export interface Keadaan {
  phase: DeliveryPhase;
  /** Kurier sudah berjalan beberapa langkah sejak tutorial bermula. */
  bergerak: boolean;
  meja: { diimbas: number; dimuat: number } | null;
  tangan: boolean;
  menunggang: boolean;
  /** Parsel di tangan ditolak atau tiada penerima, jadi ia perlu disimpan semula. */
  gagal?: boolean;
  /** Alamat sudah tutup dan baki muatan perlu dibawa balik; `dekat` = pemain sudah di gudang. */
  pulang?: { dekat: boolean };
  /** Jarak (m) kenderaan ke petak parkir, dan ke pintu parsel yang dipegang atau boleh diambil. */
  keParkir: number;
  kePintu: number;
  serahan: { cod: boolean; bukti: boolean; terima: boolean; tolak?: boolean } | null;
  ringkasan: boolean;
  /** Nama kenderaan aktif: "basikal", "van"… */
  kenderaan: string;
}

export const JUMLAH_LANGKAH = 8;
/** Kenderaan sudah sampai ke alamat; jarak yang sama membolehkan parsel diambil. */
const SAMPAI = 30;
const NAMPAK_PETAK = 16;

export interface Langkah {
  nombor: number;
  teks: string;
}

export function langkahKini(k: Keadaan, sentuh: boolean): Langkah | null {
  const l = (nombor: number, teks: string): Langkah => ({ nombor, teks });
  const tekan = sentuh ? "ketik butang tindakan" : "tekan E";
  const bekas = k.kenderaan === "basikal" ? "bakul" : k.kenderaan;
  if (k.ringkasan) return l(8, "Ini hasil kerja anda. Tekan Manifest baharu untuk mengambil parsel seterusnya.");
  if (k.serahan) {
    if (k.serahan.tolak)
      return l(
        7,
        `Pelanggan menolak parsel ini. Tekan Pelanggan menolak, kemudian simpan semula parsel dalam ${bekas}.`,
      );
    if (!k.serahan.terima) return l(7, "Tiada penerima. Tinggalkan pada jiran jika ada, atau simpan semula parsel.");
    if (k.serahan.cod) return l(7, "Pelanggan membayar tunai. Pilih baki yang betul: wang diterima tolak harga COD.");
    return l(7, k.serahan.bukti ? "Tekan Serahkan parsel." : "Tekan Ambil bukti untuk mengambil gambar parsel.");
  }
  if (k.meja) {
    if (k.meja.dimuat > 0) return l(3, "Tekan Bertolak. Satu parsel sudah cukup untuk kali pertama.");
    if (k.meja.diimbas > 0) return l(3, "Tekan Muat pada parsel yang sudah diimbas.");
    return l(3, "Tekan Imbas pada satu parsel. Alamat dan beratnya tertulis di situ.");
  }
  if (k.gagal)
    return l(7, `Parsel ini tidak diterima. Bawa ke ${k.kenderaan}, kemudian ${tekan} untuk menyimpannya semula.`);
  if (k.phase === "delivering") {
    if (k.menunggang)
      return k.keParkir < NAMPAK_PETAK
        ? l(6, `Berhenti dalam petak putih, kemudian ${tekan} untuk turun. Parkir dalam petak menambah reputasi.`)
        : l(
            5,
            sentuh
              ? "Ikut papan hijau di atas dan garisan jingga pada peta. Tolak kayu bedik ke atas untuk jalan, ke bawah untuk brek."
              : "Ikut papan hijau di atas dan garisan jingga pada peta. W untuk jalan, S untuk brek, A dan D untuk belok.",
          );
    const sampai = k.kePintu < SAMPAI;
    if (k.tangan)
      return sampai
        ? l(7, `Bawa parsel ke bulatan kuning di hadapan pintu, kemudian ${tekan}.`)
        : l(4, `Bawa parsel ke ${k.kenderaan}, kemudian ${tekan} untuk meletakkannya dalam ${bekas}.`);
    if (sampai) return l(7, `Berdiri di sebelah ${k.kenderaan} dan ${tekan} untuk mengambil parsel.`);
    if (k.pulang)
      return k.pulang.dekat
        ? l(8, `Pergi ke meja isihan dan ${tekan} untuk memulangkan parsel sebelum 9 malam.`)
        : l(8, `Alamat sudah tutup. Naik ${k.kenderaan} dan pulang ke gudang sebelum 9 malam.`);
    return l(5, `Berdiri di sebelah ${k.kenderaan} dan ${tekan} untuk naik.`);
  }
  if (k.phase === "returning")
    return l(8, `Pulang ke gudang, pergi ke meja isihan dan ${tekan} untuk menutup manifest.`);
  if (!k.bergerak)
    return l(
      1,
      sentuh
        ? "Gerakkan kurier dengan kayu bedik di kiri. Seret bahagian lain skrin untuk melihat sekeliling."
        : "Gerakkan kurier dengan W, A, S dan D. Seret tetikus untuk melihat sekeliling.",
    );
  if (k.menunggang)
    return l(2, `Letak ${k.kenderaan} di petak putih di hadapan gudang, kemudian ${tekan} untuk turun.`);
  return l(2, `Masuk ke gudang, berdiri di bulatan hijau di hadapan meja isihan, kemudian ${tekan}.`);
}
