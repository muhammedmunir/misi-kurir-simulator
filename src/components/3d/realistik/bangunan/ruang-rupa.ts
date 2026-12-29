/** Isi butik dan kedai gunting yang boleh dimasuki kurier. Koordinat sama seperti `barangKedai`: +z ke jalan, lantai 0.2. */
import * as THREE from "three";
import { pasu } from "./bahagian";
import type { Pembina } from "./pembina";

const LANTAI = 0.2;
const BESI = "#3a3f42";
const KAIN = ["#2d5688", "#b5382c", "#d9a62c", "#6a3f86", "#2f6f5b", "#d8d2c4", "#c4622b", "#7b8288"];

/** Badan patung kedai tanpa kepala, dari pinggul (0) ke leher. Jejari dipipihkan pada z. */
const SUSUK: readonly (readonly [number, number])[] = [
  [0.15, 0],
  [0.185, 0.08],
  [0.165, 0.2],
  [0.14, 0.32],
  [0.17, 0.44],
  [0.195, 0.55],
  [0.175, 0.62],
  [0.07, 0.68],
  [0.055, 0.75],
  [0, 0.76],
];

function patung(b: Pembina, x: number, z: number, putar: number, baju: string, seluar: string) {
  b.dalam(x, LANTAI, z, putar, () => {
    b.tiang("besi", 0.17, 0.02, [0, 0, 0], BESI, b.dekat ? 18 : 8);
    b.tiang("besi", 0.016, 0.8, [0, 0.02, 0], BESI, 6);
    const badan = new THREE.LatheGeometry(
      SUSUK.map(([r, y]) => new THREE.Vector2(r, y)),
      b.dekat ? 16 : 8,
    );
    b.tambah("cat", badan.scale(1, 1, 0.68).translate(0, 0.78, 0), baju);
    b.tambah(
      "cat",
      new THREE.CylinderGeometry(0.19, 0.25, 0.36, b.dekat ? 16 : 8).scale(1, 1, 0.7).translate(0, 0.66, 0),
      seluar,
    );
    for (const s of [-1, 1])
      b.tambah(
        "cat",
        new THREE.CylinderGeometry(0.062, 0.05, 0.34, b.dekat ? 10 : 6).rotateZ(s * 0.24).translate(s * 0.225, 1.2, 0),
        baju,
      );
  });
}

/** Baju bergantung pada rel selari dinding sisi, bahunya menghadap jalan. */
function rel(b: Pembina, x: number, z: number, panjang: number, mula: number) {
  b.kotak("besi", [0.03, 0.03, panjang], [x, 1.62, z], "#c9cdcb");
  for (const s of [-1, 1]) b.kotak("besi", [0.03, 1.42, 0.03], [x, LANTAI, z + (s * panjang) / 2], "#c9cdcb");
  const n = b.dekat ? Math.round(panjang / 0.11) : 5;
  for (let i = 0; i < n; i++) {
    const zz = z + ((i + 0.5) / n - 0.5) * (panjang - 0.12);
    const cat = KAIN[(mula + Math.floor((i * 8) / n)) % KAIN.length];
    const h = 0.66 + ((i * 7) % 3) * 0.05;
    b.kotak("cat", [0.42, h, b.dekat ? 0.05 : panjang / 6], [x, 1.55 - h, zz], cat, { putarY: ((i % 3) - 1) * 0.07 });
  }
}

