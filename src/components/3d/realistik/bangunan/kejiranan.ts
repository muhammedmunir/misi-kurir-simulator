/** Lot di pinggir bandar: gerai, kedai, surau, taman permainan, padang dan parkir. Badan mengikut `lotObstacles()`. */
import * as THREE from "three";
import { rawak } from "../bahan";
import { PUTIH, bumbungPelana, daun, kerusi, meja, pasu, petiBuah, pintu, tingkap } from "./bahagian";
import type { Papan } from "./jenis";
import type { Pembina } from "./pembina";

const BESI = "#53605f";
const SIMEN = "#aba89c";

/** Pagar kayu rendah dua sayap di belakang setiap lot. */
function pagar(b: Pembina) {
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 5; i++) {
      const x = s * (1 + i * 2.2);
      b.kotak("konkrit", [0.13, 1.18, 0.13], [x, 0, -11], "#b9b6aa");
      b.kotak("konkrit", [0.18, 0.05, 0.18], [x, 1.18, -11], "#b9b6aa");
    }
    for (const y of [0.36, 0.86]) b.kotak("kayu", [11, 0.09, 0.05], [s * 6.5, y, -11.07], "#8c7152");
    if (b.dekat)
      for (let i = 0; i < 44; i++)
        b.kotak("kayu", [0.12, 0.92, 0.025], [s * (1.13 + i * 0.25), 0.1, -11.02], i % 5 ? "#a1845f" : "#927552");
  }
}

function ruang(b: Pembina, w: number, h: number, tiang = BESI) {
  b.kotak("konkrit", [w + 1.2, 0.14, 7.6], [0, 0, 0], SIMEN);
  b.dalam(0, 0, -3, Math.PI, () => {
    const q = [{ x: w * 0.27, y: 0.14, w: 0.95, h: 2.05 }];
    b.dinding([-w / 2, w / 2], [0.1, h], 0, 0.16, q);
    pintu(b, q[0], 0);
  });
  for (const s of [-1, 1]) {
    b.kotak("kemas", [0.13, h, 0.13], [s * (w / 2 - 0.14), 0.1, 2.93], tiang);
    b.kotak("konkrit", [0.3, 0.24, 0.3], [s * (w / 2 - 0.14), 0.1, 2.93], SIMEN);
  }
}

