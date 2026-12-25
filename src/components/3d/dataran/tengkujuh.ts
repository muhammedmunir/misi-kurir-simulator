/** Pohon Payung: sembilan payung di dahan sebatang tiang, dan barang bantuan banjir di bawahnya. */
import * as THREE from "three";
import { JENIS, LANTAI, PENUTUP, type RupaDataran, TINGKAT, type Tambah, batang } from "./pembina";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const KAIN = ["#d8392f", "#2676b8", "#f0a81c", "#2c8c5a", "#e2622a", "#6a4c9c", "#1f9aa0", "#c72f6b", "#3f63c4"];
const PUNCAK = 6.95;

/** Payung lapan belahan, dua warna berselang; `puncak` ialah hujung atas kainnya. */
function payung(tambah: Tambah, puncak: THREE.Vector3, r: number, warna: string, tingkat: number) {
  for (let k = 0; k < 8; k++)
    tambah(
      new THREE.SphereGeometry(r * 1.23, 2, 4, (k / 8) * Math.PI * 2, Math.PI / 4, 0, 0.95)
        .translate(0, -r * 1.23, 0)
        .scale(1, 0.82, 1)
        .translate(puncak.x, puncak.y, puncak.z),
      k % 2 ? warna : "#f3ecdc",
      JENIS.payung,
      tingkat,
      undefined,
      puncak,
    );
  tambah(new THREE.ConeGeometry(0.03, 0.16, 6).translate(puncak.x, puncak.y + 0.07, puncak.z), "#3a3f42");
  tambah(batang(puncak, v(puncak.x, puncak.y - r * 0.95, puncak.z), 0.018), "#4a4f52");
  tambah(
    new THREE.IcosahedronGeometry(0.1, 0).translate(puncak.x, puncak.y - r * 0.62, puncak.z),
    "#ffd894",
    JENIS.lampu,
    tingkat,
  );
}

function bina(tambah: Tambah, r: () => number) {
  tambah(batang(v(0, LANTAI, 0), v(0, PUNCAK, 0), 0.13, 0.06, 10), "#56646b");
  tambah(new THREE.CylinderGeometry(0.24, 0.3, 0.22, 12).translate(0, LANTAI + 0.1, 0), "#45525a");
  for (let i = 0; i < TINGKAT; i++) {
    // Sudut emas memisahkan payung yang bertindih arasnya.
    const a = i * 2.39996 + 0.6;
    const L = 1.36 - i * 0.055;
    const y = 2.75 + i * 0.4;
    const hujung = v(Math.cos(a) * L, y, Math.sin(a) * L);
    tambah(batang(v(0, y - 0.45, 0), hujung, 0.045, 0.028), "#56646b");
    payung(tambah, hujung.setY(y + 0.42), 0.96 - i * 0.03, KAIN[i], i);
  }
  payung(tambah, v(0, PUNCAK, 0), 1.45, "#ffc61a", PENUTUP);
  tambah(new THREE.SphereGeometry(0.13, 10, 8).translate(0, PUNCAK + 0.18, 0), "#e0b040", JENIS.bintang);

  // Kotak bekalan, kampit beras, air minuman dan pelampung.
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const letak = (g: THREE.BufferGeometry, y: number, j = 1.45) =>
      g.rotateY(-a + (r() - 0.5) * 0.3).translate(Math.cos(a) * j, LANTAI + y, Math.sin(a) * j);
    if (k % 3 === 0) {
      const putar = -a + 0.1;
      const kotak = (g: THREE.BufferGeometry, y: number) =>
        g.rotateY(putar).translate(Math.cos(a) * 1.4, LANTAI + y, Math.sin(a) * 1.4);
      tambah(kotak(new THREE.BoxGeometry(0.52, 0.36, 0.42), 0.18), "#2f6fa8");
      tambah(kotak(new THREE.BoxGeometry(0.53, 0.09, 0.43), 0.2), "#f2ede0");
      tambah(kotak(new THREE.BoxGeometry(0.44, 0.28, 0.36), 0.5), "#c49a5e");
      tambah(kotak(new THREE.BoxGeometry(0.445, 0.006, 0.07), 0.645), "#e6dcc0");
    } else if (k % 3 === 1) {
      for (let l = 0; l < 2; l++) {
        tambah(letak(new THREE.SphereGeometry(0.3, 12, 7).scale(0.92, 0.42, 0.62), 0.12 + l * 0.22), "#ece4d0");
      }
    } else {
      for (let l = 0; l < 6; l++) {
        const [x, z] = [((l % 3) - 1) * 0.115, (l > 2 ? 1 : 0) * 0.115];
        tambah(letak(new THREE.CylinderGeometry(0.05, 0.052, 0.26, 8).translate(x, 0, z), 0.13), "#9fd0e8");
        tambah(letak(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 6).translate(x, 0, z), 0.285), "#1f5f9c");
      }
    }
  }
  for (let k = 0; k < 8; k++)
    tambah(
      new THREE.TorusGeometry(0.3, 0.075, 7, 3, Math.PI / 4)
        .rotateZ((k / 8) * Math.PI * 2)
        .rotateX(-0.28)
        .translate(0, LANTAI + 0.62, 0.36),
      k % 2 ? "#f3efe6" : "#e8541e",
    );
}

export const TENGKUJUH: RupaDataran = { puncak: PUNCAK + 0.2, bina };
