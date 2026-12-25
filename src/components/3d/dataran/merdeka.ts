/** Dataran Merdeka: sembilan bendera di keliling tapak, dan Jalur Gemilang besar yang dinaikkan pada akhir acara. */
import * as THREE from "three";
import {
  JENIS,
  LANTAI,
  PENUTUP,
  type RupaDataran,
  TINGKAT,
  type Tambah,
  batang,
  bentukBintang,
  bentukSabit,
} from "./pembina";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PUNCAK = 8.3;
const [MERAH, PUTIH, BIRU, KUNING] = ["#c8102e", "#f4f1ea", "#0c1c6e", "#ffc91f"];

/**
 * Jalur Gemilang mengikut perkadaran rasmi 28 × 14: 14 jalur dan kanton 14 × 8. `atas` ialah bucu atasnya di tiang,
 * `sudut` arah kibarannya, dan `turun` jarak ia dinaikkan.
 */
function bendera(
  tambah: Tambah,
  atas: THREE.Vector3,
  sudut: number,
  lebar: number,
  tingkat: number,
  turun: number,
  lajur: number,
) {
  const u = lebar / 28;
  const tiang = v(atas.x, turun, atas.z);
  const letak = (g: THREE.BufferGeometry) => g.rotateY(-sudut).translate(atas.x, atas.y, atas.z);
  const kain = (g: THREE.BufferGeometry, warna: string) =>
    tambah(letak(g), warna, JENIS.bendera, tingkat, undefined, tiang);
  const jalur = (x1: number, x2: number, y1: number, y2: number, n: number, warna: string) =>
    kain(
      new THREE.PlaneGeometry((x2 - x1) * u, (y2 - y1) * u, n, 1).translate(
        ((x1 + x2) / 2) * u,
        (-(y1 + y2) / 2) * u,
        0,
      ),
      warna,
    );
  for (let i = 0; i < 14; i++) jalur(i < 8 ? 14 : 0, 28, i, i + 1, i < 8 ? lajur / 2 : lajur, i % 2 ? PUTIH : MERAH);
  jalur(0, 14, 0, 8, lajur / 2, BIRU);
  for (const sisi of [-1, 1]) {
    const lambang = (bentuk: THREE.Shape) =>
      kain(new THREE.ShapeGeometry(bentuk, 8).translate(0, 0, sisi * u * 0.16), KUNING);
    lambang(bentukSabit(3 * u, 5.4 * u, -4 * u));
    lambang(bentukBintang(14, 2.2 * u, 1.2 * u, 8.9 * u, -4 * u));
  }
}

function bina(tambah: Tambah) {
  for (const [r, y, warna] of [
    [1.98, 0.1, BIRU],
    [1.66, 0.2, PUTIH],
    [1.34, 0.3, MERAH],
    [0.8, 0.42, KUNING],
  ] as const)
    tambah(new THREE.CylinderGeometry(r, r, 0.1, 32).translate(0, LANTAI + y - 0.05, 0), warna);
  tambah(batang(v(0, LANTAI, 0), v(0, PUNCAK - 0.1, 0), 0.085, 0.045, 12), "#d7dbde");
  tambah(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 14).translate(0, LANTAI + 0.55, 0), "#b9a36a");
  tambah(new THREE.SphereGeometry(0.15, 12, 9).translate(0, PUNCAK, 0), "#e0b040", JENIS.bintang);
  bendera(tambah, v(0.05, PUNCAK - 0.3, 0), -0.35, 2.7, PENUTUP, 5.6, 16);
  for (let i = 0; i < TINGKAT; i++) {
    const a = (i / TINGKAT) * Math.PI * 2 + 0.5;
    const [x, z] = [Math.cos(a) * 1.72, Math.sin(a) * 1.72];
    const tinggi = 3.5;
    tambah(batang(v(x, LANTAI, z), v(x, tinggi, z), 0.035, 0.028, 7), "#cdd2d6");
    tambah(new THREE.OctahedronGeometry(0.075).translate(x, tinggi + 0.06, z), "#ffd27a", JENIS.lampu, i);
    // Lampu sorot di kaki tiang.
    tambah(new THREE.CylinderGeometry(0.07, 0.05, 0.1, 8).translate(x * 0.9, LANTAI + 0.2, z * 0.9), "#3a3f42");
    tambah(
      new THREE.CircleGeometry(0.06, 8).rotateX(-Math.PI / 2).translate(x * 0.9, LANTAI + 0.255, z * 0.9),
      "#ffe2a0",
      JENIS.lampu,
      i,
    );
    bendera(tambah, v(x, tinggi - 0.06, z), a + 0.5, 1.02, i, 1.7, 8);
  }
}

export const MERDEKA: RupaDataran = { puncak: PUNCAK, bina };
