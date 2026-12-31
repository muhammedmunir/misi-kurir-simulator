/**
 * Kuala Lumpur di kaki langit utara: menara berkembar, Merdeka 118, Menara KL dan bangunan di sekelilingnya.
 * Ukuran setiap menara dalam meter sebenar, kemudian dikecilkan kerana bandar ini hanya 700 m dari pekan.
 * Tiada nama, logo atau papan tanda pemiliknya.
 */
import * as THREE from "three";
import { gabung, rawak, suntik } from "./bahan";

const TAU = Math.PI * 2;
const SKALA = 0.47;
/** Jarak dari pekan; masih di hadapan banjaran jauh. */
const PUSAT = { x: -10, z: -730 };
/** Haluan lembah pada banjaran dekat (0 = utara), supaya bandar kelihatan dari jalan. */
export const LEMBAH = -0.08;

type Gelang = { y: number; r: (sudut: number) => number; putar?: number; dx?: number; dz?: number };

/** Kulit dari satu gelang ke gelang seterusnya; setiap segi tiga mempunyai muka rata. */
function kulit(gelang: Gelang[], n: number): THREE.BufferGeometry {
  const p: number[] = [];
  const titik = (g: Gelang, i: number) => {
    const a = (i / n) * TAU + (g.putar ?? 0);
    const r = g.r((i / n) * TAU);
    return [Math.sin(a) * r + (g.dx ?? 0), g.y, Math.cos(a) * r + (g.dz ?? 0)];
  };
  for (let k = 0; k + 1 < gelang.length; k++)
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [
        titik(gelang[k], i),
        titik(gelang[k], i + 1),
        titik(gelang[k + 1], i + 1),
        titik(gelang[k + 1], i),
      ];
      p.push(...a, ...b, ...d, ...b, ...c, ...d);
    }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

/** Warna cat dan `suluh`: 0 = tingkap rawak sahaja, 1 = seluruh permukaan disuluh pada waktu malam. */
function warnai(g: THREE.BufferGeometry, hex: string, suluh = 0, kaca = 1) {
  const h = g.index ? g.toNonIndexed() : g;
  const n = h.attributes.position.count;
  const c = new THREE.Color(hex);
  const w = new Float32Array(n * 3);
  const s = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    c.toArray(w, i * 3);
    s.set([suluh, kaca], i * 2);
  }
  return h
    .setAttribute("color", new THREE.BufferAttribute(w, 3))
    .setAttribute("cirimercu", new THREE.BufferAttribute(s, 2));
}

const bulat = (r: number) => () => r;

/** Pelan lantai menara berkembar: dua segi empat bersilang, dengan separuh bulatan mengisi setiap bucu dalam. */
export function pelanBintang(sudut: number): number {
  const segi = (a: number) => 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
  const bintang = Math.max(segi(sudut), segi(sudut + Math.PI / 4));
  const dariBucu = Math.abs((((((sudut - Math.PI / 8) / (Math.PI / 4)) % 1) + 1.5) % 1) - 0.5) * (Math.PI / 4);
  const pusat = 1.082;
  const jejari = 0.2;
  const sisi = pusat * Math.sin(dariBucu);
  return sisi < jejari ? Math.max(bintang, pusat * Math.cos(dariBucu) + Math.sqrt(jejari ** 2 - sisi ** 2)) : bintang;
}

