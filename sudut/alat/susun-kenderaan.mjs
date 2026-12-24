// node sudut/alat/susun-kenderaan.mjs [id ...]
// Pecahkan kenderaan Mint (CC0) kepada badan, stereng, roda dan topeng (kaca, pintu, lampu, cat)
// supaya setiap bahagian boleh bergerak dalam permainan. Ukuran wilayah dibuat pada model asal.
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import * as T from "three";
import { bacaGlb, penulis } from "./rangka.mjs";

await MeshoptSimplifier.ready;
const SASAR = "public/aset/jalan/";
const DATA = "src/components/3d/realistik/kenderaan-data.json";
const bulat = (v) => +v.toFixed(4);

/*
 * Semua ukuran dalam unit model Mint: hadapan +z, atas +y, kiri +x.
 * skala   [x, y, z] kepada meter; roda sentiasa diskala seragam supaya kekal bulat.
 * roda    [z, y, jejari, |x| dalam, |x| luar]
 * kaca    sisi: poligon (z,y); depan dan belakang: [y bawah, |x| bawah, y atas, |x| atas]
 * cermin  |x| paling luar bagi kaca sisi; di luar itu ialah cermin sisi
 * lampu   [y bawah, y atas, |x| dalam, |x| luar, z paling dekat dengan tengah]
 * plat    ketinggian plat nombor [depan, belakang]; z dicari pada permukaan badan, atau {y, z} dalam meter
 * ekor    ketinggian lampu belakang tambahan bagi model yang kantanya tidak merah
 * buang   segi tiga yang tidak dipakai langsung
 * cuci    kawasan tulisan atau lencana yang ditutup dengan warna sekeliling: [x0,x1,y0,y1,z0,z1]
 */
const KERETA = {
  hatchback: {
    fail: "r1/mint/beige-hatchback-car",
    plat: [-0.155, -0.1],
    cermin: 0.38,
    skala: [1.94, 2.1, 2.105],
    roda: [
      [0.565, -0.225, 0.155, 0.25, 0.46],
      [-0.62, -0.225, 0.155, 0.25, 0.46],
    ],
    kaca: {
      sisi: [
        [
          [0.375, 0.06],
          [0.3, 0.12],
          [0.1, 0.235],
          [-0.18, 0.265],
          [-0.45, 0.245],
          [-0.6, 0.17],
          [-0.63, 0.13],
          [-0.5, 0.105],
        ],
      ],
      depan: [0.085, 0.3, 0.255, 0.245],
      belakang: [0.115, 0.27, 0.235, 0.24],
    },
    pintu: [
      [0.355, -0.26],
      [0.355, 0.06],
      [0.3, 0.12],
      [0.1, 0.24],
      [-0.115, 0.268],
      [-0.115, -0.26],
    ],
    lampu: { depan: [-0.09, -0.02, 0.24, 0.36, 0.72], belakang: [0.01, 0.08, 0.27, 0.36, 0.74] },
    cat: "krim",
  },
  sedan: {
    fail: "r4/mint/blue-sedan-car",
    plat: [-0.105, 0.05],
    cermin: 0.365,
    skala: [2.2, 2.37, 2.37],
    roda: [
      [0.59, -0.17, 0.13, 0.22, 0.42],
      [-0.515, -0.17, 0.13, 0.22, 0.42],
    ],
    kaca: {
      sisi: [
        [
          [0.365, 0.095],
          [0.27, 0.18],
          [0.12, 0.25],
          [-0.1, 0.265],
          [-0.35, 0.24],
          [-0.48, 0.18],
          [-0.47, 0.125],
        ],
      ],
      depan: [0.11, 0.29, 0.26, 0.23],
      belakang: [0.16, 0.24, 0.26, 0.24],
    },
    pintu: [
      [0.42, -0.19],
      [0.42, 0.09],
      [0.27, 0.185],
      [0.12, 0.255],
      [-0.08, 0.27],
      [-0.08, -0.19],
    ],
    lampu: { depan: [-0.04, 0.02, 0.17, 0.34, 0.7], belakang: [0.035, 0.12, 0.17, 0.33, 0.76] },
    cat: "biru",
  },
  teksi: {
    fail: "r4/mint/white-taxi-sedan",
    plat: [-0.165, -0.08],
    cermin: 0.4,
    skala: [2.2, 2.2, 2.37],
    roda: [
      [0.555, -0.225, 0.155, 0.22, 0.42],
      [-0.51, -0.225, 0.155, 0.22, 0.42],
    ],
    kaca: {
      sisi: [
        [
          [0.25, 0.08],
          [0.24, 0.14],
          [0.14, 0.24],
          [-0.055, 0.24],
          [-0.055, 0.075],
        ],
        [
          [-0.1, 0.24],
          [-0.33, 0.24],
          [-0.44, 0.08],
          [-0.105, 0.075],
        ],
      ],
      depan: [0.09, 0.3, 0.265, 0.25],
      belakang: [0.1, 0.29, 0.265, 0.25],
    },
    lampu: { depan: [-0.075, -0.005, 0.16, 0.36, 0.7], belakang: [-0.07, 0.015, 0.27, 0.36, 0.72] },
    cat: "putih",
  },
  suv: {
    fail: "r4/mint/white-suv",
    plat: [-0.2, -0.03],
    cermin: 0.41,
    skala: [2.1, 2.2, 2.42],
    roda: [
      [0.58, -0.225, 0.18, 0.24, 0.46],
      [-0.555, -0.225, 0.18, 0.24, 0.46],
    ],
    kaca: {
      sisi: [
        [
          [0.36, 0.14],
          [0.27, 0.24],
          [0.17, 0.32],
          [0.05, 0.335],
          [-0.45, 0.34],
          [-0.6, 0.31],
          [-0.67, 0.2],
          [-0.6, 0.175],
          [-0.2, 0.15],
        ],
      ],
      depan: [0.16, 0.32, 0.335, 0.26],
      belakang: [0.18, 0.25, 0.305, 0.25],
    },
    lampu: { depan: [0.03, 0.08, 0.21, 0.37, 0.7], belakang: [0.065, 0.125, 0.27, 0.37, 0.78] },
    cat: "putih",
  },
  "van-kecil": {
    fail: "r1/mint/compact-cargo-van",
    plat: [-0.215, -0.2],
    cermin: 0.405,
    skala: [2.2, 2.2, 2.526],
    roda: [
      [0.59, -0.31, 0.165, 0.22, 0.44],
      [-0.635, -0.31, 0.165, 0.22, 0.44],
    ],
    kaca: {
      sisi: [
        [
          [0.37, 0.17],
          [0.34, 0.23],
          [0.22, 0.32],
          [0.12, 0.385],
          [-0.05, 0.405],
          [-0.12, 0.395],
          [-0.14, 0.3],
          [-0.135, 0.17],
          [-0.1, 0.125],
          [0.36, 0.11],
        ],
      ],
      depan: [0.125, 0.365, 0.405, 0.33],
    },
    lampu: { depan: [-0.08, 0.05, 0.25, 0.4, 0.7], belakang: [-0.05, 0.155, 0.32, 0.41, 0.82] },
    cat: "putih",
  },
  van: {
    fail: "r4/mint/white-delivery-van",
    plat: [-0.29, -0.13],
    cermin: 0.37,
    skala: [2.35, 2.35, 2.526],
    roda: [
      [0.645, -0.325, 0.125, 0.22, 0.42],
      [-0.595, -0.325, 0.125, 0.22, 0.42],
    ],
    kaca: {
      sisi: [
        [
          [0.65, -0.02],
          [0.52, 0.13],
          [0.42, 0.235],
          [0.3, 0.245],
          [0.275, 0.23],
          [0.3, 0.08],
          [0.33, 0.045],
          [0.55, 0],
        ],
      ],
      depan: [0.03, 0.3, 0.25, 0.28],
    },
    pintu: [
      [0.575, -0.3],
      [0.575, 0.06],
      [0.52, 0.145],
      [0.42, 0.255],
      [0.235, 0.265],
      [0.235, -0.3],
    ],
    lampu: { depan: [-0.17, -0.07, 0.2, 0.34, 0.75], belakang: [-0.17, 0.01, 0.29, 0.36, 0.85] },
    cat: "putih",
  },
  lori: {
    fail: "r4/mint/mini-cargo-truck",
    plat: [-0.29, -0.13],
    cermin: 0.4,
    skala: [2.5, 2.5, 2.56],
    // Kabin kekal; katil diregang supaya panjang keseluruhan 6.6 m.
    regang: [0.2, 4.07],
    roda: [
      [0.5, -0.315, 0.155, 0.2, 0.46],
      [-0.515, -0.315, 0.155, 0.2, 0.46],
    ],
    kaca: {
      sisi: [
        [
          [0.795, 0.11],
          [0.79, 0.2],
          [0.73, 0.31],
          [0.67, 0.405],
          [0.36, 0.41],
          [0.345, 0.395],
          [0.345, 0.19],
          [0.38, 0.17],
          [0.62, 0.165],
          [0.7, 0.125],
        ],
      ],
      depan: [0.085, 0.31, 0.43, 0.28],
    },
    pintu: [
      [0.8, -0.2],
      [0.805, 0.12],
      [0.795, 0.21],
      [0.73, 0.32],
      [0.67, 0.425],
      [0.32, 0.43],
      [0.32, -0.2],
    ],
    lampu: { depan: [-0.14, -0.03, 0.215, 0.325, 0.75], belakang: [-0.3, -0.15, 0.2, 0.42, 0.9] },
    cat: "putih",
  },
};

