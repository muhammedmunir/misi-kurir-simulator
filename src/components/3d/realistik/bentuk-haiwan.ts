/** Jasad haiwan kecil: kon bulat dicantum lembut menjadi satu permukaan licin, bukan gabungan bola dan kotak. */
import * as THREE from "three";

type V3 = readonly [number, number, number];
/** Bahagian yang digerakkan oleh shader. */
export const SENDI = { badan: 0, kaki: 1, ekor: 2, kepala: 3, sayap: 4 } as const;
type Sendi = keyof typeof SENDI;

interface Kon {
  a: V3;
  b: V3;
  ra: number;
  rb: number;
  sendi: Sendi;
  /** Pangkal putaran. Kaki: `fasa` 0 atau 1 bagi dua pasangan yang berselang. */
  pangkal?: V3;
  fasa?: number;
  warna?: string;
}

export interface Jasad {
  kon: Kon[];
  /** Saiz petak permukaan (m). */
  petak: number;
  /** Jejari cantuman antara bahagian (m). */
  lembut: number;
  warna: (p: THREE.Vector3, asas: THREE.Color) => THREE.Color;
  tambah?: THREE.BufferGeometry[];
}

const jarakKon = (k: Kon, x: number, y: number, z: number) => {
  const { a, b } = k;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const px = x - a[0];
  const py = y - a[1];
  const pz = z - a[2];
  const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / Math.max(1e-9, dx * dx + dy * dy + dz * dz)));
  const ex = px - dx * t;
  const ey = py - dy * t;
  const ez = pz - dz * t;
  // `Math.hypot` jauh lebih perlahan, dan ini dipanggil bagi setiap titik medan.
  return Math.sqrt(ex * ex + ey * ey + ez * ez) - (k.ra + (k.rb - k.ra) * t);
};

const cantumLembut = (a: number, b: number, k: number) => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** Ruas dalam anggota yang sama dicantum rapat supaya sendinya tidak menggembung; anggota ke badan dicantum lembut. */
function medan(anggota: readonly Kon[][], lembut: number, x: number, y: number, z: number) {
  let d = 1;
  for (const ruas of anggota) {
    let e = 1;
    const rapat = lembut * (ruas[0].sendi === "badan" ? 1 : ruas[0].sendi === "kepala" ? 0.45 : 0.2);
    for (const k of ruas) e = cantumLembut(e, jarakKon(k, x, y, z), rapat);
    d = cantumLembut(d, e, lembut);
  }
  return d;
}

function asingkan(kon: readonly Kon[]): Kon[][] {
  const kumpulan = new Map<string, Kon[]>();
  for (const k of kon) {
    const kunci = k.sendi === "badan" ? "badan" : `${k.sendi} ${k.fasa} ${k.pangkal}`;
    kumpulan.set(kunci, [...(kumpulan.get(kunci) ?? []), k]);
  }
  return [...kumpulan.values()];
}

