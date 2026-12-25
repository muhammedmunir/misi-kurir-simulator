import { TIANG_JEJARI, TIANG_PINTU, WAREHOUSE } from "@/warehouse/warehouse-logic";
import * as THREE from "three";
import { WAREHOUSE_WALL_T } from "../../world-collision";
import { rawak } from "../bahan";
import { PUTIH, paip, pasu, penyaman, tingkap } from "./bahagian";
import { type Bukaan, Pembina } from "./pembina";

export const TINGGI_DINDING = 4.5;
export const NAIK_BUMBUNG = 1.85;
const { width: W, depth: D, doorWidth: P } = WAREHOUSE;
const T = WAREHOUSE_WALL_T;
const KUNING = "#e0a21b";
const BESI = "#4b575d";

/** Dinding zink di luar, blok bercat di dalam, tapak konkrit dan tiang keluli. Muka luar pada z = 0. */
function dinding(b: Pembina, lebar: number, bukaan: Bukaan[], tiang: number) {
  const x: [number, number] = [-lebar / 2, lebar / 2];
  b.dinding(x, [0, 1.05], 0.02, T / 2, [], "#a8a499", "konkrit");
  b.dinding(x, [1.05, TINGGI_DINDING], 0, T / 2, bukaan, "dinding", "zink");
  b.kotak("besi", [lebar, 0.1, 0.06], [0, 1.02, 0.03], BESI);
  b.berlampu(() => {
    b.dinding(x, [0, TINGGI_DINDING], -T / 2, T / 2, bukaan, "#c9c6b8", "kemas");
    b.kotak("cat", [lebar, 0.09, 0.02], [0, 1.25, -T - 0.005], KUNING);
    for (let i = 0; i <= tiang; i++)
      b.kotak("besi", [0.2, TINGGI_DINDING, 0.16], [(i / tiang - 0.5) * (lebar - 0.5), 0, -T - 0.08], BESI);
  });
}

function belakang(b: Pembina) {
  const q: Bukaan[] = [-6, -2, 2, 6].map((x) => ({ x, y: 3.35, w: 2.3, h: 0.75 }));
  dinding(b, W, q, 4);
  q.forEach((o, i) => tingkap(b, o, 0, "nako", i + 3));
  for (const x of [-8.8, 0, 8.8]) paip(b, x, 0, TINGGI_DINDING);
  penyaman(b, -4, 2.1, 0);
}

function tepi(b: Pembina) {
  const q: Bukaan[] = [-4.2, 0, 4.2].map((x) => ({ x, y: 3.1, w: 2.4, h: 0.95 }));
  dinding(b, D, q, 3);
  q.forEach((o, i) => tingkap(b, o, 0, "gelongsor", i + 11));
  penyaman(b, 2.1, 2.2, 0);
  for (const x of [-6.6, 6.6]) paip(b, x, 0, TINGGI_DINDING);
  if (!b.dekat) return;
  // Kotak elektrik dan alat pemadam api.
  b.kotak("cat", [0.7, 0.9, 0.2], [-1.9, 1.3, 0.1], "#8d9692");
  b.kotak("cat", [0.3, 0.2, 0.01], [-1.9, 1.7, 0.206], KUNING);
}