/*
 * Kenderaan dua roda. `stereng(x,y,z)` benar bagi segi tiga yang membelok bersama hendal.
 * paksi   [z bawah, y bawah, z atas, y atas]
 */
const DUA = {
  "gen-2-matic": {
    fail: "r1/mint/modern-commuter-scooter",
    plat: [null, -0.17],
    skala: [0.95, 0.95, 0.95],
    roda: [
      [0.69, -0.475, 0.24, 0, 0.09],
      [-0.61, -0.455, 0.24, 0, 0.09],
    ],
    paksi: [0.69, -0.475, 0.37, 0.4],
    stereng: (x, y, z) =>
      y > 0.36 ? z > 0.12 : y > 0.31 ? z > 0.12 && Math.abs(x) > 0.2 : y < -0.06 && z > 0.45 && Math.abs(x) < 0.16,
    genggam: [0.325, 0.445, 0.3],
    tapak: [0.17, -0.29, 0.12],
    pelana: [0.19, -0.2],
    lampu: { depan: [0.38, 0.51, 0, 0.09, 0.42], belakang: [-0.05, 0.12, 0, 0.2, 0.78] },
    cuci: [
      [-0.06, 0.06, 0.2, 0.34, 0.3, 0.8],
      [-0.24, -0.06, 0.16, 0.28, 0.3, 0.8],
    ],
    cat: "perak",
  },
  "e-moto-pantas": {
    fail: "r4/mint/mint-green-retro-scooter",
    plat: [null, -0.24],
    skala: [0.92, 0.92, 0.92],
    roda: [
      [0.71, -0.505, 0.24, 0, 0.09],
      [-0.6, -0.505, 0.235, 0, 0.09],
    ],
    paksi: [0.71, -0.505, 0.37, 0.4],
    stereng: (x, y, z) =>
      y > 0.35 ? z > 0.1 : y > 0.3 ? z > 0.1 && Math.abs(x) > 0.24 : y < -0.1 && z > 0.45 && Math.abs(x) < 0.17,
    genggam: [0.4, 0.435, 0.27],
    tapak: [0.17, -0.34, 0.1],
    pelana: [0.2, -0.22],
    lampu: { depan: [0.37, 0.56, 0, 0.1, 0.42], belakang: [-0.16, -0.02, 0, 0.12, 0.78] },
    cuci: [
      [-0.06, 0.09, 0.21, 0.34, 0.3, 0.8],
      [-0.26, -0.06, 0.12, 0.26, 0.3, 0.8],
    ],
    cat: "hijau",
  },
  "e-moto-prestasi": {
    fail: "r4/mint/electric-motorcycle",
    plat: [null, { y: 0.74, z: -0.77 }],
    ekor: 0.42,
    skala: [0.8, 0.8, 0.86],
    roda: [
      [0.64, -0.375, 0.36, 0, 0.09],
      [-0.57, -0.365, 0.38, 0, 0.17, 0.09],
    ],
    paksi: [0.62, -0.4, 0.46, 0.45],
    stereng: (x, y, z) =>
      y > 0.36 ? z > 0.42 || (z > 0.3 && Math.abs(x) > 0.22) : z > 0.62 - 0.19 * (y + 0.4) - 0.075,
    genggam: [0.4, 0.42, 0.4],
    tapak: [0.27, -0.29, -0.1],
    pelana: [0.4, -0.3],
    lampu: { depan: [0.33, 0.43, 0, 0.14, 0.6], belakang: [0.2, 0.5, 0, 0.12, 0.72] },
    cat: "putih",
  },
  "motor-150": {
    fail: "r4/mint/blue-street-motorbike",
    plat: [null, { y: 0.63, z: -0.83 }],
    ekor: 0.235,
    skala: [0.9, 0.9, 0.95],
    roda: [
      [0.65, -0.375, 0.31, 0, 0.09],
      [-0.645, -0.375, 0.31, 0, 0.1],
    ],
    paksi: [0.655, -0.36, 0.42, 0.42],
    stereng: (x, y, z) =>
      y > 0.4
        ? z > 0.12 && z < 0.44 && Math.abs(x) > 0.07
        : y < -0.1
          ? z > 0.36
          : y < 0.1 && Math.abs(x) < 0.13 && z > 0.655 - 0.3 * (y + 0.36) - 0.07,
    genggam: [0.38, 0.48, 0.3],
    tapak: [0.19, -0.385, -0.1],
    pelana: [0.24, -0.27],
    lampu: { depan: [0.17, 0.28, 0.03, 0.18, 0.5], belakang: [0.15, 0.32, 0, 0.12, 0.75] },
    cat: "biru",
  },
  "sport-250": {
    fail: "r4/mint/red-sport-bike-motorcycle",
    plat: [null, { y: 0.72, z: -0.93 }],
    ekor: 0.36,
    skala: [0.9, 0.9, 0.97],
    roda: [
      [0.65, -0.325, 0.31, 0, 0.09],
      [-0.65, -0.325, 0.31, 0, 0.1],
    ],
    paksi: [0.645, -0.3, 0.46, 0.42],
    stereng: (x, y, z) =>
      (y < (z > 0.58 ? 0.07 : 0) && Math.abs(x) < 0.125 && z > (y < -0.12 ? 0.42 : 0.52)) ||
      (y > 0.355 && y < 0.47 && Math.abs(x) > 0.2 && z < 0.46 && z > 0.22),
    genggam: [0.38, 0.41, 0.38],
    tapak: [0.18, -0.29, -0.12],
    pelana: [0.31, -0.26],
    lampu: { depan: [0.15, 0.26, 0.03, 0.2, 0.5], belakang: [0.2, 0.42, 0, 0.12, 0.75] },
    cat: "merah",
  },
  "kapcai-110": {
    fail: "r1/mint/red-commuter-motorcycle",
    plat: [null, 0.04],
    skala: [0.86, 0.86, 0.9],
    roda: [
      [0.647, -0.33, 0.315, 0, 0.09],
      [-0.647, -0.34, 0.315, 0, 0.1],
    ],
    paksi: [0.647, -0.333, 0.37, 0.47],
    stereng: (_, y, z) => (y < -0.02 ? z > 0.33 : y > 0.44 ? z > 0.1 : z > 0.647 - 0.345 * (y + 0.333) - 0.055),
    // Tangki, kepala silinder tegak dan bingkai atas diganti badan kapcai (realistik/kapcai.ts).
    buang: (_, y, z) =>
      z > -0.19 && z < 0.4 && y > (z > 0 ? -0.14 : -0.02) && !(z > 0.647 - 0.345 * (y + 0.333) - 0.055) && y < 0.45,
    genggam: [0.4, 0.61, 0.215],
    tapak: [0.2, -0.29, -0.06],
    pelana: [0.29, -0.4],
    lampu: { depan: [0.26, 0.47, 0, 0.11, 0.5], belakang: [0.14, 0.25, 0, 0.1, 0.8] },
    cat: "merah",
  },
  basikal: {
    fail: "r1/mint/city-commuter-bicycle",
    songsang: true,
    skala: [0.85, 0.85, 0.92],
    roda: [
      [0.55, -0.28, 0.395, 0, 0.046],
      [-0.55, -0.28, 0.395, 0, 0.046],
    ],
    paksi: [0.55, -0.28, 0.4, 0.45],
    stereng: (_, y, z) => (y > 0.36 ? z > 0.1 : y < 0.1 ? z > 0.36 : z > 0.55 - 0.2 * (y + 0.28) - 0.055 && z > 0.3),
    genggam: [0.32, 0.59, 0.25],
    pelana: [0.52, -0.25],
    // Engkol asal menghala ke bawah di kedua-dua sisi; permainan melukis engkol dan pedal yang berpusing.
    buang: (x, y, z) =>
      (Math.abs(x) > 0.088 && Math.hypot(z + 0.065, y + 0.285) < 0.3 && y < -0.13) ||
      (Math.abs(x) > 0.1 && y > -0.13 && y < -0.06) ||
      // Bakul rotan: basikal membawa kotak kurier yang sama seperti motor.
      (y > 0.155 && z < -0.435),
    engkol: [-0.065, -0.285, 0.19],
    lampu: { depan: [0.3, 0.42, 0, 0.08, 0.42], belakang: [-0.06, 0.02, 0, 0.08, 0.86] },
    cat: "hijau",
  },
};