/** Surface nets: satu bucu bagi setiap petak yang dilintasi permukaan. */
function permukaan(kon: readonly Kon[], petak: number, lembut: number) {
  const kotak = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const k of kon)
    for (const [p, r] of [
      [k.a, k.ra],
      [k.b, k.rb],
    ] as const)
      kotak.expandByPoint(v.set(p[0] - r, p[1] - r, p[2] - r)).expandByPoint(v.set(p[0] + r, p[1] + r, p[2] + r));
  kotak.expandByScalar(petak * 2);
  const n = [0, 1, 2].map((i) => Math.ceil((kotak.max.getComponent(i) - kotak.min.getComponent(i)) / petak) + 1);
  const [nx, ny, nz] = n;
  const letak = (i: number, paksi: number) => kotak.min.getComponent(paksi) + i * petak;
  const f = new Float32Array(nx * ny * nz);
  const di = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const anggota = asingkan(kon);
  // Blok yang jauh dari permukaan diisi dengan satu nilai; kebanyakan kotak ialah udara kosong.
  const B = 4;
  for (let k0 = 0; k0 < nz; k0 += B)
    for (let j0 = 0; j0 < ny; j0 += B)
      for (let i0 = 0; i0 < nx; i0 += B) {
        const t = (B - 1) / 2;
        const tengah = medan(anggota, lembut, letak(i0 + t, 0), letak(j0 + t, 1), letak(k0 + t, 2));
        const kosong = Math.abs(tengah) > petak * B * 1.1 + lembut * 0.3;
        for (let k = k0; k < Math.min(nz, k0 + B); k++)
          for (let j = j0; j < Math.min(ny, j0 + B); j++)
            for (let i = i0; i < Math.min(nx, i0 + B); i++)
              f[di(i, j, k)] = kosong ? tengah : medan(anggota, lembut, letak(i, 0), letak(j, 1), letak(k, 2));
      }
  // Hampir semua petak tidak dilintasi permukaan; ia ditolak sebelum apa-apa dikira.
  const langkah = [1, nx, nx * ny];
  const penjuru = [1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const bucu: number[] = [];
  const nombor = new Int32Array(f.length).fill(-1);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const o = di(i, j, k);
        const tanda = f[o] < 0;
        if (penjuru.every((c) => f[o + c] < 0 === tanda)) continue;
        let bil = 0;
        const s = [0, 0, 0];
        for (let e = 0; e < 12; e++) {
          const paksi = e >> 2;
          const p = [i, j, k];
          p[(paksi + 1) % 3] += e & 1;
          p[(paksi + 2) % 3] += (e >> 1) & 1;
          const q = [...p];
          q[paksi]++;
          const a = f[di(p[0], p[1], p[2])];
          const b = f[di(q[0], q[1], q[2])];
          if (a < 0 === b < 0) continue;
          p[paksi] += a / (a - b);
          for (let c = 0; c < 3; c++) s[c] += p[c];
          bil++;
        }
        if (!bil) continue;
        nombor[o] = bucu.length / 3;
        for (let c = 0; c < 3; c++) bucu.push(letak(s[c] / bil, c));
      }
  const indeks: number[] = [];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++)
        for (let paksi = 0; paksi < 3; paksi++) {
          const o = di(i, j, k);
          const dalam = f[o] < 0;
          if (dalam === f[o + langkah[paksi]] < 0) continue;
          const sudut = (u: number, w: number) => {
            const p = [i, j, k];
            p[(paksi + 1) % 3] -= u;
            p[(paksi + 2) % 3] -= w;
            return nombor[di(p[0], p[1], p[2])];
          };
          const [a, b, c, d] = [sudut(1, 1), sudut(0, 1), sudut(0, 0), sudut(1, 0)];
          indeks.push(...(dalam ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
        }
  return { bucu, indeks };
}

/** Bola, kepingan bulu dan mata yang dicantum tanpa pelembutan. */
export function kepingan(g: THREE.BufferGeometry, warna: string, sendi: Sendi, pangkal: V3 = [0, 0, 0], fasa = 0) {
  const n = g.attributes.position.count;
  const c = new THREE.Color(warna);
  const w = new Float32Array(n * 3);
  const s = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    c.toArray(w, i * 3);
    s.set([SENDI[sendi], fasa, 1, 0], i * 4);
  }
  g.setAttribute("color", new THREE.BufferAttribute(w, 3));
  g.setAttribute("sendi", new THREE.BufferAttribute(s, 4));
  g.setAttribute(
    "pangkal",
    new THREE.BufferAttribute(
      Float32Array.from({ length: n * 3 }, (_, i) => pangkal[i % 3]),
      3,
    ),
  );
  g.deleteAttribute("uv");
  return g.index ? g : g.setIndex(Array.from({ length: n }, (_, i) => i));
}

export function binaJasad({ kon, petak, lembut, warna, tambah = [] }: Jasad): THREE.BufferGeometry {
  const { bucu, indeks } = permukaan(kon, petak, lembut);
  const n = bucu.length / 3;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(bucu, 3));
  g.setIndex(indeks);
  g.computeVertexNormals();
  const w = new Float32Array(n * 3);
  const s = new Float32Array(n * 4);
  const pk = new Float32Array(n * 3);
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    p.fromArray(bucu, i * 3);
    let dekat = kon[0];
    let d1 = 1;
    let d2 = 1;
    for (const k of kon) {
      const d = jarakKon(k, p.x, p.y, p.z);
      if (k.sendi === "badan") d2 = Math.min(d2, d);
      if (d < d1) {
        d1 = d;
        dekat = k;
      }
    }
    // Pangkal anggota yang tenggelam dalam badan bergerak sedikit sahaja, supaya kulitnya tidak terkoyak.
    const berat = dekat.sendi === "badan" ? 0 : THREE.MathUtils.smoothstep(d2 - d1, 0, lembut * 1.4);
    s.set([SENDI[dekat.sendi], dekat.fasa ?? 0, berat, 0], i * 4);
    pk.set(dekat.pangkal ?? [0, 0, 0], i * 3);
    warna(p, c.set(dekat.warna ?? "#ffffff")).toArray(w, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(w, 3));
  g.setAttribute("sendi", new THREE.BufferAttribute(s, 4));
  g.setAttribute("pangkal", new THREE.BufferAttribute(pk, 3));
  return tambah.length ? cantum([g, ...tambah]) : g;
}

