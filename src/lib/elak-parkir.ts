/** Kereta trafik membelok mengelilingi kenderaan pemain yang diparkir di dalam lorongnya. */
import { WORLD_RING } from "@/components/3d/road-tiles";
import type { NPCTrafficVehicle } from "./npc-traffic";

export interface KenderaanBerhenti {
  x: number;
  z: number;
  heading: number;
  width: number;
  length: number;
  /** Pemain masih di atasnya: hanya kereta yang sudah di sebelah meneruskan elakan. */
  dinaiki: boolean;
  /** Sedang dipandu: trafik tidak memulakan elakan baharu, tetapi tidak memotong balik ke arahnya. */
  bergerak?: boolean;
}

const LORONG = 3;
const SEPARUH_LEBAR = 0.95;
const SEPARUH_PANJANG = 2.4;
const RUANG = 0.4;
/** Had kedudukan pusat kereta dari garis tengah jalan: tidak menyentuh kereta bertentangan atau kaki lima. */
const DALAM = -0.75;
const LUAR = 4.95;
const MULA_ELAK = 19;

/** Pusingan U biasa bermula di sini, di hujung setiap jalan. */
const MULA_PUSING = WORLD_RING - LORONG;

function ukuran(v: NPCTrafficVehicle, k: KenderaanBerhenti) {
  const z = v.roadAxis === "z";
  const s = Math.abs(Math.sin(k.heading));
  const c = Math.abs(Math.cos(k.heading));
  return {
    melintang: ((z ? c : s) * k.width + (z ? s : c) * k.length) / 2,
    memanjang: ((z ? s : c) * k.width + (z ? c : s) * k.length) / 2,
  };
}

/** Tempat pusingan U bermula: lebih awal jika kenderaan diparkir di lengkung pusingan itu. */
export function mulaPusing(v: NPCTrafficVehicle, k?: KenderaanBerhenti): number {
  if (v.turn !== undefined) return v.pusing ?? MULA_PUSING;
  if (!k || k.bergerak) return MULA_PUSING;
  const z = v.roadAxis === "z";
  const { melintang, memanjang } = ukuran(v, k);
  const sisi = Math.abs(z ? k.x - v.roadValue : k.z - v.roadValue);
  const hadapan = v.direction * (z ? k.z : k.x) - memanjang;
  const keluar = LORONG + SEPARUH_PANJANG + RUANG;
  if (sisi >= keluar + melintang || hadapan + 2 * memanjang < MULA_PUSING - SEPARUH_PANJANG) return MULA_PUSING;
  const kini = v.direction * (z ? v.position.z : v.position.x);
  return Math.min(MULA_PUSING, Math.max(kini, hadapan - keluar));
}

type Halangan = { depan: number; sentuh: number; sasar: number | null };

/** Halangan di lorong kereta; `sasar` ialah anjakan sisi untuk melepasinya, null jika tiada ruang. */
export function halanganParkir(v: NPCTrafficVehicle, k?: KenderaanBerhenti): Halangan | null {
  if (!k || v.turn !== undefined || mulaPusing(v, k) < MULA_PUSING) return null;
  const z = v.roadAxis === "z";
  const depan = v.direction * (z ? k.z - v.position.z : k.x - v.position.x);
  const p = v.direction * (z ? k.x - v.roadValue : v.roadValue - k.z);
  const { melintang, memanjang } = ukuran(v, k);
  const jarak = melintang + SEPARUH_LEBAR + RUANG;
  if (Math.abs(p - LORONG) >= jarak) return null;
  // Pintas di sebelah tengah jalan dahulu; sebelah kaki lima ialah laluan kurier.
  const pilihan = [p - jarak, p + jarak].filter((q) => q >= DALAM && q <= LUAR).map((q) => q - LORONG);
  return { depan, sentuh: memanjang + SEPARUH_PANJANG + 0.4, sasar: pilihan[0] ?? null };
}

/** Anjakan sisi sudah cukup untuk melepasi kenderaan itu. */
const sudahMenyerong = (kini: number, sasar: number) => Math.abs(kini) > 0.5 && Math.abs(kini - sasar) <= 0.2;

/** Kereta sudah menyerong ketika pemain naik semula: ia meneruskan elakan, bukan berhenti di tengah jalan. */
export function sedangMemintas(v: NPCTrafficVehicle, k?: KenderaanBerhenti): boolean {
  if (!k?.dinaiki || k.bergerak) return false;
  const h = halanganParkir(v, k);
  return !!h && h.sasar !== null && sudahMenyerong(v.sisi ?? 0, h.sasar);
}

/** Kemas kini anjakan sisi kereta selepas ia bergerak sejauh `gerak` meter. */
export function langkahElak(v: NPCTrafficVehicle, gerak: number, k?: KenderaanBerhenti): void {
  const kini = v.sisi ?? 0;
  const h = halanganParkir(v, k);
  let sasar = 0;
  let had = 0.32;
  if (k?.bergerak) {
    if (h && Math.abs(h.depan) < h.sentuh && Math.abs(kini) > 0.5) sasar = kini;
  } else if (h && h.sasar !== null && h.depan > -h.sentuh) {
    const jauh = h.depan - h.sentuh;
    const teruskan = (jauh < 1 && Math.abs(kini) > 0.5) || sudahMenyerong(kini, h.sasar);
    if (k?.dinaiki ? teruskan : h.depan < MULA_ELAK) {
      sasar = h.sasar;
      had = Math.min(1.3, Math.max(0.2, (1.35 * Math.abs(sasar - kini)) / Math.max(0.3, jauh - 0.6)));
    }
  }
  if (gerak <= 0 || (!kini && !sasar && !v.serong)) return;
  const beza = sasar - kini;
  const mahu = Math.sign(beza) * Math.min(had, Math.abs(beza) / 0.9);
  v.serong = (v.serong ?? 0) + (mahu - (v.serong ?? 0)) * (1 - Math.exp(-gerak / 0.5));
  v.sisi = kini + v.serong * gerak;
  if (!sasar && Math.abs(v.sisi) < 0.01 && Math.abs(v.serong) < 0.01) {
    v.sisi = 0;
    v.serong = 0;
  }
}

/** Kedudukan dan arah untuk paparan, bayang dan perlanggaran. */
export function denganSisi(v: NPCTrafficVehicle): NPCTrafficVehicle {
  if (!v.sisi) return v;
  const d = v.direction * v.sisi;
  const { x, z } = v.position;
  return {
    ...v,
    position: v.roadAxis === "z" ? { x: x + d, z } : { x, z: z - d },
    heading: v.heading + Math.atan(v.serong ?? 0),
  };
}
