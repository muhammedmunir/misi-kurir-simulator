/** Benda harian di kaki lima dan pada muka kedai. Semuanya kekal di dalam kotak pelanggaran bangunan. */
import * as THREE from "three";
import { rawak } from "../bahan";
import type { Pembina } from "./pembina";

const GELAP = "#2b3032";
const KADBOD = ["#a98457", "#b8946a", "#9c7a4e"];

/** Krat botol minuman bertindan. */
export function kratMinuman(b: Pembina, x: number, z: number, y: number, n: number, cat: string) {
  const [w, h, d] = [0.44, 0.27, 0.33];
  const rusuk = `#${new THREE.Color(cat).multiplyScalar(0.45).getHexString()}`;
  for (let i = 0; i < n; i++) {
    const geser = ((i * 7) % 3) * 0.012 - 0.012;
    b.kotak("cat", [w, h - 0.015, d], [x + geser, y + i * h, z], cat);
    if (!b.dekat) continue;
    // Lubang pegangan dan jejari krat.
    b.kotak("cat", [0.12, 0.035, d + 0.006], [x + geser, y + i * h + 0.185, z], GELAP);
    for (let k = 0; k < 5; k++)
      b.kotak("cat", [0.016, 0.12, d + 0.004], [x + geser + (k - 2) * 0.078, y + i * h + 0.035, z], rusuk);
    b.kotak("cat", [w + 0.012, 0.025, d + 0.012], [x + geser, y + (i + 1) * h - 0.04, z], cat);
  }
  if (!b.dekat) return;
  for (let i = 0; i < 12; i++)
    b.tiang(
      "cat",
      0.03,
      0.07,
      [x - 0.15 + (i % 4) * 0.1, y + n * h - 0.02, z - 0.1 + Math.floor(i / 4) * 0.1],
      i % 5 ? "#5b2417" : "#d8d2c0",
      4,
    );
}

/** Tong gas dapur dengan leher pelindung injap. */
export function tongGas(b: Pembina, x: number, z: number, y: number, cat: string) {
  const sisi = b.dekat ? 12 : 7;
  const profil = (
    b.dekat
      ? [
          [0.13, 0],
          [0.13, 0.05],
          [0.155, 0.08],
          [0.165, 0.14],
          [0.165, 0.42],
          [0.15, 0.49],
          [0.1, 0.535],
          [0.001, 0.55],
        ]
      : [
          [0.165, 0],
          [0.165, 0.44],
          [0.001, 0.55],
        ]
  ).map(([r, h]) => new THREE.Vector2(r, h));
  b.tambah("cat", new THREE.LatheGeometry(profil, sisi).translate(x, y, z), cat);
  if (!b.dekat) return;
  b.tiang("cat", 0.095, 0.1, [x, y + 0.53, z], cat, 12);
  b.tiang("cat", 0.078, 0.004, [x, y + 0.629, z], GELAP, 12);
  b.tiang("besi", 0.02, 0.05, [x, y + 0.62, z], "#c2a14a", 6);
}

/** Peti sejuk minuman berpintu terbuka pandangan; botol tersusun pada empat rak. */
export function petiMinuman(b: Pembina, x: number, z: number, y: number, putar: number, cat: string, benih: number) {
  const r = rawak(benih);
  b.dalam(x, y, z, putar, () => {
    b.kotak("cat", [0.66, 1.82, 0.06], [0, 0, -0.27], "#dfe3e1");
    for (const s of [-1, 1]) b.kotak("cat", [0.05, 1.82, 0.56], [s * 0.305, 0, 0], cat);
    b.kotak("cat", [0.66, 0.26, 0.58], [0, 0, 0], cat);
    b.kotak("cat", [0.66, 0.24, 0.58], [0, 1.58, 0], cat);
    b.kotak("lampu", [0.5, 0.02, 0.04], [0, 1.55, 0.2], "#eef6ff");
    if (b.dekat) {
      b.kotak("besi", [0.5, 0.12, 0.01], [0, 0.07, 0.29], "#3a4042");
      b.kotak("besi", [0.02, 0.5, 0.03], [0.26, 0.75, 0.3], "#c9cdcb");
      b.kotak("cat", [0.46, 0.13, 0.01], [0, 1.64, 0.293], "#f1ead6");
    }
    for (let k = 0; k < 4; k++) {
      const yy = 0.28 + k * 0.32;
      b.kotak("besi", [0.56, 0.015, 0.46], [0, yy, 0], "#b9bfbc");
      const n = b.dekat ? 7 : 1;
      for (let i = 0; i < n; i++) {
        const rona = ["#a5281e", "#d98a24", "#3f7a3c", "#e8e2d2", "#2f5f86", "#5a2c1a"][Math.floor(r() * 6)];
        if (!b.dekat) b.kotak("cat", [0.52, 0.2, 0.3], [0, yy + 0.015, 0], rona);
        else {
          const xx = -0.23 + i * 0.077;
          b.tiang("cat", 0.031, 0.17, [xx, yy + 0.015, 0.16], rona, 7);
          b.tiang("cat", 0.013, 0.05, [xx, yy + 0.185, 0.16], "#e8e2d2", 5);
        }
      }
    }
  });
}

