import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rawak } from "../bahan";
import type { Bukaan, JenisTempat, Pembina, Warna } from "./pembina";

export const PUTIH = "#e9e4d6";
const ALUMINIUM = "#b9bdbb";
const GELAP = "#3b403f";

export type GayaTingkap = "gelongsor" | "nako" | "bidai" | "jalur";

/** Tingkap di dalam bukaan; muka dinding pada z. */
export function tingkap(b: Pembina, { x, y, w, h }: Bukaan, z: number, gaya: GayaTingkap, benih = 1) {
  b.kotak("kaca", [w, h, 0.03], [x, y, z - 0.17], "#ffffff");
  if (gaya !== "jalur") b.kotak("kemas", [w + 0.24, 0.08, 0.26], [x, y - 0.08, z + 0.02], PUTIH);
  if (!b.dekat) return;
  const r = rawak(benih);
  const bingkai = gaya === "bidai" ? PUTIH : gaya === "nako" ? "#8d7355" : ALUMINIUM;
  const lapis = gaya === "gelongsor" || gaya === "jalur" ? "besi" : "kayu";
  for (const s of [-1, 1]) b.kotak(lapis, [0.06, h, 0.1], [x + s * (w / 2 - 0.03), y, z - 0.1], bingkai);
  for (const yy of [y, y + h - 0.06]) b.kotak(lapis, [w, 0.06, 0.1], [x, yy, z - 0.1], bingkai);
  if (gaya === "gelongsor" || gaya === "jalur") {
    const n = Math.max(2, Math.round(w / 0.85));
    for (let i = 1; i < n; i++) b.kotak("besi", [0.05, h, 0.07], [x - w / 2 + (w * i) / n, y, z - 0.12], bingkai);
  }
  if (gaya === "nako")
    for (let yy = y + 0.12; yy < y + h - 0.1; yy += 0.13)
      b.kotak("kaca", [w - 0.12, 0.012, 0.13], [x, yy, z - 0.09], "#b9cfcb", { putarX: 0.75 });
  if (gaya === "bidai")
    for (const s of [-1, 1]) {
      const lebar = w / 2;
      const buka = 0.12 + r() * 0.5;
      b.dalam(x + (s * w) / 2, y, z + 0.03, -s * buka, () => {
        const t = (s * lebar) / 2;
        for (const e of [-1, 1]) b.kotak("kayu", [0.06, h, 0.045], [t + e * (lebar / 2 - 0.03), 0, 0], "aksen");
        for (const yy of [0, h * 0.48, h - 0.07]) b.kotak("kayu", [lebar, 0.07, 0.045], [t, yy, 0], "aksen");
        for (let yy = 0.1; yy < h - 0.1; yy += 0.085)
          b.kotak("kayu", [lebar - 0.1, 0.07, 0.012], [t, yy, 0], "aksen", { putarX: -0.6 });
      });
    }
}

/** Jeriji besi mendatar dan menegak di hadapan tingkap atau pintu. */
export function jeriji(b: Pembina, { x, y, w, h }: Bukaan, z: number, cat: Warna = GELAP) {
  if (!b.dekat) return;
  const n = Math.max(3, Math.round(w / 0.16));
  for (let i = 0; i <= n; i++) b.kotak("besi", [0.016, h, 0.016], [x - w / 2 + (w * i) / n, y, z], cat);
  for (const f of [0.02, 0.35, 0.68, 0.98]) b.kotak("besi", [w, 0.022, 0.022], [x, y + h * f, z], cat);
}

export function pintu(b: Pembina, { x, y, w, h }: Bukaan, z: number, cat: Warna = "aksen") {
  b.kotak("kayu", [w - 0.08, h - 0.04, 0.05], [x, y, z - 0.14], cat);
  if (!b.dekat) return;
  for (const s of [-1, 1]) b.kotak("kayu", [0.07, h, 0.14], [x + s * (w / 2 - 0.035), y, z - 0.08], PUTIH);
  b.kotak("kayu", [w, 0.07, 0.14], [x, y + h - 0.07, z - 0.08], PUTIH);
  for (const s of [-1, 1])
    for (const [yy, hh] of [
      [0.15, 0.75],
      [1.05, h - 1.3],
    ])
      b.kotak("kayu", [w * 0.32, hh, 0.02], [x + s * w * 0.21, y + yy, z - 0.105], cat);
  b.kotak("besi", [0.03, 0.16, 0.05], [x + w * 0.4, y + 0.95, z - 0.09], "#c8b273");
}

