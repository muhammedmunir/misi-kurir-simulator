/** Pelita Deepavali: pelita gangsa bertingkat dengan sembilan dulang api, kolam di lantai dan kalungan bunga tahi ayam. */
import * as THREE from "three";
import { JENIS, LANTAI, type RupaDataran, TINGKAT, type Tambah, batang } from "./pembina";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PUNCAK = 4.75;
const [GANGSA, GELAP] = ["#c9952f", "#9a6c1e"];
const KOLAM = ["#d6336c", "#f2b51d", "#7a3fa0", "#1f9e8a", "#f4f1ea", "#e8641e"];

function api(tambah: Tambah, x: number, y: number, z: number, besar: number, jenis: number, tingkat: number) {
  tambah(new THREE.SphereGeometry(0.06 * besar, 6, 4).translate(x, y + 0.05 * besar, z), "#ffb347", jenis, tingkat);
  tambah(
    new THREE.ConeGeometry(0.052 * besar, 0.2 * besar, 8).translate(x, y + 0.17 * besar, z),
    "#ffd27a",
    jenis,
    tingkat,
  );
}

/** Kelopak kolam: bujur rata di atas lantai, berpusing mengelilingi pusat. */
function kelopak(
  tambah: Tambah,
  n: number,
  jauh: number,
  panjang: number,
  lebar: number,
  y: number,
  warna: string,
  anjak = 0,
) {
  for (let k = 0; k < n; k++)
    tambah(
      new THREE.CircleGeometry(1, 14)
        .scale(lebar, panjang, 1)
        .rotateX(-Math.PI / 2)
        .translate(0, y, jauh)
        .rotateY(((k + anjak) / n) * Math.PI * 2),
      warna,
      JENIS.lantai,
    );
}

