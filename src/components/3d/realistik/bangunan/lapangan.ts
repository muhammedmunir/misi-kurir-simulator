import type { Rect } from "../../world-collision";
import { rawak } from "../bahan";
import type { Lapangan } from "../lapangan";
import { Pembina } from "./pembina";
import { type Tanaman, batas, tanam } from "./tanaman";

const PUTIH = "#e9e6da";
const LANTAI = 0.02;

/** Gelanggang badminton simen dengan garisan rasmi 13.4 × 6.1 m dan dua tiang jaring. */
function badminton(b: Pembina, { w, d }: Lapangan) {
  b.kotak("konkrit", [w, 0.05, d], [0, LANTAI, 0], "#4d7a62");
  const y = LANTAI + 0.05;
  const garis = (lw: number, ld: number, x: number, z: number) => b.kotak("cat", [lw, 0.004, ld], [x, y, z], PUTIH);
  for (const s of [-1, 1]) {
    garis(13.4, 0.04, 0, s * 3.05);
    garis(13.4, 0.04, 0, s * 2.59);
    garis(0.04, 6.1, s * 6.7, 0);
    garis(0.04, 6.1, s * 5.94, 0);
    garis(0.04, 6.1, s * 1.98, 0);
    garis(4.72, 0.04, s * 4.34, 0);
    b.tiang("besi", 0.03, 1.55, [0, y, s * 3.05], "#c9ccc8", 10);
    b.kotak("besi", [0.34, 0.05, 0.34], [0, y, s * 3.05], "#3a4144");
  }
}

/** Padang kecil: dua gol besi, tanah gondol dilukis oleh peta tanah. */
function bola(b: Pembina, { w }: Lapangan) {
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.6);
    for (const z of [-1.3, 1.3]) {
      b.tiang("besi", 0.04, 1.8, [x, 0, z], PUTIH, 10);
      b.kotak("besi", [0.05, 0.05, 0.05], [x + s * 0.75, 0, z], PUTIH);
      b.kotak("besi", [0.04, 1.95, 0.04], [x + s * 0.375, -0.08, z], PUTIH, { putarZ: s * 0.395 });
    }
    b.kotak("besi", [0.08, 0.08, 2.68], [x, 1.78, 0], PUTIH);
    b.kotak("besi", [0.04, 0.04, 2.6], [x + s * 0.75, 0.02, 0], PUTIH);
  }
}

/** Kebun sayur: kacang panjang pada junjung buluh, sawi, kubis dan cili di atas batas tanah gembur. */
function kebun(b: Pembina, { w, d }: Lapangan, benih: number) {
  const r = rawak(benih);
  const baris = [
    ["kacang", 0.4],
    ["sawi", 0.36],
    ["kubis", 0.52],
    ["cili", 0.55],
  ] as const satisfies readonly (readonly [Tanaman, number])[];
  for (const [i, [jenis, jarak]] of baris.entries()) {
    const z = ((i + 0.5) / baris.length - 0.5) * d;
    batas(b, w - 0.5, 0.82, 0.17, z, r);
    for (let x = -w / 2 + 0.5; x < w / 2 - 0.4; x += jarak)
      if (r() > 0.05) tanam(b, jenis, [x + (r() - 0.5) * 0.08, 0.14, z + (r() - 0.5) * 0.1], r);
    if (i !== 0) continue;
    // Junjung di batas belakang.
    for (let x = -w / 2 + 0.5; x < w / 2 - 0.3; x += 0.8)
      for (const s of [-1, 1])
        b.kotak("kayu", [0.025, 1.75, 0.025], [x, 0.1, z + s * 0.17], "#b59a5e", { putarX: -s * 0.19 });
    b.kotak("kayu", [w - 0.7, 0.03, 0.03], [0, 1.72, z], "#b59a5e");
  }
}

/** Taman kecil: batas bunga berbirai bata, laluan batu dan bangku. */
function taman(b: Pembina, { w, d }: Lapangan, benih: number) {
  const r = rawak(benih);
  for (const s of [-1, 1]) {
    const z = s * (d / 2 - 0.55);
    b.kotak("konkrit", [w - 0.6, 0.2, 0.9], [0, 0, z], "#a4583f");
    b.dalam(0, 0.15, z, 0, () => batas(b, w - 0.8, 0.72, 0.09, 0, r));
    // Bunga ditanam berkelompok mengikut warna, bukan bercampur satu demi satu.
    for (let x = -w / 2 + 0.55; x < w / 2 - 0.45; x += 0.24) {
      const warna = Math.floor((x + w) / 1.3 + (s > 0 ? 2 : 0)) % 4;
      tanam(b, `bunga${warna}` as Tanaman, [x, 0.21, z + (r() - 0.5) * 0.42], r);
    }
  }
  for (let x = -w / 2 + 0.6; x < w / 2 - 0.4; x += 0.78)
    b.kotak("konkrit", [0.66, 0.05, 0.62 + r() * 0.12], [x, 0, (r() - 0.5) * 0.14], "#b9b3a4", {
      putarY: (r() - 0.5) * 0.16,
    });
  const z = -d / 2 + 1.42;
  for (const s of [-1, 1]) b.kotak("konkrit", [0.12, 0.42, 0.4], [s * 0.62, 0, z], "#aba698");
  for (let i = 0; i < 3; i++) b.kotak("kayu", [1.6, 0.04, 0.12], [0, 0.42, z - 0.14 + i * 0.14], "#7d5a39");
}

const BINA = { badminton, bola, kebun, taman };

/** Bahagian pejal lapangan dalam koordinat dunia: tiang jaring, gol, batas dan bangku. */
export function perabotLapangan(l: Lapangan): Rect[] {
  const { w, d } = l;
  const setempat: (readonly [number, number, number, number])[] =
    l.jenis === "badminton"
      ? [-1, 1].map((s) => [0, s * 3.05, 0.34, 0.34] as const)
      : l.jenis === "bola"
        ? [-1, 1].flatMap((s) => [-1.3, 1.3].map((z) => [s * (w / 2 - 0.3), z, 0.7, 0.12] as const))
        : l.jenis === "kebun"
          ? [0, 1, 2, 3].map((i) => [0, ((i + 0.5) / 4 - 0.5) * d, w - 0.5, 0.66] as const)
          : [
              ...[-1, 1].map((s) => [0, s * (d / 2 - 0.55), w - 0.6, 0.9] as const),
              [0, -d / 2 + 1.42, 1.6, 0.4] as const,
            ];
  return setempat.map(([x, z, lebar, dalam]) => {
    // Putaran 90° pada paksi y: (x, z) menjadi (z, −x).
    const [px, pz, a, b] = l.putar ? [l.x + z, l.z - x, dalam, lebar] : [l.x + x, l.z + z, lebar, dalam];
    return { minX: px - a / 2, maxX: px + a / 2, minZ: pz - b / 2, maxZ: pz + b / 2 };
  });
}

/** Satu lapangan, berpusat pada asalan. `dekat`: daun dan kelopak penuh. */
export function binaLapangan(l: Lapangan, benih: number, dekat = false) {
  const b = new Pembina(dekat);
  BINA[l.jenis](b, l, benih);
  return b.siap();
}
