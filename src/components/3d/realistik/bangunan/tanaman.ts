import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rawak } from "../bahan";
import type { Pembina } from "./pembina";

/** Sayur dan bunga kebun dalam ukuran sebenar (meter). Setiap jenis dibina sekali dalam tiga rupa, kemudian disalin. */
type Bahagian = { g: THREE.BufferGeometry; warna: string };
type Helai = {
  panjang: number;
  lebar: number;
  /** Sudut pangkal dari mendatar, dan berapa banyak hujungnya terkulai (radian). */
  naik: number;
  kulai: number;
  /** Lekuk merentas daun, dan alun pada tepinya. */
  lekuk?: number;
  alun?: number;
  /** Bentuk: 0 daun tirus, 1 sudu yang luas dekat hujung. */
  sudu?: number;
};

const v = new THREE.Vector3();

/** Sehelai daun melengkung ke arah +z dari asalan. `segi` ialah bahagian memanjang. */
function helai(
  { panjang, lebar, naik, kulai, lekuk = 0.25, alun = 0, sudu = 0 }: Helai,
  segi: number,
  melintang: number,
  fasa: number,
) {
  const p: number[] = [];
  const indeks: number[] = [];
  let [y, z] = [0, 0];
  for (let j = 0; j <= segi; j++) {
    const t = j / segi;
    const sudut = naik - kulai * t * t;
    if (j) {
      y += (Math.sin(sudut) * panjang) / segi;
      z += (Math.cos(sudut) * panjang) / segi;
    }
    const w = (lebar / 2) * Math.sin(Math.PI * (0.06 + 0.88 * t ** (1 + sudu * 0.9))) ** 0.8;
    for (let i = 0; i <= melintang; i++) {
      const u = (i / melintang) * 2 - 1;
      // Tepi naik daripada tulang tengah, berserenjang dengan daun.
      const tinggi = w * (lekuk * u * u + alun * Math.abs(u) * Math.sin(t * 13 + fasa + u * 2));
      p.push(u * w, y + Math.cos(sudut) * tinggi, z - Math.sin(sudut) * tinggi);
    }
  }
  const n = melintang + 1;
  for (let j = 0; j < segi; j++)
    for (let i = 0; i < melintang; i++) {
      const a = j * n + i;
      indeks.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(indeks);
  g.computeVertexNormals();
  return g;
}

/** Kelopak hanya dilihat dari atas: normalnya condong ke langit supaya warnanya terang dan sekata. */
function keLangit(g: THREE.BufferGeometry) {
  const normal = g.attributes.normal;
  for (let j = 0; j < normal.count; j++) {
    v.fromBufferAttribute(normal, j);
    v.y += 1;
    normal.setXYZ(j, ...v.normalize().toArray());
  }
  return g;
}

/** Dua muka daun, dengan cahaya yang menembusinya: normal kedua-dua muka condong ke langit. */
function duaMuka(senarai: THREE.BufferGeometry[]) {
  const depan = mergeGeometries(senarai);
  const belakang = depan.clone();
  const idx = belakang.index as THREE.BufferAttribute;
  for (let j = 0; j < idx.count; j += 3) {
    const t = idx.getX(j);
    idx.setX(j, idx.getX(j + 1));
    idx.setX(j + 1, t);
  }
  const g = mergeGeometries([depan, belakang]);
  const normal = g.attributes.normal;
  const separuh = normal.count / 2;
  for (let j = 0; j < normal.count; j++) {
    v.fromBufferAttribute(normal, j).multiplyScalar(j < separuh ? 1 : -1);
    v.y += 0.6;
    normal.setXYZ(j, ...v.normalize().toArray());
  }
  return g;
}

const EMAS = 2.39996;
const rosak = (r: () => number, n: number) => (r() - 0.5) * n;

/** Sawi: tangkai putih menegak, daun berbentuk sudu. */
function sawi(r: () => number, halus: boolean): Bahagian[] {
  const daun: THREE.BufferGeometry[] = [];
  const tangkai: THREE.BufferGeometry[] = [];
  for (let i = 0; i < (halus ? 9 : 7); i++) {
    const [t, putar] = [i / 9, i * EMAS + rosak(r, 0.3)];
    const naik = 1.32 - t * 0.62;
    const tinggi = 0.1 + t * 0.03;
    const p = helai(
      { panjang: 0.13 + t * 0.05, lebar: 0.105, naik, kulai: 1.1, alun: 0.16, sudu: 0.4 },
      halus ? 3 : 2,
      halus ? 2 : 1,
      i,
    );
    p.translate(0, Math.sin(naik) * tinggi, Math.cos(naik) * tinggi + 0.012);
    daun.push(p.rotateY(putar));
    tangkai.push(
      helai({ panjang: tinggi * 1.12, lebar: 0.036, naik, kulai: 0, lekuk: 0.5 }, halus ? 2 : 1, 1, i)
        .translate(0, 0, 0.012)
        .rotateY(putar),
    );
  }
  return [
    { g: duaMuka(daun), warna: "#3f6f2c" },
    { g: duaMuka(tangkai), warna: "#c4d0a4" },
  ];
}

/** Kubis: kepala padat, daun luar terbuka mengelilinginya. */
function kubis(r: () => number, halus: boolean): Bahagian[] {
  const kepala = new THREE.SphereGeometry(0.085, halus ? 12 : 8, halus ? 7 : 5)
    .scale(1, 0.86, 1)
    .translate(0, 0.095, 0);
  const dalam: THREE.BufferGeometry[] = [];
  const luar: THREE.BufferGeometry[] = [];
  for (let i = 0; i < (halus ? 10 : 8); i++) {
    const daun = i < 4;
    const g = helai(
      daun
        ? { panjang: 0.19, lebar: 0.19, naik: 1.0, kulai: -1.1, lekuk: 0.5, alun: 0.06, sudu: 0.3 }
        : {
            panjang: 0.23 + r() * 0.05,
            lebar: 0.22,
            naik: 0.75 - i * 0.03,
            kulai: 0.75,
            lekuk: 0.3,
            alun: 0.2,
            sudu: 0.5,
          },
      halus ? 4 : 2,
      halus ? 4 : 1,
      i * 2.1,
    );
    (daun ? dalam : luar).push(g.translate(0, 0.02, daun ? 0.035 : 0.02).rotateY(i * EMAS + rosak(r, 0.3)));
  }
  return [
    { g: kepala, warna: "#93ad68" },
    { g: duaMuka(dalam), warna: "#7f9f58" },
    { g: duaMuka(luar), warna: "#55794a" },
  ];
}

/** Rimbunan daun kecil di sekeliling batang; dipakai oleh cili, bunga dan kacang. */
function rimbun(
  r: () => number,
  n: number,
  tinggi: number,
  jejari: number,
  daun: number,
  lebar: number,
  mula = 0.25,
  melintang = n > 15 ? 2 : 1,
) {
  return Array.from({ length: n }, (_, i) => {
    const t = mula + (1 - mula) * ((i + 0.5) / n);
    const jarak = jejari * Math.sin(Math.PI * (0.18 + t * 0.7)) * (0.35 + r() * 0.65);
    return helai({ panjang: daun * (0.8 + r() * 0.4), lebar, naik: 0.5 + rosak(r, 0.6), kulai: 1.1 }, 2, melintang, i)
      .translate(0, tinggi * t, jarak)
      .rotateY(i * EMAS + r());
  });
}

const batang = (tinggi: number, jejari: number, condong: number, putar: number) =>
  new THREE.CylinderGeometry(jejari * 0.6, jejari, tinggi, 5, 1, true)
    .translate(0, tinggi / 2, 0)
    .rotateX(condong)
    .rotateY(putar);

/** Pokok cili: rimbun, buah merah dan hijau tergantung. */
function cili(r: () => number, halus: boolean): Bahagian[] {
  const buah = (n: number, geser: number) =>
    mergeGeometries(
      Array.from({ length: n }, (_, i) =>
        new THREE.ConeGeometry(0.0085, 0.075, 6)
          .rotateX(Math.PI - 0.25)
          .translate(0, 0.17 + r() * 0.13, 0.1 + r() * 0.05)
          .rotateY(i * EMAS + geser),
      ),
    );
  return [
    {
      g: duaMuka(rimbun(r, halus ? 24 : 12, 0.42, 0.17, halus ? 0.095 : 0.13, halus ? 0.046 : 0.075)),
      warna: "#3d6b2b",
    },
    { g: mergeGeometries([0, 2.1, 4.2].map((a) => batang(0.3, 0.007, 0.28, a))), warna: "#6b7a44" },
    { g: buah(halus ? 7 : 3, 0), warna: "#b3201a" },
    { g: buah(halus ? 4 : 1, 1.2), warna: "#5d8a2e" },
  ];
}

/** Kacang panjang pada junjung: daun tiga serangkai dan buah yang panjang tergantung. */
function kacang(r: () => number, halus: boolean): Bahagian[] {
  const daun = rimbun(r, halus ? 20 : 9, 1.5, 0.16, halus ? 0.12 : 0.19, halus ? 0.085 : 0.15, 0.08);
  const buah = Array.from({ length: halus ? 6 : 2 }, (_, i) =>
    new THREE.CylinderGeometry(0.004, 0.0055, 0.34, 4, 2, true)
      .translate(rosak(r, 0.02), 0.75 + r() * 0.6, 0.1 + r() * 0.06)
      .rotateY(i * EMAS + r()),
  );
  return [
    { g: duaMuka(daun), warna: "#45752f" },
    { g: mergeGeometries([batang(1.55, 0.006, 0.02, 0)]), warna: "#6f8148" },
    { g: mergeGeometries(buah), warna: "#8fae52" },
  ];
}

const KELOPAK = ["#c93a5c", "#e2a21f", "#e6dfe9", "#c9502a"];

/** Bunga: rimbunan daun dan kuntum berkelopak dua lapis. */
function bunga(r: () => number, halus: boolean, warna: string): Bahagian[] {
  const kelopak: THREE.BufferGeometry[] = [];
  const tengah: THREE.BufferGeometry[] = [];
  const tangkai: THREE.BufferGeometry[] = [];
  for (let k = 0; k < (halus ? 6 : 3); k++) {
    const [a, d, h] = [k * EMAS + r(), 0.02 + r() * 0.09, 0.22 + r() * 0.08];
    const letak = (g: THREE.BufferGeometry) =>
      g
        .rotateX(0.2 + r() * 0.25)
        .translate(0, h, d)
        .rotateY(a);
    if (!halus) {
      // Dari jauh kuntum hanya beberapa piksel: satu cakera sudah cukup dan tangkainya tidak kelihatan.
      kelopak.push(letak(new THREE.CircleGeometry(0.036, 5).rotateX(-Math.PI / 2).deleteAttribute("uv")));
      continue;
    }
    const kuntum = Array.from({ length: 6 }, (_, i) =>
      helai({ panjang: 0.038, lebar: 0.036, naik: 0.32, kulai: 0.6, sudu: 0.7 }, 2, 1, i).rotateY((i * Math.PI) / 3),
    );
    kelopak.push(letak(mergeGeometries(kuntum)));
    tengah.push(letak(new THREE.ConeGeometry(0.011, 0.012, 5, 1, true).translate(0, 0.008, 0)));
    tangkai.push(batang(h, 0.003, Math.atan2(d, h), a));
  }
  const daun = halus ? rimbun(r, 24, 0.2, 0.075, 0.115, 0.058, 0.08, 1) : rimbun(r, 5, 0.2, 0.09, 0.16, 0.1, 0.12);
  return [
    { g: duaMuka(daun), warna: "#41702f" },
    { g: halus ? keLangit(mergeGeometries(kelopak)) : duaMuka(kelopak), warna },
    ...(halus
      ? [
          { g: mergeGeometries(tangkai), warna: "#5d7f3d" },
          { g: mergeGeometries(tengah), warna: "#d8a322" },
        ]
      : []),
  ];
}

const JENIS = {
  sawi,
  kubis,
  cili,
  kacang,
  bunga0: (r, h) => bunga(r, h, KELOPAK[0]),
  bunga1: (r, h) => bunga(r, h, KELOPAK[1]),
  bunga2: (r, h) => bunga(r, h, KELOPAK[2]),
  bunga3: (r, h) => bunga(r, h, KELOPAK[3]),
} satisfies Record<string, (r: () => number, halus: boolean) => Bahagian[]>;
export type Tanaman = keyof typeof JENIS;

const acuan = new Map<string, Bahagian[]>();
const RUPA = 3;
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const TEGAK = new THREE.Vector3(0, 1, 0);
const rona = new THREE.Color();

/** Tanam sepokok pada (x, y, z). Putaran, saiz dan rona berbeza supaya barisan tidak kelihatan disalin. */
export function tanam(
  b: Pembina,
  jenis: Tanaman,
  [x, y, z]: readonly [number, number, number],
  r: () => number,
  saiz = 1,
) {
  const rupa = Math.floor(r() * RUPA);
  const kunci = `${jenis}${rupa}${b.dekat}`;
  let bahagian = acuan.get(kunci);
  if (!bahagian) {
    bahagian = JENIS[jenis](rawak(rupa * 97 + 5), b.dekat);
    acuan.set(kunci, bahagian);
  }
  const s = saiz * (0.82 + r() * 0.36);
  m.compose(v.set(x, y, z), q.setFromAxisAngle(TEGAK, r() * Math.PI * 2), new THREE.Vector3(s, s, s));
  const [h, l] = [rosak(r, 0.025), rosak(r, 0.05)];
  for (const { g, warna } of bahagian) b.salin("cat", g, m, `#${rona.set(warna).offsetHSL(h, 0, l).getHexString()}`);
}

/** Batas tanah yang digembur: melengkung di atas, berketul dan tidak sama tinggi. */
export function batas(b: Pembina, w: number, d: number, tinggi: number, z: number, r: () => number, warna = "#66493a") {
  const [sx, sz] = b.dekat ? [Math.round(w * 7), 8] : [Math.round(w * 1.5), 4];
  const g = new THREE.PlaneGeometry(w, d, sx, sz).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getZ(i) / d) * 2;
    const hujung = Math.min(1, (w / 2 - Math.abs(p.getX(i))) / 0.16);
    const bonggol = (1 - u ** 4) * Math.sqrt(Math.max(0, hujung));
    p.setXYZ(
      i,
      p.getX(i) + (hujung < 1 ? 0 : rosak(r, 0.05)),
      bonggol * tinggi * (0.86 + r() * 0.24),
      p.getZ(i) + (Math.abs(u) > 0.99 ? rosak(r, 0.05) : rosak(r, 0.03)),
    );
  }
  g.computeVertexNormals();
  b.tambah("kemas", g.translate(0, 0, z), warna);
}