/**
 * Bilah pintu gulung sebagai satu permukaan beralun menghadap +z. Bilah berbentuk kotak mempunyai muka atas setebal
 * beberapa milimeter yang disinari terus oleh matahari, lalu berkelip sebagai garis putus-putus dari jauh.
 */
export function bilahGulung(lebar: number, tinggi: number, jarak: number, dalam = 0.026): THREE.BufferGeometry {
  const bilah = Math.max(1, Math.round(tinggi / jarak));
  const g = new THREE.PlaneGeometry(lebar, tinggi, 1, bilah * 4).translate(0, tinggi / 2, 0);
  const { position: p, normal: n } = g.attributes;
  const k = (2 * Math.PI * bilah) / tinggi;
  for (let i = 0; i < p.count; i++) {
    const sudut = p.getY(i) * k;
    p.setZ(i, (dalam / 2) * (1 - Math.cos(sudut)));
    const cerun = (dalam / 2) * k * Math.sin(sudut);
    const l = Math.hypot(1, cerun);
    n.setXYZ(i, 0, -cerun / l, 1 / l);
  }
  return g;
}

/** Pintu gulung zink; `buka` ialah pecahan ketinggian yang terbuka. */
export function pintuGulung(b: Pembina, { x, y, w, h }: Bukaan, z: number, buka: number, cat: Warna = "#8b9492") {
  const tinggi = h * (1 - buka);
  if (tinggi > 0.05) {
    b.kotak("besi", [w, tinggi, 0.05], [x, y + h - tinggi, z - 0.12], cat);
    if (b.dekat) b.tambah("besi", bilahGulung(w - 0.06, tinggi, 0.12).translate(x, y + h - tinggi, z - 0.094), cat);
  }
  b.kotak("cat", [w + 0.14, 0.34, 0.34], [x, y + h - 0.02, z - 0.06], "aksen");
}

/** Unit penyaman udara dengan paip dan kesan air. */
export function penyaman(b: Pembina, x: number, y: number, z: number) {
  b.kotak("cat", [0.82, 0.56, 0.3], [x, y, z + 0.2], "#d6d4c9");
  if (!b.dekat) return;
  b.tambah(
    "besi",
    new THREE.CylinderGeometry(0.22, 0.22, 0.02, 20).rotateX(Math.PI / 2).translate(x - 0.12, y + 0.28, z + 0.36),
    "#4a4f4e",
  );
  for (let i = 0; i < 5; i++)
    b.kotak("besi", [0.44, 0.012, 0.012], [x - 0.12, y + 0.1 + i * 0.09, z + 0.375], "#e4e2d8");
  for (const s of [-1, 1]) b.kotak("besi", [0.05, 0.05, 0.36], [x + s * 0.3, y - 0.05, z + 0.17], GELAP);
  b.tiang("cat", 0.024, 1.3, [x + 0.48, y - 1.2, z + 0.05], "#c9c5b6", 6);
}

export function paip(b: Pembina, x: number, z: number, h: number) {
  b.tiang("cat", 0.055, h, [x, 0, z + 0.08], "#8f8c80", 8);
  if (b.dekat) for (let y = 1; y < h; y += 1.7) b.kotak("besi", [0.16, 0.05, 0.1], [x, y, z + 0.05], "#6b6a62");
}