/** Satu sayap hadapan: dok memunggah dengan pintu gulung tertutup, penampan getah dan papan maklumat. */
function sayap(b: Pembina, sisi: 1 | -1) {
  const lebar = (W - P) / 2;
  dinding(b, lebar, [], 2);
  b.kotak("besi", [3.9, 2.95, 0.05], [0, 0.35, 0.03], "#7d8a8c");
  for (let y = 0.42; y < 3.2; y += 0.13) b.kotak("besi", [3.86, 0.055, 0.035], [0, y, 0.065], "#8e9a9b");
  b.kotak("cat", [4.15, 0.4, 0.36], [0, 3.28, 0.16], "aksen");
  for (const s of [-1, 1]) {
    b.kotak("cat", [0.17, 3.1, 0.2], [s * 2.05, 0.2, 0.1], "#26292a");
    for (let i = 0; i < 6; i++) b.kotak("cat", [0.18, 0.2, 0.01], [s * 2.05, 0.3 + i * 0.5, 0.206], KUNING);
    b.kotak("cat", [0.32, 0.34, 0.16], [s * 1.15, 0.16, 0.12], "#1c1d1d");
  }
  b.kotak("konkrit", [lebar - 0.5, 0.16, 0.7], [0, 0, 0.36], "#9a978c");
  b.kotak("cat", [lebar - 0.5, 0.04, 0.06], [0, 0.13, 0.7], KUNING);
  // Kanopi zink pada pendakap keluli.
  b.kotak("zink", [lebar - 0.3, 0.05, 1.5], [0, 3.86, 0.74], "#8fa3a4", { putarX: 0.12 });
  for (const s of [-1, 0, 1]) b.kotak("besi", [0.06, 0.06, 1.5], [s * 2.6, 3.5, 0.6], BESI, { putarX: -0.5 });
  // Lampu limpah di bawah kanopi.
  b.kotak("besi", [0.5, 0.1, 0.2], [0, 3.72, 0.9], BESI);
  b.kotak("lampu", [0.42, 0.03, 0.14], [0, 3.69, 0.9], "#ffdca6");
  const dalam = -sisi * (lebar / 2 - 0.12);
  b.kotak("besi", [0.24, TINGGI_DINDING, 0.24], [dalam, 0, 0.1], BESI);
  for (let i = 0; i < 5; i++)
    b.kotak("cat", [0.25, 0.16, 0.25], [dalam, 0.1 + i * 0.32, 0.1], i % 2 ? "#1f2223" : KUNING);
  pasu(b, sisi * (lebar / 2 - 0.5), 0.5, 0.16, 7 + sisi, 1.3);
  if (!b.dekat) return;
  b.kotak("cat", [0.6, 0.8, 0.03], [-sisi * 2.75, 1.4, 0.05], PUTIH);
  for (let i = 0; i < 5; i++) b.kotak("cat", [0.44, 0.035, 0.01], [-sisi * 2.75, 1.52 + i * 0.12, 0.07], "#37505a");
}

function bumbung(b: Pembina) {
  const separuh = W / 2 + 0.45;
  const sudut = Math.atan2(NAIK_BUMBUNG, W / 2);
  const L = separuh / Math.cos(sudut);
  for (const putar of [Math.PI / 2, -Math.PI / 2])
    b.dalam(0, TINGGI_DINDING + NAIK_BUMBUNG, 0, putar, () => {
      const g = (h: number, d: number, lebar: number, jarak: number, turun: number) =>
        new THREE.BoxGeometry(lebar, h, d).translate(0, turun, jarak).rotateX(sudut);
      b.tambah("zink", g(0.07, L, D + 0.9, L / 2, 0), "#8b9c9e");
      // Panel lut cahaya dan pengalih udara.
      for (const x of [-4.4, 0, 4.4])
        b.tambah("cat", g(0.02, L * 0.6, 0.9, L * 0.48, 0.05).translate(x, 0, 0), "#cfd8cf");
      b.kotak("besi", [D + 0.9, 0.16, 0.16], [0, -Math.sin(sudut) * L - 0.1, Math.cos(sudut) * L], "#6f7673");
    });
  for (const s of [-1, 1]) {
    b.bentuk(
      "zink",
      [
        [-W / 2, TINGGI_DINDING],
        [W / 2, TINGGI_DINDING],
        [0, TINGGI_DINDING + NAIK_BUMBUNG],
      ],
      s > 0 ? D / 2 : -D / 2 + 0.2,
      0.2,
      "dinding",
    );
  }
  for (const z of [-3.5, 1, 5]) {
    b.tiang("besi", 0.34, 0.3, [0, TINGGI_DINDING + NAIK_BUMBUNG - 0.02, z], "#a9b2b1", 14);
    b.tambah(
      "besi",
      new THREE.SphereGeometry(0.42, 16, 8).scale(1, 0.72, 1).translate(0, TINGGI_DINDING + NAIK_BUMBUNG + 0.5, z),
      "#b7c0bf",
    );
  }
}