/** Gerai makan berbumbung zink dengan dapur, kaunter kaca dan meja. */
function gerai(b: Pembina, benih: number): Papan[] {
  const [w, h] = [5, 2.45];
  const r = rawak(benih);
  ruang(b, w, h);
  for (const s of [-1, 1]) {
    b.dalam(s * (w / 2), 0, -1.6, (s * Math.PI) / 2, () => {
      b.dinding([-1.4, 1.4], [0.1, 1.2], 0, 0.12, []);
      for (let i = 0; i < 6; i++) b.kotak("kayu", [2.8, 0.13, 0.03], [0, 1.28 + i * 0.19, -0.05], "#a1845f");
    });
    b.kotak("zink", [w / 2 + 0.75, 0.05, 7.5], [s * (w / 4 + 0.18), h + 0.42, 0], s > 0 ? "#8f9c98" : "#97a39f", {
      putarZ: -s * 0.22,
    });
  }
  b.kotak("besi", [0.16, 0.08, 7.5], [0, h + 0.78, 0], "#7c8784");
  const tebar = [
    [-w / 2, h],
    [w / 2, h],
    [w / 2, h + 0.14],
    [0, h + 0.68],
    [-w / 2, h + 0.14],
  ] as const;
  for (const z of [3.05, -2.95]) b.bentuk("kayu", tebar, z, 0.06, "#a1845f");
  for (const z of [-2.8, 0, 2.8]) b.kotak("kayu", [w, 0.12, 0.08], [0, h - 0.06, z], "#7d6244");
  b.kotak("cat", [w - 0.2, 0.42, 0.08], [0, h - 0.4, 3.02], "aksen");
  b.orang("penjaga", -0.4, 0.14, 1.05);
  b.orang("pembeli", 0.7, 0.14, 2.5, Math.PI + 0.15);
  b.berlampu(() => {
    b.kotak("jubin", [w - 1.4, 0.9, 0.62], [-0.5, 0.14, 1.72], "#dcd6c5");
    b.kotak("besi", [w - 1.3, 0.05, 0.72], [-0.5, 1.04, 1.72], "#b9bfbc");
    // Almari kaca lauk dan periuk.
    b.kotak("kaca", [1.7, 0.42, 0.4], [-1.05, 1.09, 1.72], "#ffffff");
    for (let i = 0; i < 5; i++)
      b.kotak(
        "cat",
        [0.27, 0.1, 0.3],
        [-1.72 + i * 0.33, 1.1, 1.72],
        ["#b5542a", "#d6a033", "#7d8f3c", "#8a3b22", "#e0c48a"][i],
      );
    for (const x of [0.25, 0.75]) {
      b.tiang("besi", 0.17, 0.24, [x, 1.09, 1.7], "#aeb4b1", b.dekat ? 18 : 8);
      b.tiang("besi", 0.18, 0.03, [x, 1.33, 1.7], "#8d9491", b.dekat ? 18 : 8);
    }
    b.kotak("besi", [2.2, 0.85, 0.6], [-0.9, 0.14, -2.5], "#8d9491");
    for (const x of [-1.5, -0.6])
      b.tambah("besi", new THREE.SphereGeometry(0.3, 14, 6, 0, 6.29, 1.6, 1.5).translate(x, 1.24, -2.5), "#33393a");
    b.tiang("cat", 0.17, 0.62, [0.6, 0.14, -2.5], "#2f7a4d", 14);
    b.kotak("cat", [0.75, 1.75, 0.62], [1.85, 0.14, -2.45], "#a8231c");
    b.kotak("kaca", [0.62, 1.3, 0.03], [1.85, 0.42, -2.13], "#ffffff");
    for (let k = 0; k < 2; k++) {
      b.kotak("kayu", [2.6, 0.04, 0.3], [-0.9, 1.6 + k * 0.42, -2.72], "#8c7152");
      for (let i = 0; i < 9; i++)
        b.tiang(
          "cat",
          0.06,
          0.18 + (i % 3) * 0.05,
          [-2 + i * 0.28, 1.64 + k * 0.42, -2.72],
          ["#a8231c", "#d9a22b", "#e3ddcc", "#2f6b48"][(i + k) % 4],
          8,
        );
    }
  });
  for (const x of [-1.1, 1.1]) b.kotak("lampu", [0.9, 0.05, 0.08], [x, h - 0.16, 0.6], "#fff1d8");
  if (b.dekat)
    for (let i = 0; i < 7; i++) {
      b.tambah(
        "cat",
        new THREE.SphereGeometry(0.1, 8, 6).scale(0.7, 1.4, 0.7).translate(-1.9 + i * 0.2, h - 0.62 - r() * 0.1, 2.3),
        "#d9b43a",
      );
    }
  return [{ x: 0, y: h - 0.38, z: 3.09, w: 3.4, h: 0.38 }];
}