/** Bumbung pelana, rabung selari dengan x. */
export function bumbungPelana(
  b: Pembina,
  w: number,
  [z0, z1]: readonly [number, number],
  y: number,
  naik: number,
  lebih = 0.4,
) {
  const tengah = (z0 + z1) / 2;
  const separuh = (z1 - z0) / 2;
  const sudut = Math.atan2(naik, separuh);
  const panjang = (separuh + lebih) / Math.cos(sudut);
  for (const s of [-1, 1]) {
    b.dalam(0, y + naik, tengah, s > 0 ? 0 : Math.PI, () => {
      const g = new THREE.BoxGeometry(w, 0.1, panjang).translate(0, 0, panjang / 2).rotateX(sudut);
      b.tambah("genting", g, "aksen");
      if (b.dekat) {
        const hujung = [0, -Math.sin(sudut) * panjang, Math.cos(sudut) * panjang] as const;
        b.kotak("kemas", [w, 0.2, 0.05], [0, hujung[1] - 0.17, hujung[2]], PUTIH);
        b.kotak("besi", [w, 0.1, 0.13], [0, hujung[1] - 0.06, hujung[2] + 0.08], "#77766c");
      }
    });
    b.bentuk(
      "plaster",
      [
        [-separuh, 0],
        [separuh, 0],
        [0, naik],
      ].map(([a, q]) => [a, q] as const),
      0,
      0.16,
      "dinding",
    );
    // Segi tiga hujung dilukis pada satah z, kemudian dipusing ke sisi rumah.
    b.pindahAkhir(new THREE.Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(s * (w / 2 - 0.02), y, tengah));
  }
  b.kotak("genting", [w, 0.14, 0.26], [0, y + naik - 0.02, tengah], "aksen");
}

/** Bumbung limas empat cerun. */
export function bumbungLimas(b: Pembina, w: number, d: number, y: number, naik: number, lebih = 0.5) {
  const [a, c] = [w / 2 + lebih, d / 2 + lebih];
  const rabung = Math.max(0, a - c);
  const rabungZ = Math.max(0, c - a);
  const p = (x: number, yy: number, z: number) => [x, yy, z];
  const [A, B, C, D] = [p(-a, y, c), p(a, y, c), p(a, y, -c), p(-a, y, -c)];
  const [K, L] = [p(-rabung, y + naik, rabungZ), p(rabung, y + naik, rabungZ)];
  const [M, N] = [p(rabung, y + naik, -rabungZ), p(-rabung, y + naik, -rabungZ)];
  const muka = [A, B, L, A, L, K, B, C, M, B, M, L, C, D, N, C, N, M, D, A, K, D, K, N];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(muka.flat(), 3));
  g.computeVertexNormals();
  b.tambah("genting", g, "aksen");
  for (const s of [-1, 1]) {
    b.kotak("kemas", [2 * a, 0.2, 0.08], [0, y - 0.18, s * (c - 0.04)], PUTIH);
    b.kotak("kemas", [0.08, 0.2, 2 * c], [s * (a - 0.04), y - 0.18, 0], PUTIH);
  }
  b.kotak("cat", [2 * a, 0.03, 2 * c], [0, y - 0.05, 0], "#d8d2c2");
}

/** Bumbung rata dengan parapet, tangki air dan kipas. */
export function bumbungRata(b: Pembina, w: number, d: number, y: number, parapet: number, benih: number) {
  const r = rawak(benih);
  b.kotak("konkrit", [w - 0.3, 0.12, d - 0.3], [0, y - 0.1, 0], "#8d8b83");
  for (const s of [-1, 1]) {
    b.kotak("plaster", [w, parapet, 0.18], [0, y, s * (d / 2 - 0.09)], "dinding");
    b.kotak("plaster", [0.18, parapet, d], [s * (w / 2 - 0.09), y, 0], "dinding");
    b.kotak("kemas", [w + 0.06, 0.09, 0.28], [0, y + parapet - 0.03, s * (d / 2 - 0.09)], PUTIH);
    b.kotak("kemas", [0.28, 0.09, d + 0.06], [s * (w / 2 - 0.09), y + parapet - 0.03, 0], PUTIH);
  }
  const x = (r() - 0.5) * w * 0.4;
  b.tiang("cat", 0.55, 0.95, [x, y + 0.25, -d * 0.2], "#d9d7cb", b.dekat ? 18 : 8);
  if (b.dekat) {
    b.kotak("besi", [1.3, 0.2, 1.3], [x, y, -d * 0.2], "#5c5f5b");
    b.tiang("cat", 0.5, 0.1, [x, y + 1.18, -d * 0.2], "#b8b6aa", 18);
  }
}