function bina(tambah: Tambah) {
  // Kolam di atas tapak dan di sekelilingnya.
  kelopak(tambah, 16, 1.66, 0.2, 0.17, LANTAI + 0.004, KOLAM[0]);
  kelopak(tambah, 16, 1.62, 0.11, 0.09, LANTAI + 0.008, KOLAM[4]);
  kelopak(tambah, 8, 1.08, 0.36, 0.24, LANTAI + 0.004, KOLAM[1], 0.5);
  kelopak(tambah, 8, 1.06, 0.22, 0.13, LANTAI + 0.008, KOLAM[2], 0.5);
  kelopak(tambah, 8, 1.2, 0.12, 0.1, LANTAI + 0.006, KOLAM[3]);
  const lingkaran = (dalam: number, luar: number, y: number, warna: string) =>
    tambah(new THREE.RingGeometry(dalam, luar, 48).rotateX(-Math.PI / 2).translate(0, y, 0), warna, JENIS.lantai);
  lingkaran(1.4, 1.44, LANTAI + 0.006, KOLAM[4]);
  lingkaran(2.3, 2.36, 0.074, KOLAM[4]);
  kelopak(tambah, 24, 2.64, 0.24, 0.24, 0.074, KOLAM[5]);
  kelopak(tambah, 24, 2.62, 0.14, 0.13, 0.078, KOLAM[1]);
  kelopak(tambah, 24, 2.94, 0.11, 0.1, 0.076, KOLAM[2], 0.5);

  // Badan pelita: tapak berlapis, batang berbuku, dan tiga dulang.
  const garis = [
    [0.62, 0],
    [0.64, 0.07],
    [0.5, 0.12],
    [0.3, 0.2],
    [0.16, 0.34],
    [0.13, 0.5],
    [0.2, 0.58],
    [0.11, 0.68],
    [0.1, 1.1],
    [0.18, 1.2],
    [0.09, 1.32],
    [0.085, 1.86],
    [0.15, 1.94],
    [0.075, 2.04],
    [0.07, 2.62],
    [0.12, 2.7],
    [0.06, 2.8],
    [0.05, 3.2],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  tambah(new THREE.LatheGeometry(garis, 20).translate(0, LANTAI, 0), GANGSA, JENIS.dahan, 0, "#e0b04a");
  const dulang = (y: number, r: number) => {
    const bentuk = [
      [0.02, 0],
      [r * 0.82, 0.02],
      [r, 0.1],
      [r * 0.97, 0.12],
      [r * 0.78, 0.05],
      [0.02, 0.05],
    ].map(([a, b]) => new THREE.Vector2(a, b));
    tambah(new THREE.LatheGeometry(bentuk, 30).translate(0, y, 0), GANGSA, JENIS.dahan, 2);
    tambah(new THREE.TorusGeometry(r, 0.02, 5, 30).rotateX(Math.PI / 2).translate(0, y + 0.11, 0), GELAP);
  };
  // Tingkat bawah lima muncung, tengah tiga, atas satu; setiap muncung ada dua sumbu.
  const TAHAP = [
    { y: LANTAI + 1.16, r: 0.86, n: 5 },
    { y: LANTAI + 1.9, r: 0.62, n: 3 },
    { y: LANTAI + 2.66, r: 0.4, n: 1 },
  ];
  let i = 0;
  for (const { y, r, n } of TAHAP) {
    dulang(y, r);
    for (let k = 0; k < n; k++, i++) {
      const bil = n === 1 ? 6 : n === 3 ? 3 : 2;
      for (let l = 0; l < bil; l++) {
        const a = ((k + (l + 0.5) / bil) / n) * Math.PI * 2;
        api(tambah, Math.sin(a) * r * 0.9, y + 0.1, Math.cos(a) * r * 0.9, 1.15, JENIS.lampu, i);
      }
    }
  }
  // Pelita tanah liat di tepi tapak menyala bersama tingkatnya.
  for (let k = 0; k < TINGKAT * 2; k++) {
    const a = (k / (TINGKAT * 2)) * Math.PI * 2;
    const [x, z] = [Math.sin(a) * 1.9, Math.cos(a) * 1.9];
    tambah(new THREE.CylinderGeometry(0.095, 0.05, 0.06, 10).translate(x, LANTAI + 0.03, z), "#a8542c");
    api(tambah, x, LANTAI + 0.05, z, 0.72, JENIS.lampu, k % TINGKAT);
  }
  // Puncak: api besar di atas teratai gangsa.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    tambah(
      new THREE.SphereGeometry(0.1, 8, 6)
        .scale(0.7, 1.5, 0.35)
        .rotateX(0.55)
        .translate(0, LANTAI + 3.24, 0.12)
        .rotateY(a),
      GANGSA,
    );
  }
  api(tambah, 0, LANTAI + 3.24, 0, 3, JENIS.bintang, 0);

  // Empat tiang berbalut kain, dengan kalungan bunga dan daun mempelam di antaranya.
  const T = 1.36;
  const sudut = [v(-T, 0, -T), v(T, 0, -T), v(T, 0, T), v(-T, 0, T)];
  const ATAS = 3.72;
  sudut.forEach((p, s) => {
    tambah(batang(v(p.x, LANTAI, p.z), v(p.x, ATAS + 0.12, p.z), 0.05, 0.045, 8), "#7a3fa0");
    for (let k = 0; k < 6; k++)
      tambah(new THREE.CylinderGeometry(0.056, 0.056, 0.14, 8).translate(p.x, LANTAI + 0.4 + k * 0.56, p.z), "#f2b51d");
    tambah(new THREE.SphereGeometry(0.09, 10, 8).translate(p.x, ATAS + 0.18, p.z), GANGSA);
    const q = sudut[(s + 1) % 4];
    const n = 17;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const c = v(p.x + (q.x - p.x) * t, ATAS - Math.sin(Math.PI * t) * 0.42, p.z + (q.z - p.z) * t);
      tambah(new THREE.IcosahedronGeometry(0.085, 0).translate(c.x, c.y, c.z), k % 2 ? "#f2a51d" : "#e8641e");
      if (k % 3 === 1)
        tambah(
          new THREE.SphereGeometry(0.1, 5, 4)
            .scale(0.42, 1.35, 0.12)
            .rotateY((s * Math.PI) / 2)
            .translate(c.x, c.y - 0.2, c.z),
          "#2f7a3a",
        );
    }
  });
  // Tin muruku yang sedia dihantar.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.52;
    const [x, z] = [Math.sin(a) * 1.02, Math.cos(a) * 1.02];
    tambah(
      new THREE.CylinderGeometry(0.15, 0.15, 0.24, 14).translate(x, LANTAI + 0.13, z),
      k % 2 ? "#7a3fa0" : "#d6336c",
    );
    tambah(new THREE.CylinderGeometry(0.156, 0.156, 0.05, 14).translate(x, LANTAI + 0.27, z), "#e0b04a");
  }
}

export const DEEPAVALI: RupaDataran = { puncak: PUNCAK, bina };
