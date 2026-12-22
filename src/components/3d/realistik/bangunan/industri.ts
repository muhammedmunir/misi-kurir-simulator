/** Kilang kawasan industri timur dan Pusat Industri Timur. Hadapan ialah +z; badan mengikut kotak pelanggaran. */
import * as THREE from "three";
import { rawak } from "../bahan";
import { PUTIH, bumbungPelana, paip, pasu, penyaman, pintu, pintuGulung, tayar, tingkap } from "./bahagian";
import type { Papan, Saiz } from "./jenis";
import type { Bukaan, Pembina } from "./pembina";

const KELULI = "#4b575d";
const KUNING = "#e0a21b";
const GETAH = "#212424";
const SIMEN = "#a29f94";

/** Empat muka: lebar, jarak dari pusat dan putaran. Turutan: hadapan, kanan, belakang, kiri. */
const muka = ({ w, d }: Saiz) =>
  [
    [w, d / 2, 0],
    [d, w / 2, Math.PI / 2],
    [w, d / 2, Math.PI],
    [d, w / 2, -Math.PI / 2],
  ] as const;

function setiapMuka(b: Pembina, s: Saiz, isi: (lebar: number, nombor: number) => void) {
  muka(s).forEach(([lebar, jarak, putar], n) =>
    b.dalam(Math.sin(putar) * jarak, 0, Math.cos(putar) * jarak, putar, () => isi(lebar, n)),
  );
}

export function palet(b: Pembina, x: number, y: number, z: number, putar = 0) {
  b.dalam(x, y, z, putar, () => {
    for (const k of [-0.5, 0, 0.5]) b.kotak("kayu", [0.1, 0.1, 1], [k, 0, 0], "#8a6a45");
    if (b.dekat)
      for (let i = 0; i < 6; i++) b.kotak("kayu", [1.2, 0.025, 0.11], [0, 0.1, -0.44 + i * 0.176], "#a07d52");
    else b.kotak("kayu", [1.2, 0.025, 1], [0, 0.1, 0], "#a07d52");
  });
}

function muatanKotak(b: Pembina, x: number, y: number, z: number, benih: number) {
  const r = rawak(benih);
  palet(b, x, y, z);
  for (let k = 0; k < 2 + Math.floor(r() * 2); k++)
    for (const i of [-0.29, 0.29])
      for (const j of [-0.24, 0.24])
        b.kotak("cat", [0.56, 0.42, 0.46], [x + i, y + 0.125 + k * 0.42, z + j], r() > 0.5 ? "#b98a55" : "#c79d66");
}

function gulung(b: Pembina, x: number, y: number, z: number, jejari: number, panjang: number, cat: string) {
  b.tambah(
    "cat",
    new THREE.CylinderGeometry(jejari, jejari, panjang, b.dekat ? 16 : 7).rotateZ(Math.PI / 2).translate(x, y, z),
    cat,
  );
}

/** Forklift kuning, garpu menghadap +z. */
export function forklift(b: Pembina, x: number, y: number, z: number, putar: number) {
  b.dalam(x, y, z, putar, () => {
    b.kotak("cat", [1, 0.55, 1.5], [0, 0.22, -0.2], "#d99a1c");
    b.kotak("cat", [0.98, 0.5, 0.5], [0, 0.72, -0.72], "#2a2d2d");
    b.kotak("cat", [0.5, 0.12, 0.5], [0, 0.78, -0.15], "#1b1d1d");
    b.kotak("cat", [0.5, 0.5, 0.1], [0, 0.88, -0.42], "#1b1d1d", { putarX: -0.15 });
    b.kotak("cat", [1.02, 0.05, 1.15], [0, 2.02, -0.25], "#24282a");
    for (const s of [-1, 1]) {
      b.kotak("besi", [0.06, 1.32, 0.06], [s * 0.46, 0.75, 0.28], "#24282a", { putarX: -0.12 });
      b.kotak("besi", [0.06, 1, 0.06], [s * 0.46, 1.05, -0.78], "#24282a");
      b.kotak("besi", [0.09, 2.15, 0.12], [s * 0.34, 0.1, 0.68], "#3b4245");
      b.kotak("besi", [0.11, 0.05, 1.05], [s * 0.26, 0.1, 1.22], "#53595a");
      for (const [zz, r] of [
        [0.35, 0.27],
        [-0.7, 0.22],
      ])
        b.tambah(
          "cat",
          new THREE.CylinderGeometry(r, r, 0.2, b.dekat ? 18 : 8).rotateZ(Math.PI / 2).translate(s * 0.46, r, zz),
          GETAH,
        );
    }
    for (const yy of [0.25, 0.75, 2.1]) b.kotak("besi", [0.8, 0.09, 0.06], [0, yy, 0.72], "#3b4245");
  });
}