export function pasu(b: Pembina, x: number, z: number, y: number, benih: number, saiz = 1) {
  const r = rawak(benih);
  b.tambah(
    "cat",
    new THREE.CylinderGeometry(0.17 * saiz, 0.12 * saiz, 0.28 * saiz, 10).translate(x, y + 0.14 * saiz, z),
    r() > 0.5 ? "#a2543a" : "#d3cdbd",
  );
  daun(b, [x, y + 0.26 * saiz, z], b.dekat ? 16 : 5, saiz, null, r());
}

const v = new THREE.Vector3();

/** Rumpun daun melengkung dari satu titik; `cat` null memberi tiga rona hijau. */
export function daun(
  b: Pembina,
  [x, y, z]: readonly [number, number, number],
  n: number,
  saiz: number,
  cat: string | null,
  putar: number,
  lebar = 1,
) {
  const sayur = lebar > 1;
  for (let i = 0; i < n; i++) {
    const g = new THREE.PlaneGeometry(0.09 * saiz, 0.5 * saiz, sayur ? 2 : 1, sayur ? 2 : 3);
    const p = g.attributes.position;
    // Daun sayur: hujung bulat dan terkulai, tulang tengah melekuk, tepi beralun, saiz tidak sama.
    const besar = sayur ? 0.78 + ((i * 0.618 + putar) % 1) * 0.38 : 1;
    for (let j = 0; j < p.count; j++) {
      const t = Math.max(0, p.getY(j) / (0.5 * saiz) + 0.5);
      if (sayur) {
        const u = p.getX(j) / (0.045 * saiz);
        const w = Math.sin(Math.PI * (0.1 + t * 0.78)) ** 0.75;
        const tepi = u * u * w * (0.05 + 0.018 * Math.sin(t * 15 + i * 2.1 + u));
        p.setXYZ(
          j,
          p.getX(j) * lebar * w * besar,
          (0.44 * t - 0.17 * t ** 3 + tepi) * saiz * besar,
          (0.34 * t ** 1.35 - tepi * 0.5) * saiz * besar,
        );
      } else
        p.setXYZ(j, p.getX(j) * lebar * Math.sin(Math.PI * (0.18 + t * 0.8)), t * 0.46 * saiz, t * t * 0.27 * saiz);
    }
    const depan = g.rotateY((i / n) * Math.PI * 2 + putar + ((i * 0.618) % 1) * 0.5).translate(x, y, z);
    const belakang = depan.clone();
    const idx = belakang.index;
    if (idx)
      for (let j = 0; j < idx.count; j += 3) {
        const t = idx.getX(j);
        idx.setX(j, idx.getX(j + 1));
        idx.setX(j + 1, t);
      }
    depan.computeVertexNormals();
    belakang.computeVertexNormals();
    let hijau = cat ?? ["#3f6a2c", "#4f7d35", "#335a2b"][i % 3];
    if (sayur) {
      // Cahaya menembusi daun nipis: kedua-dua muka condong ke langit, dan rona berbeza sedikit setiap helai.
      for (const { attributes } of [depan, belakang])
        for (let j = 0; j < attributes.normal.count; j++) {
          v.fromBufferAttribute(attributes.normal, j);
          v.y += 0.75;
          attributes.normal.setXYZ(j, ...v.normalize().toArray());
        }
      hijau = `#${new THREE.Color(hijau).offsetHSL(((i * 0.37) % 1) * 0.03 - 0.015, -0.08, ((i * 0.618) % 1) * 0.07 - 0.035).getHexString()}`;
    }
    b.tambah("cat", depan, hijau);
    b.tambah("cat", belakang, hijau);
  }
}

