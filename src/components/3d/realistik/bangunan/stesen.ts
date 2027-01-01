/** Stesen minyak, stesen cas dan stesen tukar bateri. Kedudukan pam, petak dan papan sama dengan stesen asal. */
import * as THREE from "three";
import { daun, penyaman, tingkap } from "./bahagian";
import type { Papan } from "./jenis";
import type { Pembina, Warna } from "./pembina";

const HIJAU = "#173e35";
const AMBAR = "#e39a1c";
const TEAL = "#1f7a69";
const SIMEN = "#a3a197";
const GELAP = "#2b3032";
const BESI = "#8f999c";
const KUNING = "#e0b01f";

/** Hos atau kabel yang melengkung melalui titik-titik. */
function hos(b: Pembina, titik: readonly (readonly [number, number, number])[], r: number, cat: string) {
  if (!b.dekat) return;
  const lengkung = new THREE.CatmullRomCurve3(titik.map((p) => new THREE.Vector3(...p)));
  b.tambah("cat", new THREE.TubeGeometry(lengkung, 16, r, 6), cat);
}

/** Kotak berbucu bulat untuk badan pam dan pengecas. */
function badan(b: Pembina, w: number, h: number, d: number, [x, y, z]: readonly [number, number, number], cat: Warna) {
  const r = 0.05;
  const s = new THREE.Shape();
  const [a, c] = [w / 2, d / 2];
  s.moveTo(-a + r, -c);
  s.lineTo(a - r, -c);
  s.quadraticCurveTo(a, -c, a, -c + r);
  s.lineTo(a, c - r);
  s.quadraticCurveTo(a, c, a - r, c);
  s.lineTo(-a + r, c);
  s.quadraticCurveTo(-a, c, -a, c - r);
  s.lineTo(-a, -c + r);
  s.quadraticCurveTo(-a, -c, -a + r, -c);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: b.dekat ? 4 : 1 });
  b.tambah("cat", g.rotateX(-Math.PI / 2).translate(x, y, z), cat);
}

function tong(b: Pembina, x: number, z: number, cat: string) {
  b.tambah("cat", new THREE.CylinderGeometry(0.25, 0.21, 0.78, b.dekat ? 16 : 8).translate(x, 0.47, z), cat);
  b.tiang("cat", 0.265, 0.07, [x, 0.84, z], GELAP, b.dekat ? 16 : 8);
}

function papanTiang(b: Pembina, x: number, z: number, bawah: number, w: number, h: number, cat: string, jalur: string) {
  for (const s of [-1, 1]) {
    const tx = x + s * (w / 2 - 0.2);
    b.kotak("konkrit", [0.46, 0.3, 0.46], [tx, 0, z - 0.06], SIMEN);
    b.kotak("besi", [0.13, bawah + h - 0.1, 0.13], [tx, 0.2, z - 0.06], GELAP);
  }
  b.kotak("cat", [w, h, 0.2], [x, bawah, z], cat);
  for (const y of [bawah - 0.07, bawah + h]) b.kotak("cat", [w + 0.1, 0.08, 0.28], [x, y, z], jalur);
}

