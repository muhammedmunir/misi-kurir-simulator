/** Barang harian pemandu dalam kabin: tisu, slip penghantaran, botol, parsel di kerusi sebelah dan wau kecil pada cermin. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type Berwarna = [g: THREE.BufferGeometry, warna: string];

const kotak = (w: number, h: number, d: number, r = 0.004) =>
  new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
const tong = (r0: number, r1: number, t: number, sisi = 18) => new THREE.CylinderGeometry(r0, r1, t, sisi);

/** Kepingan nipis tidak memerlukan bucu bulat. */
const keping = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** Slip penghantaran di atas satah xz: kertas, kod bar dan baris alamat. */
export function slip(lebar = 0.085, panjang = 0.125): Berwarna[] {
  const s: Berwarna[] = [[keping(lebar, 0.0012, panjang), "#eceae2"]];
  for (let i = 0; i < 9; i++)
    s.push([
      keping(i % 3 ? 0.0022 : 0.0042, 0.0006, 0.018).translate((i / 8 - 0.5) * lebar * 0.7, 0.0012, panjang * 0.33),
      "#17181a",
    ]);
  for (const [i, w] of [0.7, 0.55, 0.62].entries())
    s.push([
      keping(lebar * w, 0.0006, 0.004).translate((w - 0.8) * lebar * 0.5, 0.0012, panjang * (0.1 - i * 0.12)),
      "#54585b",
    ]);
  s.push([keping(lebar * 0.84, 0.0007, 0.012).translate(0, 0.0012, -panjang * 0.38), "#ffc21a"]);
  return s;
}

function papanKlip(): Berwarna[] {
  const s: Berwarna[] = [[kotak(0.16, 0.005, 0.225, 0.002), "#6d4a2c"]];
  for (const [g, w] of slip(0.135, 0.19)) s.push([g.translate(0, 0.004, -0.008), w]);
  s.push([kotak(0.07, 0.011, 0.026, 0.004).translate(0, 0.008, 0.098), "#aeb4b8"]);
  s.push([
    tong(0.0042, 0.0042, 0.135, 6)
      .rotateX(Math.PI / 2)
      .rotateY(0.35)
      .translate(0.05, 0.0095, -0.02),
    "#1f49b6",
  ]);
  return s;
}

function tisu(warna: string): Berwarna[] {
  const s: Berwarna[] = [
    [kotak(0.2, 0.068, 0.105, 0.006).translate(0, 0.034, 0), warna],
    [keping(0.202, 0.016, 0.107).translate(0, 0.02, 0), "#e9e4d6"],
    [keping(0.11, 0.002, 0.03).translate(0, 0.0685, 0), "#1c1d1f"],
  ];
  // Helaian tisu yang ditarik separuh keluar: tiga lipatan yang mengembang ke atas.
  for (const [x, z, a, h] of [
    [-0.016, 0, 0.5, 0.058],
    [0.004, 0.006, -0.1, 0.07],
    [0.022, -0.004, -0.62, 0.05],
  ]) {
    const g = new THREE.PlaneGeometry(0.05, h, 5, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / h + 0.5;
      p.setX(i, p.getX(i) * (0.55 + t * 0.6));
      p.setZ(i, Math.sin(p.getX(i) * 110 + x * 90) * 0.007 * t);
    }
    g.computeVertexNormals();
    g.rotateZ(a).translate(x - Math.sin(a) * h * 0.4, 0.066 + h * 0.42, z);
    // Kedua-dua belah kelihatan.
    const belakang = g.clone();
    const n = belakang.index;
    if (n)
      for (let i = 0; i < n.count; i += 3) {
        const b = n.getX(i + 1);
        n.setX(i + 1, n.getX(i + 2));
        n.setX(i + 2, b);
      }
    belakang.computeVertexNormals();
    s.push([g, "#f3f2ee"], [belakang, "#f3f2ee"]);
  }
  return s;
}

function pokokKecil(): Berwarna[] {
  const s: Berwarna[] = [
    [tong(0.03, 0.022, 0.044).translate(0, 0.022, 0), "#b4633a"],
    [tong(0.027, 0.027, 0.004).translate(0, 0.043, 0), "#3a2a1e"],
  ];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const condong = 0.25 + (i / 9) * 0.65;
    s.push([
      new THREE.ConeGeometry(0.008, 0.052, 6).translate(0, 0.026, 0).rotateX(condong).rotateY(a).translate(0, 0.044, 0),
      i % 2 ? "#4f7f3b" : "#6a9a4a",
    ]);
  }
  return s;
}