/** Kerusi plastik kedai kopi: tempat duduk melendut menyambung ke sandaran melengkung, empat kaki mengangkang. */
const kerusiPlastik = (() => {
  // Profil sisi: z, y dan separuh lebar dari bibir hadapan ke puncak sandaran.
  const profil = [
    [0.222, 0.4, 0.17],
    [0.212, 0.432, 0.2],
    [0.15, 0.44, 0.212],
    [0, 0.428, 0.212],
    [-0.13, 0.424, 0.205],
    [-0.19, 0.448, 0.2],
    [-0.215, 0.52, 0.198],
    [-0.235, 0.68, 0.196],
    [-0.258, 0.81, 0.178],
    [-0.268, 0.858, 0.13],
  ];
  const LEBAR = 6;
  const TEBAL = 0.014;
  const p: number[] = [];
  const indeks: number[] = [];
  const gelang = (LEBAR + 1) * 2;
  profil.forEach(([z, y, w], k) => {
    const [z0, y0] = profil[Math.max(0, k - 1)];
    const [z1, y1] = profil[Math.min(profil.length - 1, k + 1)];
    const n = Math.hypot(z1 - z0, y1 - y0);
    const [nz, ny] = [(y1 - y0) / n, -(z1 - z0) / n];
    for (let i = 0; i < gelang; i++) {
      const atas = i <= LEBAR;
      const u = ((atas ? i : gelang - 1 - i) / LEBAR) * 2 - 1;
      // Tepi kiri dan kanan melengkung ke arah penduduk.
      const d = 0.022 * u * u + (atas ? TEBAL : 0);
      p.push(u * w, y + ny * d, z + nz * d);
      if (k < profil.length - 1) {
        const [q, r] = [k * gelang + i, k * gelang + ((i + 1) % gelang)];
        indeks.push(q, r, r + gelang, q, r + gelang, q + gelang);
      }
    }
  });
  const badan = new THREE.BufferGeometry();
  badan.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  badan.setIndex(indeks);
  badan.computeVertexNormals();
  const kaki = [-1, 1].flatMap((i) =>
    [-1, 1].map((j) =>
      new THREE.CylinderGeometry(0.024, 0.017, 0.44, 7)
        .deleteAttribute("uv")
        .rotateX(j * -0.09)
        .rotateZ(i * 0.07)
        .translate(i * 0.185, 0.215, j * 0.175),
    ),
  );
  return mergeGeometries([badan, ...kaki]);
})();

export function kerusi(
  b: Pembina,
  x: number,
  z: number,
  y: number,
  putar: number,
  cat: Warna,
  jenis: JenisTempat = "duduk",
) {
  b.orang(jenis, x, y, z, putar);
  b.dalam(x, y, z, putar, () => {
    if (b.dekat) {
      b.salin("cat", kerusiPlastik, new THREE.Matrix4(), cat);
      return;
    }
    b.kotak("cat", [0.42, 0.04, 0.42], [0, 0.42, 0], cat);
    b.kotak("cat", [0.42, 0.44, 0.04], [0, 0.44, -0.2], cat, { putarX: -0.12 });
  });
}

export function meja(b: Pembina, x: number, z: number, y: number) {
  b.tiang("kemas", 0.4, 0.035, [x, y + 0.72, z], "#e6e2d6", b.dekat ? 24 : 8);
  b.tiang("besi", 0.035, 0.72, [x, y, z], GELAP, 8);
  if (!b.dekat) return;
  b.tiang("besi", 0.24, 0.03, [x, y, z], GELAP, 14);
  for (const [dx, dz, c] of [
    [0.12, 0.1, "#e9e3d2"],
    [-0.16, -0.05, "#c98f4a"],
    [0.02, -0.2, "#9b2e22"],
  ] as const)
    b.tiang("cat", 0.04, 0.1, [x + dx, y + 0.755, z + dz], c, 10);
}

/** Bola kecil berindeks: 42 bucu, bukan 240 seperti `IcosahedronGeometry`. */
const buah = mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute("uv"));

/** Peti buah atau sayur yang condong ke arah pembeli. */
export function petiBuah(b: Pembina, x: number, z: number, y: number, cat: string, benih: number) {
  const r = rawak(benih);
  b.kotak("kayu", [0.62, 0.06, 0.46], [x, y, z], "#9c7446", { putarX: 0.22 });
  if (!b.dekat) {
    b.kotak("cat", [0.54, 0.13, 0.38], [x, y + 0.05, z], cat, { putarX: 0.22 });
    return;
  }
  for (const s of [-1, 1]) {
    b.kotak("kayu", [0.62, 0.16, 0.025], [x, y - s * 0.05, z + s * 0.23], "#a97f4e", { putarX: 0.22 });
    b.kotak("kayu", [0.025, 0.16, 0.46], [x + s * 0.3, y, z], "#a97f4e", { putarX: 0.22 });
  }
  const c = new THREE.Color(cat);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 3; j++) {
      const jejari = 0.064 + r() * 0.012;
      const dz = (j - 1) * 0.13;
      b.salin(
        "cat",
        buah,
        new THREE.Matrix4()
          .makeScale(jejari, jejari, jejari)
          .setPosition(x + (i - 2) * 0.115 + r() * 0.02, y + 0.1 - dz * 0.22 + r() * 0.03, z + dz),
        `#${c
          .clone()
          .multiplyScalar(0.8 + r() * 0.4)
          .getHexString()}`,
      );
    }
}

