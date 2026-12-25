/** Tempat yang boleh dikunjungi di luar kerja: bilik sewa, bengkel dan gerai. */
import type { Pesanan } from "@/delivery/makanan";
import { zoneById } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { menerima } from "@/world/waktu-kerja";
import { create } from "zustand";
import { WATAK, watakBertugas } from "./watak";

type Titik = { x: number; z: number };
export type JenisTempat = "rumah" | "bengkel" | "gerai" | "kiriman" | "din" | "penjual";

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
const SEMUA = [RUMAH, BENGKEL, ...GERAI];

/** Orang yang boleh ditegur. Mereka tidak ditanda pada peta kerana semuanya di gudang. */
const diOrang = (jenis: "din" | "penjual"): Tempat => {
  const { nama, x, z } = WATAK[jenis];
  return { jenis, nama, position: { x, z }, parking: { x, z }, jejari: 2.4 };
};
export const ORANG_GUDANG: readonly Tempat[] = [diOrang("din"), diOrang("penjual")];

const jarak = (a: Titik, b: Titik) => Math.hypot(a.x - b.x, a.z - b.z);

/** Dalam main bersama hanya gerai dibuka: malam tidak boleh dilangkau dan kenderaan milik pelayan. */
export function tempatTerbuka(online: boolean): readonly Tempat[] {
  if (online) return GERAI;
  const { kiriman } = useTempat.getState();
  if (!kiriman) return SEMUA;
  // Penghantar mungkin tinggal di bengkel atau di flat yang sama: kiriman didahulukan hanya apabila ia boleh diambil,
  // supaya bilik sewa dan bengkel kekal terbuka pada waktu lain.
  const boleh =
    useDeliveryStore.getState().session.phase === "idle" &&
    menerima(kiriman.zon ?? "", useGameStateStore.getState().worldMinutes);
  return boleh ? [kiriman, ...SEMUA] : [...SEMUA, kiriman];
}

export const kirimanDi = (zon: string, nama: string): Tempat => ({ ...diAlamat(zon, "kiriman", nama), zon });

export const tempatDi = (p: Titik, online: boolean): Tempat | undefined =>
  [...tempatTerbuka(online), ...(online || !watakBertugas() ? [] : ORANG_GUDANG)].find(
    (t) => jarak(p, t.position) <= t.jejari,
  );

export const geraiTerdekat = (p: Titik): Tempat =>
  GERAI.reduce((a, b) => (jarak(p, b.position) < jarak(p, a.position) ? b : a));

/** Kenderaan berada di hadapan bengkel, termasuk petak parkir di tepi jalan. */
export const kenderaanDiBengkel = (m: Titik) => jarak(m, BENGKEL.position) <= 16;

export const LABEL_TEMPAT: Record<JenisTempat, string> = {
  rumah: "MASUK RUMAH",
  bengkel: "BUKA BENGKEL",
  gerai: "SINGGAH GERAI",
  kiriman: "AMBIL KIRIMAN",
  din: "MINTA NASIHAT",
  penjual: "TENGOK KENDERAAN",
};

export const IKON_TEMPAT = {
  rumah: "rumah",
  bengkel: "sepana",
  gerai: "gerai",
  kiriman: "mesej",
  din: "gudang",
  penjual: "gudang",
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
