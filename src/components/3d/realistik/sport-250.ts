/**
 * Sport 250: motor berpelindung penuh. Hidung tajam dengan dua lampu condong, cermin angin gelap, panel sisi dua lapis,
 * tangki berotot, pelana dua tingkat dan ekor yang mendongak. Semuanya dilukis dengan kod.
 */
import * as THREE from "three";
import {
  type BadanDua,
  antara,
  cermin,
  garis,
  helaian,
  paip,
  paipDua,
  panel,
  sapu,
  satu,
  sisiPanel,
  telur,
  v3,
} from "./bentuk";
import { pelekat, potong, sepatborTajam } from "./kapcai";
import { kotak, tiub } from "./kenderaan-bahagian";

const DEPAN = { y: 0.2703, z: 0.6258 };
const BELAKANG = { y: 0.289, z: -0.614 };
const { lerp } = THREE.MathUtils;
const x = (r: number, p: number, sisi = 28) => new THREE.CylinderGeometry(r, r, p, sisi).rotateZ(Math.PI / 2);
const garpu = (y: number) => 0.6257 - 0.4663 * (y - 0.3088);
const dua = (g: THREE.BufferGeometry) => [g, cermin(g)];

/** Aras atas tangki: [y, z, separuh lebar, separuh tinggi]. Kokpit meletakkan alas dan penutup minyak padanya. */
export const TANGKI_SPORT: [number, number, number, number][] = [
  [0.86, 0.36, 0.11, 0.03],
  [0.868, 0.32, 0.16, 0.062],
  [0.886, 0.24, 0.182, 0.092],
  [0.905, 0.14, 0.186, 0.108],
  [0.912, 0.04, 0.172, 0.112],
  [0.902, -0.05, 0.142, 0.104],
  [0.876, -0.125, 0.104, 0.07],
];

// Tangki dari kolar stereng ke pelana: rabung, bahu, lipatan paling lebar, dan tepi bawah.
const TANGKI_ATAS = garis([
  [0, 0.892, 0.362],
  [0, 0.946, 0.3],
  [0, 0.98, 0.238],
  [0, 1.013, 0.14],
  [0, 1.024, 0.04],
  [0, 1.002, -0.05],
  [0, 0.94, -0.13],
  [0, 0.872, -0.165],
]);
const TANGKI_BAHU = garis([
  [0.084, 0.888, 0.356],
  [0.114, 0.932, 0.3],
  [0.13, 0.96, 0.238],
  [0.138, 0.988, 0.14],
  [0.128, 0.99, 0.04],
  [0.104, 0.962, -0.05],
  [0.074, 0.908, -0.122],
  [0.056, 0.862, -0.155],
]);
const TANGKI_LIPAT = garis([
  [0.142, 0.868, 0.336],
  [0.168, 0.895, 0.285],
  [0.183, 0.91, 0.22],
  [0.19, 0.916, 0.13],
  [0.174, 0.902, 0.03],
  [0.138, 0.878, -0.055],
  [0.1, 0.856, -0.12],
  [0.078, 0.838, -0.155],
]);
const TANGKI_BAWAH = garis([
  [0.158, 0.836, 0.312],
  [0.172, 0.836, 0.26],
  [0.175, 0.832, 0.19],
  [0.164, 0.818, 0.1],
  [0.146, 0.806, 0.01],
  [0.126, 0.798, -0.065],
  [0.108, 0.794, -0.125],
  [0.094, 0.8, -0.165],
]);

