/** Huruf besar MISI KURIR di atas tapak konkrit, dengan timbunan parsel di hujungnya. */
import * as THREE from "three";
import type { Acuan, AcuanRingan } from "./acuan";

const TINGGI = 1.7;
const TEBAL = 0.36;
const DALAM = 0.34;
const TAPAK = 0.5;
type Titik = readonly [number, number];

const lengkung = (x: number, y: number, rx: number, ry: number, dari: number, ke: number): Titik[] =>
  Array.from({ length: 13 }, (_, i) => {
    const a = ((dari + ((ke - dari) * i) / 12) * Math.PI) / 180;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
  });

/** Garis setebal `TEBAL` di sepanjang titik tengah. */
function pena(titik: readonly Titik[]): THREE.Vector2[] {
  const sisi = (arah: 1 | -1) =>
    titik.map(([x, y], i) => {
      const [a, b] = [titik[Math.max(0, i - 1)], titik[Math.min(titik.length - 1, i + 1)]];
      const p = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const d = (arah * TEBAL) / 2 / p;
      return new THREE.Vector2(x - (b[1] - a[1]) * d, y + (b[0] - a[0]) * d);
    });
  return [...sisi(1), ...sisi(-1).reverse()];
}
const poligon = (...t: Titik[]) => t.map(([x, y]) => new THREE.Vector2(x, y));
const tiang = (x: number) => poligon([x, 0], [x + TEBAL, 0], [x + TEBAL, TINGGI], [x, TINGGI]);

const HURUF: Record<string, { w: number; bentuk: THREE.Vector2[][] }> = {
  M: {
    w: 1.36,
    bentuk: [
      tiang(0),
      tiang(1),
      poligon([0, TINGGI], [0.4, TINGGI], [0.84, 0.42], [0.52, 0.42]),
      poligon([1.36, TINGGI], [0.96, TINGGI], [0.52, 0.42], [0.84, 0.42]),
    ],
  },
  I: { w: TEBAL, bentuk: [tiang(0)] },
  S: {
    w: 1,
    bentuk: [
      pena([...lengkung(0.5, 1.185, 0.32, 0.335, -8, 270), ...lengkung(0.5, 0.515, 0.32, 0.335, 90, -188).slice(1)]),
    ],
  },
  K: {
    w: 1.08,
    bentuk: [
      tiang(0),
      poligon([0.3, 0.62], [0.3, 1.08], [0.66, TINGGI], [1.06, TINGGI]),
      poligon([0.44, 1.06], [0.68, 1.26], [1.08, 0], [0.68, 0]),
    ],
  },
  U: { w: 1, bentuk: [pena([[0.18, TINGGI], ...lengkung(0.5, 0.5, 0.32, 0.32, 180, 360), [0.82, TINGGI]])] },
  R: {
    w: 1.02,
    bentuk: [
      tiang(0),
      pena([[0.2, 1.52], ...lengkung(0.5, 1.18, 0.32, 0.34, 90, -90), [0.2, 0.84]]),
      poligon([0.36, 0.8], [0.72, 0.8], [1.02, 0], [0.63, 0]),
    ],
  },
};

const JARAK = 0.15;
const RUANG = 0.5;
const lebar = [..."MISI KURIR"].reduce((n, h) => n + (h === " " ? RUANG : HURUF[h].w + JARAK), -JARAK);

export function strukturHuruf(b: Acuan) {
  b.kotak("konkrit", [10.6, 0.045, 3.4], [0, 0, 0.6], "#b3aa9a");
  b.kotak("konkrit", [10.2, TAPAK - 0.04, 1.5], [0, 0.04, 0], "#8f887c");
  b.kotak("jubin", [10.26, 0.12, 1.56], [0, TAPAK - 0.12, 0], "#2b2a28");
}

export function seniHuruf(b: AcuanRingan) {
  let x = -lebar / 2 - 0.25;
  for (const h of "MISI KURIR") {
    if (h === " ") {
      x += RUANG;
      continue;
    }
    for (const t of HURUF[h].bentuk) {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(t), { depth: DALAM, bevelEnabled: false });
      g.translate(x, TAPAK, -DALAM / 2);
      const rata = g.toNonIndexed();
      const { normal } = rata.attributes;
      // Muka kuning, sisi gelap: huruf masih jelas dari serong.
      const muka: number[] = [];
      const tepi: number[] = [];
      for (let i = 0; i < normal.count; i++) (Math.abs(normal.getZ(i)) > 0.5 ? muka : tepi).push(i);
      for (const [senarai, warna, nyala] of [
        [muka, "#ffb80f", 0.22],
        [tepi, "#2a2825", 0],
      ] as const) {
        const bahagian = new THREE.BufferGeometry();
        for (const nama of ["position", "normal"] as const) {
          const asal = rata.attributes[nama];
          bahagian.setAttribute(
            nama,
            new THREE.BufferAttribute(
              Float32Array.from(senarai.flatMap((i) => [asal.getX(i), asal.getY(i), asal.getZ(i)])),
              3,
            ),
          );
        }
        b.cat(bahagian, warna, { nyala });
      }
      rata.dispose();
    }
    x += HURUF[h].w + JARAK;
  }
  // Timbunan parsel di hujung tapak.
  for (const [w, h, d, px, y, pz, putar] of [
    [0.56, 0.44, 0.5, 4.75, 0, 0.2, 0.12],
    [0.4, 0.3, 0.38, 4.72, 0.44, 0.18, -0.25],
    [0.34, 0.26, 0.3, 4.62, 0, 0.6, 0.5],
  ] as const) {
    b.kotak("kayu", [w, h, d], [px, TAPAK + y, pz], "#b98a55", { putarY: putar });
    b.kotak("kayu", [w * 0.2, h + 0.008, d + 0.008], [px, TAPAK + y - 0.004, pz], "#d8bd8c", { putarY: putar });
  }
}
