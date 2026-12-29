import { ALAMAT_TUTUP, BUKA, TANGGUH } from "@/world/waktu-kerja";
import * as THREE from "three";
import type { JenisTempat, TempatOrang, Waktu } from "./bangunan/pembina";

export interface Tempat {
  jenis: JenisTempat;
  x: number;
  y: number;
  z: number;
  /** Arah hadap (rad), 0 = +z. */
  arah: number;
  waktu?: Waktu;
}

/** Minit buka dan mula tutup. Kedai alamat tutup selepas serahan terakhir diterima; kopitiam jiran hingga 22:30. */
export const WAKTU_KEDAI: Readonly<Record<Waktu, readonly [number, number]>> = {
  biasa: [BUKA, ALAMAT_TUTUP + TANGGUH],
  lewat: [BUKA - 60, 22 * 60 + 30],
};

/** Kerusi, kaunter dan kedudukan penjaga di seluruh bandar; diisi semasa bangunan disusun. */
export const tempatOrang: Tempat[] = [];

const m = new THREE.Matrix4();
export function letakTempat({ jenis, matriks, waktu }: TempatOrang, bangunan: THREE.Matrix4): Tempat {
  const e = m.multiplyMatrices(bangunan, matriks).elements;
  return { jenis, x: e[12], y: e[13], z: e[14], arah: Math.atan2(e[8], e[10]), ...(waktu && { waktu }) };
}

const cincang = (n: number) => {
  const h = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return h - Math.floor(h);
};

/** Bahagian kerusi yang diduduki: ramai waktu makan, kosong selepas kedai tutup. */
export function kesibukan(minit: number): number {
  const jam = minit / 60;
  if (jam < 7 || jam >= 22.5) return 0;
  const puncak = (pusat: number, lebar: number) => Math.exp(-(((jam - pusat) / lebar) ** 2));
  return 0.3 + 0.35 * Math.max(puncak(8.5, 1.2), puncak(13, 1.3), puncak(20, 1.6));
}

/** Tempat yang berpenghuni pada waktu ini. Pelanggan bertukar setiap dua jam permainan; penjaga kekal. */
export function berpenghuni(tempat: readonly Tempat[], minit: number, hujan: boolean): number[] {
  const sibuk = kesibukan(minit);
  if (sibuk === 0) return [];
  const giliran = Math.floor(minit / 120);
  return tempat.flatMap((t, i) => {
    if (t.waktu && (minit < WAKTU_KEDAI[t.waktu][0] || minit >= WAKTU_KEDAI[t.waktu][1] - 3)) return [];
    if (t.jenis === "penjaga" || t.jenis === "pekedai") return [i];
    if (hujan && t.jenis === "duduk-luar") return [];
    return cincang(i + giliran * 1009) < sibuk ? [i] : [];
  });
}
