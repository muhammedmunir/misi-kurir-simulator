/**
 * Abang Din, ketua gudang: berjalan di hadapan kurier baharu, menunggu apabila ditinggalkan, melambai dan menunjuk.
 * Dia bergerak pada satu garis tetap dari meja isihan ke petak basikal, jadi dia tidak pernah menembusi dinding.
 */
import type { Titik } from "@/navigation/laluan";
import { Vector3 } from "three";
import type { Langkah } from "./langkah";

/** Meja isihan, tengah gudang, celah tiang pintu, pelataran, sebelah petak basikal. */
const GARIS: readonly Titik[] = [
  { x: 17.7, z: 21.3 },
  { x: 18.5, z: 17 },
  { x: 18.5, z: 14.3 },
  { x: 18.5, z: 12.2 },
  { x: 20, z: 10.4 },
  { x: 20, z: 8.2 },
];
const PANJANG = [0];
for (let i = 1; i < GARIS.length; i++)
  PANJANG.push(PANJANG[i - 1] + Math.hypot(GARIS[i].x - GARIS[i - 1].x, GARIS[i].z - GARIS[i - 1].z));
export const DI = { meja: 0, pintu: PANJANG[2], kenderaan: PANJANG[5] } as const;

export const LAJU = 1.9;
/** Kurier yang tertinggal lebih jauh daripada ini ditunggu. */
const TUNGGU = 6;
/** Lebih jauh daripada ini dia tidak dilukis; bimbingan bersambung melalui telefon. */
export const HILANG = 34;
const RUANG = 0.8;

function pada(s: number): Titik & { arah: number } {
  const i = Math.max(
    1,
    PANJANG.findIndex((v) => v >= s),
  );
  const [a, b] = [GARIS[i - 1], GARIS[i]];
  const f = (s - PANJANG[i - 1]) / (PANJANG[i] - PANJANG[i - 1]);
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, arah: Math.atan2(b.x - a.x, b.z - a.z) };
}

export type Isyarat = "lambai" | "tunjuk" | null;

export interface Pemandu extends Titik {
  s: number;
  arah: number;
  laju: number;
  isyarat: Isyarat;
  /** Masa (s) sejak isyarat bermula, dan sejak langkah bertukar. */
  t: number;
  langkah: string;
  tampak: boolean;
}

export const pemanduBaharu = (): Pemandu => ({
  ...pada(DI.pintu),
  s: DI.pintu,
  arah: Math.PI,
  laju: 0,
  isyarat: null,
  t: 0,
  langkah: "",
  tampak: false,
});

function tujuan(l: Langkah, dekat: boolean): number {
  if (l.nombor === 1) return DI.pintu;
  if (l.nombor <= 3) return DI.meja;
  if (l.nombor === 8 && l.sasaran !== "kenderaan") return dekat && l.sasaran !== "jalan" ? DI.meja : DI.pintu;
  return DI.kenderaan;
}

const pusing = (dari: number, ke: number) => Math.atan2(Math.sin(ke - dari), Math.cos(ke - dari));

export function gerakkan(
  d: Pemandu,
  l: Langkah | null,
  kurier: Titik & { kaki: boolean },
  sasaran: Titik | null,
  dt: number,
): void {
  const jauh = Math.hypot(kurier.x - d.x, kurier.z - d.z);
  if (!l || jauh > HILANG) {
    d.tampak = false;
    // Apabila kurier pulang, dia sudah menunggu di pintu.
    if (l) d.s = l.nombor === 1 || l.nombor >= 5 ? DI.pintu : d.s;
    Object.assign(d, { ...pada(d.s), arah: Math.PI, laju: 0 });
    return;
  }
  d.tampak = true;
  if (d.langkah !== l.teks) {
    d.langkah = l.teks;
    d.t = 0;
  } else d.t += dt;

  const ke = tujuan(l, jauh < 12 && kurier.kaki);
  const baki = ke - d.s;
  // Kurier yang berada di hadapan tidak perlu ditunggu; yang tertinggal di belakang dipanggil.
  const kurierKeTuju = Math.hypot(kurier.x - pada(ke).x, kurier.z - pada(ke).z);
  const tertinggal = jauh > TUNGGU && kurierKeTuju > Math.abs(baki);
  const sasarLaju = Math.abs(baki) > 0.05 && !tertinggal ? LAJU : 0;
  d.laju += (sasarLaju - d.laju) * (1 - Math.exp(-dt * 8));
  if (sasarLaju) d.s += Math.sign(baki) * Math.min(Math.abs(baki), d.laju * dt);
  else d.laju = Math.min(d.laju, 0.2);

  const p = pada(d.s);
  // Beri laluan: dia mengelak ke sisi daripada berdiri di dalam badan kurier.
  const dx = p.x - kurier.x;
  const dz = p.z - kurier.z;
  const rapat = Math.hypot(dx, dz) || 1;
  const tolak = kurier.kaki ? Math.max(0, RUANG - rapat) : 0;
  const k = 1 - Math.exp(-dt * 10);
  d.x += (p.x + (dx / rapat) * tolak - d.x) * k;
  d.z += (p.z + (dz / rapat) * tolak - d.z) * k;

  const berjalan = sasarLaju > 0;
  const hadap = berjalan ? p.arah + (baki < 0 ? Math.PI : 0) : Math.atan2(kurier.x - d.x, kurier.z - d.z);
  d.arah += pusing(d.arah, hadap) * (1 - Math.exp(-dt * 7));
  d.isyarat = berjalan
    ? null
    : tertinggal || (l.nombor === 1 && d.t < 5) || (l.nombor === 5 && !kurier.kaki)
      ? "lambai"
      : sasaran && d.t % 8 < 3.2
        ? "tunjuk"
        : null;
}

/** Pergelangan tangan yang menunjuk, dalam ruang badan: lengan yang lebih dekat dengan sasaran, setinggi bahu. */
export function arahTunjuk(badan: { worldToLocal(v: Vector3): Vector3 }, sasaran: Titik) {
  const p = badan.worldToLocal(tempat.set(sasaran.x, 0, sasaran.z));
  const sisi: 1 | -1 = p.x >= 0 ? 1 : -1;
  const a = sisi * Math.min(1.8, Math.max(-0.15, sisi * Math.atan2(p.x, p.z)));
  return { sisi, x: sisi * 0.18 + Math.sin(a) * 0.5, y: 1.3, z: Math.cos(a) * 0.5 };
}
const tempat = new Vector3();
