/**
 * Cerita pelanggan: selepas beberapa kunjungan, penghuni menghantar mesej, kemudian meminta kurier membawa sesuatu
 * kepada jirannya. Kisah mereka bersambung antara satu sama lain. Setiap penghuni mempunyai tiga bab.
 */
import type { Langganan } from "@/career/langganan";
import { PREMISES, namaPenerima } from "@/world/premises";

/** Kunjungan berjaya yang membuka setiap bab. */
export const BUKA_BAB = [3, 8, 16] as const;

/** Bilangan bab yang sudah selesai bagi setiap alamat. */
export type Cerita = Readonly<Record<string, number>>;

export interface Kiriman {
  barang: string;
  ke: string;
  /** Upah asas (RM), dengan peraturan masa yang sama seperti pesanan makanan. */
  upah: number;
  /** Kata-kata penerima apabila kiriman sampai. */
  terima: string;
}
export interface Bab {
  mesej: string;
  balas: string;
  kiriman?: Kiriman;
  hadiah?: number;
}

const BAB: Readonly<Record<string, readonly [Bab, Bab & { kiriman: Kiriman }, Bab & { hadiah: number }]>> = {
  "zone-delivery-1": [
    {
      mesej: "Awak yang selalu hantar stok ke kedai mak cik, kan? Barang semua sampai elok. Terima kasih, nak.",
      balas: "Sama-sama, Mak Minah",
    },
    {
      mesej: "Hafiz demam sejak semalam dan dia tinggal seorang. Boleh tolong bawakan bubur ini ke rumahnya?",
      balas: "Boleh, saya datang ambil",
      kiriman: {
        barang: "Bubur ayam",
        ke: "zone-delivery-4",
        upah: 12,
        terima: "Mak Minah memang tak pernah lupa orang. Terima kasih bawakan.",
      },
    },
    {
      mesej: "Hafiz dah sihat. Pagi tadi dia datang tolong mak cik angkat beras. Ini sikit untuk duit minum awak.",
      balas: "Terima kasih, Mak Minah",
      hadiah: 10,
    },
  ],
  "zone-delivery-2": [
    {
      mesej: "Kafe ini baru tiga bulan buka. Kalau parsel saya penuh cawan kertas, maknanya ada pelanggan. Doakan ya!",
      balas: "Semoga laris, Mei Ling",
    },
    {
      mesej: "Klinik tempah kek untuk jururawat yang bersara hari ini. Bawa perlahan ya, krimnya senang rosak.",
      balas: "Saya bawa dengan hati-hati",
      kiriman: {
        barang: "Kek persaraan",
        ke: "zone-delivery-5",
        upah: 14,
        terima: "Cantiknya! Dia mesti menangis nanti.",
      },
    },
    {
      mesej: "Klinik sekarang tempah kek setiap bulan. Semuanya bermula dengan hantaran awak. Ambil ini, saya ikhlas.",
      balas: "Terima kasih, Mei Ling",
      hadiah: 12,
    },
  ],
  "zone-delivery-3": [
    {
      mesej: "Selain pembekal, awak seorang saja yang selalu datang ke sini. Kalau pintu tutup, tekan loceng dua kali.",
      balas: "Baik, En. Kumar",
    },
    {
      mesej: "Kami ada lebihan cat putih. Pak Din kata dinding kedainya dah kusam. Boleh hantarkan setin?",
      balas: "Boleh, saya ambil sekarang",
      kiriman: {
        barang: "Setin cat putih",
        ke: "zone-delivery-8",
        upah: 15,
        terima: "Eh, dia ingat rupanya. Petang ini juga pak cik cat.",
      },
    },
    {
      mesej:
        "Saya singgah kedai Pak Din semalam. Dindingnya berseri, dan dia tak bagi saya bayar. Ini untuk awak pula.",
      balas: "Terima kasih, En. Kumar",
      hadiah: 12,
    },
  ],
  "zone-delivery-4": [
    {
      mesej: "Maaf kalau lambat buka pintu. Saya kerja malam dan tidur siang. Ketuk kuat sikit pun tak apa.",
      balas: "Tak apa, Hafiz",
    },
    {
      mesej: "Saya jumpa buku nota di perhentian bas. Nama di dalam: Siti, Flat Sri Mawar. Boleh tolong pulangkan?",
      balas: "Boleh, saya pulangkan",
      kiriman: {
        barang: "Buku nota Siti",
        ke: "zone-delivery-9",
        upah: 13,
        terima: "Nota peperiksaan saya! Dua hari saya cari.",
      },
    },
    {
      mesej: "Siti belanja saya kopi sebab buku nota itu. Rupanya dia belajar jururawat. Hari ini saya belanja awak.",
      balas: "Terima kasih, Hafiz",
      hadiah: 10,
    },
  ],
  "zone-delivery-5": [
    {
      mesej: "Terima kasih sampai awal tadi. Ada pesakit yang menunggu ubat dalam parsel itu sejak pagi.",
      balas: "Sama-sama, doktor",
    },
    {
      mesej: "Pak Din tertinggal ubat darah tingginya di kaunter dan telefonnya tak berjawab. Boleh bawakan kepadanya?",
      balas: "Saya bawakan sekarang",
      kiriman: {
        barang: "Ubat Pak Din",
        ke: "zone-delivery-8",
        upah: 13,
        terima: "Patutlah poket pak cik ringan. Nasib baik awak datang.",
      },
    },
    {
      mesej: "Tekanan darah Pak Din elok bulan ini. Dia kirim salam, dan ini daripada kami semua di klinik.",
      balas: "Terima kasih, doktor",
      hadiah: 15,
    },
  ],
  "zone-delivery-6": [
    {
      mesej:
        "Kopi ini saya bakar sendiri, resipi bapa saya. Nanti bila lapang, singgah minum. Jangan bawa parsel saja.",
      balas: "Nanti saya singgah, Ah Seng",
    },
    {
      mesej:
        "Raju baiki pengisar kopi saya tapi tak mahu ambil duit. Hantar kopi ini kepadanya. Jangan bagi dia tolak!",
      balas: "Saya pastikan dia terima",
      kiriman: {
        barang: "Sebungkus kopi",
        ke: "zone-delivery-7",
        upah: 12,
        terima: "Ah Seng ini memang degil. Tapi baunya sedap betul.",
      },
    },
    {
      mesej:
        "Pengisar elok, kopi pun laku. Bapa saya kata, orang yang bawa rezeki mesti dapat bahagian. Ini bahagian awak.",
      balas: "Terima kasih, Ah Seng",
      hadiah: 12,
    },
  ],
  "zone-delivery-7": [
    {
      mesej:
        "Dari simpang lagi saya dah kenal bunyi awak datang. Kalau brek mula berbunyi, terus datang, jangan tunggu.",
      balas: "Baik, bang Raju",
    },
    {
      mesej: "Kipas kafe Mei Ling dah siap saya baiki. Tolong hantarkan, dia dah berpeluh dua hari.",
      balas: "Saya datang ambil",
      kiriman: {
        barang: "Kipas meja",
        ke: "zone-delivery-2",
        upah: 12,
        terima: "Akhirnya! Semalam pelanggan saya minum kopi sambil berkipas.",
      },
    },
    {
      mesej: "Sejak kipas itu, Mei Ling suruh semua pelanggannya servis di sini. Ini bahagian awak.",
      balas: "Terima kasih, bang Raju",
      hadiah: 12,
    },
  ],
  "zone-delivery-8": [
    {
      mesej: "Dulu pak cik pun posmen, naik basikal tua. Masa itu bandar ini sunyi, semua orang kenal semua orang.",
      balas: "Seronok dengar cerita Pak Din",
    },
    {
      mesej: "Pak cik jumpa gambar lama kedai Mak Minah, masa arwah suaminya baru buka. Tolong hantar, pak cik segan.",
      balas: "Saya hantarkan, Pak Din",
      kiriman: {
        barang: "Gambar lama berbingkai",
        ke: "zone-delivery-1",
        upah: 13,
        terima: "Ya Allah, gambar ini mak cik sangka dah hilang.",
      },
    },
    {
      mesej: "Mak Minah gantung gambar itu di dinding kedainya. Pak cik tengok pun rasa muda balik. Ini untuk awak.",
      balas: "Terima kasih, Pak Din",
      hadiah: 15,
    },
  ],
  "zone-delivery-9": [
    {
      mesej: "Saya di tingkat empat dan lif selalu rosak. Kalau penat, rehat dulu dekat tangga. Saya faham.",
      balas: "Terima kasih faham, Siti",
    },
    {
      mesej: "Saya buat kuih untuk Ah Seng. Dia selalu bagi kopi percuma masa saya belajar sampai lewat malam.",
      balas: "Boleh, saya hantarkan",
      kiriman: {
        barang: "Kuih seri muka",
        ke: "zone-delivery-6",
        upah: 12,
        terima: "Budak ini. Sibuk belajar pun sempat masak.",
      },
    },
    {
      mesej: "Saya lulus! Minggu depan mula kerja di klinik Dr. Farah. Terima kasih hantar semua buku saya selama ini.",
      balas: "Tahniah, Siti!",
      hadiah: 10,
    },
  ],
};