export function isiButik(b: Pembina, x: number, w: number, muka: number, benih: number) {
  const belakang = muka - 2.3;
  rel(b, x - w * 0.36, muka - 1.25, 1.7, benih);
  rel(b, x + w * 0.36, muka - 1.25, 1.7, benih + 3);
  // Rak kain berlipat pada dinding belakang.
  for (let y = 0; y < 4; y++) {
    b.kotak("kayu", [w * 0.5, 0.035, 0.36], [x, 0.7 + y * 0.42, belakang + 0.14], "#a9835a");
    if (b.dekat)
      for (let i = 0; i < 6; i++)
        for (let k = 0; k < 3; k++)
          b.kotak(
            "cat",
            [0.27, 0.055, 0.26],
            [x + ((i + 0.5) / 6 - 0.5) * w * 0.48, 0.735 + y * 0.42 + k * 0.058, belakang + 0.16],
            KAIN[(benih + i + y * 3 + (k >> 1)) % KAIN.length],
          );
  }
  b.kotak("kayu", [1.25, 0.92, 0.5], [x + w * 0.06, LANTAI, muka - 1.35], "#8a6a45");
  b.kotak("kemas", [1.33, 0.04, 0.56], [x + w * 0.06, LANTAI + 0.92, muka - 1.35], "#e9e3d6");
  b.orang("pekedai", x + w * 0.06, LANTAI, muka - 1.78);
  patung(b, x - w * 0.24, muka - 0.42, 0.3, "#d9a62c", "#27364c");
  patung(b, x + w * 0.24, muka - 0.42, -0.3, "#6a3f86", "#2b2d30");
}

export function isiSalun(b: Pembina, x: number, w: number, muka: number, benih: number) {
  const belakang = muka - 2.3;
  b.kotak("kayu", [w * 0.78, 0.05, 0.36], [x, 0.98, belakang + 0.16], "#6d4a30");
  for (let i = 0; i < 3; i++) {
    const xx = x + (i - 1) * w * 0.27;
    b.kotak("kayu", [0.92, 1.12, 0.04], [xx, 1.16, belakang], "#4a3323");
    b.kotak("cat", [0.8, 1, 0.012], [xx, 1.22, belakang + 0.028], "#5f7a86");
    if (b.dekat)
      for (let k = 0; k < 4; k++)
        b.tiang(
          "cat",
          0.028,
          0.15 + (k % 2) * 0.05,
          [xx - 0.25 + k * 0.15, 1.03, belakang + 0.16],
          ["#efeae0", "#24508a", "#b3271e", "#c9a154"][k],
          8,
        );
    // Kerusi gunting menghadap cermin.
    b.dalam(xx, LANTAI, muka - 1.35, Math.PI, () => {
      b.tiang("besi", 0.24, 0.05, [0, 0, 0], "#c9cdcb", b.dekat ? 18 : 8);
      b.tiang("besi", 0.05, 0.36, [0, 0.05, 0], "#c9cdcb", 8);
      const kulit = "#8d2219";
      b.kotak("cat", [0.54, 0.13, 0.5], [0, 0.41, 0], kulit);
      b.kotak("cat", [0.5, 0.62, 0.1], [0, 0.52, -0.25], kulit, { putarX: -0.14 });
      b.kotak("cat", [0.26, 0.16, 0.09], [0, 1.16, -0.34], kulit, { putarX: -0.14 });
      for (const s of [-1, 1]) b.kotak("besi", [0.06, 0.05, 0.42], [s * 0.29, 0.68, 0], "#c9cdcb");
      b.kotak("besi", [0.4, 0.03, 0.2], [0, 0.18, 0.42], "#c9cdcb");
    });
  }
  b.orang("pekedai", x + w * 0.13, LANTAI, muka - 1.2, Math.PI);
  pasu(b, x - w * 0.43, muka + 0.4, 0.22, benih, 1.2);
  // Tiang belang di tepi pintu.
  const tepi = [x + w * 0.44, muka + 0.14] as const;
  if (b.dekat)
    for (let i = 0; i < 8; i++)
      b.tiang(
        "cat",
        0.075,
        0.085,
        [tepi[0], 1.3 + i * 0.085, tepi[1]],
        ["#b3271e", "#efeae0", "#24508a", "#efeae0"][i % 4],
        12,
      );
  for (const y of [1.24, 1.98]) b.tiang("besi", 0.09, 0.06, [tepi[0], y, tepi[1]], "#c9cdcb", 12);
}
