/**
 * Acara hujung minggu (Pelan 025): kiraan minggu, dan Gotong-royong yang dikira bersama oleh pelayan.
 * Setiap peranti menghantar jumlah kumulatifnya, jadi permintaan yang diulang tidak mengira dua kali.
 */
import { isPlayerId } from "@/online/protocol";
import { hariCabaran } from "./cabaran";

const HARI_MS = 24 * 60 * 60 * 1000;
const UTC8_MS = 8 * 60 * 60 * 1000;
/** 3 Januari 1970, Sabtu pertama. */
const SABTU = 2;

/** Nombor minggu yang bermula pada Sabtu, waktu Malaysia. */
export const nomborHujungMinggu = (now: number): number => Math.floor((hariCabaran(now) - SABTU) / 7);
/** Nombor minggu jika hari ini Sabtu atau Ahad, atau `null`. */
export const hujungMinggu = (now: number): number | null =>
  (hariCabaran(now) - SABTU) % 7 < 2 ? nomborHujungMinggu(now) : null;
/** Tengah malam Ahad, waktu Malaysia. */
export const tamatHujungMinggu = (minggu: number): number => (minggu * 7 + SABTU + 2) * HARI_MS - UTC8_MS;

/** Jumlah hantaran seluruh bandar bagi setiap peringkat. Peringkat pertama boleh dicapai oleh seorang kurier sahaja. */
export const PERINGKAT_GOTONG = [30, 80, 160, 300, 600] as const;
/** Sumbangan maksimum setiap kurier, supaya satu peranti tidak boleh menyiapkan semuanya. */
export const HAD_GOTONG = 60;
/** Sumbangan yang tiba lewat, contohnya selepas talian terputus malam Ahad, masih diterima. */
const LEWAT_MS = 24 * 60 * 60 * 1000;
const MINGGU_DISIMPAN = 4;

export const peringkatDicapai = (jumlah: number): number => PERINGKAT_GOTONG.filter((p) => jumlah >= p).length;

export type KiraanGotong = { minggu: number; jumlah: number; kurier: number };

export interface StorGotong {
  /** Simpan jumlah kumulatif tertinggi bagi `id`. */
  sumbang(minggu: number, id: string, jumlah: number): Promise<void>;
  kira(minggu: number): Promise<Omit<KiraanGotong, "minggu">>;
}

/** `POST /gotong`: `{minggu}` membaca kiraan; tambah `id` rawak dan `jumlah` untuk menyumbang. */
export async function urusGotong(
  stor: StorGotong,
  badan: string,
  now: number,
): Promise<{ status: number; isi: object }> {
  let v: Record<string, unknown>;
  try {
    v = (badan.length > 256 ? null : JSON.parse(badan)) ?? {};
  } catch {
    v = {};
  }
  const { minggu, id, jumlah } = v;
  const kini = nomborHujungMinggu(now);
  if (typeof minggu !== "number" || !Number.isInteger(minggu) || minggu > kini || minggu <= kini - MINGGU_DISIMPAN)
    return { status: 400, isi: { code: "minggu" } };
  if (id !== undefined || jumlah !== undefined) {
    if (!isPlayerId(id) || typeof jumlah !== "number" || !Number.isInteger(jumlah) || jumlah < 1)
      return { status: 400, isi: { code: "badan" } };
    if (now < tamatHujungMinggu(minggu) + LEWAT_MS) await stor.sumbang(minggu, id, Math.min(HAD_GOTONG, jumlah));
  }
  return { status: 200, isi: { minggu, ...(await stor.kira(minggu)) } satisfies KiraanGotong };
}

/** Semak jawapan pelayan sebelum dipakai. */
export function bacaGotong(v: unknown): KiraanGotong | null {
  const { minggu, jumlah, kurier } = (v ?? {}) as Record<string, unknown>;
  const sah = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  return sah(minggu) && sah(jumlah) && sah(kurier) ? { minggu, jumlah, kurier } : null;
}

/** Baris minggu yang lebih lama daripada ini boleh dibuang. */
export const mingguTertua = (now: number): number => nomborHujungMinggu(now) - MINGGU_DISIMPAN;

/** Kiraan dalam memori untuk pelayan tiruan. */
export class GotongMemori implements StorGotong {
  private baris = new Map<string, { minggu: number; jumlah: number }>();
  async sumbang(minggu: number, id: string, jumlah: number) {
    const kunci = `${minggu}:${id}`;
    this.baris.set(kunci, { minggu, jumlah: Math.max(jumlah, this.baris.get(kunci)?.jumlah ?? 0) });
  }
  async kira(minggu: number) {
    const senarai = [...this.baris.values()].filter((b) => b.minggu === minggu);
    return { jumlah: senarai.reduce((n, b) => n + b.jumlah, 0), kurier: senarai.length };
  }
}