const KAIN = ["#5a7391", "#d9d3c3", "#96493f", "#b89a5c", "#66806a", "#6d6078", "#30343b"];
const POTONGAN: readonly (readonly (readonly [number, number])[])[] = [
  // Baju: bahu, lengan pendek dan leher.
  [
    [-0.17, 0],
    [0.17, 0],
    [0.165, 0.36],
    [0.25, 0.3],
    [0.29, 0.4],
    [0.16, 0.52],
    [0.06, 0.52],
    [0, 0.48],
    [-0.06, 0.52],
    [-0.16, 0.52],
    [-0.29, 0.4],
    [-0.25, 0.3],
    [-0.165, 0.36],
  ],
  // Seluar panjang.
  [
    [-0.17, -0.3],
    [-0.03, -0.3],
    [0, 0.22],
    [0.03, -0.3],
    [0.17, -0.3],
    [0.16, 0.52],
    [-0.16, 0.52],
  ],
  // Tuala.
  [
    [-0.2, -0.12],
    [0.2, -0.1],
    [0.2, 0.52],
    [-0.2, 0.52],
  ],
  // Kain batik.
  [
    [-0.27, -0.26],
    [0.27, -0.24],
    [0.26, 0.52],
    [-0.26, 0.52],
  ],
];

/** Sehelai pakaian yang disidai; `y` ialah aras tali. */
export function kainSidai(b: Pembina, x: number, y: number, z: number, benih: number) {
  const r = rawak(benih);
  const bentuk = POTONGAN[Math.floor(r() * POTONGAN.length)];
  const saiz = 0.82 + r() * 0.25;
  const cat = KAIN[Math.floor(r() * KAIN.length)];
  b.dalam(x, y, z, (r() - 0.5) * 0.35, () => {
    b.bentuk(
      "cat",
      bentuk.map(([a, q]) => [a * saiz, (q - 0.52) * saiz] as const),
      0.008,
      0.016,
      cat,
    );
    for (const s of [-1, 1]) b.kotak("kayu", [0.018, 0.07, 0.03], [s * 0.12 * saiz, -0.05, 0], "#c39a62");
  });
}

/** Guni beras 10 kg yang dibaringkan, dengan label berwarna. */
export function guniBeras(b: Pembina, x: number, y: number, z: number, benih: number) {
  const r = rawak(benih);
  const g = new THREE.SphereGeometry(1, 14, 8);
  const p = g.attributes.position;
  const petak = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k;
  for (let i = 0; i < p.count; i++)
    p.setXYZ(i, petak(p.getX(i), 0.45) * 0.34, petak(p.getY(i), 0.7) * 0.09, petak(p.getZ(i), 0.45) * 0.22);
  g.computeVertexNormals();
  const putar = (r() - 0.5) * 0.24;
  b.dalam(x + (r() - 0.5) * 0.06, y + 0.09, z, putar, () => {
    b.tambah("cat", g, "#d9d0b8");
    b.kotak("cat", [0.36, 0.1, 0.012], [0, -0.05, 0.222], ["#a8322a", "#2c6a45", "#2d5688"][benih % 3]);
    b.kotak("cat", [0.36, 0.012, 0.3], [0, 0.084, 0], ["#a8322a", "#2c6a45", "#2d5688"][benih % 3]);
  });
}

