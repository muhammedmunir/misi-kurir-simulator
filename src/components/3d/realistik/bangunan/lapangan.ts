import * as THREE from "three";
import type { Rect } from "../../world-collision";
import { rawak } from "../bahan";
import type { Lapangan } from "../lapangan";
import { daun } from "./bahagian";
import { Pembina } from "./pembina";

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

/** Kebun sayur: batas bertanah, tiga jenis sayur dan junjung buluh dengan kacang panjang. */
function kebun(b: Pembina, { w, d }: Lapangan, benih: number) {
  const r = rawak(benih);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const z = ((i + 0.5) / n - 0.5) * d;
    b.kotak("cat", [w - 0.5, 0.16, 0.66], [0, 0, z], "#4a3324");
    b.kotak("cat", [w - 0.7, 0.05, 0.48], [0, 0.15, z], "#5b4130");
    const jarak = i === 1 ? 0.55 : 0.42;
    const hijau = ["#4f7f33", "#6f9a3f", "#3f6d3a", "#7a8f3a"][i];
    for (let x = -w / 2 + 0.55; x < w / 2 - 0.45; x += jarak)
      daun(
        b,
        [x + (r() - 0.5) * 0.08, 0.17, z + (r() - 0.5) * 0.1],
        i === 1 ? 8 : 6,
        0.8 + r() * 0.35,
        hijau,
        r(),
        i === 0 ? 1 : 2.6,
      );
    if (i !== 0) continue;
    // Junjung di batas belakang.
    for (let x = -w / 2 + 0.5; x < w / 2 - 0.3; x += 0.8) {
      for (const s of [-1, 1])
        b.kotak("kayu", [0.025, 1.75, 0.025], [x, 0.1, z + s * 0.17], "#b59a5e", { putarX: -s * 0.19 });
      for (let y = 0.5; y < 1.6; y += 0.3) daun(b, [x, y, z], 4, 0.5 + r() * 0.25, "#4d7a36", r(), 2.2);
    }
    b.kotak("kayu", [w - 0.7, 0.03, 0.03], [0, 1.72, z], "#b59a5e");
  }
}

/** Taman kecil: batas bunga berbirai bata, laluan batu dan bangku. */
function taman(b: Pembina, { w, d }: Lapangan, benih: number) {
  const r = rawak(benih);
  for (const s of [-1, 1]) {
    const z = s * (d / 2 - 0.55);
    b.kotak("konkrit", [w - 0.6, 0.2, 0.9], [0, 0, z], "#a4583f");
    b.kotak("cat", [w - 0.84, 0.03, 0.66], [0, 0.19, z], "#4b3627");
    for (let x = -w / 2 + 0.6; x < w / 2 - 0.5; x += 0.36) {
      const zz = z + (r() - 0.5) * 0.34;
      daun(b, [x, 0.2, zz], 5, 0.75 + r() * 0.35, "#477334", r(), 2.2);
      const bunga = ["#d9486b", "#e8b13c", "#e9e2ee", "#c5522f"][Math.floor(r() * 4)];
      for (let i = 0; i < 4; i++)
        b.tambah(
          "cat",
          new THREE.IcosahedronGeometry(0.03 + r() * 0.018, 0).translate(
            x + (r() - 0.5) * 0.24,
            0.4 + r() * 0.14,
            zz + (r() - 0.5) * 0.24,
          ),
          bunga,
        );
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

/** Satu lapangan, berpusat pada asalan. */
export function binaLapangan(l: Lapangan, benih: number) {
  const b = new Pembina(true);
  BINA[l.jenis](b, l, benih);
  return b.siap();
}
