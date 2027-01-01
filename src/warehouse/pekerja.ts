/**
 * Pekerja gudang memuat kereta, van dan lori yang diletak di petak muat.
 *
 * Perjalanan mereka ialah fungsi masa semata-mata: logik (bila siap) dan gambar (di mana mereka) membaca nilai
 * yang sama, jadi muatan tidak bergantung pada model yang belum dimuat turun.
 */
import { PETAK_BESAR } from "@/components/3d/player/petak-gudang";
import { type CarBody, carBody } from "@/vehicles/car-body";
import type { VehicleModel } from "@/vehicles/catalog";
import { WAREHOUSE } from "./warehouse-logic";

export type Angkut = "kotak" | "pukal" | "palet";
interface Titik {
  x: number;
  z: number;
}
interface Perjalanan {
  jenis: Angkut;
  bil: number;
}
export interface RancanganMuat {
  kenderaan: Titik;
  laluan: Titik[][];
  pekerja: Perjalanan[][];
  laju: number;
  /** Lama pekerja terakhir melambai selepas siap. */
  isyarat: number;
  /** Saat parsel terakhir masuk ke kenderaan. */
  siap: number;
}
export interface GayaPekerja extends Titik {
  arah: number;
  bawa: Perjalanan | null;
  /** Menolak troli angkat, berisi atau kosong. */
  troli: boolean;
  /** Masa (s) sejak babak ini bermula. */
  t: number;
  babak: "tunggu" | "ambil" | "angkut" | "letak" | "balik" | "siap";
}

const LAJU: Record<Angkut | "balik", number> = { kotak: 1.4, pukal: 1.25, palet: 1.12, balik: 1.6 };
export const AMBIL = 0.9;
/** Palet diangkat setinggi lantai lori sebelum dilepaskan. */
export const LETAK: Record<Angkut, number> = { kotak: 1.1, pukal: 1.2, palet: 2.4 };
/** Pekerja terakhir melambai: kenderaan sedia bertolak. */
export const ISYARAT = 2;
const MUAT_TANGAN = 5;
/** Barang di hadapan badan; pekerja berhenti sejauh ini dari bahagian belakang kenderaan. */
const JARAK: Record<Angkut, number> = { kotak: 0.5, pukal: 0.55, palet: 1.9 };

const { center, depth } = WAREHOUSE;
const PINTU_Z = center.z - depth / 2;
/** Tempat menunggu di dalam pintu, di sebelah petak kereta. */
export const TEMPAT: readonly Titik[] = [
  { x: 18.4, z: PINTU_Z + 1.5 },
  { x: 19.7, z: PINTU_Z + 2.6 },
];
/** Selepas melepasi celah tiang pintu; palet pada troli muat di antara dua tiang. */
const LUAR: readonly Titik[] = [
  { x: 18.6, z: PINTU_Z - 1 },
  { x: 20.2, z: PINTU_Z - 1.4 },
];

/** Laluan di antara badan kenderaan dengan pelantar dok. */
const SISI = PINTU_Z - 1.75;

/** Tahap 1: seorang untuk kereta dan van. Tahap 2: dua orang. Tahap 3: lori juga. */
export function bilPekerja(tahap: number, kind: VehicleModel["kind"] | undefined): number {
  if (kind === "lori") return tahap >= 3 ? 2 : 0;
  if (kind !== "kereta" && kind !== "van") return 0;
  return Math.min(2, Math.max(0, tahap));
}

/** Kenderaan berada di petak muat dan selari dengan jalan, jadi bahagian belakangnya boleh dicapai. */
export const diPetakMuat = (m: Titik & { heading: number }) =>
  Math.abs(m.x - PETAK_BESAR.x) < 2.2 && Math.abs(m.z - PETAK_BESAR.z) < 1.4 && Math.abs(Math.sin(m.heading)) > 0.9;

const panjang = (l: readonly Titik[]) => l.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - l[i].x, p.z - l[i].z), 0);

