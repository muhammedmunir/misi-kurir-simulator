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
      return [...letak(parsel(0.3, 0.2, 0.26), x, y, z, 0.12)];
    case "sedan":
      return [...letak(parsel(0.34, 0.14, 0.28), x, y, z, -0.1)];
    case "van":
      return [
        ...sandar(papanKlip(), 0.42, 0.17, 0.225),
        ...atas(parsel(0.16, 0.095, 0.12), 0.62, 0.13, -0.15),
        ...letak(parsel(0.36, 0.24, 0.32), x, y, z, 0.08),
        ...letak(parsel(0.24, 0.15, 0.22), x + 0.03, y + 0.242, z, -0.2),
      ];
    case "lori":
      return [...sandar(papanKlip(), 0.45, 0.12, 0.225), ...letak(parsel(0.36, 0.22, 0.32), x, y, z, 0.1)];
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