/** Kontena 20 kaki dengan dinding beralun; panjang selari dengan x. */
export function kontena(b: Pembina, x: number, y: number, z: number, cat: string) {
  const [P, T, L] = [6.06, 2.59, 2.44];
  b.kotak("besi", [P - 0.1, T - 0.14, L - 0.08], [x, y + 0.08, z], cat);
  for (const s of [-1, 1]) {
    for (const f of [0, T - 0.14]) b.kotak("besi", [P, 0.14, 0.1], [x, y + f, z + (s * (L - 0.1)) / 2], cat);
    for (const f of [-1, 1]) {
      b.kotak("besi", [0.14, T, 0.14], [x + (f * (P - 0.14)) / 2, y, z + (s * (L - 0.14)) / 2], cat);
      b.kotak(
        "besi",
        [0.18, 0.13, 0.18],
        [x + (f * (P - 0.16)) / 2, y + T - 0.12, z + (s * (L - 0.16)) / 2],
        "#8a8f8d",
      );
    }
    if (b.dekat)
      for (let i = 0; i < 20; i++)
        b.kotak("besi", [0.15, T - 0.3, 0.05], [x + (i - 9.5) * 0.292, y + 0.15, z + s * (L / 2 - 0.045)], cat);
  }
  const hujung = x + P / 2 - 0.03;
  for (const f of [-0.75, -0.42, 0.42, 0.75]) {
    b.kotak("besi", [0.05, T - 0.3, 0.05], [hujung, y + 0.15, z + f], "#a9aeab");
    if (b.dekat) b.kotak("besi", [0.05, 0.05, 0.3], [hujung + 0.02, y + 1.05, z + f + 0.1], "#a9aeab");
  }
}

/** Ruang di belakang pintu dok: lantai, dinding, siling berlampu dan muatan. */
function ruangDok(
  b: Pembina,
  depan: number,
  lebar: number,
  dasar: number,
  tinggi: number,
  dalam: number,
  isi: () => void,
) {
  const tengah = depan - 0.25 - dalam / 2;
  b.berlampu(() => {
    b.kotak("konkrit", [lebar, 0.06, dalam], [0, dasar - 0.05, tengah], SIMEN);
    b.kotak("kemas", [lebar, tinggi, 0.08], [0, dasar, tengah - dalam / 2], "#c4c1b2");
    b.kotak("zink", [lebar, 0.06, dalam], [0, dasar + tinggi, tengah], "#8f9996");
    for (const s of [-1, 1]) b.kotak("kemas", [0.08, tinggi, dalam], [(s * lebar) / 2, dasar, tengah], "#bdbaab");
    b.dalam(0, dasar, tengah, 0, isi);
  });
  for (const x of [-lebar / 4, lebar / 4])
    b.kotak("lampu", [1.5, 0.05, 0.16], [x, dasar + tinggi - 0.12, tengah], "#fff1d8");
}

/** Dok konkrit dengan penampan getah, tangga dan tiang penghadang. Muka luar dinding pada z = depan. */
function pelantar(b: Pembina, depan: number, lebar: number) {
  b.kotak("konkrit", [lebar, 0.78, 1.02], [0, 0, depan + 0.5], "#99968b");
  b.kotak("cat", [lebar + 0.04, 0.1, 0.05], [0, 0.68, depan + 1.01], KUNING);
  for (const s of [-1, 1]) {
    b.kotak("cat", [0.42, 0.5, 0.16], [s * 2.2, 0.12, depan + 1.08], GETAH);
    b.tiang("cat", 0.11, 1, [s * 3.8, 0, depan + 1.2], KUNING, b.dekat ? 14 : 6);
    b.tiang("cat", 0.115, 0.16, [s * 3.8, 0.62, depan + 1.2], "#26292a", b.dekat ? 14 : 6);
  }
  for (let i = 0; i < 4; i++)
    b.kotak("konkrit", [0.3, 0.2 * (4 - i), 0.95], [lebar / 2 + 0.15 + i * 0.3, 0, depan + 0.5], "#99968b");
  if (!b.dekat) return;
  for (const i of [0, 1.15]) b.kotak("besi", [0.04, 1, 0.04], [lebar / 2 + i, 0.78 - i * 0.55, depan + 0.97], KELULI);
  b.kotak("besi", [1.4, 0.04, 0.04], [lebar / 2 + 0.58, 1.44, depan + 0.97], KELULI, { putarZ: -0.5 });
}