function laluanKe(i: number, m: Titik & { heading: number }, badan: CarBody, jenis: Angkut): Titik[] {
  const arah = Math.sign(Math.sin(m.heading));
  const jauh = badan.length / 2 + JARAK[jenis];
  const x = m.x - arah * jauh;
  const z = m.z + (jenis === "kotak" ? (i === 0 ? 0.38 : -0.38) : 0);
  const mula = [TEMPAT[i], LUAR[i]];
  // Kenderaan yang diletak terbalik: berjalan di antara badannya dengan dinding gudang.
  return arah > 0
    ? [...mula, { x: m.x + badan.length / 2 + 0.6, z: SISI }, { x: x + 0.2, z: SISI }, { x, z }]
    : [...mula, { x, z }];
}

function agih(bil: number, orang: number): Perjalanan[][] {
  const had = orang * 2;
  const pusingan = Math.min(had, Math.ceil(bil / MUAT_TANGAN));
  const out: Perjalanan[][] = Array.from({ length: orang }, () => []);
  for (let i = 0, baki = bil; i < pusingan; i++) {
    const n = Math.ceil(baki / (pusingan - i));
    baki -= n;
    out[i % orang].push({ jenis: "kotak", bil: n });
  }
  return out;
}

export function rancangMuat(
  tahap: number,
  kind: VehicleModel["kind"] | undefined,
  kenderaan: Titik & { heading: number },
  muatan: Record<Angkut, number>,
): RancanganMuat | null {
  const orang = bilPekerja(tahap, kind);
  if (!orang || (kind !== "kereta" && kind !== "van" && kind !== "lori") || !diPetakMuat(kenderaan)) return null;
  const pekerja = agih(muatan.kotak, orang);
  // Barang besar seorang satu; selebihnya sudah berada di dalam sebelum pemain keluar.
  for (const jenis of ["pukal", "palet"] as const)
    for (let i = 0; i < Math.min(orang * 2, muatan[jenis]); i++) {
      const p = pekerja.reduce((a, b) => (b.length < a.length ? b : a));
      if (p.length < 2) p.push({ jenis, bil: 1 });
    }
  if (!pekerja.some((p) => p.length)) return null;
  const badan = carBody(kind);
  const r: RancanganMuat = {
    kenderaan: { x: kenderaan.x, z: kenderaan.z },
    laluan: pekerja.map((p, i) => laluanKe(i, kenderaan, badan, p[0]?.jenis ?? "kotak")),
    pekerja,
    laju: tahap >= 2 ? 1.15 : 1,
    isyarat: ISYARAT,
    siap: 0,
  };
  r.siap = Math.max(...pekerja.map((_, i) => siapPekerja(r, i)));
  return r;
}

const tempohPergi = (r: RancanganMuat, i: number, jenis: Angkut) => panjang(r.laluan[i]) / (LAJU[jenis] * r.laju);
const tempohBalik = (r: RancanganMuat, i: number) => panjang(r.laluan[i]) / (LAJU.balik * r.laju);
/** Pekerja kedua bertolak selepas yang pertama supaya mereka tidak bertembung di pintu. */
const mula = (i: number) => i * 1.3;

function siapPekerja(r: RancanganMuat, i: number): number {
  const p = r.pekerja[i];
  if (!p.length) return 0;
  return (
    p.reduce((t, x) => t + AMBIL + tempohPergi(r, i, x.jenis) + LETAK[x.jenis], mula(i)) +
    (p.length - 1) * tempohBalik(r, i)
  );
}

/** Saat semua pekerja kembali ke tempat menunggu. */
export const tamatMuat = (r: RancanganMuat) =>
  r.siap + r.isyarat + Math.max(...r.laluan.map((_, i) => tempohBalik(r, i)));

function diLaluan(l: readonly Titik[], jarak: number, songsang: boolean): Titik & { arah: number } {
  let baki = songsang ? panjang(l) - jarak : jarak;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]];
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    if (baki <= d || i === l.length - 1) {
      const f = Math.min(1, Math.max(0, baki / d));
      const s = songsang ? -1 : 1;
      return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, arah: Math.atan2(s * (b.x - a.x), s * (b.z - a.z)) };
    }
    baki -= d;
  }
  return { ...l[0], arah: Math.PI };
}

