/**
 * Cabaran Harian: edar risalah ke lima peti surat dengan basikal, dengan laluan yang sama untuk semua pemain hari itu.
 * Laluan dijana daripada tarikh, jadi klien dan pelayan sentiasa bersetuju tanpa menghantarnya.
 */
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { cleanName, hashSecret, isPlayerId, isSecret } from "@/online/protocol";
import type { DeliveryZone } from "@/types/delivery";
import { STARTER_VEHICLE_ID, modelOf } from "@/vehicles/catalog";
import type { StorPemain } from "./pemain-kekal";

const HARI_MS = 24 * 60 * 60 * 1000;
const UTC8_MS = 8 * 60 * 60 * 1000;
export const BILANGAN_PETI = 5;
/** Kiraan 3, 2, 1 sebelum masa berjalan. */
export const KIRAAN_MS = 3_000;
/** Kelewatan rangkaian yang masih diterima antara dua permintaan. */
const LEWAT_MAKS_MS = 15_000;
const LARIAN_MAKS_MS = 30 * 60 * 1000;
const JEJARI = 5;
export const BARIS_CABARAN = 50;

/** Hari bertukar pada tengah malam waktu Malaysia. */
export const hariCabaran = (now: number): number => Math.floor((now + UTC8_MS) / HARI_MS);
export const tamatCabaran = (now: number): number => (hariCabaran(now) + 1) * HARI_MS - UTC8_MS;

type Titik = { x: number; z: number };
/** `kotak`: peti surat di kaki lima, di sisi titik yang dilalui. */
export type Peti = { id: string; nama: string; titik: Titik; kotak: Titik };
/** Garis mula dan tamat di jalan hadapan gudang, pada lorong ke barat. */
export const GARISAN: Titik = { x: 17, z: 3 };
export const HALA_MULA = -Math.PI / 2;
export const diPeti = (p: Titik, t: Titik): boolean => Math.hypot(p.x - t.x, p.z - t.z) <= JEJARI;

function rawak(benih: number): () => number {
  let s = benih >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const ALAMAT = DELIVERY_ZONES.filter(
  (z): z is DeliveryZone & { parking: Titik } => z.type === "delivery" && !!z.parking,
);

/** Lima alamat bagi hari itu. Pemain bebas memilih susunannya. */
export function petiHari(hari: number): Peti[] {
  const r = rawak(hari);
  const senarai = ALAMAT.map(({ id, name, parking, position }) => ({
    id,
    nama: name,
    titik: { x: parking.x, z: parking.z },
    kotak: { x: parking.x + 1.6, z: parking.z + Math.sign(position.z - parking.z) * 2.5 },
  }));
  for (let i = senarai.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [senarai[i], senarai[j]] = [senarai[j], senarai[i]];
  }
  return senarai.slice(0, BILANGAN_PETI);
}

/** Masa yang mustahil dikalahkan: susunan terpendek, garis lurus, sentiasa pada kelajuan tertinggi. */
export function masaMinimum(hari: number): number {
  const laju = modelOf(STARTER_VEHICLE_ID)?.topSpeed ?? 6.5;
  const kaki = (a: Titik, b: Titik) => Math.max(0, Math.hypot(a.x - b.x, a.z - b.z) - 2 * JEJARI);
  const cari = (dari: Titik, baki: Titik[]): number =>
    baki.length
      ? Math.min(
          ...baki.map(
            (t) =>
              kaki(dari, t) +
              cari(
                t,
                baki.filter((b) => b !== t),
              ),
          ),
        )
      : kaki(dari, GARISAN);
  return (
    (cari(
      GARISAN,
      petiHari(hari).map((p) => p.titik),
    ) /
      laju) *
    1000
  );
}

/** `berlalu` ialah masa pelayan antara permintaan mula dan tamat; masa klien tidak boleh lari jauh daripadanya. */
export function masaSah(ms: unknown, berlalu: number, hari: number): ms is number {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms < masaMinimum(hari) || ms > LARIAN_MAKS_MS) return false;
  const baki = berlalu - KIRAAN_MS - ms;
  return baki > -500 && baki < LEWAT_MAKS_MS;
}

export type Larian = { larian: string; id: string; hari: number; mula: number };
export type SkorCabaran = { nama: string; ms: number };
export type PapanCabaran = {
  hari: number;
  /** Masa pelayan apabila cabaran bertukar. */
  tamat: number;
  atas: SkorCabaran[];
  saya: (SkorCabaran & { tempat: number }) | null;
};

/** Storan cabaran; Worker memakai SQLite, pelayan tiruan memakai memori. */
export interface StorCabaran {
  mulaLarian(l: Larian): Promise<void>;
  /** Setiap larian hanya boleh ditamatkan sekali. */
  ambilLarian(larian: string): Promise<Larian | null>;
  catatCabaran(hari: number, id: string, nama: string, ms: number): Promise<void>;
  bacaCabaran(hari: number, id: string | null): Promise<Pick<PapanCabaran, "atas" | "saya">>;
}