/** Pondok pengawal, palang masuk, palet dan tong di halaman. Petak lori dan tempat pekerja dibiarkan lapang. */
function halaman(b: Pembina, depan: number, benih: number) {
  b.dalam(8.82, 0, depan + 2, 0, () => {
    b.kotak("konkrit", [2.3, 0.12, 2.3], [0, 0, 0], SIMEN);
    b.kotak("kemas", [1.9, 0.95, 1.9], [0, 0.12, 0], "dinding");
    b.kotak("kaca", [1.8, 1.05, 1.8], [0, 1.07, 0], "#ffffff");
    for (const i of [-1, 1])
      for (const j of [-1, 1]) b.kotak("besi", [0.1, 1.15, 0.1], [i * 0.9, 1.02, j * 0.9], PUTIH);
    b.kotak("zink", [2.6, 0.08, 2.6], [0, 2.2, 0], "aksen", { putarX: 0.05 });
  });
  b.kotak("cat", [0.3, 1.05, 0.3], [7.2, 0, depan + 3.6], KUNING);
  for (let i = 0; i < 8; i++)
    b.kotak("cat", [0.42, 0.09, 0.05], [7.6 + i * 0.42, 0.92, depan + 3.6], i % 2 ? "#b3261e" : "#f0ede2");
  for (let i = 0; i < 4; i++) palet(b, -8.4, i * 0.13, depan + 1.6, (i % 3) * 0.05 - 0.04);
  for (const [x, z, c] of [
    [-9.6, 1, "#2d5a7a"],
    [-9.55, 1.7, "#a33327"],
    [-9, 0.7, "#2d5a7a"],
  ] as const) {
    b.tiang("besi", 0.29, 0.88, [x, 0, depan + z], c, b.dekat ? 18 : 8);
    if (b.dekat) for (const y of [0.28, 0.58, 0.85]) b.tiang("besi", 0.303, 0.025, [x, y, depan + z], c, 18);
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) b.kotak("cat", [0.6, 0.012, 0.16], [s * 5.5, 0.05, depan + 2 + i * 1.6], KUNING);
  // Garis petak lori.
  for (const s of [-1, 1]) b.kotak("cat", [0.12, 0.012, 10], [s * 5, 0.05, depan + 6], "#e6e2d2");
  pasu(b, 7.3, depan + 0.6, 0, benih, 1.5);
}

function dindingZink(b: Pembina, s: Saiz, bukaan: (lebar: number, nombor: number) => Bukaan[], gaya: "nako" | "jalur") {
  setiapMuka(b, s, (lebar, n) => {
    const q = bukaan(lebar, n);
    const tepi: [number, number] = [-lebar / 2, lebar / 2];
    const rendah = q.filter((o) => o.y < 1);
    b.dinding(tepi, [0, 1], 0.04, 0.22, rendah, "#a3a095", "konkrit");
    b.dinding(tepi, [1, s.h], 0, 0.14, q, "dinding", "zink");
    for (const x of [-lebar / 2 + 0.1, lebar / 2 - 0.1]) b.kotak("besi", [0.24, s.h, 0.2], [x, 0, 0], KELULI);
    b.kotak("besi", [lebar + 0.1, 0.24, 0.24], [0, s.h - 0.12, 0.02], "aksen");
    q.forEach((o, i) => {
      if (o.y >= 1) tingkap(b, o, 0, gaya, i + n * 7);
      else if (o.w < 2) pintu(b, o, 0);
    });
    if (n) paip(b, lebar / 2 - 0.5, 0, s.h);
  });
}