/** Kedudukan pekerja `i` pada saat `t`. */
export function gayaPekerja(r: RancanganMuat | null, i: number, t: number): GayaPekerja {
  const rehat: GayaPekerja = { ...TEMPAT[i], arah: Math.PI, bawa: null, troli: false, t, babak: "tunggu" };
  const giliran = r?.pekerja[i];
  if (!r || !giliran?.length) return rehat;
  const troli = giliran[0].jenis === "palet";
  const l = r.laluan[i];
  const hujung = l[l.length - 1];
  const kePintu = Math.atan2(r.kenderaan.x - hujung.x, r.kenderaan.z - hujung.z);
  const akhir = siapPekerja(r, i) >= r.siap - 0.001;
  let s = t - mula(i);
  if (s < 0) return rehat;
  for (const [n, p] of giliran.entries()) {
    if (s < AMBIL)
      return { ...TEMPAT[i], arah: Math.PI, bawa: s > AMBIL * 0.6 ? p : null, troli, t: s, babak: "ambil" };
    s -= AMBIL;
    const pergi = tempohPergi(r, i, p.jenis);
    if (s < pergi) return { ...diLaluan(l, (s / pergi) * panjang(l), false), bawa: p, troli, t: s, babak: "angkut" };
    s -= pergi;
    const letak = LETAK[p.jenis];
    if (s < letak) return { ...hujung, arah: kePintu, bawa: s < letak * 0.7 ? p : null, troli, t: s, babak: "letak" };
    s -= letak;
    if (akhir && n === giliran.length - 1) {
      if (s < r.isyarat) return { ...hujung, arah: kePintu, bawa: null, troli, t: s, babak: "siap" };
      s -= r.isyarat;
    }
    const balik = tempohBalik(r, i);
    if (s < balik) return { ...diLaluan(l, (s / balik) * panjang(l), true), bawa: null, troli, t: s, babak: "balik" };
    s -= balik;
  }
  return rehat;
}

/** Memunggah ialah memuat yang dimainkan terbalik: pekerja keluar dengan tangan kosong dan membawa parsel masuk. */
export function gayaPunggah(r: RancanganMuat | null, i: number, t: number): GayaPekerja {
  const g = gayaPekerja(r, i, r ? tamatMuat(r) - t : 0);
  return g.babak === "angkut" || g.babak === "balik" ? { ...g, arah: g.arah + Math.PI } : g;
}

/** Saat parsel terakhir keluar dari kenderaan semasa memunggah. */
export const siapPunggah = (r: RancanganMuat): number =>
  tamatMuat(r) -
  Math.min(...r.pekerja.flatMap((p, i) => (p.length ? [mula(i) + AMBIL + tempohPergi(r, i, p[0].jenis)] : [])));

/** Palet yang masih di tangan pekerja atau belum diambil; ia belum boleh kelihatan di atas lori. */
export function paletBelumMasuk(r: RancanganMuat, t: number): number {
  let bil = 0;
  for (const [i, giliran] of r.pekerja.entries()) {
    let s = mula(i);
    for (const p of giliran) {
      s += AMBIL + tempohPergi(r, i, p.jenis) + LETAK[p.jenis] * 0.7;
      if (p.jenis === "palet" && t < s) bil += 1;
      s += LETAK[p.jenis] * 0.3 + tempohBalik(r, i);
    }
  }
  return bil;
}

/** 0 hingga 1: garpu troli mengangkat palet semasa di belakang lori. */
export const naikPalet = (g: GayaPekerja) =>
  g.babak !== "letak" || !g.troli
    ? 0
    : g.bawa
      ? Math.min(1, g.t / (LETAK.palet * 0.62))
      : Math.max(0, 1 - (g.t / LETAK.palet - 0.7) / 0.3);
