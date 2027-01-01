/** Petak warna bagi kereta yang dilukis dengan kod; dikongsi oleh penjana dan permainan. */
import type { P2 } from "./kereta-bentuk";

/** Warna, kekasaran, logam, dan topeng (kaca, lampu, cat) setiap bahan. */
export const PETAK: Record<string, [warna: string, kasar: number, logam: number, topeng?: "kaca" | "lampu" | "cat"]> = {
  cat: ["#ffffff", 0.5, 0, "cat"],
  kaca: ["#0a0d0e", 0.05, 0, "kaca"],
  celah: ["#050606", 0.9, 0],
  getah: ["#0b0c0d", 0.75, 0],
  plastik: ["#1c1e20", 0.62, 0],
  kilat: ["#08090a", 0.14, 0],
  krom: ["#d9dcde", 0.13, 1],
  kromGelap: ["#8b9094", 0.22, 1],
  rumahLampu: ["#15181b", 0.2, 0, "lampu"],
  kanta: ["#f2f5f7", 0.06, 0, "lampu"],
  pemantul: ["#c9ced2", 0.14, 1],
  jingga: ["#9a4208", 0.15, 0],
  merah: ["#9d0c12", 0.12, 0, "lampu"],
  merahGelap: ["#4a060a", 0.2, 0, "lampu"],
  putih: ["#dfe2e2", 0.15, 0],
  tayar: ["#151617", 0.92, 0],
  rim: ["#b4b9bd", 0.3, 0.9],
  rimGelap: ["#26282a", 0.55, 0.4],
  cakera: ["#85898c", 0.35, 0.9],
  angkup: ["#33363a", 0.5, 0.5],
  bawah: ["#0b0c0c", 0.95, 0],
  cermin: ["#a9bac4", 0.04, 1],
  katil: ["#1f669f", 0.42, 0],
  katilGelap: ["#174f80", 0.5, 0],
  besi: ["#1a1c1e", 0.7, 0.2],
  kayu: ["#6b5740", 0.88, 0],
};
export const NAMA_PETAK = Object.keys(PETAK);
/** Petak tekstur 16 x 16 sepadan dengan pembahagian UV semasa kereta jauh dicantum (`armada.ts`). */
export const PETAK_UV = 16;
/**
 * Setiap bahan ada empat petak: baris ganjil berpusing bersama pintu pemandu, dan empat baris kedua ialah penutup belakang.
 */
export const BARIS_BUT = 4;
export const uv = (m: string, pintu: boolean, but = false): P2 => {
  const i = NAMA_PETAK.indexOf(m);
  if (i < 0) throw new Error(`Bahan kereta tidak dikenali: ${m}`);
  return [
    ((i % PETAK_UV) + 0.5) / PETAK_UV,
    (Math.floor(i / PETAK_UV) * 2 + (pintu ? 1 : 0) + (but ? BARIS_BUT : 0) + 0.5) / PETAK_UV,
  ];
};