/** Kilang Papan Jaya: bumbung gigi gergaji berkaca, timbunan papan dan siklon habuk kayu. */
function kilangPapan(b: Pembina, s: Saiz): Papan[] {
  const { w, h, d } = s;
  const depan = d / 2;
  dindingZink(
    b,
    s,
    (lebar, n) => [
      ...(n === 0
        ? [
            { x: 0, y: 0.8, w: 5.6, h: 3.9 },
            { x: 6.2, y: 0.05, w: 1.1, h: 2.2 },
          ]
        : n === 2
          ? [{ x: 6, y: 0.05, w: 1.1, h: 2.2 }]
          : []),
      ...(n === 0 ? [-7, 6.4] : Array.from({ length: Math.floor(lebar / 4) }, (_, i) => (i + 0.5) * 4 - lebar / 2)).map(
        (x) => ({ x, y: 3.5, w: 2.9, h: 1.5 }),
      ),
    ],
    "nako",
  );
  const gigi = 4;
  const L = w / gigi;
  const naik = 1.75;
  const sudut = Math.atan2(naik, L);
  for (let i = 0; i < gigi; i++) {
    const x0 = -w / 2 + i * L;
    for (const z of [depan, -depan + 0.14])
      b.bentuk(
        "zink",
        [
          [x0, h],
          [x0 + L, h],
          [x0 + L, h + naik],
        ],
        z,
        0.14,
        "dinding",
      );
    b.kotak("zink", [L / Math.cos(sudut) + 0.3, 0.08, d + 0.8], [x0 + L / 2 - 0.05, h + naik / 2, 0], "#8d8272", {
      putarZ: sudut,
    });
    b.kotak("kaca", [0.05, naik - 0.3, d - 0.4], [x0 + L - 0.03, h + 0.12, 0], "#ffffff");
    b.kotak("besi", [0.2, 0.16, d + 0.8], [x0 + L, h + naik - 0.05, 0], KELULI);
    if (b.dekat)
      for (let k = 0; k <= 8; k++)
        b.kotak("besi", [0.09, naik - 0.2, 0.06], [x0 + L, h + 0.1, -5.7 + k * 1.42], KELULI);
  }
  ruangDok(b, depan, 8, 0.8, 4.1, 5.4, () => {
    const r = rawak(5);
    for (const [x, z, n] of [
      [-2.4, -1.2, 9],
      [-0.4, -1.7, 6],
      [2.4, -0.9, 11],
    ])
      for (let i = 0; i < n; i++)
        for (let k = 0; k < 4; k++)
          b.kotak(
            "kayu",
            [0.34, 0.11, 2.6],
            [x - 0.54 + k * 0.36, i * 0.14, z + (r() - 0.5) * 0.12],
            ["#c79a5f", "#b98a4e", "#d3aa70"][Math.floor(r() * 3)],
          );
    forklift(b, 0.6, 0, 1.1, 0.5);
  });
  pintuGulung(b, { x: 0, y: 0.8, w: 5.6, h: 3.9 }, depan, 0.88, "#8a8576");
  pelantar(b, depan, 6.6);
  halaman(b, depan, 31);
  // Papan siap di halaman, siklon dan saluran habuk di atas bumbung.
  for (let i = 0; i < 7; i++)
    for (let k = 0; k < 4; k++)
      b.kotak(
        "kayu",
        [1.7, 0.13, 0.27],
        [-8.4, 0.55 + i * 0.145, depan + 1.18 + k * 0.29],
        (i + k) % 3 ? "#c79a5f" : "#b5854a",
      );
  const sisiB = b.dekat ? 20 : 10;
  b.tiang("besi", 1, 2, [7.4, h + 3.1, -2.6], "#a3aaa7", sisiB);
  b.tambah("besi", new THREE.CylinderGeometry(1, 0.22, 1.7, sisiB).translate(7.4, h + 2.25, -2.6), "#98a09d");
  b.tambah("besi", new THREE.ConeGeometry(1.12, 0.6, sisiB).translate(7.4, h + 5.4, -2.6), "#8c9491");
  for (const i of [-1, 1])
    for (const j of [-1, 1]) b.kotak("besi", [0.1, 4.6, 0.1], [7.4 + i * 0.85, h, -2.6 + j * 0.85], KELULI);
  gulung(b, 3.7, h + 4.5, -2.6, 0.26, 5.6, "#a3aaa7");
  b.tiang("besi", 0.26, 4.2, [0.95, h + 0.5, -2.6], "#a3aaa7", 12);
  return [{ x: 0, y: h - 1.32, z: depan + 0.1, w: 8.4, h: 1 }];
}

