import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { suntik } from "./bahan";
import data from "./kenderaan-data.json";
import { NAMA_PETAK, PETAK_UV, uv } from "./kereta-petak";
import { licinkanNormal } from "./licin";
import {
  MUKA_ATAS,
  MUKA_KASAR,
  MUKA_NORMAL,
  MUKA_SISI,
  MUKA_TOPENG,
  MUKA_WARNA,
  ratakanTampal,
  seragamMuka,
  tambahMukaLori,
} from "./muka-kenderaan";
import { kemasRoda } from "./roda-kereta";

interface Roda {
  z: number;
  y: number;
  r: number;
  x: number;
  /** Separuh lebar tayar motor. */
  l?: number;
}
interface Titik {
  x: number;
  y: number;
  z: number;
}
/** Ukuran yang ditulis oleh `sudut/alat/susun-kenderaan.mjs`, dalam meter. */
export interface DataKenderaan {
  kotak: number[];
  plat: (null | { y: number; z: number; x?: number })[];
  lantai?: number;
  ekor?: { y: number; z: number };
  cat: number[];
  roda: Roda[];
  lampu: { depan: Titik; belakang: Titik };
  pintu?: { z: number; belakang: number };
  /** Tepi tiang depan: [y, x dan z di cermin depan, x dan z di tingkap pintu]. */
  tiang?: number[][];
  paksi?: { z: number; y: number; za: number; ya: number };
  genggam?: Titik;
  pelana?: { y: number; z: number };
  tapak?: Titik;
  engkol?: { z: number; y: number; lengan: number };
}
export type NamaModel = keyof typeof data;
export const DATA = data as unknown as Record<NamaModel, DataKenderaan>;

/** Id katalog kepada fail model. */
export const MODEL: Record<string, NamaModel> = {
  basikal: "basikal",
  "gen-2-matic": "e-skuter",
  "e-moto-pantas": "e-moto-pantas",
  "e-moto-prestasi": "e-moto-prestasi",
  "kapcai-110": "kapcai-110",
  "motor-150": "kapcai-150",
  "sport-250": "sport-250",
  "hatchback-13": "hatchback",
  "sedan-16": "sedan",
  "van-kargo": "van",
  "lori-kargo": "lori",
};
export const failJalan = (nama: string) => `/aset/jalan/${nama}.glb`;
/** Kenderaan yang badannya dilukis dengan kod; model asalnya tidak dimuat turun. */
export const DILUKIS: ReadonlySet<string> = new Set([
  "basikal",
  "kapcai-110",
  "e-skuter",
  "kapcai-150",
  "sport-250",
  "e-moto-prestasi",
]);
/**
 * Kereta yang dijana oleh `scripts/jana-kereta.ts`. Failnya sudah kemas: warnanya petak rata, jadi pembetulan untuk model
 * berimbas (gerigi, lampu kabur, rim bertampal) tidak dijalankan.
 */
export const KERETA_LUKIS: ReadonlySet<string> = new Set(["sedan", "hatchback", "van", "suv", "teksi"]);
/** Topi keledar sentiasa dimuat, jadi ia mengisi tempat model yang tidak diperlukan. */
export const failBadan = (nama: string) => failJalan(DILUKIS.has(nama) ? "topi" : nama);

/** Model e-moto datang dengan peredam ekzos, sedangkan ia kenderaan elektrik. */
function buangEkzos(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  const asal = Array.from(g.index?.array ?? []);
  const ekzos = (i: number) => p.getX(i) > 0.2 && p.getY(i) < 0.3 && p.getZ(i) > -0.66 && p.getZ(i) < -0.3;
  g.setIndex(asal.filter((_, i) => !ekzos(asal[i - (i % 3)])));
}

