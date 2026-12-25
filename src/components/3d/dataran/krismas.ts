/** Pokok Krismas: setiap tingkat dahan ada rantai lampunya sendiri, dan hadiah tersusun di atas tapaknya. */
import * as THREE from "three";
import { JENIS, type RupaDataran, TINGKAT, type Tambah, bentukBintang } from "./pembina";

const PUNCAK = 8.5;
/** Teras di celah dahan tidak menyimpan salji. */
const TERAS = new THREE.Vector3(1, 0, 0);

const jejari = (i: number) => 2.45 * (1 - i / (TINGKAT + 0.7)) + 0.12;
const aras = (i: number) => 1.35 + i * 0.76;

function bina(tambah: Tambah, r: () => number) {
  tambah(new THREE.CylinderGeometry(0.17, 0.24, 1.6, 9).translate(0, 1.1, 0), "#5a4030");

  for (let i = 0; i < TINGKAT; i++) {
    const [R, y] = [jejari(i), aras(i)];
    // Teras gelap menutup celah di antara dahan.
    tambah(
      new THREE.ConeGeometry(R * 0.72, 1.35, 12, 1, true).translate(0, y + 0.42, 0),
      "#12301b",
      JENIS.dahan,
      i,
      "#1b4527",
      TERAS,
    );
    for (const lapis of [0, 1, 2]) {
      const n = Math.round((40 - i * 3.1) * (1 - lapis * 0.12));
      const panjang = R * (0.76 - lapis * 0.09);
      for (let k = 0; k < n; k++) {
        const a = ((k + lapis * 0.37 + r() * 0.5) / n) * Math.PI * 2;
        const L = panjang * (0.84 + r() * 0.24);
        const g = new THREE.ConeGeometry(0.055 + R * 0.044, L, 4, 1, true);
        g.translate(0, L / 2, 0);
        g.scale(1.25, 1, 0.5);
        // Dahan keluar mendatar dan jatuh di hujungnya.
        g.rotateX(Math.PI / 2 + 0.36 - lapis * 0.24 + (r() - 0.5) * 0.18);
        g.translate(0, y + 0.14 + lapis * 0.24, R * 0.26);
        g.rotateY(a);
        tambah(g, "#1a4526", JENIS.dahan, i, ["#3f7d45", "#35703d", "#4a8a4e"][k % 3]);
      }
    }
    // Rantai emas dan lampu alamat ini.
    tambah(
      new THREE.TorusGeometry(R * 0.9, 0.022, 4, 36).rotateX(Math.PI / 2).translate(0, y + 0.02, 0),
      "#c9992f",
      JENIS.dahan,
      i,
    );
    const lampu = 20 - i * 1.5;
    for (let k = 0; k < lampu; k++) {
      const a = (k / lampu) * Math.PI * 2 + i * 0.4;
      tambah(
        new THREE.OctahedronGeometry(0.075).translate(
          Math.cos(a) * R * 0.95,
          y + (k % 2 ? 0.1 : -0.02),
          Math.sin(a) * R * 0.95,
        ),
        ["#ffd27a", "#ff7a5c", "#ffe9b8", "#8fc8ff"][k % 4],
        JENIS.lampu,
        i,
      );
    }
    const bebola = Math.max(3, 8 - i);
    for (let k = 0; k < bebola; k++) {
      const a = ((k + 0.5) / bebola) * Math.PI * 2 + i;
      tambah(
        new THREE.SphereGeometry(0.13 - i * 0.004, 9, 7).translate(
          Math.cos(a) * R * 0.93,
          y - 0.14,
          Math.sin(a) * R * 0.93,
        ),
        ["#b3202a", "#d2a03a", "#dfe3e6"][(k + i) % 3],
      );
    }
  }

  // Hadiah di atas tapak, dibalut seperti yang dibawa kurier.
  const balut = ["#b3202a", "#1f5b46", "#e6e0d2", "#234f7d", "#c98a1c"];
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2 + 0.2;
    const [w, h, d] = [0.4 + r() * 0.24, 0.26 + r() * 0.3, 0.36 + r() * 0.2];
    const letak = (g: THREE.BufferGeometry) =>
      g.rotateY(-a + r() * 0.02).translate(Math.cos(a) * 1.55, 0.44 + h / 2, Math.sin(a) * 1.55);
    const reben = k % 5 === 2 ? "#b3202a" : "#f1d9a0";
    tambah(letak(new THREE.BoxGeometry(w, h, d)), balut[k % 5]);
    tambah(letak(new THREE.BoxGeometry(w + 0.012, h + 0.012, 0.07)), reben);
    tambah(letak(new THREE.BoxGeometry(0.07, h + 0.012, d + 0.012)), reben);
  }

  const bintang = new THREE.ExtrudeGeometry(bentukBintang(5, 0.62, 0.27), {
    depth: 0.06,
    bevelSize: 0.05,
    bevelThickness: 0.09,
    bevelSegments: 1,
  });
  tambah(bintang.translate(0, PUNCAK, -0.03), "#e0b040", JENIS.bintang);
}

export const KRISMAS: RupaDataran = { puncak: PUNCAK, bina };
