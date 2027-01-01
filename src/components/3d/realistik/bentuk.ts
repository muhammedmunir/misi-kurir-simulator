/** Pembina bentuk licin untuk kenderaan yang dilukis dengan kod: badan sapuan, helaian melengkung dan paip. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TELEFON } from "../rupa";

/** Bilangan ruas lengkung: kira-kira separuh pada telefon, tetapi tidak pernah di bawah `sedikit`. */
export const ruas = (n: number, sedikit = 6) => (TELEFON ? Math.max(Math.min(n, sedikit), Math.round(n * 0.55)) : n);

type Keratan = [y: number, z: number, separuhLebar: number, separuhTinggi: number];

/** Badan licin melalui keratan elips super yang berserenjang dengan laluannya. */
export function sapu(keratan: Keratan[], kuasa = 2.5, langkahPenuh = 40, sisiPenuh = 28) {
  const [langkah, sisi] = [ruas(langkahPenuh, 12), ruas(sisiPenuh, 14)];
  const titik = keratan.map(([y, z]) => new THREE.Vector3(0, y, z));
  const laluan = new THREE.CatmullRomCurve3(titik, false, "centripetal");
  const ukuran = new THREE.CatmullRomCurve3(
    keratan.map(([, , w, h]) => new THREE.Vector3(w, h, 0)),
    false,
    "centripetal",
  );
  const p: number[] = [];
  const indeks: number[] = [];
  for (let i = 0; i <= langkah; i++) {
    const t = i / langkah;
    const c = laluan.getPoint(t);
    const arah = laluan.getTangent(t);
    const u = ukuran.getPoint(t);
    for (let j = 0; j < sisi; j++) {
      const a = (j / sisi) * Math.PI * 2;
      const [cs, sn] = [Math.cos(a), Math.sin(a)];
      const x = Math.sign(cs) * Math.abs(cs) ** (2 / kuasa) * Math.max(0.002, u.x);
      const n = Math.sign(sn) * Math.abs(sn) ** (2 / kuasa) * Math.max(0.002, u.y);
      // Normal laluan dalam satah yz
      p.push(x, c.y - arah.z * n, c.z + arah.y * n);
    }
  }
  for (let i = 0; i < langkah; i++)
    for (let j = 0; j < sisi; j++) {
      const [a, b] = [i * sisi + j, i * sisi + ((j + 1) % sisi)];
      indeks.push(a, a + sisi, b, b, a + sisi, b + sisi);
    }
  for (const [hujung, balik] of [
    [0, false],
    [langkah, true],
  ] as const) {
    const pusat = p.length / 3;
    const c = laluan.getPoint(hujung / langkah);
    p.push(c.x, c.y, c.z);
    for (let j = 0; j < sisi; j++) {
      const [a, b] = [hujung * sisi + j, hujung * sisi + ((j + 1) % sisi)];
      indeks.push(pusat, balik ? b : a, balik ? a : b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(indeks);
  g.computeVertexNormals();
  return g;
}

type KeratanLintang = [x: number, y: number, z: number, separuhTinggi: number, separuhDalam: number];

/** Badan setangkup yang direntang dari kiri ke kanan; keratan diberi dari tengah (x = 0) ke hujung kiri. */
export function rentang(keratan: KeratanLintang[], kuasa = 2.4, langkahPenuh = 22, sisiPenuh = 28) {
  const [n, sisi] = [ruas(langkahPenuh, 12), ruas(sisiPenuh, 16)];
  const pusat = new THREE.CatmullRomCurve3(
    keratan.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    "centripetal",
  );
  const ukuran = new THREE.CatmullRomCurve3(
    keratan.map(([x, , , h, d]) => new THREE.Vector3(x, h, d)),
    false,
    "centripetal",
  );
  const p: number[] = [];
  const indeks: number[] = [];
  for (let i = -n; i <= n; i++) {
    const t = Math.abs(i) / n;
    const c = pusat.getPoint(t);
    const u = ukuran.getPoint(t);
    for (let j = 0; j < sisi; j++) {
      const a = (j / sisi) * Math.PI * 2;
      const [cs, sn] = [Math.cos(a), Math.sin(a)];
      p.push(
        Math.sign(i) * c.x,
        c.y + Math.sign(sn) * Math.abs(sn) ** (2 / kuasa) * u.y,
        c.z + Math.sign(cs) * Math.abs(cs) ** (2 / kuasa) * u.z,
      );
    }
  }
  for (let i = 0; i < n * 2; i++)
    for (let j = 0; j < sisi; j++) {
      const [a, b] = [i * sisi + j, i * sisi + ((j + 1) % sisi)];
      indeks.push(a, a + sisi, b, b, a + sisi, b + sisi);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(indeks);
  g.computeVertexNormals();
  return g;
}

/** Helaian melengkung dengan ketebalan; `f(u,v)` memberi titik pada permukaan luar. */
export function helaian(f: (u: number, v: number) => THREE.Vector3, tebal: number, nu = 22, nv = 14) {
  const luar: THREE.Vector3[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) luar.push(f(i / nu, j / nv));
  const asas = new THREE.BufferGeometry().setFromPoints(luar);
  const indeks: number[] = [];
  const o = (i: number, j: number) => i * (nv + 1) + j;
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++)
      indeks.push(o(i, j), o(i + 1, j), o(i, j + 1), o(i, j + 1), o(i + 1, j), o(i + 1, j + 1));
  asas.setIndex(indeks);
  asas.computeVertexNormals();
  const n = asas.attributes.normal;
  const semua = [
    ...luar,
    ...luar.map((v, i) => v.clone().addScaledVector(new THREE.Vector3().fromBufferAttribute(n, i), -tebal)),
  ];
  const k = luar.length;
  const penuh = [...indeks];
  for (let i = 0; i < indeks.length; i += 3) penuh.push(indeks[i] + k, indeks[i + 2] + k, indeks[i + 1] + k);
  const tepi: number[] = [];
  for (let i = 0; i <= nu; i++) tepi.push(o(i, 0));
  for (let j = 1; j <= nv; j++) tepi.push(o(nu, j));
  for (let i = nu - 1; i >= 0; i--) tepi.push(o(i, nv));
  for (let j = nv - 1; j > 0; j--) tepi.push(o(0, j));
  tepi.forEach((a, i) => {
    const b = tepi[(i + 1) % tepi.length];
    penuh.push(a, a + k, b, b, a + k, b + k);
  });
  const g = new THREE.BufferGeometry().setFromPoints(semua);
  g.setIndex(penuh);
  return g;
}

/** Garis tepi panel dalam ruang; titik pertama di hadapan. */
export const garis = (titik: [x: number, y: number, z: number][]) =>
  new THREE.CatmullRomCurve3(
    titik.map((t) => new THREE.Vector3(...t)),
    false,
    "centripetal",
  );

/**
 * Titik pada panel di antara dua garis tepi. Panel berasingan yang berkongsi satu garis bertemu pada lipatan yang tajam.
 * `kembung` menolak tengah panel ke luar (m).
 */
export const antara =
  (a: THREE.Curve<THREE.Vector3>, b: THREE.Curve<THREE.Vector3>, kembung = 0) =>
  (u: number, v: number) => {
    const p = a.getPoint(u).lerp(b.getPoint(u), v);
    p.x += kembung * Math.sin(Math.PI * v);
    return p;
  };

/**
 * Panel plastik: permukaan `f` ialah muka luarnya, dan ketebalan menuju ke dalam. Muka luar, muka dalam dan bibirnya
 * tidak berkongsi arah cahaya, jadi lipatan di antara dua panel kekal tajam tanpa garis gelap.
 * `balik` bagi panel yang garisnya disusun ke arah bertentangan (du × dv menghala ke dalam).
 */
export function panel(f: (u: number, v: number) => THREE.Vector3, balik = false, nu = 30, nv = 8, tebal = 0.004) {
  const g = helaian(balik ? (u, v) => f(1 - u, v) : f, tebal, nu, nv);
  const i = Array.from(g.index?.array ?? []);
  const n = nu * nv * 6;
  const bahagian = [i.slice(0, n), i.slice(n, n * 2), i.slice(n * 2)].map((x) => {
    const h = new THREE.BufferGeometry();
    h.setAttribute("position", g.attributes.position);
    h.setIndex(x);
    h.computeVertexNormals();
    return h;
  });
  return satu(bahagian);
}

/** Lebar badan pada (y, z) apabila dilihat dari sisi: untuk menampal nombor dan jalur merentas beberapa panel. */
export function sisiPanel(panel: ((u: number, v: number) => THREE.Vector3)[]) {
  const titik = panel.flatMap((f) =>
    Array.from({ length: 61 * 17 }, (_, i) => f(Math.floor(i / 17) / 60, (i % 17) / 16)),
  );
  return (y: number, z: number) => {
    let [x, jumlah] = [0, 0];
    for (const p of titik) {
      const berat = 1 / ((p.y - y) ** 2 + (p.z - z) ** 2 + 1e-7) ** 2;
      x += p.x * berat;
      jumlah += berat;
    }
    return x / jumlah;
  };
}

export const cermin = (g: THREE.BufferGeometry) => {
  const h = g.clone().scale(-1, 1, 1);
  const i = h.index;
  if (i)
    for (let t = 0; t < i.count; t += 3) {
      const a = i.getX(t + 1);
      i.setX(t + 1, i.getX(t + 2));
      i.setX(t + 2, a);
    }
  h.computeVertexNormals();
  return h;
};
export const licin = (g: THREE.BufferGeometry) => {
  g.computeVertexNormals();
  return g;
};
export const satu = (g: THREE.BufferGeometry[]) => {
  const h = mergeGeometries(
    g.map((x) => {
      if (!x.attributes.normal) x.computeVertexNormals();
      const y = x.index ? x.toNonIndexed() : x;
      for (const n of Object.keys(y.attributes)) if (n !== "position" && n !== "normal") y.deleteAttribute(n);
      return y;
    }),
  );
  for (const x of g) x.dispose();
  return h;
};

export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Paip bulat yang melalui semua titik. */
export const paip = (titik: THREE.Vector3[], r: number, langkah = 28, sisi = 12) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(titik, false, "centripetal"), ruas(langkah, 4), r, ruas(sisi));

/** Sepasang paip kiri dan kanan; titik diberi bagi sebelah kiri. */
export const paipDua = (titik: THREE.Vector3[], r: number, langkah = 28, sisi = 12) =>
  [1, -1].map((s) =>
    paip(
      titik.map((t) => v3(t.x * s, t.y, t.z)),
      r,
      langkah,
      sisi,
    ),
  );

/** Bujur telur untuk kanta, isyarat dan loceng. */
export const telur = (rx: number, ry: number, rz: number, x: number, y: number, z: number) =>
  new THREE.SphereGeometry(1, ruas(24, 12), ruas(16, 8)).scale(rx, ry, rz).translate(x, y, z);

/** Sepatbor: jalur melengkung di atas tayar. Sudut (darjah) dikira dari hadapan ke atas. */
export function sepatbor(
  pusat: { y: number; z: number },
  jejari: number,
  separuh: number,
  dari: number,
  ke: number,
  lengkung = 0.4,
) {
  return helaian(
    (u, v) => {
      const a = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(ke, dari, u));
      // Kedua-dua hujung menirus supaya tidak kelihatan seperti dipotong.
      const hujung = Math.min(1, Math.sin(Math.PI * u) * 5 + 0.45);
      const s = v * 2 - 1;
      const r = jejari - lengkung * separuh * s * s;
      return v3(s * separuh * hujung, pusat.y + r * Math.sin(a), pusat.z + r * Math.cos(a));
    },
    0.003,
    ruas(40, 20),
    ruas(10),
  );
}

/** Badan kenderaan dua roda yang dilukis dengan kod. */
export interface BadanDua {
  /** Kekal pada rangka. */
  tetap: THREE.Group;
  /** Membelok bersama hendal. */
  hendal: THREE.Group;
  /** Kanta yang menyala: lampu depan, dan lampu belakang yang turut menjadi lampu brek. */
  depan: THREE.MeshStandardMaterial;
  ekor: THREE.MeshStandardMaterial;
  bahan: THREE.Material[];
  /** Diasingkan untuk kenderaan pemain sahaja, supaya boleh diangkat. */
  pelana?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
}

/**
 * Samakan arah cahaya titik yang bertindih, supaya permukaan yang bergelung tidak menunjukkan garis jahitan.
 * Titik di sebalik permukaan (arah bertentangan) tidak dicampur: hasil sifar menjadi piksel rosak pada kad grafik.
 */
export function jahit(g: THREE.BufferGeometry) {
  if (!g.attributes.normal) g.computeVertexNormals();
  const { position: p, normal: n } = g.attributes;
  const asal = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(n, i));
  const setempat = new Map<string, number[]>();
  const kunci = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((x) => Math.round(x * 1e5)).join();
  for (let i = 0; i < p.count; i++) {
    const k = kunci(i);
    const senarai = setempat.get(k);
    if (senarai) senarai.push(i);
    else setempat.set(k, [i]);
  }
  const v = new THREE.Vector3();
  for (const senarai of setempat.values())
    for (const i of senarai) {
      v.set(0, 0, 0);
      for (const j of senarai) if (asal[i].dot(asal[j]) > 0) v.add(asal[j]);
      if (v.lengthSq() > 0) n.setXYZ(i, ...v.normalize().toArray());
    }
  return g;
}