/** Kedai runcit kampung sepetak panjang dengan anjung. */
function kedai(b: Pembina, benih: number): Papan[] {
  const [w, h] = [10, 3.25];
  ruang(b, w, h);
  for (const s of [-1, 1])
    b.dalam(s * (w / 2), 0, -0.45, (s * Math.PI) / 2, () => {
      const q = { x: 0, y: 1.2, w: 1.5, h: 1.15 };
      b.dinding([-2.55, 2.55], [0.1, h], 0, 0.16, [q]);
      tingkap(b, q, 0, "nako", benih);
    });
  for (const s of [-1, 1]) {
    b.dinding([s > 0 ? 3.9 : -5, s > 0 ? 5 : -3.9], [0.1, h], 2.1, 0.16, []);
    b.kotak("besi", [0.09, h - 0.5, 0.1], [s * 3.86, 0.14, 2.04], BESI);
  }
  b.dinding([-3.9, 3.9], [h - 0.62, h], 2.1, 0.16, []);
  b.kotak("besi", [7.8, 0.3, 0.3], [0, h - 0.9, 2], "#8b9492");
  bumbungPelana(b, w, [-3.4, 3.5], h, 1.05, 0.45);
  b.berlampu(() => {
    b.kotak("jubin", [w - 0.3, 0.03, 5], [0, 0.13, -0.45], "#cfc9b8");
    b.kotak("kayu", [9.2, 2.6, 0.04], [0, 0.16, -2.82], "#8f744f");
    b.kotak("kayu", [2.2, 0.95, 0.7], [-2.4, 0.14, 1.3], "#8c6a42");
    b.kotak("cat", [2.3, 0.05, 0.8], [-2.4, 1.09, 1.3], "#e3ddcc");
    b.kotak("cat", [0.4, 0.28, 0.34], [-2.9, 1.14, 1.25], "#2b3032");
    const warna = ["#b3261e", "#d9a22b", "#2d5a7a", "#2f6b48", "#e3ddcc", "#8a4b2a", "#c97b33"];
    for (const [x, z, p] of [
      [0, -2.55, 9],
      [2.6, 0, 3.4],
    ])
      for (let k = 0; k < 4; k++) {
        b.kotak("kayu", [p, 0.04, 0.5], [x, 0.5 + k * 0.56, z], "#a08055");
        const n = Math.round(p * (b.dekat ? 4.4 : 1.4));
        for (let i = 0; i < n; i++)
          b.kotak(
            "cat",
            [p / n - 0.03, 0.22 + ((i * 5 + k) % 4) * 0.05, 0.3],
            [x + ((i + 0.5) / n - 0.5) * p, 0.54 + k * 0.56, z + 0.05],
            warna[(i * 3 + k * 2) % 7],
          );
      }
  });
  for (const x of [-2.6, 2.6]) b.kotak("lampu", [1.4, 0.05, 0.12], [x, h - 0.16, -0.2], "#fff1d8");
  for (let i = 0; i < 4; i++)
    petiBuah(b, 0.5 + i * 0.72, 2.42, 0.62, ["#c1532f", "#8a9a3d", "#d6a033", "#a33327"][i], benih + i);
  for (let i = 0; i < 2; i++) b.kotak("kayu", [1.4, 0.5, 0.4], [0.86 + i * 1.44, 0.12, 2.42], "#8c7152");
  kerusi(b, -4.1, 2.75, 0.14, 0.3, "#a33327");
  b.orang("penjaga", -2.4, 0.14, 0.6);
  b.orang("pembeli", 1.9, 0.14, 1.5, -0.4);
  return [{ x: 0, y: h - 0.58, z: 2.18, w: 5.2, h: 0.54 }];
}