/** Gudang Sejuk Timur: panel penebat putih, pintu dok bergetah dan pemeluwap di bumbung. */
function gudangSejuk(b: Pembina, s: Saiz): Papan[] {
  const { w, h, d } = s;
  const depan = d / 2;
  setiapMuka(b, s, (lebar, n) => {
    const q: Bukaan[] =
      n === 0
        ? [
            { x: 0, y: 0.8, w: 5.2, h: 3.7 },
            { x: 8.9, y: 0.05, w: 1, h: 2.15 },
          ]
        : n === 2
          ? [{ x: 6, y: 0.05, w: 1.1, h: 2.2 }]
          : [];
    b.dinding([-lebar / 2, lebar / 2], [0, h + 0.5], 0, 0.2, q, "dinding", "kemas");
    b.kotak("konkrit", [lebar + 0.04, 0.4, 0.05], [0, 0, 0.02], "#8f8d84");
    b.kotak("cat", [lebar + 0.06, 0.55, 0.05], [0, 5.35, 0.02], "aksen");
    b.kotak("cat", [lebar + 0.06, 0.12, 0.05], [0, 5.08, 0.02], "#7fb3c4");
    b.kotak("besi", [lebar + 0.16, 0.14, 0.3], [0, h + 0.42, 0], "#c7cbc8");
    if (b.dekat)
      for (let x = -lebar / 2 + 1; x < lebar / 2; x += 1)
        if (!q.some((o) => Math.abs(o.x - x) < o.w / 2 + 0.05))
          b.kotak("besi", [0.025, 4.7, 0.015], [x, 0.4, 0.004], "#b9bebb");
    for (const o of q) if (o.w < 2) pintu(b, o, 0);
    if (n) paip(b, lebar / 2 - 0.5, 0, h);
    if (n === 1 || n === 3) for (const x of [-3, 0, 3]) penyaman(b, x, 2.6, 0);
  });
  for (const x of [0, -6.6, 5.9]) {
    const lebar = x ? 2.9 : 5.2;
    // Pelindung getah berlapis di sekeliling pintu dok.
    for (const e of [-1, 1])
      b.kotak("cat", [0.4, x ? 3.4 : 4, 0.42], [x + e * (lebar / 2 + 0.16), 0.78, depan + 0.2], GETAH);
    b.kotak("cat", [lebar + 0.72, 0.5, 0.42], [x, x ? 3.95 : 4.5, depan + 0.2], GETAH);
    if (!x) continue;
    b.kotak("cat", [lebar, 3.2, 0.06], [x, 0.78, depan + 0.03], "#d3d7d4");
    if (b.dekat)
      for (let y = 1.4; y < 3.9; y += 0.62) b.kotak("besi", [lebar, 0.025, 0.02], [x, y, depan + 0.065], "#a3aaa7");
    b.kotak("konkrit", [lebar + 0.6, 0.76, 0.9], [x, 0, depan + 0.45], "#99968b");
    b.kotak("cat", [lebar + 0.62, 0.1, 0.05], [x, 0.66, depan + 0.9], KUNING);
  }
  b.kotak("konkrit", [w - 0.3, 0.12, d - 0.3], [0, h - 0.02, 0], "#a5a69f");
  ruangDok(b, depan, 7, 0.8, 4, 5.4, () => {
    for (let i = 0; i < 6; i++)
      muatanKotak(b, -2.6 + (i % 3) * 1.5, Math.floor(i / 3) * 0, -1.9 + Math.floor(i / 3) * 1.35, 40 + i);
    forklift(b, 2.2, 0, 0.7, -0.35);
  });
  // Tirai jalur plastik di dok tengah.
  if (b.dekat)
    for (let i = 0; i < 17; i++)
      if (i < 5 || i > 11)
        b.kotak("cat", [0.24, 3.3, 0.012], [-2.4 + i * 0.3, 1.18, depan - 0.22 + (i % 2) * 0.03], "#a9c6c9");
  pintuGulung(b, { x: 0, y: 0.8, w: 5.2, h: 3.7 }, depan, 0.93, "#d3d7d4");
  pelantar(b, depan, 6);
  halaman(b, depan, 32);
  for (const [x, z] of [
    [-6.4, -2.4],
    [-2.2, -2.4],
    [2, -2.4],
    [6.2, -2.4],
  ]) {
    for (const e of [-1, 1]) b.kotak("besi", [0.12, 0.4, 1.7], [x + e * 1.3, h + 0.1, z], KELULI);
    b.kotak("besi", [3.2, 1.05, 1.8], [x, h + 0.5, z], "#c3c9c6");
    if (b.dekat)
      for (let i = 0; i < 9; i++) b.kotak("besi", [3, 0.03, 0.03], [x, h + 0.62 + i * 0.1, z + 0.91], "#7b8583");
    for (const e of [-0.78, 0.78]) {
      b.tiang("besi", 0.6, 0.16, [x + e, h + 1.55, z], "#2d3334", b.dekat ? 22 : 10);
      if (b.dekat)
        for (let k = 0; k < 4; k++)
          b.kotak("besi", [1.1, 0.02, 0.12], [x + e, h + 1.72, z], "#8d9694", { putarY: (k * Math.PI) / 4 });
    }
    b.tiang("cat", 0.07, 0.9, [x + 1.45, h, z + 1.1], "#7fb3c4", 8);
  }
  gulung(b, 0, h + 0.75, -1.2, 0.09, 15.5, "#7fb3c4");
  gulung(b, 0, h + 0.55, -1, 0.06, 15.5, "#d9dcd8");
  return [{ x: 0, y: h - 1.05, z: depan + 0.12, w: 8.4, h: 1 }];
}

