/** Wakaf Ramadan: kawah bubur lambuk di tengah, sembilan fanus di cucur atap dan bulan sabit di puncak. */
import * as THREE from "three";
import { JENIS, LANTAI, type RupaDataran, SENTIASA, TINGKAT, type Tambah, batang, lambangSabit } from "./pembina";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const TIANG = 6;
const CUCUR = 3.15;
const PUNCAK = 5.95;
const KACA = ["#ffb84a", "#ff6a4a", "#5fd0a0", "#6fb4ff", "#ffd97a"];

function bina(tambah: Tambah) {
  for (let k = 0; k < TIANG; k++) {
    const a = (k / TIANG) * Math.PI * 2 + Math.PI / 6;
    const [x, z] = [Math.cos(a) * 1.55, Math.sin(a) * 1.55];
    const b = a + Math.PI / 3;
    const [x2, z2] = [Math.cos(b) * 1.55, Math.sin(b) * 1.55];
    tambah(batang(v(x, LANTAI, z), v(x, CUCUR, z), 0.075, 0.065, 8), "#6d4426", JENIS.dahan, k, "#8a5a34");
    tambah(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 8).translate(x, LANTAI + 0.09, z), "#d2a03a");
    // Alang dan ukiran bawah atap.
    tambah(batang(v(x, CUCUR - 0.08, z), v(x2, CUCUR - 0.08, z2), 0.05, 0.05, 4), "#7d5030", JENIS.dahan, k);
    for (let l = 1; l < 6; l++) {
      const [px, pz] = [x + ((x2 - x) * l) / 6, z + ((z2 - z) * l) / 6];
      tambah(
        new THREE.OctahedronGeometry(0.085)
          .scale(1, 1.25, 0.5)
          .rotateY(-a)
          .translate(px, CUCUR - 0.24, pz),
        "#d2a03a",
        JENIS.dahan,
        k,
      );
    }
  }
  // Atap dua lapis dengan perabung emas.
  const lapis = (bawah: number, atas: number, y: number, tinggi: number) => {
    tambah(
      new THREE.CylinderGeometry(atas, bawah, tinggi, TIANG, 1, true).translate(0, y + tinggi / 2, 0),
      "#1d6a58",
      JENIS.biasa,
      0,
      "#2c8a72",
    );
    tambah(new THREE.CylinderGeometry(bawah + 0.02, bawah + 0.02, 0.07, TIANG).translate(0, y, 0), "#d2a03a");
    for (let k = 0; k < TIANG; k++) {
      const a = (k / TIANG) * Math.PI * 2;
      tambah(
        batang(
          v(Math.sin(a) * bawah, y + 0.02, Math.cos(a) * bawah),
          v(Math.sin(a) * atas, y + tinggi, Math.cos(a) * atas),
          0.035,
          0.03,
          5,
        ),
        "#d2a03a",
      );
    }
  };
  lapis(2.15, 0.95, CUCUR, 0.72);
  tambah(new THREE.CylinderGeometry(0.92, 0.92, 0.32, TIANG).translate(0, CUCUR + 0.86, 0), "#f0e6cc");
  lapis(1.25, 0.06, CUCUR + 1.02, 1.02);
  tambah(new THREE.SphereGeometry(0.11, 10, 8).translate(0, CUCUR + 2.1, 0), "#d2a03a");
  tambah(lambangSabit(0.42, PUNCAK - 0.2), "#e0b040", JENIS.bintang);

  // Fanus berkaca warna; satu bagi setiap alamat.
  for (let i = 0; i < TINGKAT; i++) {
    const a = (i / TINGKAT) * Math.PI * 2 + Math.PI / 2;
    const [x, z] = [Math.cos(a) * 1.94, Math.sin(a) * 1.94];
    const y = 2.62;
    tambah(batang(v(x, y + 0.2, z), v(x * 0.98, CUCUR + 0.04, z * 0.98), 0.012), "#8a6a24");
    tambah(new THREE.CylinderGeometry(0.15, 0.11, 0.3, 6).translate(x, y, z), KACA[i % KACA.length], JENIS.lampu, i);
    tambah(new THREE.ConeGeometry(0.19, 0.17, 6).translate(x, y + 0.23, z), "#c9992f");
    tambah(new THREE.CylinderGeometry(0.12, 0.07, 0.08, 6).translate(x, y - 0.19, z), "#c9992f");
    for (let k = 0; k < 6; k++) {
      const s = (k / 6) * Math.PI * 2;
      tambah(
        batang(
          v(x + Math.sin(s) * 0.113, y - 0.15, z + Math.cos(s) * 0.113),
          v(x + Math.sin(s) * 0.153, y + 0.15, z + Math.cos(s) * 0.153),
          0.012,
          0.012,
          4,
        ),
        "#c9992f",
      );
    }
  }

  // Kawah di atas tungku bata, dengan bara di bawahnya.
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    if (k === 2) continue;
    tambah(
      new THREE.BoxGeometry(0.34, 0.3, 0.16)
        .rotateY(-a + Math.PI / 2)
        .translate(Math.cos(a) * 0.55, LANTAI + 0.15, Math.sin(a) * 0.55),
      k % 2 ? "#9a4f36" : "#a85c40",
    );
  }
  for (let k = 0; k < 7; k++)
    tambah(
      new THREE.DodecahedronGeometry(0.09).translate(
        Math.cos(k * 2.4) * 0.24,
        LANTAI + 0.08,
        0.1 + Math.sin(k * 2.4) * 0.24,
      ),
      "#ff5a1e",
      JENIS.lampu,
      SENTIASA,
    );
  tambah(
    new THREE.SphereGeometry(0.72, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
      .scale(1, 0.72, 1)
      .translate(0, LANTAI + 0.82, 0),
    "#4b4f52",
  );
  tambah(new THREE.TorusGeometry(0.72, 0.035, 6, 24).rotateX(Math.PI / 2).translate(0, LANTAI + 0.82, 0), "#6b7074");
  tambah(new THREE.CircleGeometry(0.68, 22).rotateX(-Math.PI / 2).translate(0, LANTAI + 0.74, 0), "#e9d3a0");
  for (let k = 0; k < 12; k++)
    tambah(
      new THREE.BoxGeometry(0.07, 0.012, 0.03)
        .rotateY(k * 1.3)
        .translate(Math.cos(k * 2.4) * (0.12 + k * 0.042), LANTAI + 0.748, Math.sin(k * 2.4) * (0.12 + k * 0.042)),
      k % 3 ? "#4f8a3a" : "#c8542c",
    );
  tambah(batang(v(0.2, LANTAI + 0.66, 0.1), v(0.86, LANTAI + 1.72, 0.42), 0.028, 0.034), "#a8763f");

  // Bekas bubur yang sedia dihantar.
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3;
    const tinggi = 1 + (k % 3);
    for (let l = 0; l < tinggi; l++) {
      const [x, y, z] = [Math.cos(a) * 1.22, LANTAI + 0.075 + l * 0.17, Math.sin(a) * 1.22];
      tambah(new THREE.CylinderGeometry(0.15, 0.125, 0.14, 12).translate(x, y, z), "#f3eee2");
      tambah(new THREE.CylinderGeometry(0.158, 0.158, 0.026, 12).translate(x, y + 0.08, z), "#2c8a72");
    }
  }
}

export const RAMADAN: RupaDataran = { puncak: PUNCAK, bina };
