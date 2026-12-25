import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, TubeGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Tinggi beg di bawah genggaman (m). */
export const TINGGI_BEG = 0.4;

const MERAH = new Color("#c8352c");
const PUTIH = new Color("#f1ece2");
/** Aras badan beg: ketinggian, separuh panjang (z) dan separuh tebal (x). */
const ARAS: readonly (readonly [number, number, number])[] = [
  [-TINGGI_BEG, 0.085, 0.045],
  [-0.392, 0.118, 0.066],
  [-0.36, 0.13, 0.076],
  [-0.29, 0.132, 0.077],
  [-0.23, 0.124, 0.069],
  [-0.18, 0.098, 0.047],
  [-0.145, 0.062, 0.024],
  [-0.12, 0.05, 0.014],
];
const SEGMEN = 48;

function badan(): BufferGeometry {
  const titik: number[] = [];
  const warna: number[] = [];
  const muka: number[] = [];
  const letak = (x: number, y: number, z: number, c: Color) => {
    titik.push(x, y, z);
    warna.push(c.r, c.g, c.b);
  };
  for (const [a, [y, pz, px]] of ARAS.entries())
    for (let i = 0; i < SEGMEN; i++) {
      const u = (i / SEGMEN) * Math.PI * 2;
      const [c, s] = [Math.cos(u), Math.sin(u)];
      // Segi empat berbucu bulat, dengan kedutan yang makin rapat ke leher beg.
      const bulat = (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** -0.25;
      const kedut = 1 + (0.012 + 0.014 * a) * Math.sin(u * 9 + a * 0.5);
      letak(s * bulat * px * kedut, y, c * bulat * pz * kedut, i % 8 < 4 ? MERAH : PUTIH);
    }
  for (let a = 0; a < ARAS.length - 1; a++)
    for (let i = 0; i < SEGMEN; i++) {
      const j = (i + 1) % SEGMEN;
      const [p, q, r, s] = [a * SEGMEN + i, a * SEGMEN + j, (a + 1) * SEGMEN + i, (a + 1) * SEGMEN + j];
      muka.push(p, q, r, q, s, r);
    }
  const akhir = (ARAS.length - 1) * SEGMEN;
  const pusat = titik.length / 3;
  letak(0, ARAS[0][0], 0, PUTIH);
  letak(0, ARAS[ARAS.length - 1][0], 0, PUTIH);
  for (let i = 0; i < SEGMEN; i++) {
    const j = (i + 1) % SEGMEN;
    muka.push(pusat, j, i, pusat + 1, akhir + i, akhir + j);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(titik, 3));
  g.setAttribute("color", new Float32BufferAttribute(warna, 3));
  g.setIndex(muka);
  g.computeVertexNormals();
  return g;
}

/** Tali pemegang dari leher beg ke genggaman dan turun semula. */
function tali(x: number): BufferGeometry {
  const laluan = new CatmullRomCurve3([
    new Vector3(x * 0.8, -0.125, -0.04),
    new Vector3(x, -0.06, -0.037),
    new Vector3(x * 0.6, -0.006, -0.026),
    new Vector3(x * 0.6, 0.002, 0),
    new Vector3(x * 0.6, -0.006, 0.026),
    new Vector3(x, -0.06, 0.037),
    new Vector3(x * 0.8, -0.125, 0.04),
  ]);
  const g = new TubeGeometry(laluan, 24, 0.0055, 6);
  g.deleteAttribute("uv");
  const n = g.getAttribute("position").count;
  const warna = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) MERAH.toArray(warna, i * 3);
  return g.setAttribute("color", new Float32BufferAttribute(warna, 3));
}

/** Beg plastik berjalur berisi bungkusan makanan; asalan pada genggaman, sisi panjangnya sepanjang z. */
export function begMakananGeometry(): BufferGeometry {
  const bahagian = [badan(), tali(0.012), tali(-0.012)];
  const g = mergeGeometries(bahagian);
  for (const b of bahagian) b.dispose();
  return g;
}
