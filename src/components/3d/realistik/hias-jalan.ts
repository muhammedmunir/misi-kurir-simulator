/**
 * Hiasan jalan bagi seluruh bandar: kedudukan sahaja, dikira daripada benih supaya setiap kunjungan sama.
 * Jalan di hadapan gudang (z = 0, x 0 hingga 40) mempunyai susunannya sendiri dalam `jalan-contoh`.
 */
import { ROAD_LINES, WORLD_RING, streetLamps } from "../road-tiles";
import { rawak } from "./bahan";
import { TEPI_ASPAL, tinggiPermukaan } from "./peta-tanah";

type Titik = readonly [number, number, number];
export type Tali = readonly [Titik, Titik];

/** Satu jalan antara dua simpang; `paksi` ialah arah jalan itu. */
export interface Ruas {
  paksi: "x" | "z";
  garis: number;
  tengah: number;
}

export const RUAS: readonly Ruas[] = [-WORLD_RING, ...ROAD_LINES, WORLD_RING].flatMap((garis) =>
  Array.from({ length: 8 }, (_, k) => k * 40 - 140).flatMap((tengah) =>
    (["x", "z"] as const).flatMap((paksi) =>
      paksi === "x" && garis === 0 && tengah === 20 ? [] : [{ paksi, garis, tengah }],
    ),
  ),
);

const benih = ({ paksi, garis, tengah }: Ruas) => (garis + 200) * 977 + (tengah + 200) * 31 + (paksi === "x" ? 1 : 7);

/** Titik pada ruas: `s` sepanjang jalan dari tengahnya, `l` melintang dari garis tengah jalan. */
export const padaRuas = ({ paksi, garis, tengah }: Ruas, s: number, l: number) =>
  paksi === "x" ? { x: tengah + s, z: garis + l } : { x: garis + l, z: tengah + s };

export interface Daun {
  x: number;
  y: number;
  z: number;
  pusing: number;
  saiz: number;
}
export const DAUN_RUAS = 110;

/** Daun kering dalam beberapa longgok di tepi bebendul; ada jalan yang hampir bersih. */
export function daunRuas(ruas: Ruas): Daun[] {
  const r = rawak(benih(ruas));
  const bilangan = Math.round(DAUN_RUAS * (0.25 + 0.75 * r()));
  const longgok = Array.from({ length: 2 + Math.floor(r() * 4) }, () => ({
    s: (r() - 0.5) * 27,
    sisi: r() < 0.5 ? -1 : 1,
  }));
  return Array.from({ length: bilangan }, () => {
    const g = longgok[Math.floor(r() * longgok.length)];
    const s = Math.max(-15, Math.min(15, g.s + (r() + r() + r() - 1.5) * 2.2));
    const l = g.sisi * (r() < 0.75 ? TEPI_ASPAL - 0.16 - r() ** 2 * 0.65 : TEPI_ASPAL + 0.2 + r() * 1.1);
    const { x, z } = padaRuas(ruas, s, l);
    return { x, y: tinggiPermukaan(x, z) + 0.012, z, pusing: r() * Math.PI * 2, saiz: 1.2 + r() * 0.8 };
  });
}

/** Ruas yang cukup dekat untuk daunnya kelihatan, paling dekat dahulu. */
export function ruasDekat(p: { x: number; z: number }, had: number, jarak = 62): Ruas[] {
  return RUAS.map((ruas) => {
    const { x, z } = padaRuas(ruas, 0, 0);
    const [dx, dz] = [Math.abs(p.x - x), Math.abs(p.z - z)];
    const [sepanjang, lintang] = ruas.paksi === "x" ? [dx, dz] : [dz, dx];
    return { ruas, d: Math.hypot(Math.max(0, sepanjang - 16), lintang) };
  })
    .filter(({ d }) => d < jarak)
    .sort((a, b) => a.d - b.d)
    .slice(0, had)
    .map(({ ruas }) => ruas);
}

/** Cawan, tin dan tisu: paling banyak dua pada satu ruas, di tepi bebendul. */
export function sampahBandar(): { x: number; z: number }[] {
  return RUAS.flatMap((ruas) => {
    const r = rawak(benih(ruas) + 5);
    return Array.from({ length: Math.floor(r() * 3) }, () =>
      padaRuas(ruas, (r() - 0.5) * 28, (r() < 0.5 ? -1 : 1) * (TEPI_ASPAL - 0.2 - r() * 0.25)),
    );
  });
}

export interface TempatPoster {
  x: number;
  y: number;
  z: number;
  putar: number;
}

/** Poster menghadap jalan pada satu daripada tiga tiang lampu. */
export function posterBandar(): TempatPoster[] {
  const r = rawak(311);
  return streetLamps().flatMap(({ x, z, rotY }) => {
    const pilih = r() < 0.34;
    const y = 1.5 + r() * 0.25;
    if (!pilih || (Math.abs(x - 20) < 16 && Math.abs(z) < 12)) return [];
    return [rotY ? { x: x - 0.12, y, z, putar: -Math.PI / 2 } : { x, y, z: z + 0.12, putar: 0 }];
  });
}

/**
 * Bunting merentas jalan di kawasan kedai. Jarak ke dinding seberang diukur daripada model bangunan sebenar pada
 * ketinggian 5.2 m, jadi setiap hujung tali benar-benar melekat.
 */
const SAUH: readonly (readonly [x: number, z: number, jauh: number])[] = [
  [-90, -5.4, 13.87],
  [-50, -5.4, 13.77],
  [70, -5.4, 13.77],
  [-10, -45.4, 13.77],
  [70, -45.4, 13.77],
  [-10, 34.6, 13.77],
  [70, 34.6, 13.77],
  [-50, 74.6, 13.87],
  [-10, 74.6, 13.87],
  [30, 74.6, 13.87],
  [30, -85.4, 13.87],
];
const SAUH_SISI: readonly (readonly [x: number, z: number, jauh: number])[] = [
  [-34.6, -50, 11.49],
  [45.4, -50, 11.49],
  [5.4, -90, 11.49],
  [85.4, 110, 11.49],
];
export const TALI_BANDAR: readonly Tali[] = [
  ...SAUH.map(
    ([x, z, jauh]): Tali => [
      [x, 6.2, z],
      [x, 5.2, z + jauh - 0.03],
    ],
  ),
  ...SAUH_SISI.map(
    ([x, z, jauh]): Tali => [
      [x, 6.2, z],
      [x - jauh + 0.03, 5.2, z],
    ],
  ),
];
