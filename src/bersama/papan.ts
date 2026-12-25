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
/** `serahan` lalai 1. `solo` menandakan penghantaran yang dibuat di luar bilik online. */
export type Catatan = { id: string; nama: string; wang: number; serahan?: number; solo?: boolean };
export type Mod = "semua" | "solo" | "bersama";

/** Baris untuk papan pemuka pemilik, yang boleh membuang nama. */
export type SkorPemilik = Skor & { id: string; wangMinggu: number; serahanMinggu: number };
export type RingkasanPapan = { akaun: number; aktif: number; serahan: number; serahanMinggu: number };

export const BARIS_PAPAN = 50;
const HARI_MS = 24 * 60 * 60 * 1000;
const MINGGU_MS = 7 * HARI_MS;
/** Isnin pertama selepas epoch, 00:00 waktu Malaysia (UTC+8). */
const ISNIN_MS = 4 * HARI_MS - 8 * 60 * 60 * 1000;

export const nomborMinggu = (now: number): number => Math.floor((now - ISNIN_MS) / MINGGU_MS);
export const tamatMinggu = (now: number): number => ISNIN_MS + (nomborMinggu(now) + 1) * MINGGU_MS;

/** Badan `POST /papan`: `id` pilihan untuk mencari kedudukan pemain itu sendiri, dan `mod` pilihan. */
export function bacaMintaPapan(badan: string): { id: string | null; mod: Mod } {
  try {
    const { id, mod } = (badan.length > 128 ? null : JSON.parse(badan)) ?? {};
    return { id: isPlayerId(id) ? id : null, mod: mod === "solo" || mod === "bersama" ? mod : "semua" };
  } catch {
    return { id: null, mod: "semua" };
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

type Kiraan = { wang: number; serahan: number };
type Rekod = { id: string; nama: string; minggu: number; jumlah: Kiraan; solo: Kiraan; mgg: Kiraan; mggSolo: Kiraan };
const KOSONG: Kiraan = { wang: 0, serahan: 0 };
const campur = (a: Kiraan, b: Kiraan, tanda = 1): Kiraan => ({
  wang: a.wang + tanda * b.wang,
  serahan: a.serahan + tanda * b.serahan,
});
const ikutMod = (jumlah: Kiraan, solo: Kiraan, mod: Mod): Kiraan =>
  mod === "semua" ? jumlah : mod === "solo" ? solo : campur(jumlah, solo, -1);

/** Papan dalam memori untuk pelayan tiruan; Worker memakai SQLite dengan peraturan yang sama. */
export class PapanMemori {
  private readonly rekod = new Map<string, Rekod>();

  catat({ id, nama, wang, serahan = 1, solo = false }: Catatan, now: number): void {
    const minggu = nomborMinggu(now);
    const r = this.rekod.get(id);
    const sama = r?.minggu === minggu;
    const baharu = { wang, serahan };
    const baharuSolo = solo ? baharu : KOSONG;
    this.rekod.set(id, {
      id,
      nama,
      minggu,
      jumlah: campur(r?.jumlah ?? KOSONG, baharu),
      solo: campur(r?.solo ?? KOSONG, baharuSolo),
      mgg: campur(sama ? r.mgg : KOSONG, baharu),
      mggSolo: campur(sama ? r.mggSolo : KOSONG, baharuSolo),
    });
  }

  padam(id: string): void {
    this.rekod.delete(id);
  }

  senaraiPemilik(now: number): SkorPemilik[] {
    const kini = nomborMinggu(now);
    return [...this.rekod.values()]
      .map((r) => {
        const { wang, serahan } = r.minggu === kini ? r.mgg : KOSONG;
        return { id: r.id, nama: r.nama, ...r.jumlah, wangMinggu: wang, serahanMinggu: serahan };
      })
      .sort((a, b) => b.wang - a.wang);
  }

  ringkas(now: number): RingkasanPapan {
    const semua = this.senaraiPemilik(now);
    return {
      akaun: semua.length,
      aktif: semua.filter((r) => r.serahanMinggu > 0).length,
      serahan: semua.reduce((n, r) => n + r.serahan, 0),
      serahanMinggu: semua.reduce((n, r) => n + r.serahanMinggu, 0),
    };
  }

  baca(id: string | null, now: number, mod: Mod = "semua"): Papan {
    const kini = nomborMinggu(now);
    const susun = (rekod: { id: string; skor: Skor }[]) => {
      const turun = rekod.filter((r) => r.skor.serahan > 0).sort((a, b) => b.skor.wang - a.skor.wang);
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
        .map((r) => ({ id: r.id, skor: { nama: r.nama, ...ikutMod(r.mgg, r.mggSolo, mod) } })),
    );
    const semua = susun(
      semuaRekod.map((r) => ({ id: r.id, skor: { nama: r.nama, ...ikutMod(r.jumlah, r.solo, mod) } })),
    );
    return {
      minggu: minggu.atas,
      semua: semua.atas,
      saya: { minggu: minggu.saya, semua: semua.saya },
      tamat: tamatMinggu(now),
    };
  }
}