interface PetakKereta {
  kaca: boolean;
  pintu: boolean;
  /** Penutup belakang. */
  but: boolean;
}
/** Segi tiga kereta lukisan yang petak warnanya lulus ujian; bucunya dikongsi dengan geometri asal. */
function petik(g: THREE.BufferGeometry, pilih: (p: PetakKereta, x: number) => boolean) {
  const { uv, position } = g.attributes;
  const asal = g.index?.array ?? [];
  const indeks: number[] = [];
  for (let i = 0; i < asal.length; i += 3) {
    // Susunan petak ditetapkan oleh `uv` dalam kereta-lukis.ts: lajur kedua kaca, baris ganjil pintu, baris 4 hingga 7 but.
    const lajur = Math.floor(uv.getX(asal[i]) * 16);
    const baris = Math.floor(uv.getY(asal[i]) * 16);
    const petak = { kaca: lajur === 1 && baris % 4 < 2, pintu: baris % 2 === 1, but: baris >= 4 };
    const x = position.getX(asal[i]) + position.getX(asal[i + 1]) + position.getX(asal[i + 2]);
    if (pilih(petak, x)) indeks.push(asal[i], asal[i + 1], asal[i + 2]);
  }
  const h = new THREE.BufferGeometry();
  for (const [n, a] of Object.entries(g.attributes)) h.setAttribute(n, a);
  h.setIndex(indeks);
  h.boundingBox = g.boundingBox;
  h.boundingSphere = g.boundingSphere;
  return h;
}

/** Badan tanpa penutup belakang, dan penutup itu sendiri; `sebelah` memilih satu daun pintu van (1 kiri, -1 kanan). */
export const tanpaBut = (badan: THREE.BufferGeometry, kaca: boolean) => petik(badan, (p) => p.kaca === kaca && !p.but);
export const butSahaja = (badan: THREE.BufferGeometry, kaca: boolean, sebelah = 0) =>
  petik(badan, (p, x) => p.kaca === kaca && p.but && x * sebelah >= 0);

/** GLB menyimpan bucu sebagai integer dengan skala pada nod; permainan memerlukan geometri dalam meter. */
const dibaca = new WeakMap<THREE.Object3D, Record<string, THREE.BufferGeometry>>();
export function bahagian(adegan: THREE.Object3D, nama: string): Record<string, THREE.BufferGeometry> {
  const sudah = dibaca.get(adegan);
  if (sudah) return sudah;
  const hasil: Record<string, THREE.BufferGeometry> = {};
  adegan.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    let g = m.geometry.clone();
    const p = g.attributes.position;
    const f = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      f[i * 3] = p.getX(i) * m.scale.x;
      f[i * 3 + 1] = p.getY(i) * m.scale.y;
      f[i * 3 + 2] = p.getZ(i) * m.scale.z;
    }
    g.setAttribute("position", new THREE.BufferAttribute(f, 3));
    if (!KERETA_LUKIS.has(nama)) {
      // Semua bahagian memakai jenis normal yang sama, kerana trafik mencantum badan dengan roda.
      licinkanNormal(g, m.name.startsWith("badan") ? 3 : 0);
      const roda = /^roda-.*-(kiri|kanan)(~1)?$/.exec(m.name);
      if (roda) g = kemasRoda(g, roda[1] === "kiri" ? 1 : -1, !!roda[2]);
      if (nama === "e-moto-pantas" && m.name.startsWith("badan")) buangEkzos(g);
      if (m.name.startsWith("badan")) ratakanTampal(g, nama);
      if (nama === "lori" && m.name.startsWith("badan")) g = tambahMukaLori(g, m.name.endsWith("~1"));
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    hasil[m.name] = g;
  });
  if (KERETA_LUKIS.has(nama) && hasil.badan) {
    // Kereta pemain dilukis dalam beberapa lapisan; setiap lapisan hanya memproses segi tiganya sendiri.
    hasil.pejal = petik(hasil.badan, (p) => !p.kaca);
    hasil.kaca = petik(hasil.badan, (p) => p.kaca);
    hasil.pintu = petik(hasil.badan, (p) => p.pintu && !p.kaca);
    hasil.kacaPintu = petik(hasil.badan, (p) => p.pintu && p.kaca);
  }
  dibaca.set(adegan, hasil);
  return hasil;
}

