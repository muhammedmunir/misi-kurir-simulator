/**
 * Acara bermusim yang boleh dimainkan (Pelan 021, perkara 9): barang diambil di Dataran, dihantar ke sembilan alamat,
 * dan setiap serahan menyalakan satu bahagian Dataran. Selepas semuanya sampai, kurier menutup acara itu di Dataran.
 */
import type { Career } from "@/career/missions";
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import type { DeliveryZone } from "@/types/delivery";
import { type Musim, NAMA_MUSIM, musimKini } from "@/world/musim";
import { PREMISES } from "@/world/premises";

type Titik = { x: number; z: number };

/** Tanah lapang di belakang kedai sebelah gudang, menghadap jalan utara. */
export const DATARAN = { x: -20, z: 29.2, jejari: 4.2 } as const;
/** Barang yang diangkat sekali jalan: cukup untuk basikal, dan setiap perjalanan pendek. */
export const SEKALI_JALAN = 3;

export interface Acara {
  musim: Musim;
  tajuk: string;
  /** Nama tempat di Dataran, bagi peta dan papan arah. */
  tempat: string;
  /** Label butang tindakan di Dataran. */
  label: string;
  barang: string;
  ajakan: string;
  /** Kemajuan: "4 daripada 9 …". */
  kira: string;
  butang: string;
  /** Upah asas bagi setiap barang (RM). */
  upah: number;
  tutup: { ayat: string; butang: string; siap: string; lihat: string };
  hadiah: { wang: number; topi: string; nama: string };
  /** Aras yang dipandang kamera di Dataran (m), mengikut tinggi binaannya. */
  pandang: number;
  /** Kata-kata setiap penerima. */
  terima: Readonly<Record<string, string>>;
}

