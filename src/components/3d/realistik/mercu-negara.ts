/**
 * Kuala Lumpur di kaki langit utara: menara berkembar, Merdeka 118, Menara KL dan bangunan di sekelilingnya.
 * Ukuran setiap menara dalam meter sebenar, kemudian dikecilkan kerana bandar ini hanya 700 m dari pekan.
 * Tiada nama, logo atau papan tanda pemiliknya.
 */
import * as THREE from "three";
import { gabung, rawak, suntik } from "./bahan";

const TAU = Math.PI * 2;
const { lerp } = THREE.MathUtils;
const SKALA = 0.47;
/** Bandar duduk di atas tanah tinggi, supaya jambatan langit kelihatan dari jalan. */
const ARAS = 30;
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

/** Kulit bangunan yang dilukis oleh shader. */
const PEPEJAL = 0;
/** Bidai keluli terang di atas kaca hijau gelap, setiap dua tingkat. */
const KELULI = 1;
/** Dinding kaca penuh yang memantulkan langit, dengan sambungan halus. */
const KACA = 2;
/** Dinding bercat dengan tingkap berpetak. */
const TINGKAP = 3;
/** Balkoni putih melintang di atas kaca kehijauan. */
const BALKONI = 4;

/** Warna cat, `suluh` (0 = tingkap rawak sahaja, 1 = seluruh permukaan disuluh pada waktu malam) dan jenis kulit. */
function warnai(g: THREE.BufferGeometry, hex: string, suluh = 0, jenis = PEPEJAL) {
  const h = g.index ? g.toNonIndexed() : g;
  const n = h.attributes.position.count;
  const c = new THREE.Color(hex);
  const w = new Float32Array(n * 3);
  const s = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    c.toArray(w, i * 3);
    s.set([suluh, jenis], i * 2);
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

/** Bangunan berterusan ke bawah aras tanah supaya kakinya tidak kelihatan tergantung di celah pokok. */
const KAKI = -90;

function menaraBerkembar(): THREE.BufferGeometry[] {
  const hasil: THREE.BufferGeometry[] = [];
  const JARAK = 40;
  const lathe = (titik: number[][], n = 10) =>
    kulit(
      titik.map(([y, r]) => ({ y, r: bulat(r) })),
      n,
    );
  for (const sisi of [-1, 1]) {
    const aras: [y: number, skala: number][] = [
      [KAKI, 1],
      [232, 1],
      [232, 0.92],
      [268, 0.9],
      [268, 0.8],
      [302, 0.77],
      [302, 0.66],
      [330, 0.62],
      [330, 0.5],
      [349, 0.46],
    ];
    const badan = kulit(
      aras.map(([y, s]) => ({ y, r: (a: number) => pelanBintang(a) * 18.4 * s })),
      64,
    );
    // Birai putih pada setiap undur, seperti cincin yang memisahkan bahagian menara.
    const birai = [232, 268, 302, 330].map((y, i) =>
      kulit(
        [0, 3.4].map((t) => ({
          y: y - 1.5 + t,
          r: (a: number) => pelanBintang(a) * 18.4 * [1.05, 0.95, 0.83, 0.68][i],
        })),
        64,
      ),
    );
    // Mercu: kon bergelang yang mengecil, bola, kemudian tiang.
    const mercu: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 7; i++) {
      const y = 349 + i * 7.4;
      const r = lerp(9.6, 2, (i / 6) ** 0.86);
      mercu.push(
        lathe(
          [
            [y, r],
            [y + 2.6, r],
            [y + 2.6, r * 0.76],
            [y + 7.4, r * 0.7],
          ],
          16,
        ),
      );
    }
    mercu.push(
      lathe([
        [398, 1.5],
        [406, 1.4],
        [408, 3.6],
        [411, 4.4],
        [414, 3.6],
        [416, 1.3],
        [452, 0.4],
      ]),
    );
    // Menara kecil 44 tingkat yang melekat pada setiap menara.
    const pinggir = lathe(
      [
        [KAKI, 13.5],
        [172, 13.5],
        [172, 10],
        [186, 9],
        [186, 0.1],
      ],
      28,
    );
    hasil.push(
      warnai(badan.translate(sisi * JARAK, 0, 0), "#dfe5e6", 0.5, KELULI),
      warnai(pinggir.translate(sisi * (JARAK + 25), 0, -12), "#d3dadb", 0.32, KELULI),
      ...[...birai, ...mercu].map((g) => warnai(g.translate(sisi * JARAK, 0, 0), "#f0f3f3", 0.95)),
    );
  }
  // Jambatan langit dua tingkat, dengan kaki berbentuk V terbalik ke badan menara.
  hasil.push(
    warnai(new THREE.BoxGeometry(50, 9, 6).translate(0, 170, 0), "#2f4b4a", 0.5),
    warnai(new THREE.BoxGeometry(52, 1.8, 7.5).translate(0, 175, 0), "#eef1f1", 1),
    warnai(new THREE.BoxGeometry(52, 1.6, 7.5).translate(0, 165.4, 0), "#eef1f1", 1),
    warnai(new THREE.SphereGeometry(3, 10, 8).translate(0, 163, 0), "#eef1f1", 1),
  );
  for (const s of [-1, 1]) {
    const kaki = new THREE.CylinderGeometry(1.5, 1.2, 55, 8).rotateZ(s * 0.44);
    hasil.push(warnai(kaki.translate(s * 11.6, 138, 0), "#dfe4e5", 0.8));
  }
  return hasil;
}