/** Huruf TEKSI sebagai garis [x0, y0, x1, y1] dalam kotak 0 hingga 1. */
const HURUF: readonly (readonly [number, number, number, number])[][] = [
  [
    [0, 1, 1, 1],
    [0.5, 1, 0.5, 0],
  ],
  [
    [0, 0, 0, 1],
    [0, 1, 1, 1],
    [0, 0.5, 0.8, 0.5],
    [0, 0, 1, 0],
  ],
  [
    [0, 0, 0, 1],
    [0, 0.45, 1, 1],
    [0.25, 0.58, 1, 0],
  ],
  [
    [1, 1, 0, 1],
    [0, 1, 0, 0.5],
    [0, 0.5, 1, 0.5],
    [1, 0.5, 1, 0],
    [1, 0, 0, 0],
  ],
  [[0.5, 0, 0.5, 1]],
];
/** Papan TEKSI di atas bumbung, dengan huruf pada muka depan dan belakang. */
function papanTeksi(bumbung: number, z: number, huruf: boolean): THREE.BufferGeometry {
  const petak = (g: THREE.BufferGeometry, bahan: string) => {
    const [u, v] = uv(bahan, false);
    const t = g.attributes.uv;
    for (let i = 0; i < t.count; i++) t.setXY(i, u, v);
    return g;
  };
  const tengah = bumbung + 0.085;
  const bahagian = [
    // Dari jauh, tapak gelap ini bercantum dengan papan.
    ...(huruf ? [petak(new THREE.BoxGeometry(0.62, 0.03, 0.17).translate(0, bumbung + 0.008, z), "plastik")] : []),
    petak(new THREE.BoxGeometry(0.56, 0.13, 0.12).translate(0, tengah, z), "putih"),
  ];
  for (const arah of huruf ? [1, -1] : [])
    HURUF.forEach((garis, i) => {
      for (const [x0, y0, x1, y1] of garis) {
        const [dx, dy] = [(x1 - x0) * 0.06, (y1 - y0) * 0.078];
        bahagian.push(
          petak(
            new THREE.PlaneGeometry(Math.hypot(dx, dy) + 0.014, 0.014)
              .rotateZ(Math.atan2(dy, dx))
              .translate((i - 2) * 0.1 - 0.03 + ((x0 + x1) / 2) * 0.06, ((y0 + y1) / 2 - 0.5) * 0.078, 0.0615)
              .rotateY(arah > 0 ? 0 : Math.PI)
              .translate(0, tengah, z),
            "merahGelap",
          ),
        );
      }
    });
  return mergeGeometries(bahagian) as THREE.BufferGeometry;
}

/** Cat di atas paras ini (m) putih, seperti teksi bajet merah dan putih. */
const GARIS_TEKSI = 0.98;
/** Badan dengan bumbung putih, dicantum dengan papan. Jenis atribut asal dikekalkan supaya roda masih boleh dicantum. */
function catDuaWarna(g: THREE.BufferGeometry, papan: THREE.BufferGeometry): THREE.BufferGeometry {
  const { position, uv: petak } = g.attributes;
  const indeks = Array.from(g.index?.array ?? []);
  const putih = (NAMA_PETAK.indexOf("putih") - NAMA_PETAK.indexOf("cat")) / PETAK_UV;
  const sumber: number[] = Array.from({ length: position.count }, (_, i) => i);
  const salinan = new Map<number, number>();
  for (let i = 0; i < indeks.length; i += 3) {
    const a = indeks[i];
    const cat = petak.getX(a) * PETAK_UV < 1 && Math.floor(petak.getY(a) * PETAK_UV) % 4 < 2;
    const y = (position.getY(a) + position.getY(indeks[i + 1]) + position.getY(indeks[i + 2])) / 3;
    if (!cat || y < GARIS_TEKSI) continue;
    for (let k = i; k < i + 3; k++) {
      const asal = indeks[k];
      const baharu = salinan.get(asal) ?? sumber.push(asal) - 1;
      salinan.set(asal, baharu);
      indeks[k] = baharu;
    }
  }
  const h = new THREE.BufferGeometry();
  for (const [n, a] of Object.entries(g.attributes)) {
    const p = papan.attributes[n];
    const Jenis = a.array.constructor as new (n: number) => THREE.TypedArray;
    const jumlah = sumber.length + p.count;
    const b = new THREE.BufferAttribute(new Jenis(jumlah * a.itemSize), a.itemSize, a.normalized);
    // Atribut berselang daripada GLB tiada `gpuType`, dan `mergeGeometries` menolak jenis yang berbeza.
    b.gpuType = (a as THREE.BufferAttribute).gpuType;
    for (let i = 0; i < jumlah; i++)
      for (let c = 0; c < a.itemSize; c++) {
        const nilai = i < sumber.length ? a.getComponent(sumber[i], c) : p.getComponent(i - sumber.length, c);
        b.setComponent(i, c, n === "uv" && c === 0 && i >= position.count && i < sumber.length ? nilai + putih : nilai);
      }
    h.setAttribute(n, b);
  }
  h.setIndex([...indeks, ...Array.from(papan.index?.array ?? [], (i) => i + sumber.length)]);
  h.computeBoundingBox();
  h.computeBoundingSphere();
  return h;
}