/** Surau kampung: dinding putih, tingkap bidai, anjung dan kubah kecil. */
function surau(b: Pembina, benih: number): Papan[] {
  const [w, h] = [10, 3.25];
  ruang(b, w, h, PUTIH);
  const depan = 1.81;
  const q = [-3.3, -1.75, 1.75, 3.3].map((x) => ({ x, y: 0.95, w: 1, h: 1.55 }));
  const pintuB = { x: 0, y: 0.14, w: 1.7, h: 2.35 };
  b.dinding([-w / 2, w / 2], [0.1, h], depan, 0.18, [...q, pintuB]);
  for (const o of q) tingkap(b, o, depan, "bidai", benih);
  for (const s of [-1, 1]) {
    b.kotak("kayu", [0.82, 2.3, 0.06], [s * 0.42, 0.16, depan - 0.1], "#6b4a30");
    if (b.dekat)
      for (const y of [0.35, 1.05, 1.75]) b.kotak("kayu", [0.56, 0.52, 0.03], [s * 0.42, y, depan - 0.06], "#7d593b");
    b.dalam(s * (w / 2), 0, -0.6, (s * Math.PI) / 2, () => {
      const t = [-1.2, 1.2].map((x) => ({ x, y: 0.95, w: 1, h: 1.55 }));
      b.dinding([-2.4, 2.4], [0.1, h], 0, 0.18, t);
      for (const o of t) tingkap(b, o, 0, "bidai", benih + 3);
    });
    for (const x of [1.35]) b.kotak("kemas", [0.22, h, 0.22], [s * x, 0.1, 2.9], PUTIH);
  }
  b.kotak("kemas", [w + 0.1, 0.16, 0.24], [0, 2.62, depan + 0.02], "aksen");
  for (const [x, y] of [
    [-0.95, 2.5],
    [0.95, 2.5],
  ])
    b.kotak("kemas", [0.12, 0.3, 0.2], [x, y, depan + 0.04], PUTIH);
  bumbungPelana(b, w, [-3.4, 3.5], h, 1.15, 0.5);
  // Menara tengah kecil dengan kubah.
  const puncak = h + 1;
  b.kotak("plaster", [1.9, 0.75, 1.9], [0, puncak, 0], "dinding");
  b.kotak("kemas", [2.15, 0.12, 2.15], [0, puncak + 0.72, 0], PUTIH);
  const sisi = b.dekat ? 28 : 12;
  const titik = Array.from({ length: 14 }, (_, i) => {
    const t = i / 13;
    return new THREE.Vector2(Math.max(0.001, 0.92 * Math.sin(Math.PI * (0.42 + 0.58 * t)) * (1 - t ** 6)), t * 1.25);
  });
  b.tambah("besi", new THREE.LatheGeometry(titik, sisi).translate(0, puncak + 0.84, 0), "#c2a14a");
  b.tiang("besi", 0.025, 0.55, [0, puncak + 2.05, 0], "#c2a14a", 8);
  b.tambah(
    "besi",
    new THREE.TorusGeometry(0.12, 0.022, 6, 16, 4.6).rotateZ(-0.75).translate(0, puncak + 2.68, 0),
    "#c2a14a",
  );
  // Kolah wuduk, rak kasut dan tikar anjung.
  b.kotak("jubin", [1.8, 0.75, 0.5], [3.9, 0.14, 2.5], "#8fb3a8");
  for (let i = 0; i < 3; i++) b.kotak("besi", [0.05, 0.05, 0.16], [3.3 + i * 0.6, 1, 2.62], "#c3c8c4");
  b.kotak("kayu", [1.6, 0.05, 0.34], [-3.9, 0.45, 2.35], "#8c7152");
  b.kotak("kayu", [1.6, 0.05, 0.34], [-3.9, 0.2, 2.35], "#8c7152");
  if (b.dekat)
    for (let i = 0; i < 5; i++)
      b.kotak("cat", [0.09, 0.05, 0.24], [-4.5 + i * 0.28, 0.5, 2.35], i % 2 ? "#26292a" : "#6b4a30");
  b.kotak("cat", [2.4, 0.012, 1.5], [0, 0.14, 2.65], "#7a2f2a");
  b.berlampu(() => {
    b.kotak("cat", [w - 0.4, 0.02, 4.5], [0, 0.13, -0.6], "#2f5c50");
    for (let i = 0; i < 5; i++) b.kotak("cat", [w - 0.5, 0.01, 0.07], [0, 0.15, -2.6 + i * 0.9], "#c2a14a");
  });
  for (const x of [-2.6, 2.6]) b.kotak("lampu", [0.34, 0.12, 0.34], [x, h - 0.3, 2.3], "#fff1d8");
  for (const s of [-1, 1]) pasu(b, s * 4.6, 3.3, 0.14, benih + s, 1.4);
  // Papan nama merentang dua tiang anjung supaya tidak terlindung.
  b.kotak("kemas", [3.1, 0.56, 0.07], [0, 2.62, 3.05], "aksen");
  return [{ x: 0, y: 2.7, z: 3.1, w: 2.8, h: 0.42 }];
}