/** Lantai, dua pulau pam, papan harga dan sudut angin tayar. */
function pam(b: Pembina): Papan[] {
  b.kotak("konkrit", [14, 0.08, 12], [0, 0, 0], SIMEN);
  if (b.dekat) {
    for (const x of [-3.5, 0, 3.5]) b.kotak("cat", [0.045, 0.004, 12], [x, 0.08, 0], "#8d8a80");
    for (const z of [-3, 0, 3]) b.kotak("cat", [14, 0.004, 0.045], [0, 0.08, z], "#8d8a80");
    // Tompok minyak di laluan pam dan penutup tangki bawah tanah.
    for (const [x, z, r] of [
      [-3.2, 0.6, 0.42],
      [3.3, -0.4, 0.5],
      [0.2, 1.1, 0.36],
    ])
      b.tiang("cat", r, 0.004, [x, 0.081, z], "#7f7c72", 16);
    for (const x of [4.9, 5.9]) {
      b.tiang("besi", 0.36, 0.012, [x, 0.08, -4.6], "#6e7472", 20);
      b.tiang("cat", 0.29, 0.016, [x, 0.08, -4.6], x < 5 ? "#a33327" : "#2d5a7a", 20);
    }
  }
  b.kotak("besi", [13.8, 0.012, 0.3], [0, 0.08, 5.75], "#53595a");
  for (const x of [-4.6, 4.6]) {
    b.kotak("cat", [0.12, 0.006, 11], [x + Math.sign(x) * 1.5, 0.08, 0], "#e9e5d8");
    b.kotak("cat", [0.16, 0.006, 1.3], [x, 0.08, 3.4], "#e9e5d8");
    for (const s of [-1, 1])
      b.kotak("cat", [0.16, 0.006, 0.62], [x + s * 0.17, 0.08, 2.8], "#e9e5d8", { putarY: s * 0.7 });
  }
  for (const x of [-2.05, 2.05]) {
    b.kotak("konkrit", [1.2, 0.17, 2.6], [x, 0.06, 0], "#b4b1a5");
    b.kotak("cat", [1.22, 0.05, 2.62], [x, 0.17, 0], KUNING);
    b.kotak("konkrit", [1.1, 0.06, 2.5], [x, 0.18, 0], "#b4b1a5");
    for (const z of [-1.5, 1.5]) {
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++)
          b.tiang("cat", 0.052, 0.17, [x + s * 0.38, 0.08 + i * 0.17, z], i % 2 ? "#1d1f22" : KUNING, b.dekat ? 12 : 6);
      b.kotak("cat", [0.86, 0.1, 0.1], [x, 0.76, z], KUNING);
    }
    b.kotak("cat", [0.72, 0.1, 0.56], [x, 0.24, 0], GELAP);
    badan(b, 0.64, 1.05, 0.46, [x, 0.34, 0], "#e6e3da");
    b.kotak("cat", [0.655, 0.24, 0.475], [x, 0.98, 0], HIJAU);
    b.kotak("cat", [0.655, 0.05, 0.475], [x, 0.93, 0], AMBAR);
    badan(b, 0.6, 0.5, 0.42, [x, 1.4, 0], "#dcd9cf");
    b.kotak("cat", [0.7, 0.13, 0.52], [x, 1.9, 0], HIJAU);
    for (const s of [-1, 1]) {
      // Muka skrin dilukis oleh `AlatStesen`, kerana jumlah dan liternya berubah.
      b.kotak("cat", [0.46, 0.34, 0.02], [x, 1.47, s * 0.21], "#101c1a");
      if (b.dekat)
        for (let i = 0; i < 8; i++) b.kotak("besi", [0.44, 0.012, 0.01], [x, 0.46 + i * 0.05, s * 0.236], "#9aa09d");
      const nx = x + s * 0.37;
      b.kotak("cat", [0.12, 0.34, 0.2], [nx - s * 0.03, 1.02, 0], GELAP);
      // Muncung dan hos sisi dalam dilukis oleh `HosStesen`, kerana kurier mengambilnya.
      if (s === -Math.sign(x)) continue;
      b.kotak("besi", [0.045, 0.26, 0.05], [nx + s * 0.05, 1.05, 0.03], BESI, { putarZ: s * 0.18 });
      b.kotak("cat", [0.07, 0.11, 0.2], [nx + s * 0.05, 1.22, 0.02], s > 0 ? "#1f6b3e" : "#b3751a");
      hos(
        b,
        [
          [nx, 1.78, 0],
          [nx + s * 0.22, 1.35, 0.03],
          [nx + s * 0.27, 0.6, 0.05],
          [nx + s * 0.17, 0.42, 0.06],
          [nx + s * 0.07, 0.75, 0.05],
          [nx + s * 0.05, 1.2, 0.05],
        ],
        0.026,
        "#17191a",
      );
    }
    b.kotak("cat", [0.34, 0.5, 0.3], [x, 0.24, 1.02], "#2d5a7a");
    b.kotak("cat", [0.2, 0.42, 0.18], [x, 0.24, -1.02], "#a8231c");
  }
  papanTiang(b, -6, 4.6, 3, 2.3, 2.1, HIJAU, AMBAR);
  // Papan kecil bahan api di bawah papan nama.
  b.kotak("cat", [1.94, 0.02, 0.02], [-6, 3.95, 4.71], AMBAR);
  tong(b, -6.4, -5.2, "#2f6b48");
  tong(b, -5.75, -5.2, "#2d5a7a");
  // Pam angin dan paip air.
  b.kotak("konkrit", [0.7, 0.12, 0.5], [6.3, 0.08, -5.2], SIMEN);
  badan(b, 0.42, 1.1, 0.32, [6.3, 0.2, -5.2], "#b3261e");
  b.kotak("cat", [0.26, 0.2, 0.02], [6.3, 0.95, -5.03], "#e9e5d8");
  hos(
    b,
    [
      [6.3, 0.8, -5.02],
      [6.05, 0.4, -4.85],
      [6.25, 0.24, -4.8],
      [6.5, 0.45, -4.9],
      [6.46, 0.9, -5.02],
    ],
    0.02,
    "#17191a",
  );
  return [
    { x: -6, y: 4.36, z: 4.71, w: 2.1, h: 0.62 },
    { x: -6, y: 3.18, z: 4.71, w: 2.1, h: 0.62 },
  ];
}