const dalamPoligon = (poli, a, b) => {
  let d = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [x1, y1] = poli[i];
    const [x2, y2] = poli[j];
    if (y1 > b !== y2 > b && a < ((x2 - x1) * (b - y1)) / (y2 - y1) + x1) d = !d;
  }
  return d;
};
const dalamTrapezium = ([yb, xb, ya, xa], x, y) =>
  y > yb && y < ya && Math.abs(x) < xb + ((xa - xb) * (y - yb)) / (ya - yb);

/** 1 bagi piksel yang masih memakai warna cat asal. */
const CAT = {
  perak: (_, s, v) => T.MathUtils.smoothstep(v, 0.26, 0.4) * (1 - T.MathUtils.smoothstep(s, 0.3, 0.45)),
  putih: (_, s, v) => T.MathUtils.smoothstep(v, 0.42, 0.62) * (1 - T.MathUtils.smoothstep(s, 0.12, 0.24)),
  krim: (_, s, v) => T.MathUtils.smoothstep(v, 0.4, 0.55) * (1 - T.MathUtils.smoothstep(s, 0.4, 0.55)),
  biru: (h, s, v) =>
    h > 170 && h < 250 ? T.MathUtils.smoothstep(s, 0.22, 0.4) * T.MathUtils.smoothstep(v, 0.06, 0.16) : 0,
  hijau: (h, s, v) =>
    h > 90 && h < 190 ? T.MathUtils.smoothstep(s, 0.08, 0.18) * T.MathUtils.smoothstep(v, 0.2, 0.36) : 0,
  merah: (h, s, v) =>
    h > 340 || h < 18 ? T.MathUtils.smoothstep(s, 0.45, 0.65) * T.MathUtils.smoothstep(v, 0.12, 0.25) : 0,
};
function hsv(r, g, b) {
  const v = Math.max(r, g, b);
  const c = v - Math.min(r, g, b);
  if (!c) return [0, 0, v / 255];
  const h = v === r ? ((g - b) / c) % 6 : v === g ? (b - r) / c + 2 : (r - g) / c + 4;
  return [(h * 60 + 360) % 360, c / v, v / 255];
}