/** Teksi memakai badan sedan, jadi tiada model tambahan dimuat turun. */
const teksi = new WeakMap<THREE.Object3D, THREE.Object3D>();
export function jadiTeksi(sedan: THREE.Object3D): THREE.Object3D {
  const ada = teksi.get(sedan);
  if (ada) return ada;
  const asal = bahagian(sedan, "sedan");
  const akar = new THREE.Group();
  akar.add(new THREE.Mesh(new THREE.BufferGeometry(), bahanAsal(sedan)));
  const hasil = { ...asal };
  for (const n of ["badan", "badan~1"]) {
    const g = asal[n];
    const kotak = g.boundingBox as THREE.Box3;
    // Muka depan dan belakang papan mesti jatuh dalam dua petak `SEL_JAUH`; jika tidak, papan jauh membayangi dirinya.
    const papan = papanTeksi(kotak.max.y, -0.26, n === "badan");
    hasil[n] = catDuaWarna(g, papan);
    papan.dispose();
  }
  dibaca.set(akar, hasil);
  teksi.set(sedan, akar);
  return akar;
}

export const bahanAsal = (adegan: THREE.Object3D) => {
  let b: THREE.MeshStandardMaterial | undefined;
  adegan.traverse((o) => {
    b ??= (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
  });
  if (!b) throw new Error("Model kenderaan tanpa bahan");
  return b;
};

export interface SeragamKenderaan {
  brek: { value: number };
  malam: { value: number };
  /** Sisi pintu yang sedang terbuka: -1, 0 atau 1. */
  sisi: { value: number };
  /** Calar pada cat 0–1, mengikut keadaan kenderaan. */
  calar: { value: number };
}
export const seragamKenderaan = (): SeragamKenderaan => ({
  brek: { value: 0 },
  malam: { value: 0 },
  sisi: { value: 0 },
  calar: { value: 0 },
});

/** Kenderaan yang dijaga kekal bersih; calar mula kelihatan di bawah 88% dan penuh pada 30%. */
export const darjahCalar = (keadaan: number) => Math.min(1, Math.max(0, (88 - keadaan) / 58));

/** Gores memanjang yang berkelompok, dalam ruang kenderaan. Garis halus dipudarkan pada jarak yang menjadikannya berkelip. */
const CALAR_GLSL = `
  uniform float calar;
  float goresan(vec3 p) {
    if (calar <= 0.0) return 0.0;
    vec2 q = vec2(p.z * 5.0 + p.x * 3.0, (p.y + p.z * 0.16 + p.x * 0.1) * 150.0);
    float garis = smoothstep(0.66, 0.78, bunyi(q)) + 0.8 * smoothstep(0.7, 0.8, bunyi(q * vec2(1.7, 0.43) + 19.0));
    float tompok = smoothstep(0.72 - 0.3 * calar, 0.8 - 0.3 * calar, bunyi(p.zy * vec2(5.0, 7.0) + p.x * 4.0 + 7.0));
    return min(garis, 1.0) * tompok * smoothstep(1.4, 0.4, fwidth(q.y));
  }`;

/** Calar bagi cat badan yang dilukis dengan kod. */
export function calarCat(bahan: THREE.MeshPhysicalMaterial, s: SeragamKenderaan) {
  return suntik(bahan, {
    salji: false,
    seragam: { calar: s.calar },
    bucuAtas: "varying vec3 vP;",
    bucu: "vP = position;",
    atas: `varying vec3 vP;${CALAR_GLSL}`,
    warna: "float gores = goresan(vP); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.41, 0.39), gores * 0.8);",
    kasar: "roughnessFactor = mix(roughnessFactor, 0.8, gores);",
  });
}

/**
 * Bukaan cermin dilihat dari dalam kabin, diukur pada model: [bawah, atas, separuh lebar bawah, separuh lebar atas]
 * cermin depan, [bawah di hadapan, bawah di belakang, atas, tepi belakang] tingkap pintu, dan [z, cerun] tiang depan.
 * Topeng tekstur bergerigi apabila tepinya hanya sejengkal dari mata, jadi permukaan dalam memakai bentuk licin ini.
 */
/** `dalam`: permukaan dalam badan memakai warna kemasan kabin yang dilukis dengan kod, bukan hitam. */
type Bukaan = { depan: number[]; sisi: number[]; tiang: number[]; dalam?: boolean };
export const BUKAAN: Record<string, Bukaan> = {
  hatchback: { depan: [1.02, 1.338, 0.63, 0.51], sisi: [1.006, 1.012, 1.325, -0.25], tiang: [0.6, -1.5], dalam: true },
  sedan: { depan: [0.98, 1.318, 0.645, 0.52], sisi: [0.975, 0.98, 1.305, -0.145], tiang: [0.7, -1.33], dalam: true },
  van: { depan: [1.16, 1.668, 0.69, 0.6], sisi: [1.16, 1.19, 1.655, 0.72], tiang: [1.32, -0.9], dalam: true },
  lori: { depan: [1.42, 2.25, 0.735, 0.67], sisi: [1.52, 1.64, 2.24, 1.8], tiang: [3.0, -0.52], dalam: true },
};
const BUKAAN_GLSL = `
  uniform vec4 bukaDepan, bukaSisi; uniform vec2 bukaTiang;
  float bulat(vec2 d, float r) { d += r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
  /** Negatif di dalam bukaan. */
  float bukaan(vec3 p) {
    float x = abs(p.x), tiang = bukaTiang.x + bukaTiang.y * (p.y - bukaDepan.x);
    float lebar = mix(bukaDepan.z, bukaDepan.w, (p.y - bukaDepan.x) / (bukaDepan.y - bukaDepan.x));
    float depan = bulat(vec2(x - lebar, max(bukaDepan.x - p.y, p.y - bukaDepan.y)), 0.05);
    float bawah = mix(bukaSisi.y, bukaSisi.x, clamp((p.z - bukaSisi.w) / (tiang - bukaSisi.w), 0.0, 1.0));
    float serong = (p.z - tiang) / length(vec2(1.0, bukaTiang.y));
    float sisi = bulat(vec2(max(serong, bukaSisi.w - p.z), max(bawah - p.y, p.y - bukaSisi.z)), 0.04);
    return x < lebar + 0.02 && p.z > tiang - 0.06 ? depan : x > lebar ? sisi : 1.0;
  }`;

/**
 * badan   cat, dengan lubang di tempat kaca dan pintu terbuka
 * pintu   hanya panel pintu di sisi yang terbuka
 * pejal   seluruh badan dengan kaca gelap; untuk trafik dan kereta parkir
 */
type Mod = "badan" | "pintu" | "pejal";

const ATAS = `
  uniform sampler2D topeng; uniform float brek, malam, sisi, ketat; uniform vec3 catAsal;
  varying vec3 vP; varying vec3 vCat; varying vec2 vIsyarat;
  vec4 tp; float kCat, kKaca, kLampu;${MUKA_ATAS}`;
const BUCU_ATAS = `
  varying vec3 vP; varying vec3 vCat; varying vec2 vIsyarat;
  uniform vec3 cat; uniform float brek, malam;
  #ifdef PER_INSTANS
    attribute vec3 warnaCat; attribute vec2 isyarat;
  #endif`;

/** Model yang topeng catnya bertompok; lihat `ketat` dalam `bahanKenderaan`. */
const TOPENG_KOTOR: ReadonlySet<string> = new Set(["motor-150"]);
/** Pelarasan bahan yang khusus kepada satu model. */
/** Warna lapik di dalam badan: gelap di bawah aras tingkap, warna bumbung kabin di atasnya. */
const LAPIK: Record<string, { aras: number; warna: string } | undefined> = {
  hatchback: { aras: 1, warna: "#a9a79f" },
  sedan: { aras: 0.97, warna: "#b3ab9c" },
  van: { aras: 0.6, warna: "#aaa89f" },
};
export const khas = (nama: string) => ({
  ketat: TOPENG_KOTOR.has(nama),
  muka: nama,
  buka: KERETA_LUKIS.has(nama) ? undefined : BUKAAN[nama],
  kemasDalam: LAPIK[nama],
});

export function bahanKenderaan(
  asal: THREE.MeshStandardMaterial,
  mod: Mod,
  s: SeragamKenderaan,
  {
    catAsal,
    cat,
    instans = false,
    buka,
    ketat = false,
    muka = "",
    kemasDalam,
  }: {
    catAsal: number[];
    cat?: THREE.Color;
    instans?: boolean;
    buka?: Bukaan;
    ketat?: boolean;
    muka?: string;
    /** Permukaan dalam badan memakai warna kemasan kabin, bukan hitam. */
    kemasDalam?: { aras: number; warna: string };
  },
): THREE.MeshPhysicalMaterial {
  // Kereta di jalan dilihat dari luar sahaja, jadi bukaan kabin tidak diuji.
  const licin = mod !== "pejal";
  if (!licin) buka = undefined;
  let lapik = "vec3(0.022, 0.021, 0.02)";
  if (licin && kemasDalam) {
    const { r, g, b: biru } = new THREE.Color(kemasDalam.warna).multiplyScalar(0.8);
    const atas = [r, g, biru].map((v) => v.toFixed(3)).join(", ");
    lapik = `mix(vec3(0.035, 0.034, 0.032), vec3(${atas}), step(${kemasDalam.aras.toFixed(3)}, vP.y))`;
  }
  const tukar = instans || !!cat;
  const b = new THREE.MeshPhysicalMaterial({
    map: asal.map,
    normalMap: asal.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: asal.roughnessMap,
    metalnessMap: asal.metalnessMap,
    roughness: 1,
    metalness: 1,
    side: THREE.DoubleSide,
    clearcoat: licin ? 1 : 0,
    clearcoatRoughness: 0.06,
  });
  if (b.map) b.map.anisotropy = 8;
  if (instans) b.defines = { ...b.defines, PER_INSTANS: "" };
  suntik(b, {
    salji: false,
    seragam: {
      topeng: { value: asal.emissiveMap },
      brek: s.brek,
      malam: s.malam,
      sisi: s.sisi,
      calar: s.calar,
      catAsal: { value: new THREE.Vector3(...catAsal) },
      ketat: { value: ketat ? 1 : 0 },
      ...seragamMuka(muka),
      cat: { value: cat ?? new THREE.Color(...(catAsal as [number, number, number])) },
      ...(buka && {
        bukaDepan: { value: new THREE.Vector4(...buka.depan) },
        bukaSisi: { value: new THREE.Vector4(...buka.sisi) },
        bukaTiang: { value: new THREE.Vector2(...buka.tiang) },
      }),
    },
    bucuAtas: BUCU_ATAS,
    bucu: `vP = position;
      #ifdef PER_INSTANS
        vCat = warnaCat; vIsyarat = isyarat;
      #else
        vCat = cat; vIsyarat = vec2(brek, malam);
      #endif`,
    atas: ATAS + (buka ? BUKAAN_GLSL : "") + (licin ? CALAR_GLSL : ""),
    warna: `
      tp = texture2D(topeng, vMapUv);
      ${
        // Dari tempat duduk pemandu, tepi cermin sangat dekat: topeng yang lebih kabur menghilangkan geriginya.
        mod === "pejal"
          ? ""
          : "float kacaDalam = texture2D(topeng, vMapUv, 3.0).r; if (!gl_FrontFacing) tp.r = kacaDalam;"
      }
      ${buka ? "if (!gl_FrontFacing && vP.z > bukaSisi.w) tp.r = bukaan(vP) < 0.0 ? 1.0 : 0.0;" : ""}
      ${buka?.dalam && mod === "badan" ? "if (gl_FrontFacing && vP.z > bukaSisi.w && bukaan(vP) < 0.0) tp.r = 1.0;" : ""}
      ${MUKA_SISI}
      kKaca = smoothstep(0.35, 0.65, tp.r); kLampu = smoothstep(0.35, 0.65, tp.b); kCat = clamp((tp.a - 0.25) / 0.75, 0.0, 1.0);
      // Topeng yang bertompok menganggap logam kelabu sebagai cat: hanya warna yang pekat dikira, bakinya dikelabukan.
      float terang3 = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
      float pekat = (terang3 - min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b)) / max(terang3, 0.004);
      kCat *= mix(1.0, smoothstep(0.6, 0.76, pekat) * smoothstep(0.03, 0.1, terang3), ketat);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))), ketat * (1.0 - kCat) * step(diffuseColor.r, diffuseColor.b) * 0.85);
      ${mod === "badan" ? "if (kKaca > 0.5 || (tp.g > 0.5 && vP.x * sisi > 0.0)) discard;" : ""}
      ${mod === "pintu" ? "if (kKaca > 0.5 || tp.g < 0.5 || vP.x * sisi <= 0.0) discard;" : ""}
      ${MUKA_TOPENG}
      ${
        // Kilauan dan bayang yang terbakar dalam cat asal diratakan, kerana cahaya permainan melukisnya semula.
        // Yang halus, iaitu celah pintu dan garis panel, dipisahkan daripada yang lebar lalu dipertegas.
        `const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
      float terangCat = max(dot(catAsal, LUMA), 0.012);
      float lebarCat = max(dot(texture2D(map, vMapUv, 2.5).rgb, LUMA), 0.006);
      // Cat asal yang gelap: beza kecil dalam tekstur menjadi calar hitam apabila dicat putih, jadi nisbahnya dilembutkan.
      float dasarCat = 0.07 * smoothstep(0.3, 0.06, terangCat);
      float garisCat = pow(clamp((dot(diffuseColor.rgb, LUMA) + dasarCat) / (lebarCat + dasarCat), 0.1, 1.0), 2.0);
      float nadaCat = 0.84 * pow(clamp((lebarCat + dasarCat) / (terangCat + dasarCat), 0.35, 1.0), 0.25);
      garisCat = mix(garisCat, 1.0, mukaRata); nadaCat = mix(nadaCat, 0.84, mukaRata);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${tukar ? "vCat" : "catAsal"} * nadaCat * garisCat, kCat);`
      }
      ${mod === "pejal" ? "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.016, 0.018), kKaca);" : ""}
      ${MUKA_WARNA}
      ${licin ? "float gores = goresan(vP) * kCat; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.41, 0.39), gores * 0.8);" : ""}
      float kotor = smoothstep(0.62, 0.1, vP.y) * (0.18 + 0.75 * smoothstep(0.42, 0.7, fbm(vP.zy * 9.0 + vP.x * 5.0))) * (1.0 - 0.6 * basah);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.145, 0.115), kotor * 0.42);
      if (!gl_FrontFacing) diffuseColor.rgb = ${lapik};`,
    kasar: `
      roughnessFactor = mix(roughnessFactor, ${licin ? "0.5" : "0.24"}, kCat);
      metalnessFactor = mix(metalnessFactor, 0.0, kCat);
      ${MUKA_KASAR}
      ${licin ? "roughnessFactor = mix(roughnessFactor, 0.8, gores);" : ""}
      ${mod === "pejal" ? "roughnessFactor = mix(roughnessFactor, 0.05, kKaca); metalnessFactor *= 1.0 - kKaca;" : ""}
      roughnessFactor = mix(roughnessFactor, 0.85, kotor * 0.7) * (1.0 - 0.35 * basah);
      if (!gl_FrontFacing) { roughnessFactor = 0.95; metalnessFactor = 0.0; }`,
    normal: MUKA_NORMAL,
    pancar: `
      if (kLampu > 0.01 && gl_FrontFacing) {
        vec3 asas = texture2D(map, vMapUv).rgb;
        // Isyarat x: 1 brek, +2 lampu kecemasan pada hujung luar lampu.
        float kecemasan = step(1.5, vIsyarat.x);
        totalEmissiveRadiance += vec3(3.0, 1.05, 0.04) * kecemasan * kLampu * smoothstep(0.48, 0.66, abs(vP.x));
        if (vP.z > 0.0) {
          float kanta = muka ? kMentol : smoothstep(0.03, 0.4, dot(asas, vec3(0.333)));
          totalEmissiveRadiance += vec3(3.1, 2.75, 2.2) * kanta * kLampu * vIsyarat.y;
        } else {
          float merah = clamp((asas.r - max(asas.g, asas.b) * 0.8) * 4.0, 0.0, 1.0);
          totalEmissiveRadiance += vec3(2.6, 0.06, 0.03) * merah * kLampu * (vIsyarat.y * 0.35 + (vIsyarat.x - 2.0 * kecemasan) * 0.85);
        }
      }`,
  });
  // Lapisan jernih hanya pada cat dan kanta lampu, bukan pada tayar atau plastik.
  const asalKompil = b.onBeforeCompile;
  b.onBeforeCompile = (p, r) => {
    asalKompil.call(b, p, r);
    p.fragmentShader = p.fragmentShader.replace(
      "#include <lights_physical_fragment>",
      `#include <lights_physical_fragment>
      #ifdef USE_CLEARCOAT
        material.clearcoat *= gl_FrontFacing ? max(kCat, kLampu) * (1.0 - 0.75 * kotor) : 0.0;
      #endif`,
    );
  };
  const kunci = `${b.customProgramCacheKey()}|${mod}|${instans}|${tukar}|${!!buka}|${lapik}`;
  b.customProgramCacheKey = () => kunci;
  return b;
}

