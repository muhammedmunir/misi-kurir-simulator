import type { PremiseKind } from "@/world/premises";
import { Vector3 } from "three";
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
  reaksi: 6.4,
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

/** Titik penghuni keluar: pintu kedai dan flat, pagar rumah, atau pintu gulung bengkel. */
export function pintu(id: string, jenis: PremiseKind, x: number, z: number) {
  const beranda = jenis === "kedai" || jenis === "kafe" || jenis === "klinik" || jenis === "flat";
  const zPintu = z - (jenis === "rumah" ? 0.4 : beranda ? 2.5 : 1.9);
  // `z` penerima 1.5 m di hadapan titik zon; lantai beranda bermula 1.2 m di belakangnya.
  const tepi = z - 1.2;
  const aras = (px: number, pz: number) =>
    surfaceLift(px, pz) + (beranda ? 0.15 * Math.min(1, Math.max(0, (tepi - pz) / 0.12)) : 0);
  return { id, x, z: zPintu, y: aras(x, zPintu), aras };
}