/** Kilang Tekstil Seri Murni: dinding bata lama, bumbung genting bertingkat, cerobong dan menara air. */
function kilangTekstil(b: Pembina, s: Saiz): Papan[] {
  const { w, h, d } = s;
  const depan = d / 2;
  setiapMuka(b, s, (lebar, n) => {
    const petak = lebar / 4;
    const q: Bukaan[] = Array.from({ length: Math.floor(petak) }, (_, i) => ({
      x: (i + 0.5) * 4 - lebar / 2,
      y: 2.2,
      w: 2.7,
      h: 3.2,
    })).filter((o) => n !== 0 || Math.abs(o.x) > 5);
    if (n === 0) q.push({ x: 0, y: 0.8, w: 5.4, h: 3.8 });
    if (n === 2) q.push({ x: 8, y: 0.05, w: 1.1, h: 2.05 });
    b.dinding([-lebar / 2, lebar / 2], [0, h], 0, 0.3, q);
    b.kotak("konkrit", [lebar + 0.1, 0.8, 0.12], [0, 0, 0.03], "#8b887d");
    for (let i = 0; i <= petak; i++) {
      const x = Math.min(lebar / 2 - 0.25, Math.max(-lebar / 2 + 0.25, i * 4 - lebar / 2));
      if (n || Math.abs(x) > 3) b.kotak("plaster", [0.5, h, 0.24], [x, 0, 0.08], "dinding");
    }
    // Rasuk dan tiang konkrit di sekeliling pintu dok.
    if (n === 0) {
      b.kotak("konkrit", [6.4, 0.42, 0.24], [0, 4.62, 0.06], "#b5b1a4");
      for (const e of [-1, 1]) b.kotak("konkrit", [0.42, 4.62, 0.24], [e * 2.98, 0, 0.06], "#b5b1a4");
    }
    b.kotak("kemas", [lebar + 0.3, 0.2, 0.44], [0, h - 0.24, 0.06], PUTIH);
    q.forEach((o, i) => {
      if (o.h < 2.5) return pintu(b, o, 0);
      if (o.w > 4) return;
      tingkap(b, o, 0, "nako", i + n * 5);
      b.kotak("kemas", [o.w + 0.3, 0.22, 0.36], [o.x, o.y + o.h, 0.04], PUTIH);
    });
    if (n) paip(b, lebar / 2 - 0.9, 0.14, h);
  });
  bumbungPelana(b, w, [-depan, depan], h, 2.1, 0.5);
  // Tingkat cahaya di rabung.
  for (const z of [-1, 1]) {
    b.kotak("kaca", [w - 4, 0.75, 0.05], [0, h + 1.85, z * 1.15], "#ffffff");
    b.kotak("kayu", [w - 3.8, 0.1, 0.12], [0, h + 1.8, z * 1.17], PUTIH);
    b.kotak("genting", [w - 3.2, 0.08, 1.75], [0, h + 2.72, z * 0.72], "aksen", { putarX: z * 0.38 });
    if (b.dekat)
      for (let i = 0; i <= 12; i++)
        b.kotak("kayu", [0.08, 0.8, 0.09], [(i / 12 - 0.5) * (w - 4), h + 1.85, z * 1.17], PUTIH);
  }
  for (const x of [-1, 1]) b.kotak("kayu", [0.1, 1, 2.3], [(x * (w - 4)) / 2, h + 1.8, 0], PUTIH);
  ruangDok(b, depan, 7.4, 0.8, 4, 5.4, () => {
    const warna = ["#a8322c", "#d0872c", "#2f6d78", "#3e6a3c", "#6c3b63", "#d8c9a4"];
    for (const x of [-2.6, 2.6]) {
      for (const e of [-1, 1]) b.kotak("besi", [0.08, 3.2, 0.7], [x + e * 0.95, 0, -2], KELULI);
      for (let i = 0; i < 4; i++) {
        b.kotak("besi", [1.9, 0.06, 0.7], [x, 0.2 + i * 0.8, -2], "#6b7476");
        for (const z of [-0.2, 0.14])
          gulung(b, x, 0.43 + i * 0.8, -2 + z, 0.16, 1.7, warna[(i * 2 + (x > 0 ? 3 : 0) + (z > 0 ? 1 : 0)) % 6]);
      }
    }
    for (let i = 0; i < 5; i++)
      gulung(b, -0.1, 0.2 + (i > 2 ? 0.3 : 0), -1.7 + (i % 3) * 0.36 + (i > 2 ? 0.18 : 0), 0.18, 1.8, warna[i]);
    muatanKotak(b, 1.9, 0, 0.9, 61);
    muatanKotak(b, -2.2, 0, 0.9, 62);
  });
  pintuGulung(b, { x: 0, y: 0.8, w: 5.4, h: 3.8 }, depan, 0.88, "#7f8d86");
  pelantar(b, depan, 6.6);
  halaman(b, depan, 33);
  // Cerobong bata dan menara air.
  const sisiB = b.dekat ? 18 : 9;
  b.tambah("plaster", new THREE.CylinderGeometry(0.5, 0.78, 8.5, sisiB).translate(7.6, h + 4, -3.4), "dinding");
  for (const y of [7.4, 8.1]) b.tiang("kemas", 0.62, 0.18, [7.6, h + y, -3.4], PUTIH, sisiB);
  for (const i of [-1, 1])
    for (const j of [-1, 1]) b.kotak("besi", [0.14, 3.4, 0.14], [-7.6 + i * 1.1, h, -3.2 + j * 1.1], KELULI);
  b.kotak("besi", [2.7, 0.16, 2.7], [-7.6, h + 3.35, -3.2], KELULI);
  b.tiang("besi", 1.35, 2.5, [-7.6, h + 3.5, -3.2], "#9ca8a2", b.dekat ? 26 : 10);
  if (b.dekat) for (const y of [0.3, 1.2, 2.2]) b.tiang("besi", 1.38, 0.07, [-7.6, h + 3.5 + y, -3.2], "#7c8782", 26);
  b.tambah("besi", new THREE.ConeGeometry(1.5, 0.75, b.dekat ? 26 : 10).translate(-7.6, h + 6.35, -3.2), "aksen");
  return [{ x: 0, y: h - 1.45, z: depan + 0.24, w: 8.2, h: 1 }];
}

