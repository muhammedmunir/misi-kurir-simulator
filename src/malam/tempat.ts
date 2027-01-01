/** Tempat yang boleh dikunjungi di luar kerja: bilik sewa, bengkel, kedai gunting, butik dan gerai. */
import { type Acara, DATARAN, acaraKini, kemajuanAcara, labelAcara } from "@/acara/acara";
import type { Pesanan } from "@/delivery/makanan";
import { zoneById } from "@/lib/delivery-system";
import { useOnlineWorld } from "@/lib/online-world";
import { pasarBuka } from "@/minggu/minggu";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { type JenisKedaiRupa, KEDAI_RUPA } from "@/world/kedai-rupa";
import { JEJARI_SUDUT, SUDUT_FOTO } from "@/world/sudut-foto";
import { menerima } from "@/world/waktu-kerja";
import { create } from "zustand";
import { WATAK, watakBertugas } from "./watak";

type Titik = { x: number; z: number };
export type JenisTempat =
  | "rumah"
  | "bengkel"
  | JenisKedaiRupa
  | "gerai"
  | "foto"
  | "kiriman"
  | "acara"
  | "din"
  | "penjual"
  /** Panel bantuan bagi kenderaan yang mati, dan stesen yang dituju untuknya. */
  | "bantuan"
  | "stesen";

export interface Tempat {
  jenis: JenisTempat;
  nama: string;
  /** Tempat berdiri untuk membuka panel. */
  position: Titik;
  parking: Titik;
  jejari: number;
  /** Alamat penghantar, bagi kiriman pelanggan. */
  zon?: string;
}

function diAlamat(id: string, jenis: JenisTempat, nama?: string): Tempat {
  const zon = zoneById(id);
  if (!zon) throw new Error(`${id} tiada dalam peta`);
  return { jenis, nama: nama ?? zon.name, position: zon.position, parking: zon.parking ?? zon.position, jejari: 3.2 };
}
/** Kaunter gerai menghadap +z, ke arah jalan. */
const gerai = (nama: string, x: number, z: number): Tempat => ({
  jenis: "gerai",
  nama,
  position: { x, z: z + 4.4 },
  parking: { x, z: z + 12 },
  jejari: 4,
});

export const RUMAH = diAlamat("zone-delivery-9", "rumah", "Bilik sewa anda");
export const BENGKEL = diAlamat("zone-delivery-7", "bengkel");
export const GERAI: readonly Tempat[] = [gerai("Gerai Pak Mat", -140, 20), gerai("Warung Tepi Jalan", 60, -140)];
const kedaiRupa = (jenis: JenisKedaiRupa): Tempat => {
  const { nama, position } = KEDAI_RUPA[jenis];
  return { jenis, nama, position, parking: { x: position.x, z: 4 }, jejari: 2.4 };
};
export const GUNTING = kedaiRupa("gunting");
export const BUTIK = kedaiRupa("butik");
/** Sudut bergambar; berhenti di jalan di hadapannya, kemudian berjalan ke tapak kaki kuning. */
export const SUDUT: readonly Tempat[] = SUDUT_FOTO.map(({ nama, berdiri }) => ({
  jenis: "foto",
  nama,
  position: berdiri,
  parking: { x: berdiri.x, z: Math.ceil(berdiri.z / 40) * 40 - 4 },
  jejari: JEJARI_SUDUT,
}));
const SEMUA = [RUMAH, BENGKEL, GUNTING, BUTIK, ...GERAI, ...SUDUT];
/** Gerai Pasar Malam di Dataran; dibuka pada hujung minggunya sahaja. */
export const PASAR: Tempat = {
  jenis: "gerai",
  nama: "Pasar Malam",
  position: { x: DATARAN.x, z: DATARAN.z + 3.4 },
  parking: { x: DATARAN.x, z: 36 },
  jejari: 2.6,
};
export const geraiBuka = (): readonly Tempat[] => (pasarBuka() ? [...GERAI, PASAR] : GERAI);

/** Rujukan yang sama bagi musim yang sama, kerana papan arah membandingkan tempat mengikut rujukan. */
let ingatDataran: { acara: Acara; tempat: Tempat } | undefined;
export function dataran(): Tempat | null {
  const acara = acaraKini();
  if (!acara) return null;
  if (ingatDataran?.acara !== acara)
    ingatDataran = {
      acara,
      tempat: {
        jenis: "acara",
        nama: acara.tempat,
        position: { x: DATARAN.x, z: DATARAN.z + 3.4 },
        parking: { x: DATARAN.x, z: 36 },
        jejari: 2.6,
      },
    };
  return ingatDataran.tempat;
}
const semuaSolo = (): readonly Tempat[] => {
  const acara = dataran();
  if (acara) return [...SEMUA, acara];
  return pasarBuka() ? [...SEMUA, PASAR] : SEMUA;
};

