/**
 * Mata gaya: tunggangan yang kemas diberi mata serta-merta. Mata menunggu sebagai kombo, disimpan apabila kombo
 * tamat dengan selamat, dan hilang apabila pemain melanggar. Ia hanya bernilai semasa serahan, sebagai XP yang berhad,
 * jadi berpusing-pusing di jalan tidak memberi apa-apa.
 */
import { create } from "zustand";

export type Aksi = "selit" | "selekoh" | "awal";
type Kotak = { minX: number; maxX: number; minZ: number; maxZ: number };
/** `separuh`: separuh lebar badan kenderaan pemain (m). `puncak`: laju tertinggi model itu (m/s). */
export type Tunggangan = { x: number; z: number; heading: number; speed: number; separuh: number; puncak: number };

export const HAD_KOMBO = 5;
/** Kombo ditutup dan disimpan selepas masa ini tanpa aksi baharu (s). */
export const MASA_KOMBO = 9;
/** Satu serahan memberi 25 hingga 49 XP; gaya hanya perasa, bukan jalan pintas untuk naik level. */
export const HAD_XP = 6;
const MATA_SE_XP = 150;
/** Jurang badan ke badan yang dikira menyelit (m); jurang lorong biasa melebihi 4 m. */
const DEKAT = 1.4;
const LEPAS = 2.2;
const LAJU_MIN = 4;
const PUSING_MULA = 0.35;
const PUSING_TAMAT = 0.18;

type Keadaan = {
  /** Aksi terakhir untuk dipaparkan; `n` berubah setiap kali supaya aksi yang sama dipaparkan semula. */
  aksi: { n: number; jenis: Aksi; mata: number } | null;
  kombo: number;
  /** Mata dalam kombo semasa, belum disimpan. */
  berjalan: number;
  simpanan: number;
  putus: boolean;
};
const kosong: Keadaan = { aksi: null, kombo: 0, berjalan: 0, simpanan: 0, putus: false };
export const useGaya = create<Keadaan>(() => kosong);

let baki = 0;
let nombor = 0;
let dekat: { min: number; laju: number } | null = null;
let selekoh = { sudut: 0, masa: 0, jarak: 0 };
let headingLalu: number | null = null;

/** Bersentuhan walaupun perlahan: aksi yang sedang diukur tidak dikira. */
export function lupakanGerak(): void {
  dekat = null;
  selekoh = { sudut: 0, masa: 0, jarak: 0 };
  headingLalu = null;
}

export function beriGaya(jenis: Aksi, asas: number): void {
  const { kombo, berjalan } = useGaya.getState();
  const baharu = Math.min(HAD_KOMBO, kombo + 1);
  const mata = asas * baharu;
  baki = MASA_KOMBO;
  useGaya.setState({ aksi: { n: ++nombor, jenis, mata }, kombo: baharu, berjalan: berjalan + mata, putus: false });
}

/** Kombo ditutup dan matanya disimpan: masa tamat, atau kurier turun dari kenderaan. */
export function simpanGaya(): void {
  baki = 0;
  const { kombo, berjalan, simpanan } = useGaya.getState();
  if (!kombo) return;
  useGaya.setState({ kombo: 0, berjalan: 0, simpanan: simpanan + berjalan, putus: false });
}

/** Melanggar: kombo semasa hilang, mata yang sudah disimpan kekal. `kekal`: matanya disimpan, hanya gandaan bermula semula. */
export function putusGaya(kekal = false): void {
  lupakanGerak();
  const { kombo, berjalan, simpanan } = useGaya.getState();
  if (!kombo) return;
  baki = 0;
  useGaya.setState({
    kombo: 0,
    berjalan: 0,
    simpanan: simpanan + (kekal ? berjalan : 0),
    aksi: null,
    putus: kombo > 1,
  });
}

export function kosongkanGaya(): void {
  lupakanGerak();
  baki = 0;
  if (useGaya.getState() !== kosong) useGaya.setState(kosong, true);
}

export const xpGaya = (mata: number): number => Math.min(HAD_XP, Math.floor(mata / MATA_SE_XP));

/** Serahan selesai: tukar semua mata kepada XP dan mula semula. */
export function tuntutGaya(): number {
  const { berjalan, simpanan } = useGaya.getState();
  const xp = xpGaya(berjalan + simpanan);
  kosongkanGaya();
  return xp;
}

function kiraSelit(t: Tunggangan, trafik: readonly Kotak[]) {
  let jurang = Number.POSITIVE_INFINITY;
  let hadapan = 0;
  for (const k of trafik) {
    const dx = Math.max(k.minX - t.x, 0, t.x - k.maxX);
    const dz = Math.max(k.minZ - t.z, 0, t.z - k.maxZ);
    const d = Math.hypot(dx, dz) - t.separuh;
    if (d >= jurang) continue;
    jurang = d;
    hadapan = ((k.minX + k.maxX) / 2 - t.x) * Math.sin(t.heading) + ((k.minZ + k.maxZ) / 2 - t.z) * Math.cos(t.heading);
  }
  if (!dekat) {
    // Hanya kereta yang masih di hadapan: kereta yang memotong pemain dari belakang bukan aksi pemain.
    if (jurang < DEKAT && hadapan > 0 && t.speed >= LAJU_MIN) dekat = { min: jurang, laju: t.speed };
    return;
  }
  dekat.min = Math.min(dekat.min, jurang);
  dekat.laju = Math.min(dekat.laju, t.speed);
  if (jurang < LEPAS && hadapan > -3.5) return;
  const { min, laju } = dekat;
  dekat = null;
  // Berhenti di belakang kereta kemudian membelok pergi bukan menyelit.
  if (hadapan < 0 && laju >= LAJU_MIN) beriGaya("selit", 50 + Math.round((1 - Math.max(0, min) / DEKAT) * 5) * 10);
}

function kiraSelekoh(t: Tunggangan, dt: number) {
  const beza = headingLalu === null ? 0 : t.heading - headingLalu;
  headingLalu = t.heading;
  const pusing = Math.atan2(Math.sin(beza), Math.cos(beza));
  const kadar = Math.abs(pusing) / dt;
  const sedang = selekoh.masa > 0;
  const searah = !sedang || Math.sign(pusing) === Math.sign(selekoh.sudut);
  if (kadar > (sedang ? PUSING_TAMAT : PUSING_MULA) && searah && t.speed > 1) {
    selekoh.sudut += pusing;
    selekoh.masa += dt;
    selekoh.jarak += t.speed * dt;
    return;
  }
  if (!sedang) return;
  const { sudut, masa, jarak } = selekoh;
  selekoh = { sudut: 0, masa: 0, jarak: 0 };
  const besar = Math.abs(sudut);
  // Kira-kira satu simpang: bukan bertukar lorong, dan bukan berpusing di tempat.
  if (besar < 1.1 || besar > 2.1) return;
  const laju = jarak / masa;
  // Motosikal berkuasa tidak perlu melebihi laju simpang bandar untuk mendapat mata.
  if (laju < Math.max(LAJU_MIN, Math.min(9, t.puncak * 0.45))) return;
  beriGaya("selekoh", laju >= Math.min(14, t.puncak * 0.7) ? 80 : 60);
}

/** Setiap langkah fizik semasa memandu. */
export function langkahGaya(t: Tunggangan, trafik: readonly Kotak[], dt: number): void {
  if (dt <= 0) return;
  kiraSelit(t, trafik);
  kiraSelekoh(t, dt);
  if (baki > 0) {
    baki -= dt;
    if (baki <= 0) simpanGaya();
  }
}