export function kilang(b: Pembina, s: Saiz, gaya: 0 | 1 | 2): Papan[] {
  return [kilangPapan, gudangSejuk, kilangTekstil][gaya](b, s);
}

/** Pusat Industri Timur (alamat 3): tiga pintu dok di pinggir bandar. */
export function pusatIndustri(b: Pembina, s: Saiz, benih: number): Papan[] {
  const { w, h, d } = s;
  const depan = d / 2;
  const pusat = [-1, 0, 1].map((i) => (i * w) / 3.15);
  const lebar = Math.min(3.5, w / 3.6);
  const tinggi = Math.min(3, h - 1.9);
  dindingZink(
    b,
    s,
    (l, n) =>
      n === 0
        ? pusat.flatMap((x) => [
            { x, y: 0.12, w: lebar, h: tinggi },
            { x, y: tinggi + 0.95, w: lebar - 0.4, h: 0.7 },
          ])
        : [
            ...(n === 2 ? [{ x: -2, y: 0.05, w: 1.1, h: 2.15 }] : []),
            ...[-0.3, 0.3].map((f) => ({ x: f * l, y: Math.max(2.4, h - 2.2), w: 2.2, h: 0.9 })),
          ],
    "nako",
  );
  b.kotak("konkrit", [w - 0.3, 0.12, d - 0.3], [0, 0, 0], SIMEN);
  b.berlampu(() => {
    b.kotak("kemas", [w - 0.4, h - 0.6, 0.08], [0, 0.1, depan - 4.4], "#bdbaab");
    b.kotak("zink", [w - 0.4, 0.05, 4.2], [0, tinggi + 0.75, depan - 2.3], "#8f9996");
    for (let i = 0; i < 4; i++)
      muatanKotak(b, pusat[0] - 0.75 + (i % 2) * 1.4, 0.12, depan - 3.5 + Math.floor(i / 2) * 1.4, benih + i);
    for (let i = 0; i < 4; i++) tayar(b, pusat[2] + 1.1, 0.12 + i * 0.17, depan - 3.2, true);
    muatanKotak(b, pusat[2] - 0.5, 0.12, depan - 3.4, benih + 9);
  });
  pusat.forEach((x, i) => {
    pintuGulung(b, { x, y: 0.12, w: lebar, h: tinggi }, depan, [0.9, 0, 0.62][i], "#7f8d8f");
    b.kotak("zink", [lebar + 0.5, 0.05, 1.05], [x, tinggi + 0.5, depan + 0.5], "aksen", { putarX: 0.16 });
    b.kotak("lampu", [0.5, 0.04, 0.14], [x, tinggi + 0.36, depan + 0.4], "#ffdca6");
    for (const e of [-1, 1])
      b.kotak("cat", [0.16, 1.2, 0.05], [x + e * (lebar / 2 + 0.16), 0.12, depan + 0.12], KUNING);
  });
  const naik = 1.35;
  const sudut = Math.atan2(naik, w / 2);
  for (const e of [-1, 1]) {
    const L = (w / 2 + 0.4) / Math.cos(sudut);
    b.kotak(
      "zink",
      [L, 0.07, d + 0.8],
      [(e * Math.cos(sudut) * L) / 2, h + naik - (Math.sin(sudut) * L) / 2 - 0.03, 0],
      "#7f8f92",
      {
        putarZ: -e * sudut,
      },
    );
    b.bentuk(
      "zink",
      [
        [-w / 2, h],
        [w / 2, h],
        [0, h + naik],
      ],
      e > 0 ? depan : -depan + 0.12,
      0.12,
      "dinding",
    );
  }
  for (const x of [-w / 4, w / 4]) {
    b.tiang("besi", 0.3, 0.4, [x, h + naik / 2, 0], "#a9b2b1", 14);
    b.tambah(
      "besi",
      new THREE.SphereGeometry(0.38, b.dekat ? 16 : 8, 6).scale(1, 0.7, 1).translate(x, h + naik / 2 + 0.5, 0),
      "#b7c0bf",
    );
  }
  return [{ x: 0, y: h - 1.02, z: depan + 0.14, w: Math.min(8, w * 0.62), h: 0.86 }];
}