// Garis hidung, dari hujungnya ke sisi belakang.
const KACA_BAWAH = garis([
  [0, 0.895, 0.692],
  [0.066, 0.905, 0.664],
  [0.122, 0.934, 0.59],
  [0.15, 0.972, 0.49],
]);
const KACA_ATAS = garis([
  [0, 1.132, 0.468],
  [0.062, 1.116, 0.462],
  [0.11, 1.066, 0.452],
  [0.147, 0.985, 0.46],
]);
const KENING = garis([
  [0, 0.768, 0.806],
  [0.072, 0.8, 0.752],
  [0.142, 0.848, 0.658],
  [0.18, 0.89, 0.55],
  [0.19, 0.918, 0.44],
]);
const BAWAH_LAMPU = garis([
  [0, 0.738, 0.802],
  [0.066, 0.735, 0.76],
  [0.136, 0.756, 0.68],
  [0.178, 0.8, 0.578],
  [0.192, 0.86, 0.458],
]);
const DAGU = garis([
  [0, 0.7, 0.774],
  [0.058, 0.698, 0.734],
  [0.122, 0.71, 0.664],
  [0.166, 0.745, 0.572],
  [0.188, 0.8, 0.47],
]);
const DALAM_DAGU = garis([
  [0, 0.722, 0.68],
  [0.046, 0.722, 0.66],
  [0.096, 0.735, 0.6],
  [0.134, 0.765, 0.53],
  [0.158, 0.805, 0.45],
]);
// Pelindung sisi: bibir hadapan, lipatan paling lebar, dan tepi belakang.
const SISI_DEPAN = garis([
  [0.186, 0.915, 0.452],
  [0.19, 0.81, 0.478],
  [0.194, 0.7, 0.46],
  [0.186, 0.58, 0.412],
  [0.168, 0.45, 0.35],
  [0.138, 0.34, 0.305],
  [0.092, 0.262, 0.28],
]);
const SISI_LIPAT = garis([
  [0.188, 0.918, 0.35],
  [0.216, 0.81, 0.348],
  [0.231, 0.695, 0.322],
  [0.226, 0.57, 0.262],
  [0.204, 0.44, 0.192],
  [0.162, 0.326, 0.14],
  [0.1, 0.246, 0.11],
]);
const SISI_BELAKANG = garis([
  [0.172, 0.868, 0.2],
  [0.194, 0.77, 0.166],
  [0.203, 0.655, 0.108],
  [0.2, 0.545, 0.05],
  [0.186, 0.425, -0.012],
  [0.152, 0.315, -0.062],
  [0.094, 0.24, -0.09],
]);
// Penutup rangka di bawah tangki.
const RANGKA_ATAS = garis([
  [0.172, 0.85, 0.2],
  [0.166, 0.815, 0.06],
  [0.142, 0.8, -0.08],
  [0.112, 0.795, -0.2],
  [0.11, 0.79, -0.27],
]);
const RANGKA_BAWAH = garis([
  [0.186, 0.72, 0.15],
  [0.166, 0.69, 0.03],
  [0.136, 0.672, -0.09],
  [0.112, 0.69, -0.2],
  [0.104, 0.715, -0.27],
]);
const EKOR_ATAS = garis([
  [0.118, 0.812, -0.2],
  [0.138, 0.83, -0.32],
  [0.133, 0.882, -0.45],
  [0.113, 0.925, -0.59],
  [0.08, 0.955, -0.74],
  [0.03, 0.976, -0.88],
]);
const EKOR_LIPAT = garis([
  [0.126, 0.778, -0.2],
  [0.154, 0.79, -0.32],
  [0.152, 0.836, -0.45],
  [0.13, 0.885, -0.59],
  [0.092, 0.93, -0.74],
  [0.034, 0.964, -0.888],
]);
const EKOR_BAWAH = garis([
  [0.11, 0.742, -0.21],
  [0.13, 0.75, -0.32],
  [0.127, 0.794, -0.45],
  [0.106, 0.848, -0.59],
  [0.075, 0.902, -0.74],
  [0.026, 0.95, -0.876],
]);