/** Kaca sebenar: hampir hitam dari tepi, jernih ke dalam, dan pantulan langit kekal penuh. */
export function bahanKaca(asal: THREE.MeshStandardMaterial, s: SeragamKenderaan, pintu: boolean) {
  const b = new THREE.MeshPhysicalMaterial({
    map: asal.map,
    color: "#ffffff",
    roughness: 0.03,
    metalness: 0,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    ior: 1.52,
    envMapIntensity: 1.25,
  });
  suntik(b, {
    salji: false,
    seragam: { topeng: { value: asal.emissiveMap }, sisi: s.sisi },
    bucuAtas: "varying vec3 vP;",
    bucu: "vP = position;",
    atas: "uniform sampler2D topeng; uniform float sisi; varying vec3 vP;",
    warna: `
      vec4 tp = texture2D(topeng, vMapUv);
      bool diPintu = tp.g > 0.5 && vP.x * sisi > 0.0;
      if (tp.r < 0.5 || ${pintu ? "!diPintu" : "diPintu"}) discard;
      diffuseColor.rgb = vec3(0.006, 0.011, 0.011);`,
  });
  const asalKompil = b.onBeforeCompile;
  b.onBeforeCompile = (p, r) => {
    asalKompil.call(b, p, r);
    p.fragmentShader = p.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#include <opaque_fragment>
      { float kilau = dot(outgoingLight, vec3(0.333));
        float a = clamp(gl_FragColor.a + kilau, 0.0, 1.0);
        gl_FragColor.a = a; }`,
    );
  };
  const kunci = `${b.customProgramCacheKey()}|kaca|${pintu}`;
  b.customProgramCacheKey = () => kunci;
  return b;
}

const platSiap = new Map<string, THREE.Texture>();
/** Plat nombor rekaan: aksara putih pada plat hitam dengan bingkai timbul. */
export function teksturPlat(tulisan: string, duaBaris: boolean) {
  const kunci = `${tulisan}|${duaBaris}`;
  const sudah = platSiap.get(kunci);
  if (sudah) return sudah;
  const c = document.createElement("canvas");
  [c.width, c.height] = duaBaris ? [256, 176] : [512, 112];
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#0c0d0e";
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = "#5b5e60";
    g.lineWidth = 4;
    g.strokeRect(5, 5, c.width - 10, c.height - 10);
    g.fillStyle = "#eceae2";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `700 ${duaBaris ? 80 : 88}px "Arial Narrow", Arial, sans-serif`;
    const [huruf, nombor] = tulisan.split(" ");
    if (duaBaris) {
      g.fillText(huruf, c.width / 2, 52);
      g.fillText(nombor, c.width / 2, 128);
    } else g.fillText(tulisan, c.width / 2, 60);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  platSiap.set(kunci, t);
  return t;
}