function cantum(senarai: THREE.BufferGeometry[]) {
  const g = new THREE.BufferGeometry();
  const indeks: number[] = [];
  let mula = 0;
  for (const b of senarai) {
    for (const i of (b.index as THREE.BufferAttribute).array) indeks.push(i + mula);
    mula += b.attributes.position.count;
  }
  for (const [nama, saiz] of [
    ["position", 3],
    ["normal", 3],
    ["color", 3],
    ["sendi", 4],
    ["pangkal", 3],
  ] as const) {
    const data = new Float32Array(mula * saiz);
    let o = 0;
    for (const b of senarai) {
      data.set(b.attributes[nama].array as Float32Array, o);
      o += b.attributes[nama].array.length;
    }
    g.setAttribute(nama, new THREE.BufferAttribute(data, saiz));
  }
  g.setIndex(indeks);
  return g;
}

const cermin = (k: Kon): Kon[] =>
  [1, -1].map((s) => ({
    ...k,
    a: [k.a[0] * s, k.a[1], k.a[2]],
    b: [k.b[0] * s, k.b[1], k.b[2]],
    pangkal: k.pangkal && [k.pangkal[0] * s, k.pangkal[1], k.pangkal[2]],
    fasa: k.fasa === undefined ? undefined : s > 0 ? k.fasa : 1 - k.fasa,
  }));
const kon = (sendi: Sendi, a: V3, b: V3, ra: number, rb: number, lain: Partial<Kon> = {}): Kon => ({
  sendi,
  a,
  b,
  ra,
  rb,
  ...lain,
});
const bola = (r: number, [x, y, z]: V3, skala: V3 = [1, 1, 1]) =>
  new THREE.SphereGeometry(r, 9, 7).scale(...skala).translate(x, y, z);

/** Belang tabby yang tidak sekata; dada, muncung, perut dan tapak kaki cerah. */
const tabby = (p: THREE.Vector3, c: THREE.Color) => {
  const liuk = Math.sin(p.y * 38 + p.z * 21) * 1.5 + Math.sin(Math.abs(p.x) * 70) * 0.8;
  const jalur = THREE.MathUtils.smoothstep(Math.sin(p.z * 150 + liuk), 0.1, 0.85);
  const atas = THREE.MathUtils.smoothstep(p.y, 0.12, 0.23);
  const dada = THREE.MathUtils.smoothstep(p.z, 0.075, 0.13) * (1 - THREE.MathUtils.smoothstep(p.y, 0.2, 0.27));
  const cerah = Math.max(1 - THREE.MathUtils.smoothstep(p.y, 0.022, 0.04), dada * 0.7);
  return c.multiplyScalar(1 - (0.12 + 0.4 * atas) * jalur).lerp(PERUT, cerah * 0.75);
};
const PERUT = new THREE.Color("#ffffff");

const kepalaKucing = (x: number, y: number, z: number): Kon[] => {
  const pangkal: V3 = [x, y - 0.03, z - 0.06];
  const s = (a: V3): V3 => [x + a[0], y + a[1], z + a[2]];
  return [
    kon("kepala", s([0, 0, 0]), s([0, -0.004, 0.018]), 0.046, 0.04, { pangkal }),
    ...cermin(kon("kepala", s([0.014, -0.012, 0.028]), s([0.011, -0.016, 0.04]), 0.02, 0.014, { pangkal })),
    kon("kepala", s([0, -0.004, 0.034]), s([0, -0.009, 0.05]), 0.016, 0.01, { pangkal }),
    ...cermin(kon("kepala", s([0.026, 0.027, -0.002]), s([0.037, 0.075, -0.004]), 0.019, 0.002, { pangkal })),
  ];
};
const mataKucing = (x: number, y: number, z: number) => {
  const pangkal: V3 = [x, y - 0.03, z - 0.06];
  return [
    ...[1, -1].flatMap((s) => [
      kepingan(bola(0.0078, [x + s * 0.0185, y + 0.007, z + 0.0475]), "#a9b84a", "kepala", pangkal),
      kepingan(bola(0.0048, [x + s * 0.0192, y + 0.007, z + 0.0522], [0.55, 1.15, 0.7]), "#0b0c0a", "kepala", pangkal),
    ]),
    kepingan(bola(0.0052, [x, y - 0.008, z + 0.0605], [1.2, 0.8, 0.8]), "#a8605a", "kepala", pangkal),
  ];
};