function menaraBerkembar(): THREE.BufferGeometry[] {
  const hasil: THREE.BufferGeometry[] = [];
  const JARAK = 40;
  for (const sisi of [-1, 1]) {
    const aras: [y: number, skala: number][] = [
      [0, 1],
      [246, 1],
      [246, 0.87],
      [296, 0.85],
      [296, 0.72],
      [334, 0.69],
      [334, 0.55],
      [354, 0.5],
      [354, 0.38],
      [368, 0.32],
      [378, 0.12],
    ];
    const badan = kulit(
      aras.map(([y, s]) => ({ y, r: (a: number) => pelanBintang(a) * 17.6 * s })),
      48,
    );
    // Menara kecil 44 tingkat yang melekat pada setiap menara.
    const pinggir = kulit(
      [
        [0, 13.5],
        [178, 13.5],
        [178, 9],
        [186, 8],
      ].map(([y, r]) => ({ y, r: bulat(r) })),
      20,
    );
    const puncak = kulit(
      [
        [374, 3.2],
        [404, 2],
        [406, 3.4],
        [410, 3.4],
        [412, 1.6],
        [440, 0.8],
        [452, 0.15],
      ].map(([y, r]) => ({ y, r: bulat(r) })),
      8,
    );
    hasil.push(
      warnai(badan.translate(sisi * JARAK, 0, 0), "#aeb9bf", 0.42),
      warnai(pinggir.translate(sisi * (JARAK + 25), 0, -12), "#a7b2b8", 0.3),
      warnai(puncak.translate(sisi * JARAK, 0, 0), "#d3dade", 1, 0),
    );
  }
  // Jambatan langit di tingkat 41 dan 42, dengan kaki berbentuk V terbalik.
  hasil.push(warnai(new THREE.BoxGeometry(48, 9, 6).translate(0, 170, 0), "#c3ccd1", 0.9, 0));
  for (const s of [-1, 1]) {
    const kaki = new THREE.CylinderGeometry(1.3, 1.3, 58, 6).rotateZ(-s * 0.62);
    hasil.push(warnai(kaki.translate(s * 17, 143, 0), "#c3ccd1", 0.5, 0));
  }
  return hasil;
}

function merdeka118(): THREE.BufferGeometry[] {
  // Setiap gelang berpusing separuh langkah daripada gelang di bawahnya, jadi mukanya menjadi segi tiga kaca.
  const aras: [number, number][] = [
    [0, 37],
    [70, 35],
    [150, 38],
    [235, 34],
    [320, 34],
    [400, 28],
    [470, 25],
  ];
  const pelan = (r: number) => (a: number) => r * (1 + 0.1 * Math.cos(2 * a));
  const badan = kulit(
    aras.map(([y, r], i) => ({ y, r: pelan(r), putar: i % 2 ? Math.PI / 8 : 0 })),
    8,
  );
  // Bumbung condong naik ke satu sisi, dan puncaknya menyambung sisi itu.
  const bumbung = kulit(
    [
      { y: 470, r: pelan(25) },
      { y: 502, r: bulat(13), dx: 8 },
      { y: 522, r: bulat(6.5), dx: 12 },
      { y: 600, r: bulat(3), dx: 13 },
      { y: 679, r: bulat(0.3), dx: 14 },
    ],
    8,
  );
  return [warnai(badan, "#8ba1ad", 0.14), warnai(bumbung, "#b5c3ca", 0.85, 0)];
}

function menaraKL(): THREE.BufferGeometry[] {
  const lathe = (titik: number[][]) =>
    kulit(
      titik.map(([y, r]) => ({ y, r: bulat(r) })),
      20,
    );
  return [
    warnai(
      lathe([
        [0, 16],
        [14, 9],
        [120, 7],
        [246, 6],
      ]),
      "#c9c3b6",
      0.5,
      0,
    ),
    warnai(
      lathe([
        [244, 6],
        [262, 17],
        [270, 20],
        [284, 20.5],
        [292, 18],
        [304, 13],
        [308, 8],
        [336, 5],
      ]),
      "#b7bcbb",
      0.7,
    ),
    warnai(
      lathe([
        [334, 2.6],
        [385, 1.8],
        [421, 0.4],
      ]),
      "#c24a3a",
      0.8,
      0,
    ),
  ];
}

function bandar(): THREE.BufferGeometry[] {
  const r = rawak(118);
  const warna = ["#8d989d", "#a49f93", "#7f8d96", "#b1aca0", "#97a3a6"];
  return Array.from({ length: 46 }, (_, i) => {
    const x = (r() * 2 - 1) * 620;
    const tinggi = 70 + r() ** 2 * 210 * (1 - Math.abs(x) / 900);
    const g = new THREE.BoxGeometry(26 + r() * 26, tinggi, 24 + r() * 20);
    return warnai(g.rotateY((r() - 0.5) * 0.9).translate(x, tinggi / 2, 90 - r() * 260), warna[i % warna.length], 0.03);
  });
}