/** Satu bahagian pagar kilang 6 m: tiang konkrit condong, jaring dan kawat duri. Panjang selari dengan x. */
export function pagarKilang(b: Pembina) {
  for (const x of [-3, 0]) {
    b.kotak("konkrit", [0.14, 2.1, 0.14], [x, 0, 0], "#a7a59a");
    b.kotak("konkrit", [0.11, 0.5, 0.11], [x, 2.02, 0.12], "#a7a59a", { putarX: 0.55 });
  }
  b.kotak("konkrit", [6, 0.22, 0.12], [0, 0, 0], "#96938a");
  for (const y of [0.3, 1.1, 1.95]) b.kotak("besi", [6, 0.025, 0.025], [0, y, 0], "#8f9896");
  for (const i of [0.12, 0.25, 0.38]) b.kotak("besi", [6, 0.014, 0.014], [0, 2.04 + i, 0.02 + i * 0.62], "#7d8583");
  // Dawai bersilang, dipotong tepat pada kedua-dua tiang hujung.
  const [bawah, atas] = [0.22, 1.95];
  const jarak = b.dekat ? 0.23 : 1;
  for (const e of b.dekat ? [-1, 1] : [1])
    for (let x = -3 - (atas - bawah); x < 3 + (atas - bawah); x += jarak) {
      // Garis condong 45°: x + e·t pada ketinggian bawah + t.
      const [a, c] = e > 0 ? [-3 - x, 3 - x] : [x - 3, x + 3];
      const [t0, t1] = [Math.max(0, a), Math.min(atas - bawah, c)];
      if (t1 - t0 < 0.05) continue;
      const [panjang, t] = [(t1 - t0) * Math.SQRT2, (t0 + t1) / 2];
      b.kotak("besi", [0.012, panjang, 0.012], [x + e * t, bawah + t - panjang / 2, 0], "#939c9a", {
        putarZ: -e * (Math.PI / 4),
      });
    }
}

/** Timbunan kontena di luar pagar; hanya hiasan jauh yang tidak boleh didekati. */
export function timbunanKontena(b: Pembina, benih: number) {
  const r = rawak(benih);
  const warna = ["#8f3527", "#2d5870", "#c07b2a", "#4c6b52", "#8a8d88", "#6b3a2e"];
  for (let i = 0; i < 2; i++)
    for (let y = 0; y < 1 + Math.floor(r() * 3); y++)
      kontena(b, (i - 0.5) * 6.5 + (r() - 0.5) * 0.2, 0.05 + y * 2.6, (r() - 0.5) * 0.15, warna[Math.floor(r() * 6)]);
}