function botol(): Berwarna[] {
  const badan = new THREE.LatheGeometry(
    [
      [0.001, 0],
      [0.031, 0],
      [0.033, 0.01],
      [0.033, 0.125],
      [0.028, 0.15],
      [0.013, 0.172],
      [0.013, 0.182],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    14,
  );
  return [
    [badan, "#9fc4d2"],
    [tong(0.0338, 0.0338, 0.045, 14).translate(0, 0.085, 0), "#2358a8"],
    [tong(0.0155, 0.0155, 0.017, 12).translate(0, 0.19, 0), "#e8eaea"],
  ];
}

function kole(): Berwarna[] {
  return [
    [tong(0.04, 0.037, 0.078, 22).translate(0, 0.039, 0), "#e8e4d8"],
    [new THREE.TorusGeometry(0.04, 0.0026, 8, 24).rotateX(Math.PI / 2).translate(0, 0.078, 0), "#1f49b6"],
    [tong(0.036, 0.036, 0.002, 22).translate(0, 0.0775, 0), "#7a4a26"],
    [new THREE.TorusGeometry(0.021, 0.0048, 8, 18).translate(0.05, 0.04, 0), "#e8e4d8"],
  ];
}

/** Kotak parsel berpita, dengan slip pada mukanya yang menghadap pemandu. */
function parsel(w: number, h: number, d: number): Berwarna[] {
  return [
    [kotak(w, h, d, 0.006).translate(0, h / 2, 0), "#b88a55"],
    [kotak(w + 0.002, 0.002, 0.05, 0.001).translate(0, h, 0), "#d9bd8a"],
    [kotak(0.05, h * 0.4, d + 0.002, 0.001).translate(0, h * 0.8, 0), "#d9bd8a"],
    ...slip(0.1, 0.14).map(
      ([g, warna]) => [g.rotateY(0.1).translate(-w * 0.18, h + 0.002, d * 0.08), warna] as Berwarna,
    ),
  ];
}

const letak = (s: Berwarna[], x: number, y: number, z: number, putar = 0, condong = 0): Berwarna[] => {
  const m = new THREE.Matrix4()
    .makeTranslation(x, y, z)
    .multiply(new THREE.Matrix4().makeRotationX(-condong))
    .multiply(new THREE.Matrix4().makeRotationY(putar));
  return s.map(([g, w]) => [g.applyMatrix4(m), w]);
};

/** Permukaan pad papan pemuka: `y` pada kedalaman `z`, dan condongnya. */
export interface Pad {
  z: number;
  y: (z: number) => number;
  condong: number;
}

/**
 * Setiap kenderaan ada pemandunya: kereta kecil keluarga, sedan kemas, van penghantaran dan lori jarak jauh.
 * Semuanya di sebelah kiri pemandu, jadi jalan di hadapan stereng kekal lapang.
 */
export function barangKabin(nama: string, pad: Pad, kerusi: { x: number; y: number; z: number }): Berwarna[] {
  const atas = (s: Berwarna[], x: number, dz: number, putar: number) =>
    letak(s, x, pad.y(pad.z + dz) + 0.002, pad.z + dz, putar, pad.condong);
  /** Bersandar pada cermin depan, mukanya menghadap pemandu. */
  const sandar = (s: Berwarna[], x: number, dz: number, panjang: number) => {
    const z = pad.z + dz;
    // Pad lori menurun ke hadapan, jadi tepi yang lebih dekat dengan pemandu menentukan tingginya.
    const alas = Math.max(pad.y(z), pad.y(z - panjang * 0.36)) + 0.003;
    const tegak = letak(s, 0, (panjang / 2) * Math.sin(1.05), 0, 0, 1.05);
    return tegak.map(([g, w]): Berwarna => [g.rotateY(0.3).translate(x, alas, z), w]);
  };
  const { x, y, z } = kerusi;
  switch (nama) {
    case "hatchback":
      return [
        ...atas(tisu("#1f7a72"), 0.4, 0.12, 0.22),
        ...atas(pokokKecil(), 0.04, 0.13, 0),
        ...sandar(slip(), 0.18, 0.19, 0.125),
        ...letak(parsel(0.3, 0.2, 0.26), x, y, z, 0.12),
      ];
    case "sedan":
      return [
        ...atas(tisu("#7c2231"), 0.42, 0.17, 0.16),
        ...sandar(slip(), 0.06, 0.2, 0.125),
        ...sandar(slip(), 0.17, 0.215, 0.125),
        ...letak(parsel(0.34, 0.14, 0.28), x, y, z, -0.1),
      ];
    case "van":
      return [
        ...sandar(papanKlip(), 0.22, 0.17, 0.225),
        ...atas(parsel(0.16, 0.095, 0.12), 0.45, 0.13, -0.15),
        ...atas(botol(), 0.05, 0.13, 0),
        ...letak(parsel(0.36, 0.24, 0.32), x, y, z, 0.08),
        ...letak(parsel(0.24, 0.15, 0.22), x + 0.03, y + 0.242, z, -0.2),
      ];
    case "lori":
      return [
        ...sandar(papanKlip(), 0.24, 0.12, 0.225),
        ...letak(kole(), 0.03, pad.y(pad.z) + 0.004, pad.z + 0.035, 0.5),
        ...letak(tisu("#c0392b"), 0.5, pad.y(pad.z) + 0.004, pad.z + 0.06, 0.2),
        ...letak(parsel(0.36, 0.22, 0.32), x, y, z, 0.1),
      ];
    default:
      return [];
  }
}

/** Wau bulan sebesar tapak tangan dengan jambul benang; pusat ayunannya di hujung tali. */
export function wauKecil(tali: number): Berwarna[] {
  const s: Berwarna[] = [[tong(0.0009, 0.0009, tali, 5).translate(0, -tali / 2, 0), "#e8e4d8"]];
  const kepingan = (f: (h: THREE.Shape) => void, warna: string, tebal: number) => {
    const h = new THREE.Shape();
    f(h);
    const g = new THREE.ExtrudeGeometry(h, { depth: tebal, bevelEnabled: false, curveSegments: 10 });
    s.push([g.translate(0, -tali - 0.022, -tebal / 2), warna]);
  };
  // Sayap, bulan di ekor, dan corak emas di tengah.
  kepingan(
    (h) => {
      h.moveTo(-0.04, 0.004);
      h.quadraticCurveTo(0, 0.034, 0.04, 0.004);
      h.quadraticCurveTo(0, -0.022, -0.04, 0.004);
    },
    "#c22a2a",
    0.003,
  );
  kepingan(
    (h) => {
      h.absarc(0, -0.036, 0.024, Math.PI * 0.9, Math.PI * 2.1, false);
      h.absarc(0, -0.026, 0.0235, Math.PI * 2.02, Math.PI * 0.98, true);
    },
    "#c22a2a",
    0.003,
  );
  kepingan((h) => h.absellipse(0, 0.006, 0.015, 0.008, 0, Math.PI * 2, false), "#ffc21a", 0.0044);
  kepingan(
    (h) => {
      h.moveTo(-0.0022, 0.02);
      h.lineTo(0.0022, 0.02);
      h.lineTo(0.0022, -0.058);
      h.lineTo(-0.0022, -0.058);
    },
    "#2b1c12",
    0.0036,
  );
  s.push([tong(0.0028, 0.0062, 0.034, 8).translate(0, -tali - 0.098, 0), "#1f49b6"]);
  return s;
}

/** Bandul teredam yang ditolak oleh pecutan kenderaan; `x` ke sisi, `z` ke hadapan. */
export class Ayunan {
  x = 0;
  z = 0;
  private vx = 0;
  private vz = 0;
  private laju = 0;
  private haluan = 0;
  private mula = true;

  kemas(dt: number, laju: number, haluan: number) {
    const h = Math.min(dt, 0.05);
    if (h <= 0) return;
    const beza = Math.atan2(Math.sin(haluan - this.haluan), Math.cos(haluan - this.haluan));
    // Kenderaan yang dialihkan ke tempat lain bukan pecutan.
    const sah = !this.mula && Math.abs(beza) < 0.5 && Math.abs(laju - this.laju) < 6;
    const had = (n: number) => Math.max(-7, Math.min(7, n));
    const sisi = sah ? had((beza / h) * laju) : 0;
    const depan = sah ? had((laju - this.laju) / h) : 0;
    this.mula = false;
    this.laju = laju;
    this.haluan = haluan;
    this.vx += (-60 * this.x - 3.2 * this.vx - sisi * 5) * h;
    this.vz += (-60 * this.z - 3.2 * this.vz - depan * 5) * h;
    this.x = Math.max(-0.7, Math.min(0.7, this.x + this.vx * h));
    this.z = Math.max(-0.7, Math.min(0.7, this.z + this.vz * h));
  }
}