const mentahImej = async (d, px) => {
  const { data } = await sharp(d)
    .resize(px, px, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return data;
};

/** Lukis segi tiga dalam ruang UV; `kerja(teksel, x,y,z, nx,ny,nz)` dipanggil bagi setiap teksel. */
function raster(N, UV, P, NM, I, kerja) {
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]];
    const u = v.map((k) => [UV[k * 2] * N, UV[k * 2 + 1] * N]);
    const luas = (u[1][0] - u[0][0]) * (u[2][1] - u[0][1]) - (u[2][0] - u[0][0]) * (u[1][1] - u[0][1]);
    if (Math.abs(luas) < 1e-9) continue;
    const [x0, x1] = [Math.min(...u.map((k) => k[0])), Math.max(...u.map((k) => k[0]))];
    const [y0, y1] = [Math.min(...u.map((k) => k[1])), Math.max(...u.map((k) => k[1]))];
    // Tepi dilebarkan satu teksel supaya sempadan pulau UV tidak kosong.
    const lebar = 1.2 / Math.sqrt(Math.abs(luas));
    for (let y = Math.floor(y0 - 1); y <= y1 + 1; y++)
      for (let x = Math.floor(x0 - 1); x <= x1 + 1; x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        const b = ((px - u[0][0]) * (u[2][1] - u[0][1]) - (u[2][0] - u[0][0]) * (py - u[0][1])) / luas;
        const c = ((u[1][0] - u[0][0]) * (py - u[0][1]) - (px - u[0][0]) * (u[1][1] - u[0][1])) / luas;
        const a = 1 - b - c;
        if (Math.min(a, b, c) < -lebar) continue;
        const w = [a, b, c];
        const s = (A, k) => A[v[0] * 3 + k] * w[0] + A[v[1] * 3 + k] * w[1] + A[v[2] * 3 + k] * w[2];
        const o = (((y % N) + N) % N) * N + (((x % N) + N) % N);
        kerja(o, s(P, 0), s(P, 1), s(P, 2), s(NM, 0), s(NM, 1), s(NM, 2), Math.min(a, b, c) >= 0, t / 3);
      }
  }
}

/** Padankan pusat dan jejari roda pada bunga tayar sebenar supaya putaran tidak bergoyang. */
function padanBulatan(P, [z, y, r, x0, x1, ...baki], [bawah, longgar]) {
  for (let ulang = 0; ulang < 4; ulang++) {
    const jauh = new Map();
    for (let i = 0; i < P.length; i += 3) {
      const [dz, dy] = [P[i + 2] - z, P[i + 1] - y];
      const d = Math.hypot(dz, dy);
      // Separuh bawah sahaja: bahagian atas bercampur dengan spatbor dan gerbang.
      if (
        Math.abs(P[i]) > x1 ||
        Math.abs(P[i]) < x0 ||
        dy > -r * bawah ||
        d > r * (1 + longgar) ||
        d < r * (1 - longgar)
      )
        continue;
      const s = Math.floor((Math.atan2(dy, dz) / Math.PI) * 24);
      if (!jauh.has(s) || jauh.get(s)[2] < d) jauh.set(s, [P[i + 2], P[i + 1], d]);
    }
    const A = new T.Matrix3().set(0, 0, 0, 0, 0, 0, 0, 0, 0);
    const b = new T.Vector3();
    const e = A.elements;
    for (const [a, c] of jauh.values()) {
      const v = [a, c, 1];
      const k = a * a + c * c;
      for (let m = 0; m < 3; m++) for (let n = 0; n < 3; n++) e[n * 3 + m] += v[m] * v[n];
      b.add(new T.Vector3(a * k, c * k, k));
    }
    const h = b.applyMatrix3(A.invert());
    [z, y] = [h.x / 2, h.y / 2];
    r = Math.sqrt(h.z + z * z + y * y);
  }
  return [z, y, r, x0, x1, ...baki];
}

