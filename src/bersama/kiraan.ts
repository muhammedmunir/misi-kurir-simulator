/**
 * Kiraan pemain tanpa nama untuk papan pemuka pemilik. Peranti sendiri yang tahu sama ada ini kali pertama ia bermain
 * hari ini, minggu ini atau bulan ini; pelayan hanya menambah jumlah dan tidak pernah menerima nombor pemain.
 */
import { nomborMinggu } from "./papan";

const JAM_MS = 60 * 60 * 1000;
export const HARI_MS = 24 * JAM_MS;
const MALAYSIA_MS = 8 * JAM_MS;
/** Satu denyut setiap selang ini semasa bermain, jadi satu petak masa mengira setiap pemain sekali. */
export const SELANG_DENYUT_MS = 5 * 60 * 1000;
export const HARI_SIRI = 90;
/** Petak lima minit hanya diperlukan untuk "sekarang", waktu ramai dan masa main. */
export const HARI_PETAK = 30;

export type Denyut = {
  mod: "solo" | "bersama";
  telefon: boolean;
  /** Kali pertama peranti ini bermain pada hari, minggu dan bulan ini, atau buat pertama kali sama sekali. */
  hari: boolean;
  minggu: boolean;
  bulan: boolean;
  baharu: boolean;
};
export type BarisHari = {
  hari: number;
  pemain: number;
  minggu: number;
  bulan: number;
  baharu: number;
  telefon: number;
};
export type BarisPetak = { petak: number; solo: number; bersama: number };

export const nomborHari = (now: number) => Math.floor((now + MALAYSIA_MS) / HARI_MS);
export const nomborPetak = (now: number) => Math.floor(now / SELANG_DENYUT_MS);
export const mulaHari = (hari: number) => hari * HARI_MS - MALAYSIA_MS;
const nomborBulan = (hari: number) => {
  const d = new Date(hari * HARI_MS);
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
};

/** Tanda bagi denyut sekarang, daripada hari terakhir peranti ini dikira. */
export function tandaDenyut(terakhir: number | null, now: number): Omit<Denyut, "mod" | "telefon"> {
  const hari = nomborHari(now);
  if (terakhir === null) return { hari: true, minggu: true, bulan: true, baharu: true };
  return {
    hari: hari !== terakhir,
    minggu: nomborMinggu(mulaHari(hari)) !== nomborMinggu(mulaHari(terakhir)),
    bulan: nomborBulan(hari) !== nomborBulan(terakhir),
    baharu: false,
  };
}

/** Baca badan `POST /kiraan`; `null` = ditolak. */
export function bacaDenyut(badan: string): Denyut | null {
  try {
    const d = (badan.length > 200 ? null : JSON.parse(badan)) ?? {};
    if (d.mod !== "solo" && d.mod !== "bersama") return null;
    const hari = d.hari === true;
    // Pemain baharu dalam seminggu semestinya baharu pada hari itu juga.
    return {
      mod: d.mod,
      telefon: d.telefon === true,
      hari,
      minggu: hari && d.minggu === true,
      bulan: hari && d.bulan === true,
      baharu: hari && d.baharu === true,
    };
  } catch {
    return null;
  }
}

export type HariSiri = { hari: number; pemain: number; baharu: number; minit: number | null };
export type RingkasanKiraan = {
  /** Permulaan (ms) hari pertama yang dikira; `null` = belum ada kiraan. */
  mula: number | null;
  sekarang: { solo: number; bersama: number };
  hariIni: number;
  semalam: number;
  mingguIni: number;
  mingguLepas: number;
  bulanIni: number;
  jumlah: number;
  baharuHariIni: number;
  baharuMingguIni: number;
  /** Peratus pemain harian yang memakai telefon sepanjang `HARI_PETAK` hari; `null` jika tiada pemain. */
  telefon: number | null;
  /** Purata minit seorang pemain dalam sehari, tujuh hari terakhir. */
  minitPurata: number | null;
  siri: HariSiri[];
  /** Purata pemain serentak bagi setiap jam 0 hingga 23, waktu Malaysia. */
  jam: number[];
};

