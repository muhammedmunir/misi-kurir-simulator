/** Gerbang panjut Hari Raya: rangka buluh berbentuk kubah dengan sembilan deret pelita, ketupat dan meja kuih. */
import * as THREE from "three";
import { JENIS, LANTAI, type RupaDataran, TINGKAT, type Tambah, batang, lambangSabit } from "./pembina";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PUNCAK = 6.35;
const BULUH = ["#b79a52", "#a68a45", "#c4a962"];

/** Sebelah kanan rangka dari kaki (0) ke puncak (1): tiang tegak, kemudian kubah yang meruncing. */
function garis(t: number): [x: number, y: number] {
  if (t < 0.36) return [1.72, LANTAI + (t / 0.36) * 1.95];
  const u = (t - 0.36) / 0.64;
  return [
    1.72 * (1 - u ** 2.1) * (1 + 0.16 * Math.sin(Math.PI * Math.min(1, u * 1.6))),
    LANTAI + 1.95 + 2.75 * u + 0.62 * u ** 7,
  ];
}

function pelita(tambah: Tambah, x: number, y: number, z: number, tingkat: number, besar = 1) {
  tambah(
    new THREE.CylinderGeometry(0.05 * besar, 0.045 * besar, 0.13 * besar, 7).translate(x, y + 0.065 * besar, z),
    "#8f7436",
    JENIS.dahan,
    tingkat,
  );
  tambah(
    new THREE.ConeGeometry(0.036 * besar, 0.15 * besar, 6).translate(x, y + 0.215 * besar, z),
    "#ffbe5a",
    JENIS.lampu,
    tingkat,
  );
}

function ketupat(tambah: Tambah, x: number, y: number, z: number, saiz: number, tingkat: number) {
  const pusat = (g: THREE.BufferGeometry) => g.rotateZ(Math.PI / 4).translate(x, y, z);
  const n = 4;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const [px, py] = [((i + 0.5) / n - 0.5) * saiz, ((j + 0.5) / n - 0.5) * saiz];
      const tebal = 0.2 * saiz * (1.9 - (Math.abs(px) + Math.abs(py)) / saiz);
      tambah(
        pusat(new THREE.BoxGeometry(saiz / n, saiz / n, tebal).translate(px, py, 0)),
        (i + j) % 2 ? "#5f8a34" : "#a8b858",
        JENIS.dahan,
        tingkat,
      );
    }
  tambah(batang(v(x, y + saiz * 0.68, z), v(x, y + saiz * 1.5, z), 0.01), "#8a9a48");
  for (const s of [-1, 1])
    tambah(
      new THREE.BoxGeometry(0.03, saiz * 0.8, 0.008)
        .translate(0, -saiz * 0.4, 0)
        .rotateZ(s * 0.16)
        .translate(x, y - saiz * 0.66, z),
      "#8aa648",
    );
}

function bina(tambah: Tambah) {
  const langkah = 20;
  const rangka = (skala: number, z: number, tebal: number) => {
    for (const s of [-1, 1])
      for (let k = 0; k < langkah; k++) {
        const [a, b] = [garis(k / langkah), garis((k + 1) / langkah)];
        const titik = ([x, y]: [number, number]) => v(s * x * skala, LANTAI + (y - LANTAI) * skala, z);
        tambah(
          batang(titik(a), titik(b), tebal, tebal, 5),
          BULUH[k % 3],
          JENIS.dahan,
          Math.min(8, Math.floor((k / langkah) * 9)),
        );
      }
  };
  for (const z of [-0.42, 0.42]) {
    rangka(1, z, 0.05);
    rangka(0.68, z, 0.036);
  }
  // Setiap alamat menyalakan satu deret, dari kaki gerbang ke puncak kubah.
  for (let i = 0; i < TINGKAT; i++)
    for (let l = 0; l < 2; l++) {
      const t = (i + 0.3 + l * 0.5) / TINGKAT;
      const [x, y] = garis(t);
      const [xd, yd] = [x * 0.68, LANTAI + (y - LANTAI) * 0.68];
      for (const s of [-1, 1]) {
        for (const z of [-0.42, 0.42]) {
          pelita(tambah, s * (x + 0.05), y, z, i, 1.25);
          if (l === 0) pelita(tambah, s * (xd - 0.03), yd, z, i);
        }
        tambah(batang(v(s * x, y, -0.42), v(s * x, y, 0.42), 0.026, 0.026, 5), BULUH[i % 3], JENIS.dahan, i);
        pelita(tambah, s * (x + 0.02), y, 0, i, 1.25);
        if (x - xd > 0.12)
          tambah(batang(v(s * x, y, 0.42), v(s * xd, yd, 0.42), 0.02, 0.02, 5), BULUH[l], JENIS.dahan, i);
      }
    }
  tambah(lambangSabit(0.44, PUNCAK - 0.32), "#e0b040", JENIS.bintang);
  for (const [x, y, s, i] of [
    [0, 3.02, 0.44, 5],
    [-0.52, 2.62, 0.34, 4],
    [0.52, 2.62, 0.34, 4],
  ])
    ketupat(tambah, x, y, 0.3, s, i);

  // Meja kuih bertaplak songket di bawah gerbang.
  tambah(new THREE.BoxGeometry(1.7, 0.6, 0.62).translate(0, LANTAI + 0.3, 0.1), "#8c1f2c");
  tambah(new THREE.BoxGeometry(1.76, 0.03, 0.68).translate(0, LANTAI + 0.61, 0.1), "#a32836");
  for (let k = 0; k < 11; k++)
    for (const y of [0.1, 0.47])
      tambah(
        new THREE.OctahedronGeometry(0.05).scale(1, 1.2, 0.12).translate(-0.75 + k * 0.15, LANTAI + y, 0.415),
        "#e3b04a",
      );
  const KUIH = ["#d9a24a", "#7a4a26", "#c8842c", "#e7cf96", "#a8602c", "#dcb45c", "#8c5a30"];
  for (let k = 0; k < 7; k++) {
    const [x, z] = [-0.72 + k * 0.24, k % 2 ? 0.24 : -0.02];
    const y = LANTAI + 0.625;
    tambah(new THREE.CylinderGeometry(0.095, 0.095, 0.21, 12).translate(x, y + 0.105, z), KUIH[k]);
    tambah(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 12).translate(x, y + 0.245, z), "#f1ece0");
    tambah(new THREE.CylinderGeometry(0.105, 0.105, 0.05, 12).translate(x, y + 0.3, z), k % 2 ? "#c22a34" : "#2c8a5c");
  }
}

export const RAYA: RupaDataran = { puncak: PUNCAK, bina };