function kanopi(
  b: Pembina,
  { w, d, z, bawah, tebal }: { w: number; d: number; z: number; bawah: number; tebal: number },
  cat: string,
  jalur: string,
) {
  b.kotak("cat", [w, tebal, d], [0, bawah, z], cat);
  for (const s of [-1, 1]) {
    b.kotak("cat", [w + 0.04, 0.12, 0.05], [0, bawah + tebal * 0.12, z + s * (d / 2)], jalur);
    b.kotak("cat", [0.05, 0.12, d + 0.04], [s * (w / 2), bawah + tebal * 0.12, z], jalur);
  }
  b.kotak("kemas", [w - 0.24, 0.03, d - 0.24], [0, bawah - 0.025, z], "#e9e6da");
  if (b.dekat)
    for (let x = -w / 2 + 0.5; x < w / 2; x += 0.5)
      b.kotak("besi", [0.02, 0.012, d - 0.3], [x, bawah - 0.035, z], "#b8b7ad");
}

function kanopiMinyak(b: Pembina): Papan[] {
  const bawah = 4.4;
  kanopi(b, { w: 11, d: 7.5, z: 0, bawah, tebal: 0.62 }, HIJAU, AMBAR);
  for (const x of [-3.6, 0, 3.6])
    for (const z of [-2.2, 2.2]) {
      b.kotak("besi", [1.3, 0.06, 0.62], [x, bawah - 0.07, z], "#d3d5d0");
      b.kotak("lampu", [1.16, 0.03, 0.5], [x, bawah - 0.09, z], "#fff1d2");
    }
  for (const x of [-3.8, 3.8]) {
    b.kotak("konkrit", [0.7, 0.9, 0.7], [x, 0.06, 0], SIMEN);
    b.kotak("cat", [0.72, 0.12, 0.72], [x, 0.7, 0], KUNING);
    b.kotak("besi", [0.34, bawah - 0.9, 0.34], [x, 0.94, 0], "#d5d6cf");
    b.kotak("besi", [0.62, 0.1, 0.62], [x, bawah - 0.12, 0], BESI);
    if (b.dekat) b.kotak("cat", [0.24, 0.32, 0.02], [x, 1.8, 0.18], "#a8231c");
  }
  return [{ x: 0, y: bawah + 0.12, z: 3.79, w: 4.2, h: 0.44 }];
}

