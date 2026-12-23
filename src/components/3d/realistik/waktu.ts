/**
 * Langit dan cahaya mengikut jam permainan — data tulen, tanpa Three.js.
 * Satu minit permainan ialah satu saat, jadi semua nilai berubah beransur-ansur.
 */
import type { GameSettings } from "@/types/game";

export type NamaLangit = "pagi" | "siang" | "petang" | "malam";
type RGB = readonly [number, number, number];

interface Kunci {
  minit: number;
  langit: NamaLangit;
  /** Kecerahan gambar langit (median bahagian atas = 1 sebelum didarab). */
  terang: number;
  tinta: RGB;
  matahari: RGB;
  kuat: number;
  kabus: RGB;
  padat: number;
  dedah: number;
}

const MALAM = { langit: "malam", terang: 0.02, tinta: [0.5, 0.68, 1.25], kabus: [0.006, 0.011, 0.024] } as const;
const KUNCI: readonly Kunci[] = [
  { minit: 0, ...MALAM, matahari: [0.5, 0.66, 1], kuat: 1.05, padat: 0.0042, dedah: 1.7 },
  { minit: 330, ...MALAM, matahari: [0.5, 0.66, 1], kuat: 1.05, padat: 0.0055, dedah: 1.7 },
  { minit: 352, ...MALAM, terang: 0.04, matahari: [0.5, 0.66, 1], kuat: 0, padat: 0.007, dedah: 1.45 },
  {
    minit: 392,
    langit: "pagi",
    terang: 0.2,
    tinta: [1.05, 0.92, 1.02],
    matahari: [1, 0.42, 0.18],
    kuat: 0,
    kabus: [0.13, 0.12, 0.16],
    padat: 0.0085,
    dedah: 1.05,
  },
  {
    minit: 430,
    langit: "pagi",
    terang: 0.52,
    tinta: [1.12, 0.96, 0.86],
    matahari: [1, 0.5, 0.2],
    kuat: 3.4,
    kabus: [0.4, 0.32, 0.27],
    padat: 0.0075,
    dedah: 0.86,
  },
  {
    minit: 485,
    langit: "pagi",
    terang: 0.72,
    tinta: [1.02, 1, 1],
    matahari: [1, 0.68, 0.38],
    kuat: 7.8,
    kabus: [0.4, 0.45, 0.5],
    padat: 0.0052,
    dedah: 0.74,
  },
  {
    minit: 600,
    langit: "siang",
    terang: 0.78,
    tinta: [0.8, 0.98, 1.1],
    matahari: [1, 0.87, 0.7],
    kuat: 8,
    kabus: [0.29, 0.4, 0.54],
    padat: 0.0027,
    dedah: 0.62,
  },
  {
    minit: 780,
    langit: "siang",
    terang: 0.85,
    tinta: [0.76, 0.98, 1.12],
    matahari: [1, 0.93, 0.82],
    kuat: 8.2,
    kabus: [0.27, 0.41, 0.6],
    padat: 0.0023,
    dedah: 0.57,
  },
  {
    minit: 975,
    langit: "siang",
    terang: 0.78,
    tinta: [0.96, 1, 1],
    matahari: [1, 0.76, 0.48],
    kuat: 8.2,
    kabus: [0.31, 0.4, 0.5],
    padat: 0.0028,
    dedah: 0.64,
  },
  {
    minit: 1050,
    langit: "petang",
    terang: 0.62,
    tinta: [1, 0.96, 0.92],
    matahari: [1, 0.5, 0.2],
    kuat: 8.6,
    kabus: [0.3, 0.37, 0.43],
    padat: 0.0042,
    dedah: 0.7,
  },
  {
    minit: 1105,
    langit: "petang",
    terang: 0.42,
    tinta: [1.2, 0.86, 0.72],
    matahari: [1, 0.33, 0.1],
    kuat: 5.6,
    kabus: [0.34, 0.24, 0.21],
    padat: 0.0052,
    dedah: 0.82,
  },
  {
    minit: 1140,
    langit: "petang",
    terang: 0.17,
    tinta: [1.05, 0.78, 0.98],
    matahari: [1, 0.24, 0.07],
    kuat: 0,
    kabus: [0.1, 0.075, 0.105],
    padat: 0.0055,
    dedah: 1.38,
  },
  {
    minit: 1175,
    ...MALAM,
    terang: 0.085,
    matahari: [0.5, 0.66, 1],
    kuat: 0,
    padat: 0.0045,
    dedah: 1.75,
  },
  { minit: 1205, ...MALAM, matahari: [0.5, 0.66, 1], kuat: 1.05, padat: 0.0042, dedah: 1.7 },
  { minit: 1440, ...MALAM, matahari: [0.5, 0.66, 1], kuat: 1.05, padat: 0.0042, dedah: 1.7 },
];

