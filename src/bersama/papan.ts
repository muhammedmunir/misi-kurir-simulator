/** Papan pendahulu merentas semua bilik. Hanya serahan yang disahkan oleh pelayan dikira. */
import { cleanName, isPlayerId } from "@/online/protocol";

export type Skor = { nama: string; wang: number; serahan: number };
export type Kedudukan = Skor & { tempat: number };
export type Papan = {
  minggu: Skor[];
  semua: Skor[];
  saya: { minggu: Kedudukan | null; semua: Kedudukan | null };
  /** Masa pelayan apabila papan mingguan bermula semula. */
  tamat: number;
};
export type Catatan = { id: string; nama: string; wang: number };

export const BARIS_PAPAN = 50;
const HARI_MS = 24 * 60 * 60 * 1000;
const MINGGU_MS = 7 * HARI_MS;
/** Isnin pertama selepas epoch, 00:00 waktu Malaysia (UTC+8). */
const ISNIN_MS = 4 * HARI_MS - 8 * 60 * 60 * 1000;

export const nomborMinggu = (now: number): number => Math.floor((now - ISNIN_MS) / MINGGU_MS);
export const tamatMinggu = (now: number): number => ISNIN_MS + (nomborMinggu(now) + 1) * MINGGU_MS;

/** Badan `POST /papan`: `{ id }` pilihan, untuk mencari kedudukan pemain itu sendiri. */
export function bacaIdPapan(badan: string): string | null {
  if (badan.length > 128) return null;
  try {
    const id = JSON.parse(badan)?.id;
    return isPlayerId(id) ? id : null;
  } catch {
    return null;
  }
}

const nombor = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

function skor(v: unknown): Skor | null {
  const { nama, wang, serahan } = (v ?? {}) as Record<string, unknown>;
  const bersih = typeof nama === "string" ? cleanName(nama) : null;
  return bersih && nombor(wang) && nombor(serahan) ? { nama: bersih, wang, serahan } : null;
}

function kedudukan(v: unknown): Kedudukan | null {
  const s = skor(v);
  const tempat = (v as { tempat?: unknown } | null)?.tempat;
  return s && nombor(tempat) && tempat >= 1 ? { ...s, tempat } : null;
}

/** Semak jawapan pelayan sebelum dipaparkan. */
export function bacaPapan(v: unknown): Papan | null {
  const p = (v ?? {}) as Record<string, unknown>;
  if (!Array.isArray(p.minggu) || !Array.isArray(p.semua) || !nombor(p.tamat)) return null;
  const saya = (p.saya ?? {}) as Record<string, unknown>;
  const senarai = (x: unknown[]) => x.map(skor).filter((s) => s !== null);
  return {
    minggu: senarai(p.minggu),
    semua: senarai(p.semua),
    saya: { minggu: kedudukan(saya.minggu), semua: kedudukan(saya.semua) },
    tamat: p.tamat,
  };
}

type Rekod = Catatan & { serahan: number; minggu: number; wangMinggu: number; serahanMinggu: number };

/** Papan dalam memori untuk pelayan tiruan; Worker memakai SQLite dengan peraturan yang sama. */
export class PapanMemori {
  private readonly rekod = new Map<string, Rekod>();

  catat({ id, nama, wang }: Catatan, now: number): void {
    const minggu = nomborMinggu(now);
    const r = this.rekod.get(id);
    const sama = r?.minggu === minggu;
    this.rekod.set(id, {
      id,
      nama,
      wang: (r?.wang ?? 0) + wang,
      serahan: (r?.serahan ?? 0) + 1,
      minggu,
      wangMinggu: (sama ? r.wangMinggu : 0) + wang,
      serahanMinggu: (sama ? r.serahanMinggu : 0) + 1,
    });
  }

  padam(id: string): void {
    this.rekod.delete(id);
  }

  baca(id: string | null, now: number): Papan {
    const kini = nomborMinggu(now);
    const susun = (rekod: { id: string; skor: Skor }[]) => {
      const turun = rekod.sort((a, b) => b.skor.wang - a.skor.wang);
      const i = turun.findIndex((r) => r.id === id);
      return {
        atas: turun.slice(0, BARIS_PAPAN).map((r) => r.skor),
        saya:
          i < 0 ? null : { ...turun[i].skor, tempat: turun.filter((r) => r.skor.wang > turun[i].skor.wang).length + 1 },
      };
    };
    const semuaRekod = [...this.rekod.values()];
    const minggu = susun(
      semuaRekod
        .filter((r) => r.minggu === kini)
        .map((r) => ({ id: r.id, skor: { nama: r.nama, wang: r.wangMinggu, serahan: r.serahanMinggu } })),
    );
    const semua = susun(
      semuaRekod.map((r) => ({ id: r.id, skor: { nama: r.nama, wang: r.wang, serahan: r.serahan } })),
    );
    return {
      minggu: minggu.atas,
      semua: semua.atas,
      saya: { minggu: minggu.saya, semua: semua.saya },
      tamat: tamatMinggu(now),
    };
  }
}