export function buatSport250(warna = "#a80f18"): BadanDua {
  const cat = new THREE.MeshPhysicalMaterial({
    color: warna,
    metalness: 0.25,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const kilat = new THREE.MeshPhysicalMaterial({
    color: "#0f1012",
    roughness: 0.36,
    clearcoat: 0.8,
    clearcoatRoughness: 0.16,
  });
  const kaca = new THREE.MeshPhysicalMaterial({
    color: "#15191d",
    roughness: 0.06,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const gelap = new THREE.MeshStandardMaterial({ color: "#1a1b1d", roughness: 0.64 });
  const jok = new THREE.MeshStandardMaterial({ color: "#131314", roughness: 0.84 });
  const enjin = new THREE.MeshStandardMaterial({ color: "#35383b", metalness: 0.75, roughness: 0.46 });
  const logam = new THREE.MeshStandardMaterial({ color: "#a8adb0", metalness: 1, roughness: 0.32 });
  const putih = new THREE.MeshStandardMaterial({ color: "#e8eaea", roughness: 0.4 });
  const merah = new THREE.MeshStandardMaterial({ color: warna, roughness: 0.35 });
  const jingga = new THREE.MeshStandardMaterial({ color: "#c96a12", roughness: 0.14 });
  const kanta = new THREE.MeshStandardMaterial({ color: "#39424a", roughness: 0.08, metalness: 0.4 });
  const depan = new THREE.MeshStandardMaterial({ color: "#dfe7ea", roughness: 0.07, emissive: "#f2f4ff" });
  const ekor = new THREE.MeshStandardMaterial({ color: "#8d0f0b", roughness: 0.18, emissive: "#ff1a0c" });

  const lampu = antara(KENING, BAWAH_LAMPU);
  const sisiDepan = antara(SISI_DEPAN, SISI_LIPAT, 0.004);
  const sisiBelakang = antara(SISI_LIPAT, SISI_BELAKANG, 0.005);
  const ekorBawah = antara(EKOR_LIPAT, EKOR_BAWAH, 0.002);
  const skrin = (u: number, v: number) => {
    const p = KACA_BAWAH.getPoint(u).lerp(KACA_ATAS.getPoint(u), v);
    const kembung = 0.03 * Math.sin(Math.PI * v) * (1 - 0.7 * u);
    return v3(p.x, p.y + kembung * 0.7, p.z + kembung);
  };
  const depankan = (f: (u: number, v: number) => THREE.Vector3, d: number) => (u: number, v: number) =>
    f(u, v).add(v3(d * u, 0, d));

  const panelCat = [
    ...dua(panel(antara(KACA_BAWAH, KENING, 0.004), true, 30, 8)),
    ...dua(panel(potong(lampu, 0, 0.1, 0, 1, 0), true, 6, 6)),
    ...dua(panel(potong(lampu, 0.66, 1, 0, 1, 0), true, 14, 6)),
    ...dua(panel(antara(BAWAH_LAMPU, DAGU, 0.002), true, 30, 5)),
    ...dua(panel(potong(sisiDepan, 0, 0.66, 0, 1, 0), false, 26, 7)),
    ...dua(panel(potong(sisiBelakang, 0, 0.3, 0, 1, 0), false, 14, 8)),
    ...dua(panel(antara(EKOR_ATAS, EKOR_LIPAT, 0.003), true, 34, 6)),
    ...dua(panel(potong(ekorBawah, 0.24, 1, 0, 1, 0), true, 28, 5)),
    ...dua(
      panel(
        (u, v) => {
          const p = TANGKI_ATAS.getPoint(u).lerp(TANGKI_BAHU.getPoint(u), v);
          p.y += 0.01 * Math.sin(Math.PI * v);
          return p;
        },
        true,
        40,
        10,
      ),
    ),
    ...dua(panel(antara(TANGKI_BAHU, TANGKI_LIPAT, 0.008), true, 40, 8)),
    // Lekuk lutut di bawah lipatan.
    ...dua(panel(antara(TANGKI_LIPAT, TANGKI_BAWAH, -0.004), true, 40, 6)),
    helaian(
      (u, v) => {
        const p = EKOR_ATAS.getPoint(lerp(0.78, 1, u));
        return v3(p.x * (1 - 2 * v), p.y + 0.01 * Math.sin(Math.PI * v), p.z);
      },
      0.004,
      12,
      12,
    ),
  ];
  const panelHitam = [
    ...dua(panel(antara(DAGU, DALAM_DAGU), true, 24, 4)),
    ...dua(panel(potong(sisiDepan, 0.66, 1, 0, 1, 0), false, 16, 7)),
    ...dua(panel(potong(sisiBelakang, 0.3, 1, 0, 1, 0), false, 30, 8)),
    // Bibir dalam pelindung, supaya panelnya kelihatan tebal dari hadapan.
    ...dua(
      panel(
        (u, v) => {
          const p = SISI_DEPAN.getPoint(u);
          return v3(p.x - 0.045 * (1 - v), p.y, p.z - 0.05 * (1 - v));
        },
        false,
        30,
        3,
      ),
    ),
    ...dua(panel(antara(RANGKA_ATAS, RANGKA_BAWAH, 0.004), true, 26, 6)),
    ...dua(panel(potong(ekorBawah, 0, 0.24, 0, 1, 0), true, 10, 5)),
    // Mangkuk lampu.
    ...dua(panel(depankan(potong(lampu, 0.1, 0.66, 0, 1, 0), -0.01), true, 20, 6)),
  ];

  const permukaan = sisiPanel([sisiDepan, sisiBelakang]);
  /** Titik pada sisi pelindung yang dilihat dari tepi, sedikit di luar permukaannya. */
  const tampal = (y: number, z: number, luar = 0.005) => v3(permukaan(y, z) + luar, y, z);
  const nombor = pelekat((u, v) => tampal(lerp(0.655, 0.565, v) - 0.055 * u, lerp(0.34, 0.03, u) - 0.02 * v), "250");
  // Dua jalur condong yang mengikut garis bawah pelindung.
  const jalur = (y: number, tebal: number, z0: number, z1: number) =>
    dua(
      helaian(
        (u, v) => {
          const z = lerp(z0, z1, u);
          return tampal(y + 0.42 * (z - 0.15) - tebal * v * (1 - 0.6 * u), z, 0.004);
        },
        0.0006,
        18,
        2,
      ),
    );

  const teras = [
    // Isi hidung dan ruang radiator di belakang tayar hadapan.
    sapu(
      [
        [0.87, 0.36, 0.13, 0.05],
        [0.84, 0.47, 0.14, 0.05],
        [0.81, 0.58, 0.11, 0.045],
        [0.775, 0.69, 0.045, 0.028],
      ],
      2.6,
      20,
    ),
    sapu(
      [
        [0.82, 0.3, 0.14, 0.07],
        [0.68, 0.29, 0.16, 0.075],
        [0.52, 0.25, 0.16, 0.075],
        [0.38, 0.18, 0.13, 0.08],
        [0.3, 0.08, 0.09, 0.05],
      ],
      3,
      24,
    ),
    ...Array.from({ length: 9 }, (_, i) =>
      kotak(0.25, 0.005, 0.012, 0.002).translate(0, 0.5 + i * 0.024, 0.33 + i * 0.0048),
    ),
    // Perut di antara dua pelindung.
    sapu(
      [
        [0.28, 0.27, 0.085, 0.025],
        [0.262, 0.1, 0.095, 0.03],
        [0.262, -0.08, 0.085, 0.028],
      ],
      3,
      12,
    ),
    // Rangka ekor dan ruang di bawah pelana.
    sapu(
      [
        [0.79, -0.04, 0.1, 0.06],
        [0.775, -0.2, 0.1, 0.05],
        [0.79, -0.34, 0.11, 0.045],
        [0.85, -0.52, 0.1, 0.045],
        [0.915, -0.7, 0.072, 0.03],
        [0.945, -0.84, 0.03, 0.014],
      ],
      3,
      28,
    ),
  ];
  const pelana = [
    sapu(
      [
        [0.862, -0.105, 0.05, 0.02],
        [0.838, -0.15, 0.1, 0.036],
        [0.823, -0.23, 0.134, 0.037],
        [0.826, -0.32, 0.136, 0.038],
        [0.848, -0.395, 0.116, 0.04],
        [0.872, -0.43, 0.07, 0.022],
      ],
      3,
      34,
    ),
    sapu(
      [
        [0.9, -0.445, 0.06, 0.016],
        [0.916, -0.49, 0.098, 0.034],
        [0.932, -0.59, 0.098, 0.032],
        [0.95, -0.7, 0.08, 0.024],
        [0.962, -0.765, 0.04, 0.008],
      ],
      3,
      26,
    ),
  ];
  const blok = [
    kotak(0.24, 0.24, 0.3, 0.05).translate(0, 0.4, 0),
    kotak(0.2, 0.16, 0.2, 0.03).rotateX(0.3).translate(0, 0.58, 0.06),
    x(0.085, 0.31, 40).translate(0, 0.37, -0.03),
    x(0.058, 0.325, 36).translate(0, 0.37, -0.03),
    x(0.06, 0.29, 36).translate(0, 0.42, -0.15),
    // Rangka dari kolar ke pangsi lengan ayun, dan penyerap hentak di tengah.
    ...paipDua([v3(0.165, 0.74, 0.08), v3(0.155, 0.62, -0.06), v3(0.128, 0.43, -0.14)], 0.024, 20, 12),
    ...paipDua([v3(0.135, 0.6, -0.09), v3(0.118, 0.7, -0.22), v3(0.105, 0.79, -0.36)], 0.0135, 18, 10),
    tiub(v3(0, 0.72, -0.2), v3(0, 0.4, -0.25), 0.03, 16),
  ];
  const bolt = [1, -1].flatMap((s) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return x(0.0055, 0.008, 8).translate(s * 0.157, 0.37 + Math.sin(a) * 0.073, -0.03 + Math.cos(a) * 0.073);
    }),
  );
  const hala = v3(-0.05, 0.2, -0.42).normalize();
  const pusing = (g: THREE.BufferGeometry) =>
    g
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), hala))
      .scale(1, 1.12, 1)
      .translate(-0.15, 0.225, -0.27);
  const larik = (titik: [number, number][]) =>
    pusing(
      new THREE.LatheGeometry(
        titik.map(([r, y]) => new THREE.Vector2(r, y)),
        30,
      ),
    );

  const tetap = new THREE.Group();
  tetap.name = "badan-sport-250";
  tetap.add(
    new THREE.Mesh(satu(panelCat), cat),
    new THREE.Mesh(satu(panelHitam), kilat),
    ...(nombor?.mesh ?? []),
    new THREE.Mesh(
      satu([
        ...teras,
        larik([
          [0.018, 0],
          [0.034, 0.03],
          [0.054, 0.09],
          [0.058, 0.17],
          [0.058, 0.36],
          [0.052, 0.39],
        ]),
        // Lengan ayun, pelindung rantai dan sepatbor kecil di atas tayar belakang.
        ...[1, -1].flatMap((s) => [
          kotak(0.03, 0.06, 0.5, 0.012)
            .rotateX(-0.12)
            .translate(s * 0.094, 0.325, -0.39),
          tiub(v3(s * 0.12, 0.43, -0.13), v3(s * 0.158, 0.318, -0.116), 0.012, 10),
          tiub(v3(s * 0.158, 0.318, -0.116), v3(s * 0.232, 0.318, -0.116), 0.0125, 16),
          tiub(v3(s * 0.1, 0.79, -0.35), v3(s * 0.128, 0.49, -0.39), 0.0105, 12),
          tiub(v3(s * 0.112, 0.6, -0.16), v3(s * 0.128, 0.49, -0.39), 0.0095, 12),
          tiub(v3(s * 0.128, 0.49, -0.39), v3(s * 0.2, 0.49, -0.4), 0.0115, 14),
          // Cermin duduk pada hidung, bukan pada hendal.
          telur(0.074, 0.04, 0.016, s * 0.31, 1.098, 0.486),
        ]),
        ...paipDua([v3(0.15, 0.945, 0.53), v3(0.2, 0.99, 0.53), v3(0.265, 1.075, 0.498)], 0.0075, 18, 10),
        kotak(0.02, 0.03, 0.4, 0.01).rotateX(-0.06).translate(0.11, 0.4, -0.4),
        ...sepatborTajam(0.316, 0.066, 62, 128, BELAKANG),
        // Lidah pemegang plat.
        kotak(0.1, 0.03, 0.16, 0.012)
          .rotateX(0.5)
          .translate(0, 0.885, -0.82),
        kotak(0.08, 0.2, 0.02, 0.008).rotateX(0.4).translate(0, 0.8, -0.885),
        kotak(0.17, 0.022, 0.018, 0.007).translate(0, 0.83, -0.885),
      ]),
      gelap,
    ),
    new THREE.Mesh(satu(pelana), jok),
    new THREE.Mesh(satu(blok), enjin),
    new THREE.Mesh(
      satu([
        ...bolt,
        larik([
          [0.054, 0.385],
          [0.054, 0.405],
          [0.044, 0.42],
          [0.022, 0.422],
          [0.02, 0.39],
        ]),
        paip(
          [
            v3(-0.03, 0.55, 0.22),
            v3(-0.05, 0.38, 0.27),
            v3(-0.08, 0.25, 0.2),
            v3(-0.12, 0.2, 0.02),
            v3(-0.145, 0.2, -0.15),
            v3(-0.15, 0.225, -0.272),
          ],
          0.0165,
          46,
          14,
        ),
        // Pelindung tumit, rantai dan pautan kaki.
        ...[1, -1].map((s) =>
          kotak(0.005, 0.13, 0.075, 0.002)
            .rotateX(0.45)
            .translate(s * 0.148, 0.385, -0.165),
        ),
        ...[0.372, 0.265].map((y) => tiub(v3(0.122, y, -0.15), v3(0.122, y - 0.005, -0.614), 0.0055, 8)),
        ...[1, -1].map((s) =>
          paip([v3(s * 0.15, 0.32, -0.12), v3(s * 0.172, 0.305, -0.04), v3(s * 0.186, 0.31, 0.03)], 0.006, 14, 8),
        ),
        x(0.0125, 0.24).translate(0, BELAKANG.y, BELAKANG.z),
      ]),
      logam,
    ),
    new THREE.Mesh(satu([...jalur(0.51, 0.02, 0.3, 0.0), ...jalur(0.482, 0.009, 0.28, -0.01)]), merah),
    new THREE.Mesh(satu(dua(helaian(potong(ekorBawah, 0.3, 0.96, 0.42, 0.56, 0.003), 0.0005, 26, 2))), putih),
    new THREE.Mesh(
      satu([
        ...[1, -1].flatMap((s) => [
          telur(0.03, 0.013, 0.018, s * 0.1, 0.83, -0.888),
          telur(0.026, 0.013, 0.022, s * 0.212, 0.775, 0.44),
        ]),
      ]),
      jingga,
    ),
    new THREE.Mesh(satu(dua(panel(potong(lampu, 0.14, 0.62, 0.1, 0.88, 0), true, 20, 6))), kanta),
    new THREE.Mesh(
      satu([
        ...dua(panel(depankan(potong(lampu, 0.2, 0.4, 0.34, 0.8, 0), 0.003), true, 10, 5)),
        // Jalur siang di bawah kening.
        ...dua(panel(depankan(potong(lampu, 0.16, 0.6, 0.12, 0.22, 0), 0.003), true, 18, 2)),
      ]),
      depan,
    ),
    new THREE.Mesh(
      sapu(
        [
          [0.935, -0.835, 0.05, 0.012],
          [0.94, -0.886, 0.042, 0.018],
          [0.942, -0.908, 0.024, 0.008],
        ],
        3,
        10,
      ),
      ekor,
    ),
    new THREE.Mesh(satu(dua(panel(skrin, false, 24, 14, 0.003))), kaca),
  );

  const hendal = new THREE.Group();
  hendal.add(
    new THREE.Mesh(
      satu([
        ...sepatborTajam(0.306, 0.07, 22, 158, DEPAN),
        // Kaki sepatbor yang memeluk garpu.
        ...dua(
          panel(
            (u, v) => {
              const y = lerp(0.545, 0.4, u);
              return v3(
                0.074 + 0.018 * Math.sin(Math.PI * v),
                y,
                garpu(y) + lerp(0.055 - 0.025 * u, -0.045 + 0.02 * u, v),
              );
            },
            false,
            10,
            8,
          ),
        ),
      ]),
      cat,
    ),
    new THREE.Mesh(
      satu([
        ...[1, -1].flatMap((s) => [
          tiub(v3(s * 0.104, 0.262, garpu(0.262)), v3(s * 0.104, 0.52, garpu(0.52)), 0.025, 20),
          kotak(0.04, 0.056, 0.06, 0.012).translate(s * 0.1, DEPAN.y, DEPAN.z),
          tiub(v3(s * 0.212, 0.9636, 0.4056), v3(s * 0.4, 0.941, 0.352), 0.0168, 18),
          telur(0.006, 0.0185, 0.0185, s * 0.402, 0.9408, 0.3515),
          kotak(0.04, 0.034, 0.036, 0.009).translate(s * 0.196, 0.966, 0.41),
          // Angkup brek empat omboh pada kedua-dua cakera.
          kotak(0.026, 0.095, 0.05, 0.011)
            .rotateX(-0.45)
            .translate(s * 0.078, 0.37, garpu(0.37) - 0.055),
        ]),
        ...paipDua([v3(0.1, 0.972, 0.418), v3(0.15, 0.972, 0.42), v3(0.4, 0.941, 0.352)], 0.0112, 18, 12),
        kotak(0.26, 0.03, 0.07, 0.012)
          .rotateX(-0.27)
          .translate(0, 0.94, garpu(0.94) + 0.06),
        kotak(0.25, 0.04, 0.07, 0.014).rotateX(-0.27).translate(0, 0.74, garpu(0.74)),
      ]),
      gelap,
    ),
    new THREE.Mesh(
      satu([
        ...[1, -1].map((s) => tiub(v3(s * 0.104, 0.5, garpu(0.5)), v3(s * 0.104, 0.965, garpu(0.965)), 0.0195, 18)),
        x(0.013, 0.24).translate(0, DEPAN.y, DEPAN.z),
        ...paipDua([v3(0.205, 0.962, 0.436), v3(0.27, 0.95, 0.436), v3(0.375, 0.934, 0.394)], 0.0052, 16, 8),
      ]),
      logam,
    ),
  );
  return {
    tetap,
    hendal,
    depan,
    ekor,
    bahan: [
      cat,
      kilat,
      kaca,
      ...(nombor ? [nombor.bahan] : []),
      ...[gelap, jok, enjin, logam, putih, merah, jingga, kanta],
      depan,
      ekor,
    ],
  };
}
