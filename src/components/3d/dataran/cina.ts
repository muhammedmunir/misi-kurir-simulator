/** Gerbang tanglung Tahun Baru Cina: tiang merah, bumbung bertingkat, sembilan tanglung dan satu tanglung emas besar. */
import * as THREE from "three";
import { JENIS, LANTAI, type RupaDataran, type Tambah, batang } from "./pembina";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PUNCAK = 5.75;
const [MERAH, EMAS, GENTING] = ["#b3202a", "#d8a53a", "#1f6a4e"];

function tanglung(tambah: Tambah, x: number, y: number, z: number, r: number, jenis: number, tingkat: number) {
  const warna = jenis === JENIS.bintang ? "#ffb02e" : "#ff3a24";
  tambah(new THREE.SphereGeometry(r, 14, 10).scale(1, 0.84, 1).translate(x, y, z), warna, jenis, tingkat);
  for (const s of [-1, 1])
    tambah(new THREE.CylinderGeometry(r * 0.45, r * 0.45, r * 0.2, 12).translate(x, y + s * r * 0.84, z), EMAS);
  tambah(new THREE.CylinderGeometry(r * 0.09, r * 0.16, r * 0.95, 6).translate(x, y - r * 1.42, z), EMAS);
}

/** Bumbung empat cucur; bucunya melentik ke atas. */
function bumbung(tambah: Tambah, lebar: number, dalam: number, y: number, tinggi: number) {
  const n = 12;
  const g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const tepi = Math.max(Math.abs(x) ** 1.4, Math.abs(z));
    const lentik = (Math.abs(x) * Math.abs(z)) ** 3 * 0.34 + Math.abs(x) ** 6 * 0.1;
    p.setXYZ(i, (x * lebar) / 2, y + tinggi * (1 - tepi) ** 1.35 + lentik, (z * dalam) / 2);
  }
  g.computeVertexNormals();
  tambah(g, GENTING, JENIS.biasa, 0, "#2c8a66");
  const rabung = lebar * 0.24;
  tambah(batang(v(-rabung, y + tinggi, 0), v(rabung, y + tinggi, 0), 0.055, 0.055, 6), EMAS);
  for (const s of [-1, 1]) {
    tambah(new THREE.SphereGeometry(0.09, 8, 6).translate(s * rabung, y + tinggi + 0.06, 0), EMAS);
    tambah(new THREE.BoxGeometry(lebar * 0.84, 0.05, 0.05).translate(0, y - 0.01, s * dalam * 0.49), EMAS);
  }
}

function pokokLimau(tambah: Tambah, x: number, z: number, r: () => number) {
  tambah(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 12).translate(x, LANTAI + 0.15, z), MERAH);
  tambah(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 12).translate(x, LANTAI + 0.3, z), EMAS);
  tambah(batang(v(x, LANTAI + 0.28, z), v(x, LANTAI + 0.7, z), 0.03), "#6b4a2c");
  tambah(new THREE.IcosahedronGeometry(0.34, 2).scale(1, 1.25, 1).translate(x, LANTAI + 0.98, z), "#2f6a34");
  for (let k = 0; k < 18; k++) {
    const [a, t] = [k * 2.4, 1 - (2 * (k + 0.5)) / 18];
    const j = Math.sqrt(1 - t * t) * 0.35;
    tambah(
      new THREE.IcosahedronGeometry(0.058 + r() * 0.012, 1).translate(
        x + Math.cos(a) * j,
        LANTAI + 0.98 + t * 0.43,
        z + Math.sin(a) * j,
      ),
      "#f08a1e",
    );
  }
}

function bina(tambah: Tambah, r: () => number) {
  for (const x of [-1.45, 1.45])
    for (const z of [-0.6, 0.6]) {
      tambah(new THREE.CylinderGeometry(0.19, 0.22, 0.24, 12).translate(x, LANTAI + 0.12, z), "#c9c2b4");
      tambah(new THREE.CylinderGeometry(0.115, 0.125, 2.9, 14).translate(x, LANTAI + 1.55, z), MERAH);
      for (const y of [0.42, 2.7])
        tambah(new THREE.CylinderGeometry(0.135, 0.135, 0.09, 14).translate(x, LANTAI + y, z), EMAS);
    }
  // Alang bersilang di antara tiang, dengan papan nama emas.
  for (const z of [-0.6, 0.6]) {
    tambah(new THREE.BoxGeometry(3.5, 0.2, 0.16).translate(0, 3.36, z), "#8f1822");
    tambah(new THREE.BoxGeometry(3.2, 0.13, 0.12).translate(0, 3.06, z), "#1c5c8a");
    for (let k = 0; k < 9; k++)
      tambah(
        new THREE.OctahedronGeometry(0.075)
          .scale(1.3, 0.8, 0.3)
          .translate(-1.36 + k * 0.34, 3.36, z + Math.sign(z) * 0.09),
        EMAS,
      );
  }
  for (const x of [-1.45, 1.45]) tambah(new THREE.BoxGeometry(0.14, 0.16, 1.4).translate(x, 3.36, 0), "#8f1822");
  bumbung(tambah, 4.3, 2.3, 3.5, 0.72);
  tambah(new THREE.BoxGeometry(1.7, 0.62, 0.8).translate(0, 4.32, 0), MERAH);
  for (const s of [-1, 1])
    tambah(new THREE.BoxGeometry(1.1, 0.34, 0.03).translate(0, 4.36, s * 0.415), EMAS, JENIS.dahan, 8);
  bumbung(tambah, 2.7, 1.6, 4.66, 0.78);

  // Lima tanglung di hadapan dan empat di belakang, berselang-seli.
  for (let i = 0; i < 9; i++) {
    const depan = i < 5;
    const x = depan ? -1.16 + i * 0.58 : -0.87 + (i - 5) * 0.58;
    const z = depan ? 0.82 : -0.82;
    tambah(batang(v(x, 2.96, z), v(x, 3.42, z * 0.8), 0.01, 0.01, 4), EMAS);
    tanglung(tambah, x, 2.74, z, 0.215, JENIS.lampu, i);
  }
  tambah(batang(v(0, 2.72, 0), v(0, 3.4, 0), 0.014, 0.014, 4), EMAS);
  tanglung(tambah, 0, 2.36, 0, 0.42, JENIS.bintang, 0);

  for (const x of [-1.1, 1.1]) pokokLimau(tambah, x, 1.28, r);
  // Kotak limau yang sedia dihantar.
  for (const [x, y, z] of [
    [-0.46, 0, 0],
    [0.02, 0, -0.05],
    [0.5, 0, 0.02],
    [-0.22, 1, -0.02],
    [0.27, 1, 0],
  ]) {
    const dasar = LANTAI + 0.13 + y * 0.27;
    tambah(new THREE.BoxGeometry(0.44, 0.26, 0.34).translate(x, dasar, z), y ? "#c22a34" : "#a81f2a");
    tambah(new THREE.BoxGeometry(0.445, 0.05, 0.345).translate(x, dasar + 0.03, z), EMAS);
  }
  for (let k = 0; k < 9; k++)
    tambah(
      new THREE.IcosahedronGeometry(0.075, 1).translate(
        0.02 + ((k % 3) - 1) * 0.15 + (Math.floor(k / 6) ? 0.05 : 0),
        LANTAI + 0.58 + Math.floor(k / 6) * 0.1,
        -0.02 + ((Math.floor(k / 3) % 2) - 0.5) * 0.15,
      ),
      "#f08a1e",
    );
}

export const CINA: RupaDataran = { puncak: PUNCAK, bina };