function pintuUtama(b: Pembina) {
  b.kotak("besi", [P, 0.95, 0.06], [0, 3.55, -0.1], "#7d8a8c");
  for (let y = 3.6; y < 4.45; y += 0.13) b.kotak("besi", [P - 0.05, 0.055, 0.035], [0, y, -0.06], "#8e9a9b");
  b.kotak("cat", [P, 0.1, 0.09], [0, 3.48, -0.09], KUNING);
  for (const x of TIANG_PINTU) {
    b.tiang("cat", TIANG_JEJARI, 0.95, [x, 0, 0], KUNING, 12);
    b.tambah("cat", new THREE.SphereGeometry(TIANG_JEJARI, 12, 6).translate(x, 0.95, 0), KUNING);
    for (const y of [0.22, 0.52, 0.8]) b.tiang("cat", TIANG_JEJARI + 0.004, 0.1, [x, y, 0], "#1f2223", 12);
    b.tiang("besi", 0.14, 0.02, [x, 0, 0], BESI, 12);
  }
  b.berlampu(() =>
    b.tambah(
      "besi",
      new THREE.CylinderGeometry(0.3, 0.3, P, 14).rotateZ(Math.PI / 2).translate(0, 4.2, -0.6),
      "#747f80",
    ),
  );
}

/** Papan jadual tergantung pada dinding belakang, jadi ia memudar bersama dinding itu. */
function papanJadual(b: Pembina) {
  b.kotak("cat", [2.2, 1.2, 0.04], [0, 1.7, D / 2 - T - 0.06], "#2a4a3f");
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++)
      b.kotak("cat", [0.38, 0.05, 0.01], [-0.75 + j * 0.5, 1.82 + i * 0.16, D / 2 - T - 0.09], j ? "#d9d6c4" : KUNING);
}

