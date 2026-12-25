import type { PremiseKind } from "@/world/premises";
import { Vector3 } from "three";
import { type LaluanPintu, arasPintu } from "../pintu-masuk";
import { surfaceLift } from "../surface-lift";

/** Masa babak serah terima (s). */
export const SERAH = {
  /** Kurier melambai memberi salam. */
  salam: 2.7,
  /** Penghuni mula keluar. */
  buka: 1.9,
  /** Penghuni memegang kotak sambil mengucapkan terima kasih. */
  simpan: 2.3,
  /** Kurier melambai selepas kotak bertukar tangan. */
  lambai: 1,
  /** Cukup untuk berjalan ke pintu yang paling jauh. */
  reaksi: 9,
};

export const serah = {
  /** Ditulis oleh kurier apabila serah terima bermula, dibaca oleh penghuni. */
  mula: 0,
  /** Ditulis oleh penghuni: kotak masih di tangan kurier sehingga penghuni sampai dan memegangnya. */
  menunggu: false,
  /** Aras mata penghuni dan masa ia ditulis (ms), supaya kurier memandangnya sepanjang serah terima. */
  mata: new Vector3(),
  masaMata: Number.NEGATIVE_INFINITY,
};

const KEDAI: LaluanPintu = { mulut: [0, -1], dalam: [0, -4.2], tepi: -1.2, naik: 0.15 };
/** Pintu sebenar setiap premis, diukur pada `bangunan/jenis.ts` dan `bangunan/industri.ts`. */
export const PINTU: Readonly<Record<PremiseKind, LaluanPintu>> = {
  kedai: KEDAI,
  // Kaunter kopitiam 3.9 m di belakang.
  kafe: { ...KEDAI, dalam: [0, -3.3] },
  klinik: {
    ...KEDAI,
    dalam: [0, -3.6],
    daun: { jenis: "luncur", x: 0, y: 0.15, z: -2.63, lebar: 1.3, tinggi: 2.1, warna: "#26343b" },
  },
  // Tiang di tengah kaki lima betul-betul di hadapan pintu lobi.
  flat: {
    mulut: [-0.6, -0.4],
    dalam: [-0.6, -3],
    tepi: -0.4,
    naik: 0.15,
    daun: { jenis: "ayun", x: -0.6, y: 0.15, z: -2.15, lebar: 1.14, tinggi: 2.24, warna: "#2b2f30" },
  },
  rumah: {
    mulut: [-0.42, -0.5],
    dalam: [0, -3.7],
    tepi: -0.42,
    naik: 0.12,
    daun: { jenis: "ayun", x: 0, y: 0.13, z: -2.9, lebar: 0.82, tinggi: 2.05, warna: "#5c2a26" },
  },
  // Bengkel dan pusat industri: petak kiri terbuka, tengahnya dinding atau pintu gulung yang tertutup.
  bengkel: { mulut: [-1.3, -0.1], dalam: [-1.9, -2.9], tepi: -0.5, naik: 0.12 },
  industri: { mulut: [-4.1, -0.1], dalam: [-4.1, -1.7], tepi: -0.5, naik: 0.12 },
};

/** Titik penghuni masuk dan keluar. */
export function pintu(jenis: PremiseKind, x: number, z: number) {
  const laluan = PINTU[jenis];
  const aras = (px: number, pz: number) => surfaceLift(px, pz) + arasPintu(pz, z, laluan);
  const d = { x: x + laluan.dalam[0], z: z + laluan.dalam[1] };
  return { ...d, y: aras(d.x, d.z), aras, laluan };
}