type Jawapan = { status: number; isi: object };
const gagal = (status: number, code: string): Jawapan => ({ status, isi: { code } });

/** `POST /cabaran` dengan `aksi` "baca", "mula" atau "tamat". */
export async function urusCabaran(
  stor: StorCabaran,
  pemain: Pick<StorPemain, "buka">,
  badan: string,
  now: number,
): Promise<Jawapan> {
  let v: Record<string, unknown>;
  try {
    v = (badan.length > 512 ? null : JSON.parse(badan)) ?? {};
  } catch {
    v = {};
  }
  const { aksi, playerId, secret, larian, ms } = v;
  const hari = hariCabaran(now);
  const id = isPlayerId(playerId) ? playerId : null;
  const papan = async (h: number): Promise<Jawapan> => ({
    status: 200,
    isi: { hari: h, tamat: tamatCabaran(now), ...(await stor.bacaCabaran(h, id)) } satisfies PapanCabaran,
  });
  if (aksi === "baca") return papan(hari);
  if ((aksi !== "mula" && aksi !== "tamat") || !id || !isSecret(secret)) return gagal(400, "badan");
  if (!(await pemain.buka(id, await hashSecret(secret)))) return gagal(403, "kunci-salah");
  if (aksi === "mula") {
    const baharu = { larian: crypto.randomUUID(), id, hari, mula: now };
    await stor.mulaLarian(baharu);
    return { status: 201, isi: { larian: baharu.larian, hari } };
  }
  const nama = typeof v.nama === "string" ? cleanName(v.nama) : null;
  const l = isPlayerId(larian) ? await stor.ambilLarian(larian) : null;
  if (!nama || !l || l.id !== id) return gagal(400, "larian");
  if (!masaSah(ms, now - l.mula, l.hari)) return gagal(422, "masa");
  await stor.catatCabaran(l.hari, id, nama, Math.round(ms));
  return papan(l.hari);
}

/** Semak jawapan pelayan sebelum dipaparkan. */
export function bacaPapanCabaran(v: unknown): PapanCabaran | null {
  const p = (v ?? {}) as Record<string, unknown>;
  const nombor = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
  const skor = (s: unknown): SkorCabaran | null => {
    const { nama, ms } = (s ?? {}) as Record<string, unknown>;
    const bersih = typeof nama === "string" ? cleanName(nama) : null;
    return bersih && nombor(ms) ? { nama: bersih, ms } : null;
  };
  if (!nombor(p.hari) || !nombor(p.tamat) || !Array.isArray(p.atas)) return null;
  const saya = skor(p.saya);
  const tempat = (p.saya as { tempat?: unknown } | null)?.tempat;
  return {
    hari: p.hari,
    tamat: p.tamat,
    atas: p.atas.map(skor).filter((s) => s !== null),
    saya: saya && nombor(tempat) && tempat >= 1 ? { ...saya, tempat } : null,
  };
}

/** Papan dalam memori untuk pelayan tiruan. */
export class CabaranMemori implements StorCabaran {
  private larian = new Map<string, Larian>();
  private skor = new Map<string, SkorCabaran & { hari: number; id: string }>();
  async mulaLarian(l: Larian) {
    for (const [k, lama] of this.larian) if (lama.id === l.id || lama.hari < l.hari - 1) this.larian.delete(k);
    for (const [k, s] of this.skor) if (s.hari < l.hari - 1) this.skor.delete(k);
    this.larian.set(l.larian, l);
  }
  async ambilLarian(kunci: string) {
    const l = this.larian.get(kunci) ?? null;
    this.larian.delete(kunci);
    return l;
  }
  async catatCabaran(hari: number, id: string, nama: string, ms: number) {
    const lama = this.skor.get(`${hari}:${id}`)?.ms ?? Number.POSITIVE_INFINITY;
    this.skor.set(`${hari}:${id}`, { hari, id, nama, ms: Math.min(lama, ms) });
  }
  async bacaCabaran(hari: number, id: string | null) {
    const senarai = [...this.skor.values()].filter((s) => s.hari === hari).sort((a, b) => a.ms - b.ms);
    const saya = senarai.find((s) => s.id === id);
    const atas = senarai.slice(0, BARIS_CABARAN).map(({ nama, ms }) => ({ nama, ms }));
    if (!saya) return { atas, saya: null };
    const tempat = senarai.filter((s) => s.ms < saya.ms).length + 1;
    return { atas, saya: { nama: saya.nama, ms: saya.ms, tempat } };
  }
  padam(id: string) {
    for (const [k, s] of this.skor) if (s.id === id) this.skor.delete(k);
  }
}