export function tayar(b: Pembina, x: number, y: number, z: number, baring: boolean) {
  const g = new THREE.TorusGeometry(0.24, 0.085, b.dekat ? 8 : 5, b.dekat ? 20 : 9);
  if (baring) g.rotateX(Math.PI / 2);
  b.tambah("cat", g.translate(x, y + (baring ? 0.085 : 0.32), z), "#1d1e1e");
}

/**
 * Papan alat bengkel: papan bertebuk berbingkai dengan set sepana mengikut saiz, pemutar skru, tukul dan playar yang
 * bergantung pada cangkuk. (x, y) ialah tengah bawah papan; `z` ialah permukaannya.
 */
export function papanAlat(b: Pembina, x: number, y: number, z: number, w: number, h: number) {
  b.kotak("cat", [w, h, 0.03], [x, y, z - 0.015], "#46584f");
  for (const s of [-1, 1]) {
    b.kotak("kayu", [w + 0.08, 0.05, 0.05], [x, s > 0 ? y + h - 0.02 : y - 0.03, z], "#6d5034");
    b.kotak("kayu", [0.05, h, 0.05], [x + s * (w / 2 + 0.015), y, z], "#6d5034");
  }
  const keluli = "#d3d7d8";
  const muka = z + 0.02;
  const cincin = (px: number, py: number, r: number) =>
    b.tambah("besi", new THREE.TorusGeometry(r, r * 0.36, 5, 12).translate(px, py, muka), keluli);
  if (!b.dekat) {
    for (let i = 0; i < 6; i++)
      b.kotak("besi", [0.03, 0.2 + i * 0.05, 0.02], [x + w * (-0.44 + i * 0.07), y + h * 0.42, muka], keluli);
    return;
  }
  // Sepana daripada kecil ke besar: mata cincin di atas, mata terbuka di bawah.
  const atas = y + h * 0.88;
  for (let i = 0; i < 8; i++) {
    const px = x + w * (-0.45 + i * 0.062);
    const panjang = 0.15 + i * 0.032;
    const r = 0.013 + i * 0.0022;
    cincin(px, atas, r);
    b.kotak("besi", [r * 1.1, panjang, 0.008], [px, atas - r - panjang, muka], keluli);
    for (const s of [-1, 1])
      b.kotak("besi", [r * 0.75, r * 2.6, 0.01], [px + s * r * 0.95, atas - r - panjang - r * 1.7, muka], keluli, {
        putarZ: s * -0.25,
      });
  }
  // Pemutar skru: pemegang berwarna, batang nipis.
  for (let i = 0; i < 5; i++) {
    const px = x + w * (0.1 + i * 0.05);
    b.tiang("cat", 0.016, 0.11, [px, atas - 0.1, muka + 0.01], ["#b5281f", "#24508a", "#d8a21f"][i % 3], 7);
    b.tiang("besi", 0.0045, 0.12 + i * 0.015, [px, atas - 0.22 - i * 0.015, muka + 0.01], keluli, 5);
  }
  // Tukul dan playar.
  const kanan = x + w * 0.42;
  b.tiang("kayu", 0.014, 0.3, [kanan, atas - 0.32, muka + 0.01], "#8a6238", 7);
  b.kotak("besi", [0.13, 0.036, 0.036], [kanan, atas - 0.035, muka + 0.01], "#4c5254");
  for (let i = 0; i < 3; i++) {
    const px = x + w * (0.13 + i * 0.1);
    const py = y + h * 0.36;
    for (const s of [-1, 1]) {
      b.kotak("cat", [0.017, 0.14, 0.016], [px + s * 0.02, py - 0.14, muka], i % 2 ? "#24508a" : "#b5281f", {
        putarZ: s * 0.16,
      });
      b.kotak("besi", [0.013, 0.065, 0.014], [px + s * 0.007, py + 0.005, muka], "#5a6062", { putarZ: s * 0.1 });
    }
  }
  // Rantai dan tiub dalam yang digantung.
  for (const [i, r] of [0.11, 0.13, 0.12].entries())
    b.tambah(
      "cat",
      new THREE.TorusGeometry(r, 0.015, 6, 20)
        .scale(0.8, 1.15, 1)
        .translate(x - w * 0.36 + i * 0.27, y + h * 0.22, muka),
      i === 1 ? "#aab0b1" : "#141516",
    );
}