function merdeka118(): THREE.BufferGeometry[] {
  // Setiap gelang berpusing separuh langkah daripada gelang di bawahnya, jadi mukanya menjadi segi tiga kaca.
  const aras: [number, number][] = [
    [KAKI, 40],
    [40, 37],
    [150, 40],
    [262, 34],
    [372, 35],
    [448, 27],
  ];
  const pelan = (r: number) => (a: number) => r * (1 + 0.12 * Math.cos(2 * a));
  const badan = kulit(
    aras.map(([y, r], i) => ({ y, r: pelan(r), putar: i % 2 ? Math.PI / 8 : 0 })),
    8,
  );
  // Kemuncak condong naik ke satu sisi, dan tiangnya menyambung sisi itu.
  const kemuncak = kulit(
    [
      { y: 448, r: pelan(27), putar: Math.PI / 8 },
      { y: 486, r: bulat(18), dx: 6 },
      { y: 518, r: bulat(6), dx: 13 },
    ],
    8,
  );
  const tiang = kulit(
    [
      { y: 505, r: bulat(5), dx: 13 },
      { y: 560, r: bulat(3), dx: 13.5 },
      { y: 620, r: bulat(1.8), dx: 14 },
      { y: 679, r: bulat(0.4), dx: 14 },
    ],
    8,
  );
  return [warnai(badan, "#6f9ab8", 0.16, KACA), warnai(kemuncak, "#86afc9", 0.5, KACA), warnai(tiang, "#dbe4e8", 1)];
}

function menaraKL(): THREE.BufferGeometry[] {
  const lathe = (titik: number[][]) =>
    kulit(
      titik.map(([y, r]) => ({ y, r: bulat(r) })),
      24,
    );
  const hasil = [
    warnai(
      lathe([
        [KAKI, 17],
        [14, 9.5],
        [120, 7],
        [250, 6.2],
      ]),
      "#efebe1",
      0.55,
    ),
    // Kepala menara: corong ke atas, dek kaca, kemudian kubah bertingkat.
    warnai(
      lathe([
        [246, 6.2],
        [258, 12],
        [268, 19],
      ]),
      "#cfd2cf",
      0.75,
    ),
    warnai(
      lathe([
        [296, 17],
        [304, 13.5],
        [304, 10],
        [314, 8],
        [314, 5],
        [336, 4],
      ]),
      "#e4e4de",
      0.8,
    ),
  ];
  for (let i = 0; i < 4; i++) {
    const y = 268 + i * 7;
    const r = [21, 22, 21, 18.5][i];
    hasil.push(
      warnai(
        lathe([
          [y, r - 2.2],
          [y + 4, r - 2.2],
        ]),
        "#27414a",
        0.9,
      ),
      warnai(
        lathe([
          [y + 4, r - 2.2],
          [y + 4, r],
          [y + 7, r],
          [y + 7, r - 2.2],
        ]),
        "#f1f0ea",
        0.8,
      ),
    );
  }
  // Antena merah putih.
  for (let i = 0; i < 6; i++) {
    const [y, r] = [336 + i * 14, 2.8 - i * 0.4];
    hasil.push(
      warnai(
        lathe([
          [y, r],
          [y + 14.2, r - 0.4],
        ]),
        i % 2 ? "#f1eeea" : "#c5402f",
        0.8,
      ),
    );
  }
  return hasil;
}