export const ACARA: Readonly<Partial<Record<Musim, Acara>>> = {
  krismas: {
    musim: "krismas",
    tajuk: "Hadiah Krismas",
    tempat: "Pokok Krismas",
    label: "AMBIL HADIAH",
    barang: "hadiah",
    ajakan:
      "Sembilan hadiah menunggu di bawah pokok Krismas di Dataran. Setiap hadiah yang sampai menyalakan lampunya.",
    kira: "lampu menyala",
    butang: "Ambil hadiah",
    upah: 10,
    tutup: {
      ayat: "Semua hadiah sudah sampai. Tinggal bintang di puncaknya.",
      butang: "Nyalakan bintang",
      lihat: "LIHAT POKOK",
      siap: "Pokok Krismas bandar menyala sepenuhnya. Terima kasih, kurier!",
    },
    hadiah: { wang: 100, topi: "corak:salji", nama: "corak topi Kepingan salji" },
    pandang: 4.9,
    terima: {
      "zone-delivery-1": "Hadiah untuk mak cik? Dah lama tak ada orang bagi. Terima kasih, nak.",
      "zone-delivery-2": "Comelnya bungkusan ini! Saya letak di kaunter kafe.",
      "zone-delivery-3": "Yang ini kami buka sama-sama masa rehat. Selamat Krismas!",
      "zone-delivery-4": "Saya baru bangun, terus dapat hadiah. Seronoknya!",
      "zone-delivery-5": "Bagus, biar pesakit pun senyum bila nampak.",
      "zone-delivery-6": "Terima kasih! Malam ini saya bancuh kopi untuk semua orang di Dataran.",
      "zone-delivery-7": "Bunyinya macam sepana baharu. Betul tak, boss?",
      "zone-delivery-8": "Pak cik simpan dulu, nanti buka dengan cucu.",
      "zone-delivery-9": "Lampu pokok itu nampak dari tingkap saya. Cantik!",
    },
  },
  tengkujuh: {
    musim: "tengkujuh",
    tajuk: "Bantuan Banjir",
    tempat: "Pohon Payung",
    label: "AMBIL KIT",
    barang: "kit bantuan",
    ajakan:
      "Hujan lebat setiap petang. Hantar sembilan kit bantuan dari Dataran. Setiap kit yang sampai membuka satu payung.",
    kira: "payung terbuka",
    butang: "Ambil kit",
    upah: 10,
    tutup: {
      ayat: "Semua kit sudah sampai. Tinggal payung besar di puncaknya.",
      butang: "Kembangkan payung besar",
      lihat: "LIHAT PAYUNG",
      siap: "Semua orang sudah bersedia menghadapi hujan. Terima kasih, kurier!",
    },
    hadiah: { wang: 100, topi: "corak:hujan", nama: "corak topi Titisan hujan" },
    pandang: 3.9,
    terima: {
      "zone-delivery-1": "Lampu suluh pun ada? Bagus, stok kedai mak cik dah habis.",
      "zone-delivery-2": "Terima kasih! Saya simpan di rak atas, jauh dari air.",
      "zone-delivery-3": "Kami letak di bilik rehat. Senang semua orang ambil kalau air naik.",
      "zone-delivery-4": "Tahun lepas air sampai ke tangga. Tahun ini kami dah sedia.",
      "zone-delivery-5": "Ubat dan air bersih. Ini yang klinik paling perlukan.",
      "zone-delivery-6": "Kalau ada yang berteduh di sini, saya bagi kopi panas.",
      "zone-delivery-7": "Nanti saya letak sekali dengan tali dan jek. Boleh tolong orang tersangkut.",
      "zone-delivery-8": "Hujan macam ini pun sampai juga. Pak cik salute!",
      "zone-delivery-9": "Saya di tingkat atas, jadi saya simpan untuk jiran di bawah juga.",
    },
  },
  ramadan: {
    musim: "ramadan",
    tajuk: "Bubur Lambuk",
    tempat: "Wakaf Ramadan",
    label: "AMBIL BUBUR",
    barang: "bubur lambuk",
    ajakan:
      "Bubur lambuk sudah masak di Dataran. Hantar kepada sembilan orang. Setiap bekas yang sampai menyalakan satu fanus.",
    kira: "fanus menyala",
    butang: "Ambil bubur",
    upah: 10,
    tutup: {
      ayat: "Semua orang sudah dapat bubur. Tinggal bulan di puncak wakaf.",
      butang: "Nyalakan bulan",
      lihat: "LIHAT WAKAF",
      siap: "Wakaf Ramadan bercahaya sepenuhnya. Terima kasih, kurier!",
    },
    hadiah: { wang: 100, topi: "corak:bulan", nama: "corak topi Bulan sabit" },
    pandang: 3.4,
    terima: {
      "zone-delivery-1": "Wanginya! Mak cik simpan untuk berbuka nanti.",
      "zone-delivery-2": "Saya tak puasa, tapi bubur lambuk memang saya tunggu setiap tahun.",
      "zone-delivery-3": "Syif petang ramai yang berpuasa. Mereka mesti suka.",
      "zone-delivery-4": "Ayah kata bubur lambuk Dataran paling sedap. Terima kasih!",
      "zone-delivery-5": "Untuk jururawat yang berbuka di klinik malam ini. Terima kasih.",
      "zone-delivery-6": "Saya letak di meja depan. Siapa lalu waktu berbuka boleh ambil.",
      "zone-delivery-7": "Pembantu bengkel saya puasa hari ini. Ini rezeki dia.",
      "zone-delivery-8": "Alhamdulillah. Pak cik tak sempat masak hari ini.",
      "zone-delivery-9": "Saya kongsi dengan jiran sebelah. Dia baru balik kerja.",
    },
  },
  raya: {
    musim: "raya",
    tajuk: "Kuih Raya",
    tempat: "Gerbang Panjut",
    label: "AMBIL KUIH",
    barang: "balang kuih",
    ajakan:
      "Sembilan balang kuih raya menunggu di Dataran. Setiap balang yang sampai menyalakan sederet pelita di gerbang.",
    kira: "deret pelita menyala",
    butang: "Ambil kuih",
    upah: 10,
    tutup: {
      ayat: "Semua kuih sudah sampai. Tinggal bulan di puncak gerbang.",
      butang: "Nyalakan bulan",
      lihat: "LIHAT GERBANG",
      siap: "Gerbang panjut menyala sepenuhnya. Selamat Hari Raya, kurier!",
    },
    hadiah: { wang: 100, topi: "corak:ketupat", nama: "corak topi Anyaman ketupat" },
    pandang: 3.6,
    terima: {
      "zone-delivery-1": "Selamat Hari Raya! Marilah masuk, rendang masih panas.",
      "zone-delivery-2": "Kuih tart! Ini yang paling cepat habis di kafe.",
      "zone-delivery-3": "Satu kilang boleh rasa. Selamat Hari Raya!",
      "zone-delivery-4": "Mak kata simpan untuk tetamu. Saya kata rasa satu dulu.",
      "zone-delivery-5": "Selamat Hari Raya. Jangan makan manis banyak sangat, ya.",
      "zone-delivery-6": "Kuih raya dengan kopi. Memang jodoh.",
      "zone-delivery-7": "Selamat Hari Raya, boss! Tangan saya berminyak, tolong letak di meja.",
      "zone-delivery-8": "Maaf zahir dan batin, nak. Jemput datang beraya di rumah pak cik.",
      "zone-delivery-9": "Selamat Hari Raya! Anak-anak saya dah tunggu di pintu.",
    },
  },
  merdeka: {
    musim: "merdeka",
    tajuk: "Kibar Bendera",
    tempat: "Dataran Merdeka",
    label: "AMBIL BENDERA",
    barang: "bendera",
    ajakan:
      "Sembilan Jalur Gemilang menunggu di Dataran. Setiap bendera yang sampai menaikkan satu bendera di sekeliling tiang.",
    kira: "bendera berkibar",
    butang: "Ambil bendera",
    upah: 10,
    tutup: {
      ayat: "Semua bendera sudah sampai. Tinggal Jalur Gemilang yang paling besar.",
      butang: "Naikkan Jalur Gemilang",
      lihat: "LIHAT BENDERA",
      siap: "Jalur Gemilang berkibar di tengah bandar. Merdeka!",
    },
    hadiah: { wang: 100, topi: "corak:gemilang", nama: "corak topi Jalur Merdeka" },
    pandang: 4.7,
    terima: {
      "zone-delivery-1": "Yang lama dah pudar. Mak cik pasang yang baharu hari ini juga.",
      "zone-delivery-2": "Saya gantung di atas pintu kafe. Mesti cantik!",
      "zone-delivery-3": "Kami naikkan di depan kilang masa perhimpunan pagi.",
      "zone-delivery-4": "Ayah nak pasang di pagar. Saya nak pasang di basikal!",
      "zone-delivery-5": "Klinik pun nak meriah sama. Terima kasih.",
      "zone-delivery-6": "Dulu ayah saya kibar bendera di kedai ini juga.",
      "zone-delivery-7": "Saya ikat di motor. Merdeka, boss!",
      "zone-delivery-8": "Pak cik masih ingat cerita arwah ayah tentang malam 31 Ogos.",
      "zone-delivery-9": "Seluruh flat dah pasang. Rumah saya yang terakhir!",
    },
  },
  cina: {
    musim: "cina",
    tajuk: "Limau Mandarin",
    tempat: "Gerbang Tanglung",
    label: "AMBIL LIMAU",
    barang: "kotak limau",
    ajakan:
      "Sembilan kotak limau mandarin menunggu di Dataran. Setiap kotak yang sampai menyalakan satu tanglung di gerbang.",
    kira: "tanglung menyala",
    butang: "Ambil limau",
    upah: 10,
    tutup: {
      ayat: "Semua limau sudah sampai. Tinggal tanglung emas di tengah gerbang.",
      butang: "Nyalakan tanglung emas",
      lihat: "LIHAT GERBANG",
      siap: "Gerbang tanglung menyala sepenuhnya. Selamat Tahun Baru Cina, kurier!",
    },
    hadiah: { wang: 100, topi: "corak:plum", nama: "corak topi Bunga plum" },
    pandang: 3.3,
    terima: {
      "zone-delivery-1": "Limau! Mak cik beri sebiji untuk setiap pelanggan hari ini.",
      "zone-delivery-2": "Cantik warnanya. Saya susun di kaunter supaya nampak dari luar.",
      "zone-delivery-3": "Untuk rakan-rakan kilang yang balik kampung esok. Terima kasih!",
      "zone-delivery-4": "Kawan sekolah saya ajak datang rumah terbuka. Ini nak bawa ke sana!",
      "zone-delivery-5": "Vitamin C untuk seluruh klinik. Selamat Tahun Baru Cina!",
      "zone-delivery-6": "Gong Xi Fa Cai! Duduk dulu, malam ini saya sekeluarga makan besar.",
      "zone-delivery-7": "Selamat Tahun Baru Cina, boss! Saya letak atas meja depan.",
      "zone-delivery-8": "Jiran pak cik di pasar memang tunggu limau ini. Terima kasih, nak.",
      "zone-delivery-9": "Satu flat dah pasang tanglung. Koridor pun jadi terang!",
    },
  },
  gawai: {
    musim: "gawai",
    tajuk: "Beras Baharu",
    tempat: "Pondok Tuaian",
    label: "AMBIL BERAS",
    barang: "guni beras",
    ajakan:
      "Padi sudah dituai. Hantar sembilan guni beras baharu dari Dataran. Setiap guni yang sampai menyalakan satu pelita pondok.",
    kira: "pelita menyala",
    butang: "Ambil beras",
    upah: 10,
    tutup: {
      ayat: "Semua beras sudah sampai. Tinggal gong di tengah pondok.",
      butang: "Palu gong",
      lihat: "LIHAT PONDOK",
      siap: "Gong sudah berbunyi dan pondok terang sepenuhnya. Selamat Kaamatan dan Gawai, kurier!",
    },
    hadiah: { wang: 100, topi: "corak:manik", nama: "corak topi Anyaman manik" },
    pandang: 3.2,
    terima: {
      "zone-delivery-1": "Beras baharu memang wangi. Mak cik masak malam ini juga.",
      "zone-delivery-2": "Saya nak buat menu nasi istimewa untuk seminggu ini.",
      "zone-delivery-3": "Pekerja kami ramai dari Sarawak. Mereka mesti gembira.",
      "zone-delivery-4": "Cikgu cerita tentang Kaamatan semalam. Sekarang saya dapat rasa berasnya!",
      "zone-delivery-5": "Jururawat kami dari Sabah. Dia tunggu ini sejak pagi.",
      "zone-delivery-6": "Nasi panas dengan telur goreng. Ringkas, tapi beras begini yang buat sedap.",
      "zone-delivery-7": "Terima kasih, boss! Petang ini kami masak di bengkel.",
      "zone-delivery-8": "Pak cik dulu pun menanam padi. Tahu penatnya. Terima kasih, nak.",
      "zone-delivery-9": "Jiran saya orang Iban. Kami masak sama-sama malam ini.",
    },
  },
  deepavali: {
    musim: "deepavali",
    tajuk: "Muruku Deepavali",
    tempat: "Pelita Deepavali",
    label: "AMBIL MURUKU",
    barang: "tin muruku",
    ajakan:
      "Sembilan tin muruku menunggu di Dataran. Setiap tin yang sampai menyalakan sumbu pelita gangsa di tengah kolam.",
    kira: "sumbu menyala",
    butang: "Ambil muruku",
    upah: 10,
    tutup: {
      ayat: "Semua muruku sudah sampai. Tinggal api di puncak pelita.",
      butang: "Nyalakan api puncak",
      lihat: "LIHAT PELITA",
      siap: "Pelita Deepavali menyala sepenuhnya. Selamat Hari Deepavali, kurier!",
    },
    hadiah: { wang: 100, topi: "corak:kolam", nama: "corak topi Corak kolam" },
    pandang: 3.0,
    terima: {
      "zone-delivery-1": "Muruku ini kalau dibuka, tak sempat sampai petang. Terima kasih, nak.",
      "zone-delivery-2": "Rangup! Sesuai sangat dengan teh tarik di kafe.",
      "zone-delivery-3": "Kami buka masa rehat. Selamat Hari Deepavali untuk semua!",
      "zone-delivery-4": "Saya tolong kawan buat kolam semalam. Tangan masih ada warna!",
      "zone-delivery-5": "Doktor kami cuti esok untuk Deepavali. Saya simpan satu bekas untuk dia.",
      "zone-delivery-6": "Pelanggan tetap saya selalu bawa muruku. Tahun ini saya pula yang belanja.",
      "zone-delivery-7": "Selamat Hari Deepavali, boss! Emak saya kata muruku ini mesti cukup rangup.",
      "zone-delivery-8": "Dulu pak cik beratur beli muruku di pekan. Sekarang sampai ke pintu.",
      "zone-delivery-9": "Dari tingkap saya nampak pelita itu. Cantik sungguh malam ini.",
    },
  },
};