export function kucing(): THREE.BufferGeometry {
  const depan: V3 = [0.032, 0.17, 0.1];
  const belakang: V3 = [0.036, 0.19, -0.12];
  const ekor: V3 = [0, 0.225, -0.17];
  return binaJasad({
    petak: 0.0085,
    lembut: 0.03,
    warna: tabby,
    kon: [
      kon("badan", [0, 0.2, -0.12], [0, 0.198, 0.02], 0.058, 0.057),
      kon("badan", [0, 0.198, 0.02], [0, 0.208, 0.11], 0.057, 0.05),
      kon("badan", [0, 0.21, 0.115], [0, 0.25, 0.158], 0.038, 0.03),
      ...kepalaKucing(0, 0.272, 0.192),
      ...cermin(kon("kaki", [0.03, 0.18, 0.1], [0.032, 0.1, 0.095], 0.03, 0.015, { pangkal: depan, fasa: 0 })),
      ...cermin(kon("kaki", [0.032, 0.1, 0.095], [0.032, 0.02, 0.105], 0.015, 0.011, { pangkal: depan, fasa: 0 })),
      ...cermin(kon("kaki", [0.032, 0.013, 0.108], [0.032, 0.012, 0.124], 0.014, 0.012, { pangkal: depan, fasa: 0 })),
      ...cermin(kon("kaki", [0.034, 0.185, -0.12], [0.038, 0.11, -0.09], 0.044, 0.022, { pangkal: belakang, fasa: 1 })),
      ...cermin(
        kon("kaki", [0.038, 0.11, -0.09], [0.037, 0.075, -0.155], 0.021, 0.012, { pangkal: belakang, fasa: 1 }),
      ),
      ...cermin(
        kon("kaki", [0.037, 0.075, -0.155], [0.036, 0.018, -0.142], 0.012, 0.0105, { pangkal: belakang, fasa: 1 }),
      ),
      ...cermin(
        kon("kaki", [0.036, 0.013, -0.138], [0.036, 0.012, -0.12], 0.0135, 0.012, { pangkal: belakang, fasa: 1 }),
      ),
      kon("ekor", [0, 0.225, -0.165], [0, 0.25, -0.225], 0.02, 0.0135, { pangkal: ekor }),
      kon("ekor", [0, 0.25, -0.225], [0, 0.315, -0.268], 0.0135, 0.0125, { pangkal: ekor }),
      kon("ekor", [0, 0.315, -0.268], [0, 0.385, -0.262], 0.0125, 0.0095, { pangkal: ekor }),
    ],
    tambah: mataKucing(0, 0.272, 0.192),
  });
}

export function kucingDuduk(): THREE.BufferGeometry {
  const ekor: V3 = [0.05, 0.03, -0.12];
  return binaJasad({
    petak: 0.0085,
    lembut: 0.034,
    warna: tabby,
    kon: [
      kon("badan", [0, 0.075, -0.08], [0, 0.15, -0.025], 0.07, 0.06),
      kon("badan", [0, 0.15, -0.025], [0, 0.225, 0.02], 0.056, 0.043),
      kon("badan", [0, 0.215, 0.018], [0, 0.255, 0.04], 0.04, 0.031),
      ...kepalaKucing(0, 0.29, 0.062),
      ...cermin(kon("badan", [0.052, 0.062, -0.075], [0.058, 0.032, 0.005], 0.046, 0.022)),
      ...cermin(kon("badan", [0.052, 0.013, 0.01], [0.05, 0.012, 0.045], 0.014, 0.012)),
      ...cermin(kon("badan", [0.028, 0.18, 0.03], [0.027, 0.08, 0.055], 0.028, 0.0145)),
      ...cermin(kon("badan", [0.027, 0.08, 0.055], [0.026, 0.016, 0.06], 0.0145, 0.0115)),
      ...cermin(kon("badan", [0.026, 0.013, 0.063], [0.026, 0.012, 0.078], 0.0138, 0.012)),
      kon("ekor", [0.03, 0.025, -0.135], [0.095, 0.018, -0.1], 0.018, 0.0145, { pangkal: ekor }),
      kon("ekor", [0.095, 0.018, -0.1], [0.108, 0.016, -0.02], 0.0145, 0.0125, { pangkal: ekor }),
      kon("ekor", [0.108, 0.016, -0.02], [0.085, 0.014, 0.05], 0.0125, 0.0095, { pangkal: ekor }),
    ],
    tambah: mataKucing(0, 0.29, 0.062),
  });
}