/** Rak, parsel, meja isihan, troli dan lampu. Kedudukan mengikut `warehouseColliders()`; pintu di −z. */
function isi(b: Pembina) {
  const r = rawak(41);
  const kotak = ["#b98a55", "#c69a63", "#ad7d4a", "#d0a873"];
  const parsel = (w: number, h: number, d: number, x: number, y: number, z: number, putarY = 0) => {
    b.dalam(x, y, z, putarY, () => {
      b.kotak("cat", [w, h, d], [0, 0, 0], kotak[Math.floor(r() * 4)]);
      b.kotak("cat", [0.05, h + 0.006, d + 0.006], [0, 0, 0], "#e4d3a6");
      b.kotak("cat", [w * 0.38, h * 0.42, 0.006], [-w * 0.24, h * 0.36, -d / 2 - 0.004], "#f3f0e6");
      for (let i = 0; i < 5; i++)
        b.kotak(
          "cat",
          [0.008 + (i % 2) * 0.008, h * 0.16, 0.004],
          [-w * 0.36 + i * 0.035, h * 0.52, -d / 2 - 0.008],
          "#23282a",
        );
    });
  };
  b.berlampu(() => {
    b.kotak("konkrit", [W - 0.3, 0.06, D - 0.3], [0, 0, 0], "#a3a49d");
    // Lorong pejalan dan petak palet dicat pada lantai.
    for (const s of [-1, 1]) {
      b.kotak("cat", [0.1, 0.004, 8.6], [s * 2.7, 0.06, -2.4], KUNING);
      for (let i = 0; i < 3; i++) {
        const z = -4.9 + i * 2.3;
        for (const e of [-1, 1]) b.kotak("cat", [2, 0.004, 0.07], [s * 7.6, 0.06, z + e * 0.95], "#e9e6da");
        for (const e of [-1, 1]) b.kotak("cat", [0.07, 0.004, 1.97], [s * 7.6 + e, 0.06, z], "#e9e6da");
      }
    }
    const z = D / 2 - 1;
    for (const x of [-6, -3, 3, 6]) {
      for (const e of [-1, 1])
        for (const f of [-1, 1]) {
          b.kotak("besi", [0.08, 3.3, 0.08], [x + e * 1.16, 0.06, z + f * 0.45], "#2f5f86");
          if (f > 0) continue;
          for (let y = 0.35; y < 3.2; y += 0.7)
            b.kotak("besi", [0.03, 1.1, 0.03], [x + e * 1.16, y, z], "#2f5f86", { putarX: y % 1.4 > 0.7 ? 0.9 : -0.9 });
        }
      for (let i = 0; i < 4; i++) {
        const y = 0.24 + i * 0.86;
        for (const f of [-1, 1]) b.kotak("besi", [2.4, 0.11, 0.05], [x, y - 0.09, z + f * 0.46], "#d0762a");
        b.kotak("kayu", [2.32, 0.03, 0.9], [x, y + 0.01, z], "#a9855a");
        b.kotak("cat", [0.42, 0.09, 0.01], [x - 0.8, y - 0.08, z - 0.492], "#f3f0e6");
        for (let j = -1; j <= 1; j++) {
          if (r() < 0.14) continue;
          parsel(
            0.44 + r() * 0.2,
            0.26 + r() * 0.36,
            0.5 + r() * 0.2,
            x + j * 0.74,
            y + 0.04,
            z - 0.06,
            (r() - 0.5) * 0.16,
          );
        }
      }
    }
    // Meja isihan dengan penimbang, pengimbas dan petak susun.
    for (const x of [-1.87, 1.87])
      for (const f of [-1, 1]) b.kotak("besi", [0.08, 0.9, 0.08], [x, 0.06, 2.5 + f * 0.5], BESI);
    b.kotak("kayu", [4, 0.06, 1.2], [0, 0.95, 2.5], "#b08a5a");
    b.kotak("besi", [4.02, 0.07, 0.03], [0, 0.945, 1.9], "#9aa3a1");
    b.kotak("besi", [3.8, 0.04, 1], [0, 0.32, 2.5], "#8a9491");
    b.kotak("cat", [0.55, 0.06, 0.45], [-1.28, 1.01, 2.45], "#33393b");
    b.kotak("besi", [0.48, 0.02, 0.38], [-1.28, 1.07, 2.45], "#c3c8c5");
    b.kotak("cat", [0.26, 0.2, 0.05], [-1.28, 1.05, 2.86], "#22282a", { putarX: -0.3 });
    b.kotak("cat", [0.46, 0.3, 0.03], [0.1, 1.2, 2.82], "#1b2022", { putarX: 0.1 });
    b.kotak("cat", [0.42, 0.26, 0.004], [0.1, 1.22, 2.803], "#5f8fa6", { putarX: 0.1 });
    b.kotak("cat", [0.07, 0.2, 0.07], [0.1, 1.01, 2.86], "#2a2f31");
    b.kotak("cat", [0.4, 0.02, 0.15], [0.1, 1.01, 2.5], "#d5d3c9");
    b.tambah(
      "cat",
      new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16).rotateX(Math.PI / 2).translate(0.62, 1.08, 2.5),
      "#c9a96a",
    );
    parsel(0.5, 0.3, 0.4, 1.2, 1.01, 2.5, 0.2);
    parsel(0.36, 0.22, 0.3, 1.66, 1.01, 2.72, -0.3);
    for (let i = 0; i < 3; i++) parsel(0.6, 0.4, 0.5, -1.2 + i * 0.95, 0.36, 2.5, (r() - 0.5) * 0.3);
    // Troli tangan.
    b.kotak("besi", [1.24, 0.06, 0.77], [3, 0.27, 2.52], "#2f5f86");
    for (const f of [-1, 1]) b.kotak("besi", [0.04, 0.84, 0.04], [2.42, 0.3, 2.52 + f * 0.34], "#b9bfbd");
    b.kotak("besi", [0.05, 0.05, 0.74], [2.42, 1.12, 2.52], "#22282a");
    for (const x of [2.55, 3.45])
      for (const f of [-1, 1])
        b.tambah(
          "cat",
          new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14).rotateX(Math.PI / 2).translate(x, 0.16, 2.52 + f * 0.3),
          "#1e2121",
        );
    parsel(0.58, 0.4, 0.53, 3.16, 0.33, 2.54);
    parsel(0.49, 0.24, 0.4, 3.11, 0.73, 2.51, 0.25);
    // Palet penuh rapat dinding sisi, di luar lorong.
    for (const s of [-1, 1])
      for (let i = 0; i < 2; i++) {
        const [x, zz] = [s * 9.05, -4.9 + i * 2.3];
        for (const f of [-0.42, 0, 0.42]) b.kotak("kayu", [0.9, 0.1, 0.1], [x, 0.06, zz + f], "#8a6a45");
        b.kotak("kayu", [0.9, 0.03, 1.05], [x, 0.16, zz], "#9c7a50");
        for (let k = 0; k < 2 + i; k++)
          for (const f of [-0.27, 0.27]) parsel(0.82, 0.42, 0.5, x, 0.19 + k * 0.42, zz + f);
      }
  });
}