export const acaraMusim = (musim: Musim | null | undefined): Acara | null => (musim && ACARA[musim]) || null;
export const acaraKini = (): Acara | null => acaraMusim(musimKini());

export interface KemajuanAcara {
  id: string;
  siap: readonly string[];
  tamat?: boolean;
}

/** Musim hujung tahun bersambung ke Januari, jadi Januari masih milik tahun sebelumnya. */
export function idAcara(musim: Musim, kini: Date): string {
  const lepas = (musim === "krismas" || musim === "tengkujuh") && kini.getMonth() === 0;
  return `${musim}-${kini.getFullYear() - (lepas ? 1 : 0)}`;
}

export function kemajuanAcara(
  career: Pick<Career, "acara" | "kenangan">,
  musim: Musim,
  kini = new Date(),
): KemajuanAcara {
  const id = idAcara(musim, kini);
  if (career.acara?.id === id) return career.acara;
  // Krismas berada di tengah musim tengkujuh: acara yang sudah ditutup sebelum itu tidak dibuka semula.
  return career.kenangan?.includes(id) ? { id, siap: ALAMAT_ACARA.map((z) => z.id), tamat: true } : { id, siap: [] };
}

export const ALAMAT_ACARA = DELIVERY_ZONES.filter((z) => Object.hasOwn(PREMISES, z.id));
export const JUMLAH_ACARA = ALAMAT_ACARA.length;