/** Buaian dan gelongsor di atas tanah berpasir. */
function taman(b: Pembina, benih: number): Papan[] {
  const [merah, biru, kuning] = ["#b8402c", "#2f6d8a", "#d79a26"];
  for (const s of [-1, 1]) {
    b.kotak("konkrit", [15, 0.14, 0.14], [0, 0, s * 5], "#b0ada1");
    b.kotak("konkrit", [0.14, 0.14, 10], [s * 7.5, 0, 0], "#b0ada1");
  }
  const sisi = b.dekat ? 12 : 6;
  const batang = (
    r: number,
    dari: readonly [number, number, number],
    ke: readonly [number, number, number],
    cat: string,
  ) => {
    const [p, q] = [new THREE.Vector3(...dari), new THREE.Vector3(...ke)];
    const arah = q.clone().sub(p);
    const g = new THREE.CylinderGeometry(r, r, arah.length(), sisi).applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arah.clone().normalize()),
    );
    b.tambah("besi", g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), cat);
  };
  for (const x of [-5, -2]) for (const s of [-1, 1]) batang(0.045, [x, 0, s * 0.72], [x, 2.6, 0], biru);
  batang(0.055, [-5.1, 2.6, 0], [-1.9, 2.6, 0], biru);
  for (const [x, a] of [
    [-4.22, 0.16],
    [-2.78, -0.1],
  ]) {
    for (const s of [-1, 1]) batang(0.012, [x + s * 0.24, 2.58, 0], [x + s * 0.24, 0.55, a * 2], "#9aa3a0");
    b.kotak("cat", [0.54, 0.04, 0.24], [x, 0.52, a * 2], "#2a2d2e", { putarX: a });
  }
  // Menara gelongsor dengan tangga dan bumbung kecil.
  for (const x of [1, 2.1]) for (const s of [-1, 1]) batang(0.05, [x, 0, s * 0.5], [x, 2.6, s * 0.5], kuning);
  b.kotak("kayu", [1.2, 0.06, 1.1], [1.55, 1.45, 0], "#96764e");
  for (const s of [-1, 1]) {
    b.kotak("zink", [1.5, 0.04, 0.86], [1.55, 2.68, s * 0.34], merah, { putarX: s * 0.62 });
    b.kotak("cat", [1.1, 0.46, 0.03], [1.55, 1.62, s * 0.5], biru);
  }
  for (let i = 1; i <= 5; i++)
    batang(0.024, [0.98 - (5 - i) * 0.07, i * 0.27, -0.42], [0.98 - (5 - i) * 0.07, i * 0.27, 0.42], "#9aa3a0");
  for (const s of [-1, 1]) batang(0.034, [0.62, 0, s * 0.42], [1, 1.5, s * 0.42], kuning);
  const landai = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.12, 1.5, 0),
    new THREE.Vector3(2.6, 1.36, 0),
    new THREE.Vector3(4.4, 0.42, 0),
    new THREE.Vector3(5.1, 0.27, 0),
    new THREE.Vector3(5.6, 0.26, 0),
  ]);
  const n = b.dekat ? 14 : 5;
  for (let i = 0; i < n; i++) {
    const [p, q] = [landai.getPoint(i / n), landai.getPoint((i + 1) / n)];
    const panjang = p.distanceTo(q) + 0.03;
    const a = Math.atan2(q.y - p.y, q.x - p.x);
    const [x, y] = [(p.x + q.x) / 2, (p.y + q.y) / 2];
    b.kotak("cat", [panjang, 0.04, 0.6], [x, y, 0], merah, { putarZ: a });
    for (const s of [-1, 1]) b.kotak("cat", [panjang, 0.2, 0.04], [x, y, s * 0.31], merah, { putarZ: a });
  }
  for (const s of [-1, 1]) batang(0.03, [4.3, 0, s * 0.28], [4.3, 0.45, s * 0.28], kuning);
  // Jongkang-jongkit.
  batang(0.05, [-0.4, 0.45, 3], [0.4, 0.45, 3], biru);
  for (const s of [-1, 1]) batang(0.04, [s * 0.3, 0, 3], [s * 0.2, 0.45, 3], biru);
  b.dalam(0, 0, 3, Math.PI / 2, () => b.kotak("kayu", [3, 0.06, 0.22], [0, 0.46, 0], "#96764e", { putarZ: 0.2 }));
  for (const x of [-6.2, 6.4]) {
    for (const s of [-1, 1]) b.kotak("konkrit", [0.12, 0.42, 0.4], [x + s * 0.6, 0, 4.3], SIMEN);
    for (let i = 0; i < 3; i++) b.kotak("kayu", [1.6, 0.04, 0.12], [x, 0.42, 4.16 + i * 0.14], "#8c6a42");
    b.kotak("kayu", [1.6, 0.24, 0.03], [x, 0.62, 4.5], "#8c6a42", { putarX: 0.18 });
  }
  daun(b, [6.9, 0, -4.3], b.dekat ? 30 : 8, 1.7, "#4c7a38", rawak(benih)());
  return [];
}