/** Bulu ekor melengkung, satu keping dua muka. */
function buluEkor(panjang: number, lebar: number, naik: number, putar: number, asal: V3, warna: string) {
  const g = new THREE.PlaneGeometry(lebar, panjang, 1, 6).translate(0, panjang / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / panjang;
    p.setXYZ(i, p.getX(i) * Math.sin(0.4 + t * 2.4) * 1.1, t * panjang, -naik * t * t);
  }
  g.rotateX(-0.75)
    .rotateZ(putar)
    .translate(...asal);
  g.computeVertexNormals();
  return kepingan(g, warna, "badan");
}

export function ayam(): THREE.BufferGeometry {
  const pinggul: V3 = [0.035, 0.17, -0.005];
  const leher: V3 = [0, 0.25, 0.07];
  const kaki = { pangkal: pinggul, warna: "#c99a35" };
  const kepala = { pangkal: leher };
  const cat = (p: THREE.Vector3, c: THREE.Color) => {
    // Leher keemasan, badan perang kemerahan, hujung sayap gelap.
    if (p.y < 0.135) return c;
    const leherT = THREE.MathUtils.smoothstep(p.y, 0.24, 0.33);
    const belakang = THREE.MathUtils.smoothstep(-p.z, 0.02, 0.14);
    const bulu = 0.86 + 0.14 * Math.sin(p.z * 210 + Math.sin(p.y * 160) * 1.4);
    return c
      .lerp(EMAS, leherT * 0.8)
      .lerp(GELAP, belakang * 0.7)
      .multiplyScalar(bulu);
  };
  const badan = "#a4562a";
  return binaJasad({
    petak: 0.0085,
    lembut: 0.03,
    warna: cat,
    kon: [
      kon("badan", [0, 0.205, 0.035], [0, 0.215, -0.05], 0.072, 0.066, { warna: badan }),
      kon("badan", [0, 0.225, -0.06], [0, 0.275, -0.125], 0.05, 0.022, { warna: badan }),
      ...cermin(kon("badan", [0.056, 0.225, 0.03], [0.05, 0.215, -0.1], 0.026, 0.01, { warna: badan })),
      kon("kepala", [0, 0.24, 0.075], [0, 0.32, 0.105], 0.043, 0.023, { ...kepala, warna: badan }),
      kon("kepala", [0, 0.345, 0.112], [0, 0.343, 0.122], 0.025, 0.021, { ...kepala, warna: badan }),
      ...cermin(
        kon("kaki", [0.034, 0.16, -0.005], [0.036, 0.105, 0.005], 0.03, 0.012, { ...kaki, warna: badan, fasa: 0 }),
      ),
      ...cermin(kon("kaki", [0.036, 0.1, 0.005], [0.036, 0.014, 0.002], 0.0088, 0.0075, { ...kaki, fasa: 0 })),
      ...cermin(kon("kaki", [0.036, 0.009, 0.002], [0.036, 0.007, 0.045], 0.0078, 0.0055, { ...kaki, fasa: 0 })),
      ...cermin(kon("kaki", [0.036, 0.009, 0.002], [0.055, 0.007, 0.034], 0.0075, 0.0055, { ...kaki, fasa: 0 })),
      ...cermin(kon("kaki", [0.036, 0.009, 0.002], [0.017, 0.007, 0.034], 0.0075, 0.0055, { ...kaki, fasa: 0 })),
    ],
    tambah: [
      kepingan(
        new THREE.ConeGeometry(0.0085, 0.03, 7).rotateX(Math.PI / 2).translate(0, 0.34, 0.155),
        "#c9a04a",
        "kepala",
        leher,
      ),
      ...[0, 1, 2, 3].map((i) =>
        kepingan(
          bola(0.0115, [0, 0.374 - Math.abs(i - 1.4) * 0.004, 0.132 - i * 0.012], [0.4, 1.35, 0.75]),
          "#b3211c",
          "kepala",
          leher,
        ),
      ),
      ...[1, -1].flatMap((s) => [
        kepingan(bola(0.0085, [s * 0.006, 0.316, 0.137], [0.6, 1.5, 0.8]), "#b3211c", "kepala", leher),
        kepingan(bola(0.0042, [s * 0.0195, 0.35, 0.124]), "#17100a", "kepala", leher),
      ]),
      ...[0, 1, 2].flatMap((lapis) =>
        [-0.5, -0.28, -0.09, 0.09, 0.28, 0.5].map((a, i) =>
          buluEkor(
            0.17 - lapis * 0.03 - Math.abs(a) * 0.08,
            0.046,
            0.05 + lapis * 0.025,
            a * (1 - lapis * 0.2),
            [a * 0.03, 0.245 + lapis * 0.006, -0.1 - lapis * 0.004],
            (i + lapis) % 2 ? "#1d3029" : "#141f1e",
          ),
        ),
      ),
    ],
  });
}
const EMAS = new THREE.Color("#c5822f");
const GELAP = new THREE.Color("#2a1b14");