const jarak = (a: Titik, b: Titik) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);

/** Alamat bagi perjalanan seterusnya: yang terdekat dengan Dataran, kemudian yang terdekat dengan alamat sebelumnya. */
export function alamatSeterusnya(siap: readonly string[]): DeliveryZone[] {
  const baki = ALAMAT_ACARA.filter((z) => !siap.includes(z.id));
  const pilih: DeliveryZone[] = [];
  let dari: Titik = DATARAN;
  while (pilih.length < SEKALI_JALAN && baki.length) {
    baki.sort((a, b) => jarak(dari, a.position) - jarak(dari, b.position));
    const [z] = baki.splice(0, 1);
    pilih.push(z);
    dari = z.position;
  }
  return pilih;
}

/** Satu barang sampai; `null` jika alamat itu sudah dikira. */
export function catatSampai(k: KemajuanAcara, zoneId: string): KemajuanAcara | null {
  if (k.tamat || k.siap.includes(zoneId) || !Object.hasOwn(PREMISES, zoneId)) return null;
  return { ...k, siap: [...k.siap, zoneId] };
}

/** Butang di Dataran mengikut keadaan acara: ambil, tutup, atau sekadar melihat. */
export function labelAcara(acara: Acara, k: KemajuanAcara): string {
  if (k.tamat) return acara.tutup.lihat;
  return k.siap.length < JUMLAH_ACARA ? acara.label : acara.tutup.butang.toUpperCase();
}

const ID_SAH = new RegExp(`^(${Object.keys(NAMA_MUSIM).join("|")})-20\\d\\d$`);
export function sahAcara(v: unknown): KemajuanAcara | undefined {
  if (typeof v !== "object" || v === null) return undefined;
  const { id, siap, tamat } = v as Record<string, unknown>;
  if (typeof id !== "string" || !ID_SAH.test(id) || !Array.isArray(siap)) return undefined;
  const sah = [...new Set(siap.filter((z): z is string => typeof z === "string" && Object.hasOwn(PREMISES, z)))];
  return { id, siap: sah, ...(tamat === true && sah.length === JUMLAH_ACARA && { tamat: true }) };
}

/** Kenangan setiap acara yang ditamatkan, contohnya `krismas-2026`. */
export const sahKenangan = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((k): k is string => typeof k === "string" && ID_SAH.test(k)))] : [];
export function namaKenangan(id: string): string {
  const [musim, tahun] = id.split("-");
  return `${NAMA_MUSIM[musim as Musim]} ${tahun}`;
}