/** Kekuda dan lampu siling: disorok bersama bumbung apabila kamera tinggi berada di dalam. */
function kekuda(b: Pembina) {
  b.berlampu(() => {
    for (const x of [-5, 0, 5])
      for (const zz of [-3.6, 1.2]) {
        b.kotak("besi", [1.7, 0.08, 0.24], [x, 4.32, zz], "#d9dcd8");
        b.kotak("besi", [0.03, 1.1, 0.03], [x, 4.4, zz], BESI);
      }
    // Kekuda bumbung.
    for (const zz of [-4.6, 0, 4.6]) {
      b.kotak("besi", [W - 0.6, 0.12, 0.1], [0, 4.42, zz], BESI);
      for (let i = -3; i <= 3; i++)
        b.kotak("besi", [0.06, NAIK_BUMBUNG * (1 - Math.abs(i) / 4.4), 0.06], [i * 2.5, 4.5, zz], BESI);
    }
  });
  for (const x of [-5, 0, 5])
    for (const zz of [-3.6, 1.2]) b.kotak("lampu", [1.6, 0.05, 0.14], [x, 4.27, zz], "#fff1d8");
}

/** Bahagian gudang yang boleh dipudarkan berasingan. Ruang setempat: pusat gudang, pintu menghadap −z. */
export function binaGudang() {
  const bina = (isiB: (b: Pembina) => void) => {
    const b = new Pembina(true);
    isiB(b);
    return b.siap();
  };
  const sayapX = P / 2 + (W - P) / 4;
  return {
    belakang: bina((b) => {
      b.dalam(0, 0, D / 2 + T / 2, 0, () => belakang(b));
      b.berlampu(() => papanJadual(b));
    }),
    kiri: bina((b) => b.dalam(-W / 2 - T / 2, 0, 0, -Math.PI / 2, () => tepi(b))),
    kanan: bina((b) => b.dalam(W / 2 + T / 2, 0, 0, Math.PI / 2, () => tepi(b))),
    // Dinding hadapan dipusing 180°, jadi paksi x setempat terbalik.
    hadapanKiri: bina((b) => b.dalam(-sayapX, 0, -D / 2 - T / 2, Math.PI, () => sayap(b, 1))),
    hadapanKanan: bina((b) => b.dalam(sayapX, 0, -D / 2 - T / 2, Math.PI, () => sayap(b, -1))),
    pintu: bina((b) => b.dalam(0, 0, -D / 2, Math.PI, () => pintuUtama(b))),
    bumbung: bina(bumbung),
    kekuda: bina(kekuda),
    isi: bina(isi),
  };
}