/** Titik paling hujung (z) atau paling tinggi (y) yang dilalui garis lurus melalui badan. */
function tembak(P, I, paksi, a, b, arah) {
  const [u, v] = paksi === 2 ? [0, 1] : [0, 2];
  let hasil = null;
  for (let t = 0; t < I.length; t += 3) {
    const [p, q, s] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    const d = (P[q + u] - P[p + u]) * (P[s + v] - P[p + v]) - (P[s + u] - P[p + u]) * (P[q + v] - P[p + v]);
    if (Math.abs(d) < 1e-12) continue;
    const m = ((a - P[p + u]) * (P[s + v] - P[p + v]) - (P[s + u] - P[p + u]) * (b - P[p + v])) / d;
    const n = ((P[q + u] - P[p + u]) * (b - P[p + v]) - (a - P[p + u]) * (P[q + v] - P[p + v])) / d;
    if (m < 0 || n < 0 || m + n > 1) continue;
    const h = P[p + paksi] * (1 - m - n) + P[q + paksi] * m + P[s + paksi] * n;
    if (hasil === null || h * arah > hasil * arah) hasil = h;
  }
  return hasil;
}

async function susun(id, k, dua) {
  const glb = bacaGlb(`assets-src/${k.fail}.glb`);
  const pr = glb.g.meshes[0].primitives[0];
  const P = glb.nombor(pr.attributes.POSITION);
  const NM = glb.nombor(pr.attributes.NORMAL);
  const UV = glb.nombor(pr.attributes.TEXCOORD_0);
  const I = Uint32Array.from(glb.mentah(pr.indices));
  if (k.songsang)
    for (const A of [P, NM])
      for (let i = 0; i < A.length; i += 3) {
        A[i] *= -1;
        A[i + 2] *= -1;
      }
  const nod = glb.g.nodes.find((n) => n.mesh !== undefined);
  if (nod.matrix || nod.rotation?.some((v, i) => Math.abs(v - (i === 3 ? 1 : 0)) > 1e-4))
    throw new Error(`${id}: nod berputar`);

  k.roda = k.roda.map((w) => padanBulatan(P, w, dua ? [0, 0.12] : [0.4, 0.05]));

  // Separuh lebar tayar motor, diukur pada bahagian bawah tayar yang tidak bersentuhan dengan garpu.
  if (dua)
    for (const w of k.roda) {
      const [z, y, r] = w;
      const x = [];
      for (let i = 0; i < P.length; i += 3) {
        const j = Math.hypot(P[i + 2] - z, P[i + 1] - y);
        if (j > r * 0.8 && j < r * 0.98 && P[i + 1] < y - r * 0.55 && Math.abs(P[i]) < 0.13) x.push(Math.abs(P[i]));
      }
      x.sort((a, b) => a - b);
      w.lebar = x[Math.floor(x.length * 0.96)];
    }

  // Kelaskan setiap segi tiga kepada satu bahagian.
  const bahagian = { badan: [] };
  if (dua) Object.assign(bahagian, { stereng: [] });
  else for (const n of ["depan", "belakang"]) for (const s of ["kiri", "kanan"]) bahagian[`roda-${n}-${s}`] = [];
  const kelas = new Uint8Array(I.length / 3);
  const namaBahagian = Object.keys(bahagian);
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]];
    const c = [0, 1, 2].map((a) => (P[v[0] * 3 + a] + P[v[1] * 3 + a] + P[v[2] * 3 + a]) / 3);
    let ke = "badan";
    if (k.buang?.(...c)) continue;
    k.roda.forEach(([z, y, r, x0, x1, hab = x1], i) => {
      // Semua bucu mesti berada dalam silinder supaya gerbang roda tidak turut berputar.
      const jauh = Math.max(...v.map((q) => Math.hypot(P[q * 3 + 2] - z, P[q * 3 + 1] - y)));
      const x = Math.abs(c[0]);
      if (dua) {
        // Roda motor dibentuk semula dalam permainan; garpu dan mudguard di luar lebar tayar kekal pada badan.
        const luas = Math.max(...v.map((q) => Math.abs(P[q * 3])));
        const tayar = jauh < r * 1.012 && luas < k.roda[i].lebar * 1.04;
        const cebis = jauh < r * 1.04 && c[1] < y - r * 0.4 && luas < k.roda[i].lebar * 1.3;
        if (tayar || cebis) ke = "";
        return;
      }
      if (x < x0 || x > (jauh > r * 0.72 ? x1 : hab)) return;
      if (jauh > r * 1.04) {
        // Cebisan tayar yang tidak cukup rapat dibuang, bukan dibiarkan tergantung pada badan.
        if (jauh < r * 1.3 && c[1] < y - r * 0.55) ke = "";
        return;
      }
      const n = i ? "belakang" : "depan";
      ke = `roda-${n}-${c[0] > 0 ? "kiri" : "kanan"}`;
    });
    if (!ke) continue;
    if (ke === "badan" && dua && k.stereng(...c)) ke = "stereng";
    kelas[t / 3] = namaBahagian.indexOf(ke);
    bahagian[ke].push(...v);
  }

  // Meter: tanah pada y = 0, tengah badan pada z = 0.
  let [y0, z0, z1] = [9, 9, -9];
  for (const [, y, r] of k.roda) y0 = Math.min(y0, y - r);
  for (let i = 0; i < P.length; i += 3) {
    z0 = Math.min(z0, P[i + 2]);
    z1 = Math.max(z1, P[i + 2]);
  }
  const [sx, sy, sz] = k.skala;
  const [potong, sBelakang] = k.regang ?? [0, sz];
  const zMentah = (z) => (z - potong) * (z > potong ? sz : sBelakang);
  const tengah = dua ? 0 : (zMentah(z0) + zMentah(z1)) / 2;
  const kz = (z) => zMentah(z) - tengah;
  const ky = (y) => (y - y0) * sy;
  const roda = k.roda.map(({ 0: z, 1: y, 2: r, 4: x1, lebar }) => ({
    ...(lebar && { l: bulat(lebar * sx) }),
    z: kz(z),
    y: r * sy,
    r: r * sy,
    mz: z,
    my: y,
    x: (k.trek ?? x1 - 0.09) * sx,
  }));

  // Topeng dan tekstur
  const N = 1024;
  const topeng = new Uint8Array(N * N * 4);
  const ada = new Uint8Array(N * N);
  const padaRoda = new Uint8Array(N * N);
  const imej = (t) => glb.imej(glb.g.textures[t.index].source);
  const b = glb.g.materials[0];
  const pbr = b.pbrMetallicRoughness;
  const PX = 2048;
  const warna = await mentahImej(imej(pbr.baseColorTexture), PX);
  const orm = await mentahImej(imej(pbr.metallicRoughnessTexture), 1024);
  const normal = await mentahImej(imej(b.normalTexture), PX);
  const dalamLampu = ([a, c, x0, x1, z], x, y, zz) => y > a && y < c && Math.abs(x) >= x0 && Math.abs(x) < x1 && zz > z;
  raster(N, UV, P, NM, I, (o, x, y, z, nx, _, nz, dalam, t) => {
    if (ada[o] && !dalam) return;
    if (dalam) ada[o] = 1;
    const badan = kelas[t] === 0;
    if (namaBahagian[kelas[t]].startsWith("roda")) padaRoda[o] = 1;
    const sisi = Math.abs(nx) > 0.5 && Math.abs(x) > 0.18;
    let kaca = 0;
    if (badan && k.kaca) {
      if (sisi && Math.abs(x) < k.cermin && k.kaca.sisi.some((p) => dalamPoligon(p, z, y))) kaca = 255;
      if (k.kaca.depan && nz > 0.15 && z > 0 && !sisi && dalamTrapezium(k.kaca.depan, x, y)) kaca = 255;
      if (k.kaca.belakang && nz < -0.15 && !sisi && z < -0.2 && dalamTrapezium(k.kaca.belakang, x, y)) kaca = 255;
    }
    const pintu = badan && k.pintu && Math.abs(x) > 0.18 && dalamPoligon(k.pintu, z, y) ? 255 : 0;
    const l = k.lampu;
    const lampu = dalamLampu(l.depan, x, y, z) && nz > 0 ? 255 : dalamLampu(l.belakang, x, y, -z) && nz < 0 ? 255 : 0;
    topeng.set([kaca, pintu, lampu, 0], o * 4);
  });
  for (const [x0, x1, a, c, za, zb] of k.cuci ?? []) {
    // Warna ganti ialah median piksel di luar tepi kotak itu.
    const M = 0.03;
    const [sm, so, isi, isiO] = [[], [], [], []];
    const pilih = (senaraiDalam, senaraiLuar) => (o, x, y, z) => {
      if (z < za || z > zb || y < a - M || y > c + M || x < x0 - M || x > x1 + M) return;
      (y > a && y < c && x > x0 && x < x1 ? senaraiDalam : senaraiLuar).push(o);
    };
    raster(PX, UV, P, NM, I, pilih(isi, sm));
    raster(1024, UV, P, NM, I, pilih(isiO, so));
    const med = (d, s, q) => s.map((o) => d[o * 3 + q]).sort((m, n) => m - n)[s.length >> 1];
    const [mw, mn, mo] = [
      [warna, sm],
      [normal, sm],
      [orm, so],
    ].map(([d, s]) => [0, 1, 2].map((q) => med(d, s, q)));
    for (const o of isi) {
      warna.set(mw, o * 3);
      normal.set(mn, o * 3);
    }
    for (const o of isiO) orm.set(mo, o * 3);
  }
  // Cat: warna rujukan dikira supaya permainan boleh menukar warna tanpa menghilangkan kotoran asal.
  const kecil = await sharp(warna, { raw: { width: PX, height: PX, channels: 3 } })
    .resize(N, N)
    .raw()
    .toBuffer();
  const purata = [0, 0, 0, 0];
  for (let o = 0; o < N * N; o++) {
    // Kanta lampu depan memantulkan cat biru; tanpa ini tampung biru tinggal pada kereta yang ditukar warna.
    if (topeng[o * 4] || (topeng[o * 4 + 2] && k.cat !== "biru") || padaRoda[o]) continue;
    const w = CAT[k.cat](...hsv(kecil[o * 3], kecil[o * 3 + 1], kecil[o * 3 + 2]));
    topeng[o * 4 + 3] = Math.round(255 * w);
    if (w > 0.9 && ada[o]) {
      for (let q = 0; q < 3; q++) purata[q] += (kecil[o * 3 + q] / 255) ** 2.2;
      purata[3]++;
    }
  }
  // Isi ruang antara pulau UV supaya penapisan mip tidak menarik nilai sifar.
  for (let l = 0; l < 6; l++) {
    const baru = [];
    for (let o = 0; o < N * N; o++) {
      if (ada[o]) continue;
      for (const d of [1, -1, N, -N]) {
        const q = o + d;
        if (q >= 0 && q < N * N && ada[q]) {
          baru.push([o, q]);
          break;
        }
      }
    }
    for (const [o, q] of baru) {
      topeng.copyWithin(o * 4, q * 4, q * 4 + 4);
      ada[o] = 1;
    }
  }
  // Alfa disimpan sebagai 64–255: WebP membuang warna piksel yang lut sinar sepenuhnya.
  for (let o = 0; o < N * N; o++) topeng[o * 4 + 3] = 64 + Math.round((topeng[o * 4 + 3] * 191) / 255);

  const p = penulis();
  const web = (d, px, ke, q) =>
    sharp(d, { raw: { width: px, height: px, channels: 3 } })
      .resize(ke, ke)
      .webp({ quality: q })
      .toBuffer();
  const utama = dua || ["hatchback", "sedan", "van", "lori"].includes(id);
  p.g.materials = [
    {
      name: id,
      pbrMetallicRoughness: {
        baseColorTexture: { index: p.imej(await web(warna, PX, utama ? 2048 : 1024, 82), "warna") },
        metallicRoughnessTexture: { index: p.imej(await web(orm, 1024, 1024, 74), "orm") },
      },
      normalTexture: { index: p.imej(await web(normal, PX, 1024, 84), "normal") },
      // Topeng dibawa sebagai slot emissive; permainan memindahkannya ke uniform sendiri.
      emissiveTexture: {
        index: p.imej(
          await sharp(topeng, { raw: { width: N, height: N, channels: 4 } })
            .webp({ quality: 90, alphaQuality: 90 })
            .toBuffer(),
          "topeng",
        ),
      },
      emissiveFactor: [0, 0, 0],
    },
  ];
  p.g.meshes = [];
  const segi = {};
  const tulisBahagian = (nama, indeks, ubah) => {
    if (!indeks.length) return;
    const peta = new Map();
    const I2 = indeks.map((v) => {
      if (!peta.has(v)) peta.set(v, peta.size);
      return peta.get(v);
    });
    const n = peta.size;
    const pos = new Float32Array(n * 3);
    const nor = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    let maks = 0;
    for (const [v, i] of peta) {
      const q = ubah(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      pos.set(q.p, i * 3);
      const d = new T.Vector3(NM[v * 3] / q.s[0], NM[v * 3 + 1] / q.s[1], NM[v * 3 + 2] / q.s[2]).normalize();
      nor.set(d.toArray(), i * 3);
      uv.set([UV[v * 2], UV[v * 2 + 1]], i * 2);
      maks = Math.max(maks, ...q.p.map(Math.abs));
    }
    segi[nama] = I2.length / 3;
    p.g.meshes.push({
      name: nama,
      primitives: [
        {
          attributes: {
            POSITION: p.akses(
              Int16Array.from(pos, (v) => Math.round((v / maks) * 32767)),
              "VEC3",
              { normalized: true, minmax: true },
            ),
            NORMAL: p.akses(
              Int8Array.from(nor, (v) => Math.round(v * 127)),
              "VEC3",
              { normalized: true },
            ),
            TEXCOORD_0: p.akses(
              Uint16Array.from(uv, (v) => Math.round(T.MathUtils.clamp(v, 0, 1) * 65535)),
              "VEC2",
              { normalized: true },
            ),
          },
          indices: p.akses(n > 65535 ? Uint32Array.from(I2) : Uint16Array.from(I2), "SCALAR", { indeks: true }),
          material: 0,
        },
      ],
    });
    p.g.nodes.push({ name: nama, mesh: p.g.meshes.length - 1, scale: [maks, maks, maks] });
    p.g.scenes[0].nodes.push(p.g.nodes.length - 1);
  };
  const ubahBadan = (x, y, z) => ({ p: [x * sx, ky(y), kz(z)], s: [sx, sy, z > potong ? sz : sBelakang] });
  const ringkas = (indeks, sasaran) => {
    const [r] = MeshoptSimplifier.simplify(Uint32Array.from(indeks), P, 3, sasaran * 3, sasaran < 1000 ? 0.05 : 0.02);
    return [...r];
  };
  for (const [nama, indeks] of Object.entries(bahagian)) {
    const i = nama.includes("belakang") ? 1 : 0;
    const w = roda[i];
    const ubah = nama.startsWith("roda")
      ? (x, y, z) => {
          const tepi = dua ? 0 : Math.sign(x) * (w.x / sx);
          return { p: [(x - tepi) * sx, (y - w.my) * sy, (z - w.mz) * sy], s: [sx, sy, sy] };
        }
      : ubahBadan;
    tulisBahagian(nama, indeks, ubah);
    tulisBahagian(`${nama}~1`, ringkas(indeks, nama === "badan" ? (dua ? 3500 : 5000) : 450), ubah);
  }
  const bait = p.tulis(`${SASAR}${id}.glb`);
  const kotak = [9, 9, 9, -9, -9, -9];
  for (let i = 0; i < P.length; i += 3) {
    const q = ubahBadan(P[i], P[i + 1], P[i + 2]).p;
    q.forEach((v, c) => {
      kotak[c] = Math.min(kotak[c], v);
      kotak[c + 3] = Math.max(kotak[c + 3], v);
    });
  }
  console.log(
    id.padEnd(16),
    `${(bait / 1024).toFixed(0)} KB`,
    kotak.map((v) => v.toFixed(2)).join(" "),
    JSON.stringify(segi),
  );
  const titik = ([x, y, z]) => ({ x: bulat(x * sx), y: bulat(ky(y)), z: bulat(kz(z)) });
  const lampu = Object.fromEntries(
    Object.entries(k.lampu).map(([n, [a, c, x0, x1, z]]) => [
      n,
      titik([(x0 + x1) / 2, (a + c) / 2, n === "depan" ? z + 0.1 : -z - 0.1]),
    ]),
  );
  // Plat duduk di hadapan titik paling menonjol dalam lebar plat supaya tidak tenggelam dalam badan.
  const plat = (k.plat ?? []).map((y, i) => {
    if (y === null || typeof y === "object") return y;
    const arah = i ? -1 : 1;
    const lebar = dua ? 0.06 : 0.1;
    const tinggi = (dua ? 0.069 : 0.05) / (ky(1) - ky(0));
    const z = [-lebar, 0, lebar]
      .flatMap((x) => [-tinggi, 0, tinggi].map((t) => tembak(P, I, 2, x, y + t, arah)))
      .filter((v) => v !== null);
    if (!z.length) throw new Error(`${id}: tiada badan pada plat ${i}`);
    const muka = bulat(kz(arah * Math.max(...z.map((v) => v * arah))) + arah * 0.008);
    if (!Number.isFinite(muka)) throw new Error(`${id}: kedudukan plat ${i} tidak sah`);
    return { y: bulat(ky(y)), z: muka };
  });
  return {
    kotak: kotak.map(bulat),
    plat,
    ...(k.ekor && { ekor: { y: bulat(ky(k.ekor)), z: bulat(kz(tembak(P, I, 2, 0, k.ekor, -1))) } }),
    ...(k.regang && { lantai: bulat(ky(tembak(P, I, 1, 0.1, -0.4, 1))) }),
    cat: purata.slice(0, 3).map((v) => bulat(v / Math.max(1, purata[3]))),
    roda: roda.map(({ z, y, r, x, l }) => ({
      z: bulat(z),
      y: bulat(y),
      r: bulat(r),
      x: dua ? 0 : bulat(x),
      ...(l && { l }),
    })),
    lampu,
    ...(k.pintu && {
      pintu: {
        z: bulat(kz(Math.max(...k.pintu.map((q) => q[0])))),
        belakang: bulat(kz(Math.min(...k.pintu.map((q) => q[0])))),
      },
    }),
    ...(dua && {
      paksi: {
        z: bulat(kz(k.paksi[0])),
        y: bulat(ky(k.paksi[1])),
        za: bulat(kz(k.paksi[2])),
        ya: bulat(ky(k.paksi[3])),
      },
      genggam: titik(k.genggam),
      pelana: { y: bulat(ky(k.pelana[0])), z: bulat(kz(k.pelana[1])) },
      ...(k.tapak && { tapak: titik(k.tapak) }),
      ...(k.engkol && {
        engkol: { z: bulat(kz(k.engkol[0])), y: bulat(ky(k.engkol[1])), lengan: bulat(k.engkol[2] * sy) },
      }),
    }),
  };
}