/** Kedai serbaneka 8 × 4 m: rak dan kaunter kelihatan melalui kaca. */
function kedaiMinyak(b: Pembina): Papan[] {
  const [depan, z] = [-7, -9];
  b.kotak("konkrit", [8.2, 0.14, 4.2], [0, 0, z], "#b4b1a5");
  const kaca = [-2.55, 2.55].map((x) => ({ x, y: 0.5, w: 2.5, h: 2.05 }));
  b.dinding([-4, 4], [0.1, 3.3], depan, 0.16, [...kaca, { x: 0, y: 0.14, w: 1.9, h: 2.4 }]);
  for (const q of kaca) tingkap(b, q, depan, "jalur", 3);
  for (const s of [-1, 1]) {
    b.kotak("kaca", [0.9, 2.34, 0.04], [s * 0.47, 0.16, depan - 0.08], "#ffffff");
    b.kotak("besi", [0.05, 2.36, 0.07], [s * 0.93, 0.15, depan - 0.08], BESI);
    b.kotak("besi", [0.03, 0.6, 0.06], [s * 0.1, 0.95, depan], "#d3d6d2");
    b.dalam(s * 4, 0, z, (s * Math.PI) / 2, () => {
      const q = { x: 0, y: 1.3, w: 1.7, h: 1.2 };
      b.dinding([-2, 2], [0.1, 3.3], 0, 0.16, [q]);
      tingkap(b, q, 0, "gelongsor", 5);
      penyaman(b, 1.35, 2.2, 0);
    });
  }
  b.dalam(0, 0, z - 2, Math.PI, () => {
    b.dinding([-4, 4], [0.1, 3.3], 0, 0.16, [{ x: -2.4, y: 0.14, w: 1, h: 2.1 }]);
    b.kotak("besi", [0.94, 2.08, 0.05], [-2.4, 0.15, -0.08], "#5d6a6b");
  });
  b.kotak("kemas", [8.3, 0.42, 4.3], [0, 3.24, z], "aksen");
  b.kotak("cat", [8.34, 0.08, 4.34], [0, 3.32, z], AMBAR);
  b.kotak("konkrit", [7.9, 0.05, 3.9], [0, 3.64, z], "#8d8b83");
  for (const x of [1.2, 2.5]) b.kotak("besi", [0.9, 0.5, 0.8], [x, 3.68, z - 0.6], "#c3c9c6");
  b.kotak("zink", [8, 0.05, 1], [0, 2.86, depan + 0.42], "#87928f", { putarX: 0.08 });
  b.berlampu(() => {
    b.kotak("jubin", [7.6, 0.03, 3.6], [0, 0.13, z], "#d8d5c9");
    b.kotak("kemas", [7.6, 0.04, 3.6], [0, 3.1, z], "#e6e3d8");
    const warna = ["#b3261e", "#d9a22b", "#2d5a7a", "#2f6b48", "#e3ddcc", "#8a4b2a"];
    for (const [x, zz] of [
      [-2.6, z - 1.5],
      [0.2, z - 1.5],
      [-2.2, z + 0.2],
    ]) {
      b.kotak("besi", [2.2, 1.8, 0.06], [x, 0.16, zz - 0.18], "#c9cbc5");
      for (let k = 0; k < 4; k++) {
        b.kotak("besi", [2.2, 0.03, 0.4], [x, 0.4 + k * 0.45, zz], "#c9cbc5");
        for (let i = 0; i < (b.dekat ? 12 : 4); i++) {
          const n = b.dekat ? 12 : 4;
          b.kotak(
            "cat",
            [2 / n - 0.02, 0.24 + ((i * 7) % 3) * 0.04, 0.26],
            [x + ((i + 0.5) / n - 0.5) * 2.1, 0.43 + k * 0.45, zz + 0.04],
            warna[(i * 5 + k * 2) % 6],
          );
        }
      }
    }
    // Kaunter, mesin wang dan peti sejuk minuman.
    b.kotak("kayu", [0.7, 1, 2], [2.4, 0.16, z + 0.3], "#8a6a45");
    b.kotak("cat", [0.78, 0.05, 2.08], [2.4, 1.16, z + 0.3], "#e3ddcc");
    b.kotak("cat", [0.36, 0.26, 0.36], [2.4, 1.21, z], GELAP);
    b.kotak("cat", [0.7, 2, 0.6], [3.4, 0.16, z - 1.4], "#a8231c");
    b.kotak("kaca", [0.6, 1.6, 0.04], [3.4, 0.4, z - 1.08], "#ffffff");
  });
  for (const x of [-2, 2]) b.kotak("lampu", [1.3, 0.04, 0.2], [x, 3.04, z], "#fff6e2");
  // Rak gas dan ais di kaki lima.
  b.kotak("besi", [1.1, 1.25, 0.42], [-3.3, 0.02, depan + 0.26], "#6d7674");
  if (b.dekat)
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 2; k++)
        b.tiang("cat", 0.15, 0.44, [-3.64 + i * 0.34, 0.1 + k * 0.58, depan + 0.36], "#2f7a4d", 12);
  b.kotak("cat", [0.9, 1.1, 0.42], [3.35, 0.02, depan + 0.26], "#dfe6e6");
  b.kotak("cat", [0.86, 0.3, 0.02], [3.35, 0.7, depan + 0.48], "#2d5a7a");
  return [{ x: 0, y: 2.98, z: depan + 0.98, w: 3.6, h: 0.5 }];
}

