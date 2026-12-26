/** Pondok tuaian bagi Kaamatan dan Gawai: bumbung nipah, sembilan pelita di cucur atap, ikatan padi, tajau dan gong. */
import * as THREE from "three";
import { JENIS, LANTAI, type RupaDataran, TINGKAT, type Tambah, batang } from "./pembina";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PUNCAK = 5.35;
const CUCUR = 2.95;
const KAYU = ["#7a5230", "#8a6038", "#6a4628"];

function ikatanPadi(tambah: Tambah, x: number, z: number, r: () => number, y = LANTAI) {
  for (let k = 0; k < 16; k++) {
    const a = k * 2.4;
    const luar = 0.16 + r() * 0.14;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const pinggang = v(x + cx * 0.035, y + 0.42, z + cz * 0.035);
    const hujung = v(x + cx * luar, y + 0.92 + r() * 0.1, z + cz * luar);
    tambah(batang(v(x + cx * 0.13, y, z + cz * 0.13), pinggang, 0.012, 0.012, 4), "#b79a4a");
    tambah(batang(pinggang, hujung, 0.012, 0.01, 4), "#c4a54e");
    // Tangkai padi yang masak melentur ke bawah.
    tambah(
      batang(hujung, v(hujung.x + cx * 0.11, hujung.y - 0.13, hujung.z + cz * 0.11), 0.028, 0.012, 5),
      k % 2 ? "#e0b84c" : "#d2a63c",
    );
  }
  tambah(new THREE.TorusGeometry(0.065, 0.022, 5, 12).rotateX(Math.PI / 2).translate(x, y + 0.42, z), "#b3202a");
}