export function buatMercuNegara(): THREE.Group {
  const letak = (g: THREE.BufferGeometry[], x: number, z: number, y = 0) => g.map((h) => h.translate(x, y, z));
  const geometri = gabung(
    [
      ...letak(menaraBerkembar(), -40, 40),
      ...letak(merdeka118(), 250, -20),
      // Bukit Nanas menaikkan menara telekomunikasi melebihi puncak menara berkembar.
      ...letak(menaraKL(), -270, 0, 60),
      ...bandar(),
    ],
    ["position", "normal", "color", "cirimercu"],
  ).scale(SKALA, SKALA, SKALA);
  geometri.translate(PUSAT.x, 0, PUSAT.z);
  geometri.computeBoundingSphere();
  const bahan = suntik(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.45, envMapIntensity: 0.9 }),
    {
      salji: false,
      bucuAtas: "attribute vec2 cirimercu; varying vec2 vCiri;",
      bucu: "vCiri = cirimercu;",
      atas: "varying vec2 vCiri;",
      // Jalur tingkap setiap tiga tingkat; ia pudar sebelum lebih halus daripada satu piksel.
      warna: `float jalur = vW.y / 5.2;
        float halus = 1.0 - smoothstep(0.25, 0.7, fwidth(jalur));
        diffuseColor.rgb *= 1.0 - 0.34 * vCiri.y * mix(0.5, step(0.42, fract(jalur)), halus);`,
      // Menara berlampu ikut aras: jalur teratur, setiap aras sedikit berbeza. Tingkap rawak hanya untuk bangunan biasa.
      pancar: `{ float aras = vW.y / 5.2;
        float jelas = 1.0 - smoothstep(0.25, 0.7, fwidth(aras));
        float pita = mix(0.55, (0.3 + 0.5 * smoothstep(0.3, 0.55, fract(aras))) * (0.75 + 0.5 * cincang(vec2(floor(aras), 7.0))), jelas);
        float undi = cincang(floor(vec2(dot(vW.xz, vec2(0.8, 0.6)) / 1.5, vW.y / 1.9)));
        float rawakan = mix(0.24, step(0.62, undi) * 0.7, 1.0 - smoothstep(0.5, 1.1, fwidth(vW.y / 1.9)));
        float hidup = mix(rawakan, pita * 0.6, smoothstep(0.05, 0.12, vCiri.x)) * vCiri.y;
        float tepi = 0.55 + 0.45 * abs(normalize(vNW).x);
        float kaki = mix(0.06, 1.0, smoothstep(85.0, 175.0, vW.y));
        vec3 malam = (vec3(1.0, 0.76, 0.46) * hidup * 0.5 + vec3(0.78, 0.88, 1.0) * vCiri.x * 0.3 * tepi) * kaki;
        totalEmissiveRadiance += malam * lampu; }`,
    },
  );
  // Kabus biasa menelan apa-apa pada jarak ini; menara masih berjerebu, tetapi bentuknya kekal dikenali.
  const susun = bahan.onBeforeCompile;
  bahan.onBeforeCompile = (p, gl) => {
    susun.call(bahan, p, gl);
    p.fragmentShader = p.fragmentShader.replace(
      "#include <fog_fragment>",
      THREE.ShaderChunk.fog_fragment.replace(
        "warnaKabus, kabus)",
        "warnaKabus, min(kabus, 0.62) + 0.33 * smoothstep(0.0, 0.4, hujan))",
      ),
    );
  };
  const kunci = bahan.customProgramCacheKey();
  bahan.customProgramCacheKey = () => `mercu ${kunci}`;
  const mesh = new THREE.Mesh(geometri, bahan);
  mesh.name = "mercu-negara";
  mesh.userData.noShadow = true;
  const kumpulan = new THREE.Group();
  kumpulan.add(mesh);
  return kumpulan;
}