/** Garisan petak, penghadang roda dan simbol kilat. */
function petak(b: Pembina, belakang: number, depan: number, penahan = [-0.85, 0.85]) {
  const tengah = (belakang + depan) / 2;
  b.kotak("cat", [3.6, 0.005, depan - belakang], [0, 0.08, tengah], "#3d7d6d");
  for (const s of [-1, 1]) b.kotak("cat", [0.1, 0.009, depan - belakang], [s * 1.8, 0.08, tengah], "#ece8db");
  for (const z of [belakang, depan]) b.kotak("cat", [3.7, 0.009, 0.1], [0, 0.08, z], "#ece8db");
  b.bentuk(
    "cat",
    [
      [0.16, 0.62],
      [-0.3, -0.06],
      [-0.03, -0.06],
      [-0.16, -0.62],
      [0.3, 0.1],
      [0.03, 0.1],
    ],
    0,
    0.01,
    "#ece8db",
  );
  b.pindahAkhir(new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 0.1, 1.2));
  for (const x of penahan) b.kotak("cat", [0.62, 0.13, 0.18], [x, 0.08, belakang + 0.32], KUNING);
}

/** Lot cas 8 × 10 m setempat dengan dua pengecas. */
function cas(b: Pembina): Papan[] {
  b.kotak("konkrit", [8, 0.08, 10], [0, 0, 0], SIMEN);
  petak(b, -2.35, 3.05);
  for (const x of [-1.75, 1.75]) {
    const s = -Math.sign(x);
    const z = -3.6;
    b.kotak("konkrit", [1, 0.14, 0.8], [x, 0.06, z], "#b4b1a5");
    badan(b, 0.6, 1.72, 0.42, [x, 0.2, z], "#e4e4dd");
    b.kotak("cat", [0.61, 0.16, 0.43], [x, 0.2, z], GELAP);
    b.kotak("cat", [0.12, 1.5, 0.02], [x + 0.2, 0.36, z + 0.21], TEAL);
    b.kotak("cat", [0.34, 0.44, 0.02], [x - 0.07, 1.3, z + 0.212], "#0f1a19");
    b.kotak("lampu", [0.28, 0.2, 0.012], [x - 0.07, 1.48, z + 0.222], "#a6e6d4");
    b.kotak("lampu", [0.04, 1.1, 0.012], [x + 0.2, 0.6, z + 0.222], "#7fe0c4");
    b.kotak("cat", [0.62, 0.07, 0.44], [x, 1.9, z], TEAL);
    b.kotak("cat", [0.12, 0.3, 0.2], [x + s * 0.34, 1, z + 0.05], GELAP);
    for (const e of [-1, 1]) b.tiang("cat", 0.06, 0.85, [x + e * 0.42, 0.08, z + 0.62], KUNING, b.dekat ? 12 : 6);
  }
  tong(b, 3.4, -4.4, "#2f6b48");
  papanTiang(b, 2.6, 4.4, 3.1, 2.4, 1.5, TEAL, "#9fdccd");
  daun(b, [-3.3, 0.08, 4.3], b.dekat ? 22 : 6, 1.4, null, 0.4);
  return [
    { x: 2.6, y: 3.9, z: 4.51, w: 2.2, h: 0.56 },
    { x: 2.6, y: 3.24, z: 4.51, w: 2.2, h: 0.56 },
  ];
}