/** Hotel, pangsapuri dan pejabat di sekeliling menara; setiap satu berlainan bentuk, kulit dan bumbung. */
function bandar(): THREE.BufferGeometry[] {
  const r = rawak(118);
  const rupa: [hex: string, jenis: number][] = [
    ["#e9e4d6", TINGKAP],
    ["#cfa877", TINGKAP],
    ["#e8ecea", BALKONI],
    ["#5f93a8", KACA],
    ["#d9d2c2", BALKONI],
    ["#a98d78", TINGKAP],
    ["#4f8480", KACA],
    ["#dfe3e4", TINGKAP],
    ["#b7c6c4", BALKONI],
  ];
  const hasil: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 74; i++) {
    const x = (r() * 2 - 1) * 640;
    const tengah = 1 - Math.abs(x) / 1000;
    const tinggi = (74 + r() ** 1.7 * 175) * tengah;
    const [w, d] = [24 + r() * 30, 20 + r() * 20];
    const [hex, jenis] = rupa[Math.floor(r() * rupa.length)];
    const putar = (r() - 0.5) * 0.9;
    const z = 95 - r() * 270;
    const letak = (g: THREE.BufferGeometry) => g.rotateY(putar).translate(x, 0, z);
    const bentuk = r();
    const kotak = (lebar: number, dalam: number, y0: number, y1: number) =>
      new THREE.BoxGeometry(lebar, y1 - y0, dalam).translate(0, (y0 + y1) / 2, 0);
    if (bentuk < 0.16) {
      const bujur = (a: number) => w * 0.62 * (1 + 0.16 * Math.cos(2 * a));
      hasil.push(
        warnai(
          letak(
            kulit(
              [
                { y: KAKI, r: bujur },
                { y: tinggi, r: bujur },
                { y: tinggi, r: bulat(0.1) },
              ],
              24,
            ),
          ),
          hex,
          0.03,
          jenis,
        ),
      );
    } else {
      hasil.push(warnai(letak(kotak(w, d, KAKI, tinggi)), hex, 0.03, jenis));
      // Teras lif atau sirip di sisi: garis tegak yang memecahkan muka rata.
      hasil.push(
        warnai(
          letak(kotak(w * 0.16, d * 1.08, KAKI, tinggi + 5).translate(w * (r() - 0.5) * 0.7, 0, 0)),
          "#e6e3da",
          0.03,
        ),
      );
    }
    if (bentuk > 0.72)
      hasil.push(warnai(letak(kotak(w * 0.66, d * 0.66, tinggi, tinggi + 12 + r() * 16)), hex, 0.05, jenis));
    else if (bentuk > 0.58)
      hasil.push(
        warnai(
          letak(new THREE.ConeGeometry(w * 0.6, 17, 4).rotateY(Math.PI / 4).translate(0, tinggi + 8.5, 0)),
          r() < 0.5 ? "#9c4f36" : "#4b5a61",
          0.1,
        ),
      );
    else if (bentuk > 0.44) hasil.push(warnai(letak(kotak(1.4, 1.4, tinggi, tinggi + 30)), "#d9dcdc", 0.6));
  }
  return hasil;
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
  geometri.translate(PUSAT.x, ARAS, PUSAT.z);
  geometri.computeBoundingSphere();
  const bahan = suntik(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, envMapIntensity: 1 }),
    {
      salji: false,
      bucuAtas: "attribute vec2 cirimercu; varying vec2 vCiri;",
      bucu: "vCiri = cirimercu;",
      // `jalurM`: pecahan piksel yang ditutup jalur, dikamirkan, jadi tingkat yang halus tidak pernah berkelip.
      atas: `varying vec2 vCiri;
        float luasM(float t, float d) { return floor(t) * d + min(fract(t), d); }
        float jalurM(float t, float d) { float w = max(fwidth(t), 1e-4);
          return (luasM(t + 0.5 * w, d) - luasM(t - 0.5 * w, d)) / w; }`,
      // Ukuran dalam meter sebenar: `gM.x` mendatar di sepanjang muka, `gM.y` tinggi.
      warna: `vec2 arahM = normalize(vec2(vNW.z, -vNW.x) + 1e-5);
        vec2 gM = vec2(dot(vW.xz, arahM), vW.y) / ${SKALA};
        float kacaM = 0.0;
        if (vCiri.y > 3.5) kacaM = 1.0 - jalurM(gM.y / 8.0, 0.42);
        else if (vCiri.y > 2.5) kacaM = jalurM(gM.y / 8.0, 0.56) * jalurM(gM.x / 7.0, 0.6);
        else if (vCiri.y > 1.5) kacaM = 1.0 - 0.6 * max(jalurM(gM.y / 16.0, 0.13), 0.75 * jalurM(gM.x / 9.0, 0.12));
        else if (vCiri.y > 0.5) kacaM = 1.0 - jalurM(gM.y / 8.2, 0.46);
        vec3 warnaKacaM = vCiri.y > 1.5 && vCiri.y < 2.5 ? diffuseColor.rgb * 0.62 : vec3(0.052, 0.105, 0.108);
        diffuseColor.rgb = mix(diffuseColor.rgb, warnaKacaM, kacaM);`,
      kasar: `roughnessFactor = mix(vCiri.y > 0.5 && vCiri.y < 1.5 ? 0.34 : 0.7, 0.16, kacaM);
        metalnessFactor = vCiri.y > 1.5 && vCiri.y < 2.5 ? 0.72 : 0.22 * kacaM;`,
      // Malam: menara disuluh dari bawah, jadi bidai kelulinya terang dan kacanya gelap; bangunan lain bertingkap rawak.
      pancar: `{ float undi = cincang(floor(vec2(gM.x / 7.0, gM.y / 8.0)) + floor(arahM * 7.0));
        float kabur = smoothstep(0.7, 1.4, fwidth(gM.y / 8.0));
        bool dindingKaca = vCiri.y > 1.5 && vCiri.y < 2.5;
        float hidup = mix(step(0.6, undi) * (0.4 + undi), 0.42, kabur) * kacaM * step(0.5, vCiri.y);
        // Menara kaca: seluruh tingkat menyala atau gelap, bukan petak berselerak.
        if (dindingKaca) hidup = (0.12 + 0.5 * step(0.55, cincang(vec2(floor(gM.y / 16.0), floor(arahM.x * 4.0))))) * (0.45 + 0.55 * jalurM(gM.y / 8.0, 0.5));
        float suluh = vCiri.x * (1.0 - 0.72 * kacaM);
        float tepi = 0.5 + 0.5 * abs(normalize(vNW).x);
        float kaki = mix(0.1, 1.0, smoothstep(70.0, 150.0, vW.y));
        vec3 malam = vec3(1.0, 0.74, 0.44) * hidup * 0.34 + vec3(0.86, 0.93, 1.0) * suluh * 0.62 * tepi;
        totalEmissiveRadiance += malam * kaki * lampu; }`,
    },
  );
  // Kabus biasa menelan apa-apa pada jarak ini; jerebu menebal di kaki bandar dan menipis di kemuncak.
  const susun = bahan.onBeforeCompile;
  bahan.onBeforeCompile = (p, gl) => {
    susun.call(bahan, p, gl);
    p.fragmentShader = p.fragmentShader.replace(
      "#include <fog_fragment>",
      THREE.ShaderChunk.fog_fragment.replace(
        "warnaKabus, kabus)",
        "warnaKabus, min(kabus, mix(0.6, 0.27, smoothstep(45.0, 150.0, vW.y))) + 0.5 * smoothstep(0.0, 0.4, hujan))",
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