const FAJAR = 372;
const SENJA = 1158;
const halus = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bungkus = (m: number) => ((m % 1440) + 1440) % 1440;

/**
 * Arah ke sumber cahaya utama (unit). Matahari terbit di +x, tinggi di tengah hari, terbenam di −x.
 * Pagi ia condong ke −z, menerangi pintu gudang; dari tengah hari ke +z, menerangi muka semua alamat.
 */
export function arahCahaya(minit: number): [number, number, number] {
  const m = bungkus(minit);
  const malam = m < FAJAR || m > SENJA;
  const t = ((m - 415) / (1145 - 415)) * Math.PI;
  const v: [number, number, number] = malam
    ? [0.46, 0.62, 0.5]
    : [Math.cos(t), Math.max(0.055, Math.sin(t) * 1.15), -0.42 + 0.92 * halus(525, 690, m)];
  const p = Math.hypot(...v);
  return [v[0] / p, v[1] / p, v[2] / p];
}

/** Awan hujan menutup langit: naik setengah jam sebelum hujan petang dan beredar selepasnya. */
export function mendungPada(mod: GameSettings["rainMode"], minit: number): number {
  if (mod !== "auto") return mod === "on" ? 1 : 0;
  const m = bungkus(minit);
  return halus(928, 962, m) * (1 - halus(1016, 1044, m));
}

/** Air di jalan: penuh semasa hujan, kering beransur selepasnya. Pagi masih ada lopak hujan malam. */
export function basahPada(mod: GameSettings["rainMode"], minit: number): number {
  if (mod !== "auto") return mod === "on" ? 1 : 0;
  const m = bungkus(minit);
  const petang = halus(960, 982, m) * (1 - 0.45 * halus(1030, 1130, m));
  const malam = 0.55 * (1 - halus(540, 690, m));
  return Math.max(petang, malam);
}

export interface Suasana {
  langitA: NamaLangit;
  langitB: NamaLangit;
  campur: number;
  mendung: number;
  terang: number;
  tinta: RGB;
  matahari: RGB;
  kuat: number;
  kabus: RGB;
  padat: number;
  dedah: number;
  /** 0 pada malam, 1 pada siang. */
  siang: number;
}

export function suasanaPada(minit: number, mendung: number): Suasana {
  const m = bungkus(minit);
  const i = Math.max(
    1,
    KUNCI.findIndex((k) => m < k.minit),
  );
  const [a, b] = [KUNCI[i - 1], KUNCI[i]];
  const t = halus(a.minit, b.minit, m);
  const n = (x: number, y: number) => x + (y - x) * t;
  const w = (x: RGB, y: RGB): RGB => [n(x[0], y[0]), n(x[1], y[1]), n(x[2], y[2])];
  const siang = halus(370, 440, m) * (1 - halus(1095, 1160, m));
  const h = (x: number, y: number) => x + (y - x) * mendung;
  const kelabu = 0.03 + 0.2 * siang;
  const [matahari, kabus] = [w(a.matahari, b.matahari), w(a.kabus, b.kabus)];
  return {
    langitA: a.langit,
    langitB: b.langit,
    campur: t,
    mendung,
    terang: n(a.terang, b.terang),
    tinta: w(a.tinta, b.tinta),
    matahari: [h(matahari[0], 0.86), h(matahari[1], 0.88), h(matahari[2], 0.92)],
    kuat: n(a.kuat, b.kuat) * (1 - 0.9 * mendung),
    kabus: [h(kabus[0], kelabu * 0.92), h(kabus[1], kelabu * 0.98), h(kabus[2], kelabu * 1.04)],
    padat: h(n(a.padat, b.padat), 0.0098),
    dedah: h(n(a.dedah, b.dedah), n(a.dedah, b.dedah) * 1.5),
    siang,
  };
}