function kanopiCas(b: Pembina): Papan[] {
  const bawah = 4.3;
  kanopi(b, { w: 7.4, d: 6.4, z: -1.4, bawah, tebal: 0.24 }, "#dfe2dc", TEAL);
  for (const x of [-1.8, 1.8])
    for (const z of [-3.1, 0.1]) b.kotak("lampu", [1.3, 0.03, 0.2], [x, bawah - 0.06, z], "#f3fbf4");
  for (const x of [-3.2, 3.2])
    for (const z of [-4.2, 1.3]) {
      b.kotak("konkrit", [0.5, 0.5, 0.5], [x, 0.06, z], SIMEN);
      b.kotak("besi", [0.16, bawah - 0.5, 0.16], [x, 0.54, z], "#d2d6d1");
      b.kotak("besi", [0.1, 0.1, 1.3], [x, bawah - 0.55, z + (z > 0 ? -0.45 : 0.45)], "#d2d6d1", {
        putarX: z > 0 ? 0.75 : -0.75,
      });
    }
  b.kotak("cat", [0.42, 0.6, 0.2], [-3.2, 1.7, -4], "#d6d9d4");
  // Panel suria pada rangka condong.
  for (const z of [-3.9, -2.46, -1.02, 0.42]) {
    b.kotak("besi", [6.9, 0.05, 0.06], [0, bawah + 0.38, z], "#8f999c");
    for (const x of [-2.55, -0.85, 0.85, 2.55]) {
      b.kotak("besi", [1.62, 0.04, 1.36], [x, bawah + 0.4, z], "#c3c8c4", { putarX: 0.16 });
      b.kotak("kaca", [1.54, 0.05, 1.28], [x, bawah + 0.405, z], "#27405e", { putarX: 0.16 });
      if (b.dekat)
        for (const i of [-0.38, 0, 0.38])
          b.kotak("besi", [0.012, 0.055, 1.28], [x + i, bawah + 0.406, z], "#a9b1ae", { putarX: 0.16 });
    }
  }
  return [];
}