/** Orang yang boleh ditegur. Mereka tidak ditanda pada peta kerana semuanya di gudang. */
const diOrang = (jenis: "din" | "penjual"): Tempat => {
  const { nama, x, z } = WATAK[jenis];
  return { jenis, nama, position: { x, z }, parking: { x, z }, jejari: 2.4 };
};
export const ORANG_GUDANG: readonly Tempat[] = [diOrang("din"), diOrang("penjual")];

const jarak = (a: Titik, b: Titik) => Math.hypot(a.x - b.x, a.z - b.z);

const DALAM_TALIAN: readonly Tempat[] = [...GERAI, ...SUDUT];
const DENGAN_BENGKEL: readonly Tempat[] = [BENGKEL, ...DALAM_TALIAN];
/** Dalam main bersama malam tidak boleh dilangkau, dan bengkel dibuka jika pelayan menyimpan keadaan kenderaan. */
export function tempatTerbuka(online: boolean): readonly Tempat[] {
  if (online) return useOnlineWorld.getState().haus ? DENGAN_BENGKEL : DALAM_TALIAN;
  const { kiriman } = useTempat.getState();
  const semua = semuaSolo();
  if (!kiriman) return semua;
  // Penghantar mungkin tinggal di bengkel atau di flat yang sama: kiriman didahulukan hanya apabila ia boleh diambil,
  // supaya bilik sewa dan bengkel kekal terbuka pada waktu lain.
  const boleh =
    useDeliveryStore.getState().session.phase === "idle" &&
    menerima(kiriman.zon ?? "", useGameStateStore.getState().worldMinutes);
  return boleh ? [kiriman, ...semua] : [...semua, kiriman];
}

export const kirimanDi = (zon: string, nama: string): Tempat => ({ ...diAlamat(zon, "kiriman", nama), zon });

export const tempatDi = (p: Titik, online: boolean): Tempat | undefined =>
  [...tempatTerbuka(online), ...(online || !watakBertugas() ? [] : ORANG_GUDANG)].find(
    (t) => jarak(p, t.position) <= t.jejari,
  );

export const geraiTerdekat = (p: Titik): Tempat =>
  geraiBuka().reduce((a, b) => (jarak(p, b.position) < jarak(p, a.position) ? b : a));

/** Kenderaan berada di hadapan bengkel, termasuk petak parkir di tepi jalan. */
export const kenderaanDiBengkel = (m: Titik) => jarak(m, BENGKEL.position) <= 16;

export const LABEL_TEMPAT: Record<JenisTempat, string> = {
  rumah: "MASUK RUMAH",
  bengkel: "BUKA BENGKEL",
  gunting: "MASUK KEDAI GUNTING",
  butik: "MASUK BUTIK",
  gerai: "SINGGAH GERAI",
  foto: "AMBIL GAMBAR",
  kiriman: "AMBIL KIRIMAN",
  acara: "KE DATARAN",
  din: "MINTA NASIHAT",
  penjual: "TENGOK KENDERAAN",
  bantuan: "MINTA BANTUAN",
  stesen: "ISI MINYAK / CAS",
};

export function labelTempat(jenis: JenisTempat): string {
  const acara = jenis === "acara" && acaraKini();
  if (!acara) return LABEL_TEMPAT[jenis];
  return labelAcara(acara, kemajuanAcara(useGameStateStore.getState().career, acara.musim));
}

export const IKON_TEMPAT = {
  rumah: "rumah",
  bengkel: "sepana",
  gunting: "gunting",
  butik: "baju",
  gerai: "gerai",
  foto: "kamera",
  kiriman: "mesej",
  acara: "hadiah",
  din: "gudang",
  penjual: "gudang",
  bantuan: "sepana",
  stesen: "minyak",
} as const;

interface KeadaanTempat {
  buka: Tempat | null;
  /** Pemain meminta papan arah menunjukkan jalan ke tempat itu. */
  tuju: Tempat | null;
  kiriman: Tempat | null;
  /** Pesanan makanan yang diterima dalam telefon dan belum diambil di gerainya. */
  pesanan: { gerai: Tempat; pesanan: Pesanan } | null;
}

export const useTempat = create<KeadaanTempat>(() => ({ buka: null, tuju: null, kiriman: null, pesanan: null }));
