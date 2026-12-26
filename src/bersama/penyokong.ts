/**
 * Kod penyokong. Pemain menampal kodnya dalam mesej sumbangan; SociaBuzz memberitahu pelayan, dan pelayan hanya
 * menyimpan kod itu. Nama, e-mel dan jumlah dalam makluman tidak dibaca atau disimpan.
 */
/** Tanpa 0, 1, I, L, O dan U, supaya kod yang disalin dengan tangan tidak tersilap. */
const HURUF = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const POLA = `SK[\\s-]?([${HURUF}]{4})[\\s-]?([${HURUF}]{4})(?![A-Z0-9])`;
/** Makluman biasa jauh lebih kecil; had ini menghalang badan besar daripada diimbas. */
export const BADAN_SUMBANGAN = 16 * 1024;
const KOD_SEKALI = 3;

export type BarisPenyokong = { kod: string; masa: number };
export type RingkasanPenyokong = {
  /** Laluan rahsia yang ditampal oleh pemilik dalam tetapan webhook SociaBuzz. */
  laluan: string;
  /** Masa makluman terakhir diterima, dengan atau tanpa kod. */
  terakhir: number | null;
  kod: BarisPenyokong[];
};

export function janaKod(rawak: () => number = Math.random): string {
  const huruf = Array.from({ length: 8 }, () => HURUF[Math.floor(rawak() * HURUF.length)]).join("");
  return `SK-${huruf.slice(0, 4)}-${huruf.slice(4)}`;
}

/** Semua kod dalam teks, dalam apa-apa format makluman. */
export function cariKod(teks: string): string[] {
  // Baris baharu dan ruang dalam JSON atau borang tiba sebagai `\\n`, `\\u2013` atau `%20`, melekat pada kod.
  const bersih = teks.replace(/\\u[0-9a-f]{4}|\\[nrt]|%[0-9a-f]{2}|[\u2010-\u2015]/gi, " ");
  const jumpa = bersih.toUpperCase().matchAll(new RegExp(`(?<![A-Z0-9])${POLA}`, "g"));
  return [...new Set([...jumpa].map((m) => `SK-${m[1]}-${m[2]}`))].slice(0, KOD_SEKALI);
}

export function bacaKod(mentah: unknown): string | null {
  const m = typeof mentah === "string" ? new RegExp(`^${POLA}$`).exec(mentah.trim().toUpperCase()) : null;
  return m && `SK-${m[1]}-${m[2]}`;
}

/** Badan `POST /penyokong`. */
export function bacaMintaKod(badan: string): string | null {
  try {
    return badan.length > 200 ? null : bacaKod((JSON.parse(badan) as { kod?: unknown } | null)?.kod);
  } catch {
    return null;
  }
}

/** Diterbitkan daripada kunci pemilik, jadi tiada rahsia baharu yang perlu ditetapkan atau disimpan. */
export async function laluanSumbangan(kunciPemilik: string): Promise<string> {
  const bait = (s: string) => new TextEncoder().encode(s);
  const kunci = await crypto.subtle.importKey("raw", bait(kunciPemilik), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const cap = new Uint8Array(await crypto.subtle.sign("HMAC", kunci, bait("sumbangan-v1")));
  return `/sumbangan/${[...cap.subarray(0, 20)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** Perbandingan yang tidak berhenti awal, supaya masa jawapan tidak membocorkan laluan yang betul. */
export function samaLaluan(a: string, b: string): boolean {
  let beza = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) beza |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return beza === 0;
}

/** Pelayan tiruan untuk pembangunan dan ujian. */
export class PenyokongMemori {
  private readonly kod = new Map<string, number>();
  private terakhir: number | null = null;
  maklum(teks: string, now: number): void {
    this.terakhir = now;
    for (const k of cariKod(teks)) this.tambah(k, now);
  }
  tambah(kod: string, now: number): void {
    if (!this.kod.has(kod)) this.kod.set(kod, now);
  }
  buang(kod: string): void {
    this.kod.delete(kod);
  }
  ada(kod: string): boolean {
    return this.kod.has(kod);
  }
  ringkas(): Omit<RingkasanPenyokong, "laluan"> {
    return { terakhir: this.terakhir, kod: [...this.kod].map(([kod, masa]) => ({ kod, masa })).reverse() };
  }
}