export interface Mesej extends Bab {
  dari: string;
  nama: string;
}

/** Bab seterusnya bagi satu alamat, atau `null` jika belum dibuka atau sudah tamat. */
export function babSeterusnya(dari: string, langganan: Langganan = {}, cerita: Cerita = {}): Mesej | null {
  const ke = cerita[dari] ?? 0;
  const bab = Object.hasOwn(BAB, dari) ? BAB[dari][ke] : undefined;
  return bab && (langganan[dari] ?? 0) >= BUKA_BAB[ke] ? { ...bab, dari, nama: namaPenerima(dari) } : null;
}

export const mesejMenunggu = (langganan?: Langganan, cerita?: Cerita): Mesej[] =>
  Object.keys(PREMISES).flatMap((id) => babSeterusnya(id, langganan, cerita) ?? []);

export const kirimanDari = (dari: string): Kiriman | undefined =>
  Object.hasOwn(BAB, dari) ? BAB[dari][1].kiriman : undefined;

export function sahCerita(v: unknown): Record<string, number> {
  if (typeof v !== "object" || v === null) return {};
  return Object.fromEntries(
    Object.entries(v).filter(
      ([id, n]) => Object.hasOwn(BAB, id) && Number.isSafeInteger(n) && n > 0 && n <= BUKA_BAB.length,
    ),
  );
}