export function ringkasKiraan(
  baris: BarisHari[],
  petak: BarisPetak[],
  jumlah: { pemain: number; mula: number | null },
  now: number,
): RingkasanKiraan {
  const kini = nomborHari(now);
  const ikutHari = new Map(baris.map((b) => [b.hari, b]));
  const tambah = (pilih: (b: BarisHari) => number, syarat: (b: BarisHari) => boolean) =>
    baris.reduce((n, b) => (syarat(b) ? n + pilih(b) : n), 0);
  const minggu = (hari: number) => nomborMinggu(mulaHari(hari));

  const minit = new Map<number, number>();
  const jam = new Array<number>(24).fill(0);
  let sekarang = { solo: 0, bersama: 0 };
  const petakKini = nomborPetak(now);
  for (const p of petak) {
    const masa = p.petak * SELANG_DENYUT_MS;
    const n = p.solo + p.bersama;
    const hari = nomborHari(masa);
    minit.set(hari, (minit.get(hari) ?? 0) + (n * SELANG_DENYUT_MS) / 60_000);
    jam[Math.floor(((masa + MALAYSIA_MS) % HARI_MS) / JAM_MS)] += n;
    // Petak semasa belum penuh, jadi petak sebelumnya dipakai jika ia lebih besar.
    if (p.petak >= petakKini - 1 && n > sekarang.solo + sekarang.bersama)
      sekarang = { solo: p.solo, bersama: p.bersama };
  }

  const mulaKira = jumlah.mula;
  const hariDikira = mulaKira === null ? 0 : Math.min(HARI_PETAK, kini - mulaKira + 1);
  const panjang = mulaKira === null ? 0 : Math.min(HARI_SIRI, kini - mulaKira + 1);
  const siri = Array.from({ length: panjang }, (_, i) => {
    const hari = kini - panjang + 1 + i;
    const b = ikutHari.get(hari);
    return {
      hari: mulaHari(hari),
      pemain: b?.pemain ?? 0,
      baharu: b?.baharu ?? 0,
      minit: hari > kini - HARI_PETAK ? (minit.get(hari) ?? 0) : null,
    };
  });
  const seminggu = siri.slice(-7);
  const pemainSeminggu = seminggu.reduce((n, s) => n + s.pemain, 0);
  const terkini = (b: BarisHari) => b.hari > kini - HARI_PETAK;
  const pemainSebulan = tambah((b) => b.pemain, terkini);

  return {
    mula: mulaKira === null ? null : mulaHari(mulaKira),
    sekarang,
    hariIni: ikutHari.get(kini)?.pemain ?? 0,
    semalam: ikutHari.get(kini - 1)?.pemain ?? 0,
    mingguIni: tambah(
      (b) => b.minggu,
      (b) => minggu(b.hari) === minggu(kini),
    ),
    mingguLepas: tambah(
      (b) => b.minggu,
      (b) => minggu(b.hari) === minggu(kini) - 1,
    ),
    bulanIni: tambah(
      (b) => b.bulan,
      (b) => nomborBulan(b.hari) === nomborBulan(kini),
    ),
    jumlah: jumlah.pemain,
    baharuHariIni: ikutHari.get(kini)?.baharu ?? 0,
    baharuMingguIni: tambah(
      (b) => b.baharu,
      (b) => minggu(b.hari) === minggu(kini),
    ),
    telefon: pemainSebulan ? Math.round((100 * tambah((b) => b.telefon, terkini)) / pemainSebulan) : null,
    minitPurata: pemainSeminggu ? Math.round(seminggu.reduce((n, s) => n + (s.minit ?? 0), 0) / pemainSeminggu) : null,
    siri,
    jam: jam.map((n) => (hariDikira ? n / (JAM_MS / SELANG_DENYUT_MS) / hariDikira : 0)),
  };
}

/** Kelakuan yang sama dengan Durable Object `Kiraan`, untuk pelayan tiruan. */
export class KiraanMemori {
  private readonly hari = new Map<number, BarisHari>();
  private readonly petak = new Map<number, BarisPetak>();

  catat(d: Denyut, now: number) {
    const petak = nomborPetak(now);
    const p = this.petak.get(petak) ?? { petak, solo: 0, bersama: 0 };
    p[d.mod]++;
    this.petak.set(petak, p);
    if (!d.hari) return;
    const hari = nomborHari(now);
    const b = this.hari.get(hari) ?? { hari, pemain: 0, minggu: 0, bulan: 0, baharu: 0, telefon: 0 };
    b.pemain++;
    if (d.minggu) b.minggu++;
    if (d.bulan) b.bulan++;
    if (d.baharu) b.baharu++;
    if (d.telefon) b.telefon++;
    this.hari.set(hari, b);
  }

  ringkas(now: number): RingkasanKiraan {
    const baris = [...this.hari.values()];
    const mula = baris.length ? Math.min(...baris.map((b) => b.hari)) : null;
    return ringkasKiraan(
      baris,
      [...this.petak.values()],
      { pemain: baris.reduce((n, b) => n + b.baharu, 0), mula },
      now,
    );
  }
}