/** Sayap terbuka; shader mengecilkannya ke badan semasa burung di tanah. */
function sayap(sisi: 1 | -1): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.045);
  s.quadraticCurveTo(0.1, 0.085, 0.17, 0.045);
  s.quadraticCurveTo(0.25, 0.015, 0.285, -0.045);
  s.quadraticCurveTo(0.2, -0.05, 0.12, -0.065);
  s.quadraticCurveTo(0.05, -0.075, 0, -0.06);
  const g = new THREE.ShapeGeometry(s, 5)
    .rotateX(Math.PI / 2)
    .scale(sisi, 1, 1)
    .translate(sisi * 0.022, 0.125, 0.005);
  g.computeVertexNormals();
  return kepingan(g, "#8b929b", "sayap", [sisi * 0.022, 0.125, 0.005], sisi > 0 ? 1 : 0);
}

export function merpati(): THREE.BufferGeometry {
  const leher: V3 = [0, 0.13, 0.045];
  const pinggul: V3 = [0.017, 0.07, 0];
  const kaki = { pangkal: pinggul, warna: "#b0503f", fasa: 0 };
  const cat = (p: THREE.Vector3, c: THREE.Color) => {
    if (p.y < 0.052) return c;
    // Leher berkilau hijau ungu, dua jalur gelap pada sayap, hujung ekor gelap.
    const l = THREE.MathUtils.smoothstep(p.y, 0.125, 0.155) * (1 - THREE.MathUtils.smoothstep(p.y, 0.17, 0.182));
    c.lerp(HIJAU, l * 0.75);
    if (Math.abs(p.x) > 0.02 && ((p.z < -0.03 && p.z > -0.043) || (p.z < -0.058 && p.z > -0.07))) c.lerp(ARANG, 0.75);
    return p.z < -0.135 ? c.lerp(ARANG, 0.7) : c;
  };
  const kelabu = "#8d949d";
  const kepala = { pangkal: leher, warna: "#5f6772" };
  return binaJasad({
    petak: 0.006,
    lembut: 0.018,
    warna: cat,
    kon: [
      kon("badan", [0, 0.105, 0.03], [0, 0.1, -0.035], 0.04, 0.034, { warna: kelabu }),
      kon("badan", [0, 0.098, -0.04], [0, 0.088, -0.155], 0.028, 0.009, { warna: kelabu }),
      ...cermin(kon("badan", [0.03, 0.112, 0.02], [0.018, 0.098, -0.115], 0.016, 0.006, { warna: kelabu })),
      kon("kepala", [0, 0.125, 0.048], [0, 0.17, 0.066], 0.026, 0.0155, kepala),
      kon("kepala", [0, 0.183, 0.07], [0, 0.182, 0.076], 0.0165, 0.014, kepala),
      ...cermin(kon("kaki", [0.017, 0.07, 0], [0.018, 0.012, 0.002], 0.007, 0.0045, kaki)),
      ...cermin(kon("kaki", [0.018, 0.007, 0.002], [0.018, 0.006, 0.026], 0.005, 0.004, kaki)),
    ],
    tambah: [
      kepingan(
        new THREE.ConeGeometry(0.0045, 0.02, 6).rotateX(Math.PI / 2).translate(0, 0.179, 0.098),
        "#33302e",
        "kepala",
        leher,
      ),
      ...[1, -1].map((s) => kepingan(bola(0.003, [s * 0.0135, 0.187, 0.078]), "#c0531f", "kepala", leher)),
      sayap(1),
      sayap(-1),
    ],
  });
}
const HIJAU = new THREE.Color("#2f5d50");
const ARANG = new THREE.Color("#24272c");