/** Papan menu dua kaki yang berdiri di tepi kaki lima. */
export function papanDiri(b: Pembina, x: number, z: number, y: number, putar: number, benih: number) {
  const r = rawak(benih);
  b.dalam(x, y, z, putar, () => {
    for (const s of [-1, 1])
      b.dalam(0, 0, s * 0.17, s > 0 ? 0 : Math.PI, () => {
        b.kotak("kayu", [0.58, 0.95, 0.035], [0, 0, 0], "#6f4c2e", { putarX: -0.18 });
        if (!b.dekat) return;
        const muka = (yy: number, w: number, h: number, xx: number, cat: string, tebal: number) =>
          b.kotak("cat", [w, h, tebal], [xx, yy, 0.02 - (yy + h / 2 - 0.475) * Math.tan(0.18)], cat, { putarX: -0.18 });
        muka(0.13, 0.48, 0.74, 0, "#1f2a27", 0.012);
        muka(0.75, 0.3, 0.055, 0, "#e9c25a", 0.02);
        for (let i = 0; i < 5; i++) {
          const w = 0.16 + r() * 0.1;
          muka(0.63 - i * 0.095, w, 0.022, -0.2 + w / 2, "#e3ded0", 0.02);
          muka(0.63 - i * 0.095, 0.07, 0.022, 0.16, "#e3ded0", 0.02);
        }
      });
  });
}

/** Kadbod kosong yang ditindan di tepi dinding. */
export function kadbod(b: Pembina, x: number, z: number, y: number, n: number, benih: number) {
  const r = rawak(benih);
  let atas = y;
  for (let i = 0; i < n; i++) {
    const [w, h, d] = [0.46 - i * 0.03 + r() * 0.06, 0.24 + r() * 0.12, 0.36 + r() * 0.04];
    const putarY = (r() - 0.5) * 0.24;
    b.kotak("cat", [w, h, d], [x, atas, z], KADBOD[i % 3], { putarY });
    if (b.dekat) b.kotak("cat", [w + 0.003, h + 0.003, 0.05], [x, atas, z], "#cdb48a", { putarY });
    atas += h;
  }
}

/** Baldi dengan penyapu dan mop. */
export function alatCuci(b: Pembina, x: number, z: number, y: number) {
  if (!b.dekat) return;
  b.tambah("cat", new THREE.CylinderGeometry(0.15, 0.115, 0.26, 14).translate(x, y + 0.13, z), "#2f6d8a");
  b.tambah("cat", new THREE.CylinderGeometry(0.135, 0.135, 0.004, 14).translate(x, y + 0.262, z), "#1d3440");
  for (const [dx, a, cat] of [
    [-0.05, 0.1, "#b9874a"],
    [0.05, -0.07, "#c9cbc4"],
  ] as const)
    b.kotak("kayu", [0.024, 1.25, 0.024], [x + dx, y + 0.12, z - 0.06], cat, { putarZ: a, putarX: -0.08 });
}

/** Deretan paket kecil yang bergantung pada tali di hadapan kedai runcit. */
export function gantungan(b: Pembina, x: number, z: number, atas: number, lebar: number, benih: number) {
  if (!b.dekat) return;
  const r = rawak(benih);
  const rona = ["#b5281f", "#e0b83a", "#2f6b48", "#d8842a", "#2f5f86", "#ded8c6"];
  b.kotak("besi", [lebar, 0.02, 0.02], [x, atas, z], "#8b9492");
  const n = Math.floor(lebar / 0.25);
  for (let i = 0; i < n; i++) {
    const xx = x + ((i + 0.5) / n - 0.5) * lebar;
    const cat = rona[Math.floor(r() * rona.length)];
    const keping = 3 + Math.floor(r() * 2);
    for (let k = 0; k < keping; k++)
      b.kotak("cat", [0.12, 0.115, 0.022], [xx, atas - 0.13 * (k + 1), z + ((k * 5) % 3) * 0.006], cat, {
        putarY: (r() - 0.5) * 0.35,
      });
  }
}