/** Padang bola kecil: gol paip dengan jaring dan garisan kapur. */
function padang(b: Pembina): Papan[] {
  const kapur = "#e2e0d2";
  for (const z of [-7, 7]) b.kotak("cat", [20, 0.012, 0.09], [0, 0.03, z], kapur);
  for (const x of [-10, 0, 10]) b.kotak("cat", [0.09, 0.012, 14], [x, 0.03, 0], kapur);
  const g = new THREE.RingGeometry(1.75, 1.84, b.dekat ? 48 : 20).rotateX(-Math.PI / 2).translate(0, 0.043, 0);
  b.tambah("cat", g, kapur);
  for (const x of [-10, 10]) {
    const s = Math.sign(x);
    for (const z of [-3.2, 3.2]) b.kotak("cat", [2.6, 0.012, 0.09], [x - s * 1.3, 0.03, z], kapur);
    b.kotak("cat", [0.09, 0.012, 6.4], [x - s * 2.6, 0.03, 0], kapur);
    for (const z of [-1.6, 1.6]) {
      b.tiang("besi", 0.045, 2.02, [x, 0, z], "#e9e7dc", b.dekat ? 12 : 6);
      b.kotak("besi", [0.03, 2.15, 0.03], [x + s * 0.42, -0.05, z], "#c9cbc4", { putarZ: s * 0.4 });
    }
    b.kotak("besi", [0.08, 0.08, 3.28], [x, 1.96, 0], "#e9e7dc");
    if (!b.dekat) continue;
    for (let i = 0; i <= 14; i++)
      b.kotak("cat", [0.012, 2.15, 0.012], [x + s * 0.42, -0.05, (i / 14 - 0.5) * 3.2], "#dcdad0", { putarZ: s * 0.4 });
    for (let i = 1; i < 9; i++)
      b.kotak("cat", [0.012, 0.012, 3.2], [x + s * (0.84 - i * 0.093), i * 0.22, 0], "#dcdad0");
  }
  for (const x of [-4, 4]) {
    for (const s of [-1, 1]) b.kotak("konkrit", [0.14, 0.42, 0.36], [x + s * 1.1, 0, 8.4], SIMEN);
    for (let i = 0; i < 3; i++) b.kotak("kayu", [2.8, 0.04, 0.11], [x, 0.42, 8.27 + i * 0.13], "#8c6a42");
  }
  return [];
}

function parkir(b: Pembina): Papan[] {
  for (const x of [-7.5, -5, -2.5, 0, 2.5, 5, 7.5]) {
    b.kotak("cat", [0.1, 0.012, 5.6], [x, 0.03, -5], "#e2e0d2");
    if (x > 7) continue;
    b.kotak("konkrit", [1.6, 0.13, 0.2], [x + 1.25, 0.03, -7], "#b9b6aa");
    for (const s of [-1, 1]) b.kotak("cat", [0.3, 0.135, 0.205], [x + 1.25 + s * 0.5, 0.03, -7], "#e0b01f");
  }
  for (const s of [-1, 1]) b.kotak("konkrit", [0.18, 0.16, 20], [s * 8.4, 0, 1], "#b0ada1");
  // Mesin tiket berbumbung.
  b.kotak("konkrit", [0.8, 0.12, 0.8], [7.4, 0.03, 9.6], SIMEN);
  b.kotak("cat", [0.46, 1.45, 0.36], [7.4, 0.15, 9.6], "aksen");
  b.kotak("cat", [0.32, 0.26, 0.02], [7.4, 1.2, 9.79], "#0f1a19");
  b.kotak("besi", [0.07, 2.2, 0.07], [7.4, 0.15, 9.38], BESI);
  b.kotak("zink", [1.1, 0.04, 1], [7.4, 2.32, 9.6], "#8f9c98", { putarX: 0.1 });
  return [];
}

export type RupaLot = "gerai" | "kedai" | "surau" | "taman" | "padang" | "parkir";
const BINA = { gerai, kedai, surau, taman, padang, parkir };
export function lotKejiranan(b: Pembina, rupa: RupaLot, benih: number): Papan[] {
  pagar(b);
  if (rupa === "gerai")
    for (const [x, z] of [
      [-3.9, 1.6],
      [3.9, 0.2],
    ]) {
      meja(b, x, z, 0.02);
      for (let i = 0; i < 3; i++)
        kerusi(
          b,
          x + Math.sin(i * 2.1) * 0.75,
          z + Math.cos(i * 2.1) * 0.75,
          0.02,
          i * 2.1 + Math.PI,
          "#2f6d8a",
          "duduk-luar",
        );
    }
  return BINA[rupa](b, benih);
}
