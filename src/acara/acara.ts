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
    hadiah: { wang: 100, topi: "corak:salji", nama: "Corak topi Kepingan salji" },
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

export function kemajuanAcara(career: Pick<Career, "acara">, musim: Musim, kini = new Date()): KemajuanAcara {
  const id = idAcara(musim, kini);
  return career.acara?.id === id ? career.acara : { id, siap: [] };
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

const ID_SAH = /^(ramadan|raya|merdeka|tengkujuh|krismas)-20\d\d$/;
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