/** Risalah dan nombor telefon yang ditampal pada pintu gulung yang tertutup. */
export function tampalan(b: Pembina, x: number, w: number, z: number, benih: number) {
  if (!b.dekat) return;
  const r = rawak(benih);
  for (let i = 0; i < 5; i++) {
    const [pw, ph] = r() > 0.5 ? [0.21, 0.3] : [0.3, 0.21];
    const xx = x + (r() - 0.5) * (w - 0.8);
    const yy = 1.05 + r() * 0.7;
    const putarZ = (r() - 0.5) * 0.12;
    b.kotak("cat", [pw, ph, 0.006], [xx, yy, z], ["#e8e3d4", "#e3cf74", "#dba9a0", "#cfd9dc"][i % 4], { putarZ });
    b.kotak("cat", [pw * 0.76, ph * 0.2, 0.008], [xx, yy + ph * 0.66, z], ["#a5281e", "#23415c", "#26292a"][i % 3], {
      putarZ,
    });
    for (let k = 0; k < 3; k++)
      b.kotak("cat", [pw * (0.7 - k * 0.1), 0.012, 0.008], [xx, yy + ph * (0.48 - k * 0.14), z], "#5b5f60", { putarZ });
  }
  // Mangga dan bar kunci di tengah bibir pintu.
  b.kotak("besi", [0.3, 0.05, 0.03], [x, 0.3, z], "#4a5557");
  b.kotak("besi", [0.07, 0.08, 0.035], [x, 0.21, z + 0.02], "#c2a14a");
}

/** Paip hujan, kabel, kotak meter dan piring satelit pada muka hadapan rumah kedai. */
export function pasanganMuka(
  b: Pembina,
  { w, depan, bawah, atas, rata }: { w: number; depan: number; bawah: number; atas: number; rata: boolean },
  benih: number,
) {
  const s = benih % 2 ? 1 : -1;
  const x = s * (w / 2 - 0.1);
  const z = depan + 0.3;
  b.tiang("cat", 0.05, atas - 0.25, [x, 0.2, z], "#a9a698", b.dekat ? 10 : 5);
  if (b.dekat) {
    for (let y = 1.1; y < atas - 0.6; y += 1.6) b.kotak("besi", [0.14, 0.04, 0.24], [x, y, z - 0.1], "#6b6a62");
    b.kotak("cat", [0.2, 0.2, 0.2], [x, atas - 0.18, z - 0.02], "#a9a698");
    // Dua kabel yang melendut di bawah birai atas, kemudian turun ke kotak meter pada tiang.
    const hujung = -s * (w / 2 - 0.16);
    for (const [i, turun] of [0.09, 0.15].entries()) {
      const titik = Array.from({ length: 17 }, (_, k) => {
        const t = k / 16;
        const lendut = Math.abs(Math.sin(t * Math.PI * 4)) * turun;
        return new THREE.Vector3(x + (hujung - x) * t, atas - 0.3 - i * 0.04 - lendut, depan + 0.03 + i * 0.012);
      });
      b.tambah("cat", new THREE.TubeGeometry(new THREE.CatmullRomCurve3(titik), 24, 0.012, 3), GELAP);
    }
    const tiangZ = depan + 0.1;
    b.kotak("cat", [0.022, atas - 0.3 - 1.75, 0.022], [hujung, 1.75, tiangZ], GELAP);
    b.kotak("cat", [0.24, 0.34, 0.13], [hujung, 1.42, depan + 0.07], "#b9bdb6");
    b.kotak("kaca", [0.13, 0.11, 0.012], [hujung, 1.58, depan + 0.137], "#ffffff");
    b.kotak("cat", [0.16, 0.035, 0.012], [hujung, 1.48, depan + 0.137], "#a5281e");
    b.kotak("cat", [0.07, 0.6, 0.045], [hujung, bawah + 0.9, tiangZ], "#b9bdb6");
  }
  if (!rata) return;
  const [px, py, pz] = [-s * w * 0.3, atas + 0.9, depan - 0.5];
  b.tiang("besi", 0.022, 0.55, [px, py - 0.1, pz], "#8b9492", 6);
  const piring = new THREE.SphereGeometry(0.5, b.dekat ? 18 : 9, b.dekat ? 5 : 3, 0, Math.PI * 2, 0, 0.72);
  // Muka cekung mendongak ke langit barat; dua belah supaya kelihatan dari jalan dan dari belakang.
  const arah = new THREE.Matrix4()
    .makeTranslation(px, py + 0.62, pz)
    .multiply(new THREE.Matrix4().makeRotationY(s * 0.7))
    .multiply(new THREE.Matrix4().makeRotationX(Math.PI + 1.0))
    .multiply(new THREE.Matrix4().makeTranslation(0, -0.45, 0));
  const luar = piring.clone().applyMatrix4(arah);
  const dalam = piring.applyMatrix4(arah);
  const indeks = dalam.index;
  if (indeks)
    for (let i = 0; i < indeks.count; i += 3) {
      const t = indeks.getX(i);
      indeks.setX(i, indeks.getX(i + 1));
      indeks.setX(i + 1, t);
    }
  const n = dalam.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  b.tambah("cat", luar, "#9ea39f");
  b.tambah("cat", dalam, "#c4c8c3");
}