/** Lot tukar bateri 10 × 8 m setempat: kabinet lapan slot. */
function tukar(b: Pembina): Papan[] {
  b.kotak("konkrit", [10, 0.08, 8], [0, 0, 0], SIMEN);
  // Satu penahan di tengah: kurier berdiri di hadapan slot di kiri atau kanannya.
  petak(b, -2.25, 3, [0]);
  const z = -2.8;
  b.kotak("konkrit", [6.4, 0.14, 1.1], [0, 0.06, z], "#b4b1a5");
  // Dua slot di tengah berongga: daun pintu dan isinya dilukis oleh `AlatStesen`.
  const putih = "#dfe2dc";
  b.kotak("cat", [6, 2.5, 0.32], [0, 0.2, z - 0.24], putih);
  b.kotak("cat", [6, 0.36, 0.48], [0, 0.2, z + 0.16], putih);
  b.kotak("cat", [6, 1.62, 0.48], [0, 1.08, z + 0.16], putih);
  for (const s of [-1, 1]) b.kotak("cat", [1.76, 0.52, 0.48], [s * 2.12, 0.56, z + 0.16], putih);
  b.kotak("cat", [0.52, 0.52, 0.48], [0, 0.56, z + 0.16], putih);
  b.kotak("cat", [6.04, 0.2, 0.84], [0, 0.2, z], GELAP);
  b.kotak("cat", [6.04, 0.1, 0.84], [0, 1.95, z], TEAL);
  for (const x of [-2.25, -0.75, 0.75, 2.25])
    for (const y of [0.5, 1.23]) {
      if (y < 1 && Math.abs(x) < 1) {
        b.kotak("lampu", [0.22, 0.045, 0.012], [x - 0.28, 1.13, z + 0.41], "#7fe0c4");
        continue;
      }
      b.kotak("cat", [1.1, 0.64, 0.03], [x, y, z + 0.4], "#26302f");
      b.kotak("cat", [0.98, 0.52, 0.04], [x, y + 0.06, z + 0.42], (x + y) % 2 > 0.7 ? "#2b8673" : TEAL);
      b.kotak("besi", [0.05, 0.26, 0.05], [x + 0.36, y + 0.18, z + 0.46], "#c9cdca");
      b.kotak("lampu", [0.22, 0.045, 0.012], [x - 0.28, y + 0.48, z + 0.445], x < 1 ? "#7fe0c4" : "#f0b45a");
      if (b.dekat)
        for (let i = 0; i < 4; i++)
          b.kotak("besi", [0.4, 0.014, 0.01], [x - 0.18, y + 0.14 + i * 0.05, z + 0.442], "#1a4d42");
    }
  b.kotak("cat", [1.3, 0.46, 0.05], [0, 2.14, z + 0.41], "#0f1a19");
  b.kotak("lampu", [1.16, 0.32, 0.012], [0, 2.21, z + 0.44], "#a6e6d4");
  b.kotak("zink", [6.5, 0.06, 1.6], [0, 2.86, z + 0.3], "#7f9a94", { putarX: 0.07 });
  for (const x of [-1.7, 1.7]) b.kotak("lampu", [1.2, 0.04, 0.12], [x, 2.76, z + 0.5], "#f3fbf4");
  for (const x of [-2.9, 2.9]) b.kotak("besi", [0.07, 0.07, 0.85], [x, 2.56, z + 0.7], BESI, { putarX: -0.35 });
  if (b.dekat) for (let i = 0; i < 6; i++) b.kotak("besi", [0.02, 0.05, 0.5], [3.02, 0.7 + i * 0.12, z], "#6d7674");
  papanTiang(b, 3.4, 3.2, 3.1, 2.8, 1.5, TEAL, "#9fdccd");
  tong(b, -4.4, -3, "#2f6b48");
  daun(b, [-4.3, 0.08, 3.3], b.dekat ? 22 : 6, 1.4, null, 0.8);
  for (const x of [-2.5, 2.5]) b.tiang("cat", 0.07, 0.85, [x, 0.08, -1.9], KUNING, b.dekat ? 12 : 6);
  return [
    { x: 3.4, y: 3.9, z: 3.31, w: 2.6, h: 0.56 },
    { x: 3.4, y: 3.24, z: 3.31, w: 2.6, h: 0.56 },
  ];
}

export const STESEN = { pam, kanopiMinyak, kedaiMinyak, cas, kanopiCas, tukar };