/** Guni berdiri: badan berisi, leher berikat tali merah dan mulut yang mengembang. */
function guni(tambah: Tambah, x: number, z: number, a: number) {
  const garis = [
    [0.02, 0],
    [0.17, 0.01],
    [0.21, 0.1],
    [0.2, 0.26],
    [0.13, 0.38],
    [0.055, 0.43],
    [0.1, 0.52],
    [0.02, 0.5],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const letak = (g: THREE.BufferGeometry) =>
    g
      .scale(1.08, 1, 0.82)
      .rotateY(a)
      .translate(x, LANTAI + 0.09, z);
  tambah(letak(new THREE.LatheGeometry(garis, 14)), "#b39a63", JENIS.biasa, 0, "#c9b27c");
  tambah(letak(new THREE.TorusGeometry(0.062, 0.016, 5, 12).rotateX(Math.PI / 2).translate(0, 0.43, 0)), "#a8321c");
}

function tajau(tambah: Tambah, x: number, z: number, s: number, warna: string) {
  const garis = [
    [0.12, 0],
    [0.2, 0.12],
    [0.25, 0.3],
    [0.22, 0.46],
    [0.12, 0.56],
    [0.15, 0.62],
  ].map(([a, b]) => new THREE.Vector2(a * s, b * s));
  tambah(new THREE.LatheGeometry(garis, 16).translate(x, LANTAI, z), warna, JENIS.biasa, 0, "#8a5a34");
  tambah(
    new THREE.TorusGeometry(0.245 * s, 0.014, 4, 18).rotateX(Math.PI / 2).translate(x, LANTAI + 0.34 * s, z),
    "#c89a4a",
  );
}

function bina(tambah: Tambah, r: () => number) {
  // Lantai buluh dan enam tiang kayu.
  for (let k = 0; k < 13; k++)
    tambah(
      batang(v(-1.5, LANTAI + 0.05, -1.02 + k * 0.17), v(1.5, LANTAI + 0.05, -1.02 + k * 0.17), 0.05, 0.05, 6),
      k % 2 ? "#b79a52" : "#a68a45",
    );
  for (const x of [-1.4, 0, 1.4])
    for (const z of [-0.95, 0.95]) {
      if (x === 0 && z > 0) continue;
      tambah(batang(v(x, LANTAI, z), v(x, CUCUR + 0.1, z), 0.075, 0.065, 8), KAYU[0], JENIS.dahan, 4);
      // Jalur manik pada tiang.
      for (const [y, warna] of [
        [1.5, "#b3202a"],
        [1.58, "#f2ede0"],
        [1.66, "#17191c"],
        [1.74, "#e0a02a"],
      ] as const)
        tambah(new THREE.CylinderGeometry(0.082, 0.082, 0.07, 10).translate(x, LANTAI + y, z), warna);
    }
  for (const z of [-0.95, 0.95])
    tambah(batang(v(-1.75, CUCUR + 0.08, z), v(1.75, CUCUR + 0.08, z), 0.055, 0.055, 6), KAYU[1], JENIS.dahan, 4);

  // Bumbung nipah curam: helaian bertindih di kedua-dua cerun.
  const rabung = PUNCAK - 0.25;
  const lapis = 9;
  for (const s of [-1, 1])
    for (let k = 0; k < lapis; k++) {
      const t = k / lapis;
      const [z, y] = [s * (1.42 * (1 - t)), CUCUR - 0.12 + (rabung - CUCUR + 0.12) * t];
      const condong = Math.atan2(rabung - CUCUR + 0.12, 1.42);
      for (let l = 0; l < 10; l++)
        tambah(
          new THREE.BoxGeometry(0.39, 0.42 + r() * 0.07, 0.035)
            .translate(0, 0.12, 0)
            .rotateX(-s * (Math.PI / 2 - condong - 0.05))
            .rotateZ((r() - 0.5) * 0.05)
            .translate(-1.73 + l * 0.385, y, z + s * 0.03),
          ["#8a7547", "#917b4b", "#857044", "#957f4e"][Math.floor(r() * 4)],
          JENIS.dahan,
          Math.min(8, l),
        );
    }
  tambah(batang(v(-2, rabung + 0.12, 0), v(2, rabung + 0.12, 0), 0.09, 0.09, 7), "#6f5c36");
  // Kayu silang di hujung rabung, seperti rumah panjang.
  for (const x of [-1.96, 1.96])
    for (const s of [-1, 1])
      tambah(batang(v(x, rabung - 0.25, s * 0.22), v(x, rabung + 0.62, -s * 0.34), 0.04, 0.03, 6), KAYU[2]);

  // Pelita di cucur atap: lima di hadapan, empat di belakang.
  for (let i = 0; i < TINGKAT; i++) {
    const depan = i < 5;
    const x = depan ? -1.5 + i * 0.75 : -1.12 + (i - 5) * 0.75;
    const z = depan ? 1.32 : -1.32;
    tambah(batang(v(x, 2.62, z), v(x, 3.0, z * 0.96), 0.01, 0.01, 4), "#4a3622");
    tambah(new THREE.CylinderGeometry(0.13, 0.09, 0.2, 10).translate(x, 2.42, z), "#a5733c", JENIS.dahan, i);
    tambah(new THREE.TorusGeometry(0.13, 0.016, 4, 12).rotateX(Math.PI / 2).translate(x, 2.52, z), "#6a4628");
    tambah(new THREE.SphereGeometry(0.1, 10, 8).scale(1, 1.25, 1).translate(x, 2.55, z), "#ffbe5a", JENIS.lampu, i);
  }

  // Gong pada rangkanya di tengah pondok.
  for (const x of [-0.52, 0.52])
    tambah(batang(v(x, LANTAI + 0.08, 0), v(x, LANTAI + 1.62, 0), 0.045, 0.04, 7), KAYU[2]);
  tambah(batang(v(-0.66, LANTAI + 1.6, 0), v(0.66, LANTAI + 1.6, 0), 0.05, 0.05, 7), KAYU[2]);
  const gong = (g: THREE.BufferGeometry, z: number) => g.rotateX(Math.PI / 2).translate(0, LANTAI + 0.98, z);
  tambah(gong(new THREE.CylinderGeometry(0.42, 0.38, 0.14, 26), 0), "#d8a53a", JENIS.bintang);
  tambah(gong(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0.07), "#e8b94a", JENIS.bintang);
  tambah(gong(new THREE.TorusGeometry(0.29, 0.018, 5, 24).rotateX(Math.PI / 2), 0.075), "#8f6420");
  for (const x of [-0.2, 0.2])
    tambah(batang(v(x, LANTAI + 1.32, 0), v(x, LANTAI + 1.6, 0), 0.012, 0.012, 4), "#b3202a");

  for (const [x, z] of [
    [-1.12, 0.72],
    [1.12, 0.72],
    [-1.62, 1.02],
    [1.62, 1.02],
  ])
    ikatanPadi(tambah, x, z, r);
  tajau(tambah, -1.02, -0.52, 1.35, "#5a3a24");
  tajau(tambah, 1.02, -0.5, 1.5, "#4a3020");
  // Guni beras baharu yang sedia dihantar.
  for (const [x, z, a] of [
    [-0.72, 0.42, 0.3],
    [0.74, 0.4, -0.25],
    [0.04, 0.72, 0.1],
  ])
    guni(tambah, x, z, a);
}

export const GAWAI: RupaDataran = { puncak: PUNCAK, bina };