/** Bahagian kabin dan topi keledar: diputar ke arah hadapan permainan, dipotong dan diringkaskan. */
const BARANG = {
  kabin: {
    kerusi: { fail: "car-front-seat", skala: 0.58, segi: 3500, ambil: (_, y) => y > -0.68 },
    stereng: { fail: "car-steering-wheel", skala: 0.19, segi: 3000, putar: true },
    // Papan pemuka asal ada stereng di kiri: cermin x, dan buang kerusi serta sterengnya.
    papan: {
      fail: "car-interior-dashboard",
      skala: 0.8,
      segi: 3500,
      cermin: true,
      ambil: (x, y, z) => z < -0.2 && y > -0.12 && Math.abs(x) < 0.84 && z > -0.88,
    },
  },
  topi: { topi: { fail: "black-motorcycle-helmet", skala: 0.152, segi: 6000, px: 1024 } },
};

async function susunBarang(nama, senarai) {
  const p = penulis();
  p.g.materials = [];
  p.g.meshes = [];
  for (const [n, k] of Object.entries(senarai)) {
    const glb = bacaGlb(`assets-src/r4/mint/${k.fail}.glb`);
    const pr = glb.g.meshes[0].primitives[0];
    const [P, NM, UV] = ["POSITION", "NORMAL", "TEXCOORD_0"].map((a) => glb.nombor(pr.attributes[a]));
    let I = [...glb.mentah(pr.indices)];
    if (k.ambil) {
      const c = (t, a) => (P[I[t] * 3 + a] + P[I[t + 1] * 3 + a] + P[I[t + 2] * 3 + a]) / 3;
      I = I.filter((_, i) => {
        const t = i - (i % 3);
        return k.ambil(c(t, 0), c(t, 1), c(t, 2));
      });
    }
    I = [...MeshoptSimplifier.simplify(Uint32Array.from(I), P, 3, k.segi * 3, 0.02)[0]];
    // Cermin selepas pusingan 180°: x kekal, z terbalik, jadi susunan bucu turut diterbalikkan.
    const [kx, kzz] = k.cermin ? [1, -1] : k.putar ? [-1, -1] : [1, 1];
    if (k.cermin) for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]];
    const peta = new Map();
    I = I.map((v) => {
      if (!peta.has(v)) peta.set(v, peta.size);
      return peta.get(v);
    });
    const v = [...peta.keys()];
    const pos = Int16Array.from(
      v.flatMap((q) => [P[q * 3] * kx, P[q * 3 + 1], P[q * 3 + 2] * kzz].map((h) => Math.round(h * 32767))),
    );
    const nor = Int8Array.from(
      v.flatMap((q) => [NM[q * 3] * kx, NM[q * 3 + 1], NM[q * 3 + 2] * kzz].map((h) => Math.round(h * 127))),
    );
    const uv = Uint16Array.from(
      v.flatMap((q) => [UV[q * 2], UV[q * 2 + 1]].map((h) => Math.round(T.MathUtils.clamp(h, 0, 1) * 65535))),
    );
    const b = glb.g.materials[0];
    const px = k.px ?? 512;
    const tek = async (t, q) => ({
      index: p.imej(
        await sharp(glb.imej(glb.g.textures[t.index].source)).resize(px, px).webp({ quality: q }).toBuffer(),
        n,
      ),
    });
    p.g.materials.push({
      name: n,
      pbrMetallicRoughness: {
        baseColorTexture: await tek(b.pbrMetallicRoughness.baseColorTexture, 82),
        metallicRoughnessTexture: await tek(b.pbrMetallicRoughness.metallicRoughnessTexture, 74),
      },
      normalTexture: await tek(b.normalTexture, 82),
    });
    p.g.meshes.push({
      name: n,
      primitives: [
        {
          attributes: {
            POSITION: p.akses(pos, "VEC3", { normalized: true, minmax: true }),
            NORMAL: p.akses(nor, "VEC3", { normalized: true }),
            TEXCOORD_0: p.akses(uv, "VEC2", { normalized: true }),
          },
          indices: p.akses(Uint16Array.from(I), "SCALAR", { indeks: true }),
          material: p.g.materials.length - 1,
        },
      ],
    });
    p.g.scenes[0].nodes.push(p.g.nodes.length);
    p.g.nodes.push({ name: n, mesh: p.g.meshes.length - 1, scale: [k.skala, k.skala, k.skala] });
  }
  console.log(nama.padEnd(16), `${(p.tulis(`${SASAR}${nama}.glb`) / 1024).toFixed(0)} KB`);
}

/** Badan yang kini dilukis dengan kod (realistik/kenderaan.ts, DILUKIS): ukurannya ditulis tangan dan tidak disentuh. */
const DILUKIS = ["basikal", "kapcai-110", "e-moto-prestasi"];
const pilihan = process.argv.slice(2);
let data = {};
try {
  data = JSON.parse(readFileSync(DATA, "utf8"));
} catch {}
await Promise.all(
  [...Object.entries(KERETA).map((e) => [...e, false]), ...Object.entries(DUA).map((e) => [...e, true])]
    .filter(([id]) => !DILUKIS.includes(id) && (!pilihan.length || pilihan.includes(id)))
    .map(async ([id, k, dua]) => {
      data[id] = await susun(id, k, dua);
    }),
);
const urut = Object.fromEntries(
  [...Object.keys(KERETA), ...Object.keys(DUA)].filter((id) => data[id]).map((id) => [id, data[id]]),
);
writeFileSync(DATA, `${JSON.stringify(urut, null, 2)}\n`);
for (const [n, k] of Object.entries(BARANG)) if (!pilihan.length || pilihan.includes(n)) await susunBarang(n, k);
