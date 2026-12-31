/**
 * Motor 150: kapcai sukan Malaysia. Muka tajam yang menunduk di atas roda, lampu terbelah dua di bawah penutup hendal
 * berwarna, ekor yang langsing, tayar belakang gemuk dan enjin yang terdedah. Semuanya dilukis dengan kod.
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
  rentang,
  sapu,
  satu,
  telur,
  v3,
} from "./bentuk";
import { pelekat, potong, sepatborTajam } from "./kapcai";
import { kotak, tiub } from "./kenderaan-bahagian";

const DEPAN = { y: 0.285, z: 0.64 };
const BELAKANG = { y: 0.298, z: -0.635 };
const { lerp } = THREE.MathUtils;
const x = (r: number, p: number, sisi = 28) => new THREE.CylinderGeometry(r, r, p, sisi).rotateZ(Math.PI / 2);
const garpu = (y: number) => DEPAN.z - 0.4986 * (y - DEPAN.y);
const dua = (g: THREE.BufferGeometry) => [g, cermin(g)];

// Muka hadapan: rabung menurun ke muncung, lipatan, kemudian pipi yang bertemu kepak sisi.
const RABUNG = garis([
  [0.002, 0.928, 0.35],
  [0.002, 0.878, 0.436],
  [0.002, 0.812, 0.53],
  [0.002, 0.742, 0.612],
  [0.002, 0.68, 0.655],
]);
const LIPAT_MUKA = garis([
  [0.046, 0.924, 0.338],
  [0.064, 0.868, 0.418],
  [0.064, 0.796, 0.508],
  [0.044, 0.726, 0.592],
  [0.012, 0.673, 0.648],
]);
const PIPI = garis([
  [0.116, 0.91, 0.284],
  [0.162, 0.85, 0.328],
  [0.182, 0.768, 0.388],
  [0.144, 0.69, 0.484],
  [0.036, 0.65, 0.612],
]);
const BAWAH_MUKA = garis([
  [0.1, 0.88, 0.258],
  [0.136, 0.8, 0.29],
  [0.146, 0.716, 0.34],
  [0.108, 0.64, 0.42],
  [0.026, 0.63, 0.55],
]);
// Kepak sisi: bermula di bawah pipi dan meruncing ke bawah enjin.
const KEPAK_DEPAN = garis([
  [0.146, 0.845, 0.322],
  [0.176, 0.7, 0.404],
  [0.176, 0.618, 0.414],
  [0.158, 0.515, 0.356],
  [0.142, 0.415, 0.262],
  [0.126, 0.318, 0.15],
]);
const KEPAK_LIPAT = garis([
  [0.158, 0.862, 0.262],
  [0.212, 0.715, 0.29],
  [0.22, 0.63, 0.262],
  [0.206, 0.53, 0.196],
  [0.182, 0.425, 0.112],
  [0.146, 0.322, 0.044],
]);
const KEPAK_BELAKANG = garis([
  [0.118, 0.86, 0.21],
  [0.16, 0.742, 0.146],
  [0.166, 0.676, 0.082],
  [0.166, 0.586, 0.022],
  [0.156, 0.478, -0.012],
  [0.132, 0.34, -0.02],
]);
// Ekor: bilah nipis dari bawah pelana ke hujung yang mendongak.
const EKOR_ATAS = garis([
  [0.074, 0.628, 0.02],
  [0.106, 0.69, -0.1],
  [0.122, 0.732, -0.25],
  [0.124, 0.768, -0.42],
  [0.112, 0.81, -0.6],
  [0.084, 0.85, -0.77],
  [0.034, 0.88, -0.93],
]);
const EKOR_LIPAT = garis([
  [0.084, 0.598, 0.02],
  [0.128, 0.648, -0.1],
  [0.148, 0.69, -0.25],
  [0.149, 0.73, -0.42],
  [0.131, 0.783, -0.6],
  [0.096, 0.832, -0.77],
  [0.038, 0.871, -0.936],
]);
const EKOR_BAWAH = garis([
  [0.08, 0.57, 0.022],
  [0.118, 0.606, -0.1],
  [0.134, 0.645, -0.25],
  [0.134, 0.69, -0.42],
  [0.114, 0.75, -0.6],
  [0.082, 0.808, -0.77],
  [0.03, 0.86, -0.93],
]);
const PERUT_EKOR = garis([
  [0.07, 0.52, 0.02],
  [0.104, 0.54, -0.1],
  [0.114, 0.58, -0.25],
  [0.112, 0.635, -0.42],
  [0.094, 0.71, -0.6],
  [0.066, 0.782, -0.77],
  [0.024, 0.846, -0.915],
]);
// Penutup hendal: perisai berwarna di tengah, dan satu lampu di setiap sisinya.
const TENGAH = garis([
  [0.002, 1.088, 0.262],
  [0.002, 1.036, 0.33],
  [0.002, 0.975, 0.386],
  [0.002, 0.925, 0.402],
]);
const TEPI_PERISAI = garis([
  [0.078, 1.082, 0.244],
  [0.082, 1.03, 0.306],
  [0.056, 0.97, 0.37],
  [0.006, 0.92, 0.4],
]);
const LUAR_LAMPU = garis([
  [0.102, 1.072, 0.226],
  [0.146, 1.012, 0.268],
  [0.14, 0.94, 0.324],
  [0.058, 0.886, 0.382],
]);
const LUAR_KEPALA = garis([
  [0.13, 1.058, 0.186],
  [0.176, 0.998, 0.206],
  [0.164, 0.92, 0.262],
  [0.076, 0.862, 0.338],
]);

export function buatKapcai150(warna = "#0b7ba3"): BadanDua {
  const cat = new THREE.MeshPhysicalMaterial({
    color: warna,
    metalness: 0.35,
    roughness: 0.34,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const kilat = new THREE.MeshPhysicalMaterial({
    color: "#101113",
    roughness: 0.4,
    clearcoat: 0.6,
    clearcoatRoughness: 0.24,
  });
  const gelap = new THREE.MeshStandardMaterial({ color: "#1b1c1e", roughness: 0.62 });
  const jok = new THREE.MeshStandardMaterial({ color: "#141415", roughness: 0.82 });
  const enjin = new THREE.MeshStandardMaterial({ color: "#3c3f42", metalness: 0.75, roughness: 0.46 });
  const logam = new THREE.MeshStandardMaterial({ color: "#a3a8ab", metalness: 1, roughness: 0.34 });
  const putih = new THREE.MeshStandardMaterial({ color: "#e6e8e8", roughness: 0.4 });
  const jingga = new THREE.MeshStandardMaterial({ color: "#c96a12", roughness: 0.14 });
  // Kanta gelap: pemantulnya yang menyala, seperti lampu berkembar motor sebenar.
  const kanta = new THREE.MeshStandardMaterial({ color: "#39424a", roughness: 0.08, metalness: 0.4 });
  const depan = new THREE.MeshStandardMaterial({ color: "#dfe7ea", roughness: 0.07, emissive: "#f2f4ff" });
  const ekor = new THREE.MeshStandardMaterial({ color: "#8d0f0b", roughness: 0.18, emissive: "#ff1a0c" });

  const pipi = antara(LIPAT_MUKA, PIPI, -0.007);
  const kepak = antara(KEPAK_DEPAN, KEPAK_LIPAT, 0.004);
  const kepakBelakang = antara(KEPAK_LIPAT, KEPAK_BELAKANG, 0.004);
  const ekorAtas = antara(EKOR_ATAS, EKOR_LIPAT, 0.003);
  const ekorBawah = antara(EKOR_LIPAT, EKOR_BAWAH, 0.002);

  // Teras gelap di sebalik panel, supaya celah tidak menunjukkan jalan di belakangnya.
  const teras = [
    sapu(
      [
        [0.9, 0.29, 0.085, 0.03],
        [0.82, 0.34, 0.122, 0.055],
        [0.73, 0.39, 0.118, 0.055],
        [0.655, 0.45, 0.07, 0.03],
      ],
      2.6,
      22,
    ),
    // Radiator di belakang roda hadapan.
    kotak(0.2, 0.2, 0.05, 0.012)
      .rotateX(-0.3)
      .translate(0, 0.53, 0.29),
    ...Array.from({ length: 7 }, (_, i) =>
      kotak(0.19, 0.005, 0.012, 0.002)
        .rotateX(-0.3)
        .translate(0, 0.455 + i * 0.025, 0.294 + i * 0.0078),
    ),
    sapu(
      [
        [0.585, 0.02, 0.06, 0.04],
        [0.62, -0.12, 0.096, 0.07],
        [0.675, -0.38, 0.106, 0.07],
        [0.76, -0.62, 0.086, 0.042],
        [0.835, -0.85, 0.036, 0.014],
      ],
      3,
      28,
    ),
  ];
  const panelCat = [
    ...dua(panel(antara(RABUNG, LIPAT_MUKA, 0.002))),
    ...dua(panel(pipi)),
    ...dua(panel(kepak, false, 32, 7)),
    ...dua(panel(kepakBelakang, false, 32, 6)),
    ...dua(panel(ekorAtas, true, 40, 6)),
    ...dua(panel(ekorBawah, true, 40, 5)),
    helaian(
      (u, v) => {
        const p = EKOR_ATAS.getPoint(lerp(0.76, 1, u));
        return v3(p.x * (1 - 2 * v), p.y + 0.012 * Math.sin(Math.PI * v), p.z);
      },
      0.004,
      14,
      12,
    ),
  ];
  const panelHitam = [
    ...dua(panel(antara(PIPI, BAWAH_MUKA))),
    // Celah lampu kecil di bawah pipi, dan sisipan hitam pada kepak.
    ...dua(panel(potong(pipi, 0.6, 0.96, 0.7, 0.98, 0.002), false, 16, 3)),
    ...dua(panel(potong(kepakBelakang, 0.66, 0.99, 0.02, 1, 0.002), false, 14, 6)),
    ...dua(panel(antara(EKOR_BAWAH, PERUT_EKOR, 0.004), true, 36, 5)),
  ];
  const jalur = [
    ...dua(helaian(potong(pipi, 0.1, 0.62, 0.62, 0.7), 0.0005, 20, 2)),
    ...dua(helaian(potong(ekorBawah, 0.16, 0.94, 0.3, 0.48), 0.0005, 30, 2)),
  ];
  // Nombor diunjur dari sisi ke atas kepak, condong mengikut garis bawahnya.
  const permukaan = [kepak, kepakBelakang].flatMap((f) =>
    Array.from({ length: 41 * 13 }, (_, i) => f(Math.floor(i / 13) / 40, (i % 13) / 12)),
  );
  const pada = (y: number, z: number) => {
    let [dekat, jarak] = [permukaan[0], Number.POSITIVE_INFINITY];
    for (const p of permukaan) {
      const d = (p.y - y) ** 2 + (p.z - z) ** 2;
      if (d < jarak) [dekat, jarak] = [p, d];
    }
    return dekat.x;
  };
  const nombor = pelekat((u, v) => {
    const y = lerp(0.655, 0.575, v) - 0.03 * u;
    const z = lerp(0.35, 0.06, u) - 0.02 * v;
    return v3(pada(y, z) + 0.006, y, z);
  }, "150");

  const pelana = sapu(
    [
      [0.688, 0.005, 0.044, 0.024],
      [0.722, -0.04, 0.082, 0.05],
      [0.738, -0.15, 0.112, 0.058],
      [0.738, -0.28, 0.126, 0.058],
      [0.752, -0.4, 0.124, 0.058],
      [0.8, -0.49, 0.112, 0.055],
      [0.83, -0.6, 0.1, 0.045],
      [0.85, -0.73, 0.082, 0.036],
      [0.868, -0.81, 0.06, 0.02],
      [0.872, -0.832, 0.03, 0.008],
    ],
    3,
    54,
  );
  // Terowong di antara lutut: rendah, supaya kaki melangkah seperti kapcai.
  const terowong = sapu(
    [
      [0.83, 0.3, 0.07, 0.04],
      [0.74, 0.255, 0.084, 0.07],
      [0.655, 0.18, 0.08, 0.084],
      [0.6, 0.08, 0.074, 0.08],
      [0.615, -0.03, 0.078, 0.07],
      [0.64, -0.12, 0.06, 0.05],
    ],
    2.8,
    34,
  );

  const silinder: THREE.BufferGeometry[] = [];
  // Silinder condong ke hadapan dengan sirip nipis di sekelilingnya.
  for (let i = 0; i < 6; i++) silinder.push(kotak(0.128, 0.007, 0.122, 0.002).translate(0, 0.045 + i * 0.015, 0));
  silinder.push(
    kotak(0.1, 0.15, 0.096, 0.01).translate(0, 0.07, 0),
    kotak(0.136, 0.075, 0.13, 0.018).translate(0, 0.17, 0),
  );
  for (const g of silinder) g.rotateX(0.62).translate(0, 0.395, 0.03);
  const kotakEnjin = [
    kotak(0.19, 0.19, 0.3, 0.05).translate(0, 0.345, -0.07),
    x(0.092, 0.236, 40).translate(0, 0.335, -0.015),
    x(0.07, 0.222, 40).translate(0, 0.35, -0.14),
    x(0.052, 0.252, 36).translate(0, 0.335, -0.015),
    // Tapak kaki dan rangka yang memegangnya.
    ...[1, -1].map((s) => tiub(v3(s * 0.112, 0.33, -0.16), v3(s * 0.135, 0.285, -0.1), 0.012, 12)),
  ];
  const bolt = [1, -1].flatMap((s) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return x(0.0055, 0.008, 8).translate(s * 0.12, 0.335 + Math.sin(a) * 0.08, -0.015 + Math.cos(a) * 0.08);
    }),
  );
  // Peredam pendek yang mendongak, dengan penutup di hujungnya.
  const hala = v3(-0.03, 0.2, -0.42).normalize();
  const peredam = new THREE.LatheGeometry(
    [
      [0.016, 0],
      [0.03, 0.03],
      [0.05, 0.09],
      [0.056, 0.16],
      [0.056, 0.37],
      [0.05, 0.4],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    30,
  )
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), hala))
    .translate(-0.145, 0.262, -0.31);
  const hujungPeredam = new THREE.LatheGeometry(
    [
      [0.052, 0.395],
      [0.052, 0.415],
      [0.042, 0.43],
      [0.02, 0.432],
      [0.018, 0.4],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    30,
  )
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), hala))
    .translate(-0.145, 0.262, -0.31);

  const tetap = new THREE.Group();
  tetap.name = "badan-kapcai-150";
  tetap.add(
    new THREE.Mesh(satu(panelCat), cat),
    new THREE.Mesh(satu(panelHitam), kilat),
    ...(nombor?.mesh ?? []),
    new THREE.Mesh(
      satu([
        ...teras,
        terowong,
        // Bawah pelana, ruang di atas tayar dan lidah pemegang plat.
        kotak(0.15, 0.05, 0.46, 0.02)
          .rotateX(0.2)
          .translate(0, 0.66, -0.4),
        kotak(0.1, 0.045, 0.24, 0.018).rotateX(0.26).translate(0, 0.79, -0.79),
        kotak(0.085, 0.2, 0.022, 0.008).rotateX(0.42).translate(0, 0.725, -0.925),
        kotak(0.17, 0.024, 0.02, 0.008).translate(0, 0.752, -0.925),
        peredam,
        // Lengan ayun kotak, pelindung rantai dan sepatbor kecil di belakang enjin.
        ...[1, -1].map((s) =>
          kotak(0.026, 0.05, 0.5, 0.012)
            .rotateX(-0.09)
            .translate(s * 0.086, 0.32, -0.41),
        ),
        kotak(0.02, 0.03, 0.4, 0.01).rotateX(-0.03).translate(0.1, 0.392, -0.42),
        kotak(0.12, 0.012, 0.2, 0.005).rotateX(0.55).translate(0, 0.575, -0.42),
        ...[1, -1].map((s) => tiub(v3(s * 0.135, 0.285, -0.1), v3(s * 0.232, 0.285, -0.1), 0.0135, 16)),
        ...[1, -1].map((s) => tiub(v3(s * 0.11, 0.41, -0.4), v3(s * 0.2, 0.41, -0.42), 0.012, 14)),
        ...[1, -1].map((s) => tiub(v3(s * 0.09, 0.56, -0.3), v3(s * 0.112, 0.41, -0.4), 0.011, 12)),
        kotak(0.045, 0.014, 0.03, 0.006).translate(0.165, 0.292, 0.05),
        kotak(0.045, 0.014, 0.045, 0.006).translate(-0.17, 0.288, 0.055),
        // Pemegang pembonceng di hujung pelana.
        paip(
          [
            v3(0.092, 0.83, -0.6),
            v3(0.112, 0.874, -0.72),
            v3(0.092, 0.905, -0.86),
            v3(0, 0.912, -0.9),
            v3(-0.092, 0.905, -0.86),
            v3(-0.112, 0.874, -0.72),
            v3(-0.092, 0.83, -0.6),
          ],
          0.0115,
          56,
          12,
        ),
      ]),
      gelap,
    ),
    new THREE.Mesh(pelana, jok),
    new THREE.Mesh(satu([...silinder, ...kotakEnjin]), enjin),
    new THREE.Mesh(
      satu([
        ...bolt,
        hujungPeredam,
        paip(
          [
            v3(-0.01, 0.46, 0.15),
            v3(-0.025, 0.36, 0.215),
            v3(-0.06, 0.24, 0.17),
            v3(-0.1, 0.2, 0.02),
            v3(-0.13, 0.215, -0.16),
            v3(-0.145, 0.262, -0.312),
          ],
          0.0145,
          50,
          14,
        ),
        // Rantai di sebelah kiri, dan pautan gear serta brek kaki.
        ...[0.352, 0.27].map((y) => tiub(v3(0.112, y, -0.15), v3(0.112, y - 0.01, -0.635), 0.0055, 8)),
        paip([v3(0.12, 0.3, -0.06), v3(0.15, 0.295, 0), v3(0.162, 0.288, 0.05)], 0.0062, 14, 8),
        paip([v3(-0.12, 0.29, -0.09), v3(-0.158, 0.275, -0.02), v3(-0.168, 0.28, 0.055)], 0.0062, 14, 8),
        x(0.011, 0.24).translate(0, BELAKANG.y, BELAKANG.z),
      ]),
      logam,
    ),
    new THREE.Mesh(satu(jalur), putih),
    new THREE.Mesh(
      satu([
        // Isyarat hadapan dalam kepak, dan isyarat belakang pada tangkai pendek.
        ...dua(panel(potong(kepak, 0.31, 0.375, 0.04, 0.72, 0.004), false, 8, 8)),
        ...[1, -1].map((s) => telur(0.03, 0.013, 0.02, s * 0.1, 0.752, -0.928)),
      ]),
      jingga,
    ),
    new THREE.Mesh(
      sapu(
        [
          [0.836, -0.86, 0.06, 0.012],
          [0.838, -0.915, 0.05, 0.02],
          [0.836, -0.94, 0.03, 0.01],
        ],
        3,
        10,
      ),
      ekor,
    ),
  );

  const hendal = new THREE.Group();
  const lampu = antara(TEPI_PERISAI, LUAR_LAMPU, 0);
  const perisai = antara(TENGAH, TEPI_PERISAI);
  const depankan = (f: ReturnType<typeof antara>, dz: number) => (u: number, v: number) => f(u, v).add(v3(0, 0, dz));
  hendal.add(
    new THREE.Mesh(
      satu(
        dua(
          panel(
            depankan((u, v) => perisai(lerp(0.02, 0.92, u), v * 0.95), 0.007),
            false,
            20,
            8,
          ),
        ),
      ),
      cat,
    ),
    new THREE.Mesh(
      satu([
        ...dua(panel(perisai, false, 20, 8)),
        ...dua(panel(antara(LUAR_LAMPU, LUAR_KEPALA, 0.003), false, 20, 6)),
        ...dua(panel(potong(lampu, 0, 0.3, 0, 1, 0), false, 10, 6)),
        // Bingkai dalam lampu, sedikit di belakang kanta.
        ...dua(panel(depankan(potong(lampu, 0.28, 1, 0, 1, 0), -0.012), false, 14, 6)),
        ...sepatborTajam(0.322, 0.056, 28, 150, DEPAN),
      ]),
      kilat,
    ),
    new THREE.Mesh(satu(dua(panel(potong(lampu, 0.33, 0.95, 0.06, 0.94, 0), false, 18, 8))), kanta),
    new THREE.Mesh(
      satu([
        // Pemantul utama yang rendah, dan jalur nipis di sepanjang tepi luar.
        ...dua(panel(depankan(potong(lampu, 0.56, 0.86, 0.16, 0.66, 0.001), 0.003), false, 12, 6)),
        ...dua(panel(depankan(potong(lampu, 0.36, 0.92, 0.82, 0.92, 0.002), 0.002), false, 16, 2)),
      ]),
      depan,
    ),
    new THREE.Mesh(
      satu([
        // Isi kepala di belakang panel, dan penutup hendal di bawah meter.
        sapu(
          [
            [1.045, 0.17, 0.1, 0.022],
            [1.02, 0.215, 0.13, 0.048],
            [0.97, 0.28, 0.12, 0.062],
            [0.92, 0.335, 0.05, 0.04],
          ],
          2.6,
          22,
        ),
        rentang(
          [
            [0, 1.004, 0.2, 0.044, 0.085],
            [0.06, 1.004, 0.2, 0.043, 0.08],
            [0.12, 1.004, 0.206, 0.034, 0.055],
            [0.17, 1.003, 0.214, 0.024, 0.034],
            [0.2, 1.002, 0.216, 0.018, 0.022],
          ],
          2.5,
        ),
        ...[1, -1].flatMap((s) => [
          tiub(v3(s * 0.085, 0.47, garpu(0.47)), v3(s * 0.085, 0.66, garpu(0.66)), 0.0175, 18),
          tiub(v3(s * 0.262, 1.002, 0.214), v3(s * 0.386, 0.999, 0.184), 0.0168, 18),
          telur(0.006, 0.0185, 0.0185, s * 0.388, 0.999, 0.1835),
          kotak(0.05, 0.036, 0.04, 0.01).translate(s * 0.232, 1.002, 0.221),
          telur(0.068, 0.036, 0.014, s * 0.285, 1.172, 0.242),
        ]),
        ...paipDua([v3(0.1, 1, 0.226), v3(0.18, 1.004, 0.222), v3(0.386, 0.999, 0.184)], 0.0112, 20, 12),
        ...paipDua([v3(0.205, 1.014, 0.23), v3(0.236, 1.075, 0.246), v3(0.275, 1.146, 0.252)], 0.0056, 16, 8),
        // Angkup brek pada kaki garpu kiri, dan hosnya.
        kotak(0.03, 0.075, 0.042, 0.01).translate(0.062, 0.36, garpu(0.36) - 0.045),
        paip([v3(0.07, 0.4, 0.55), v3(0.1, 0.55, 0.47), v3(0.1, 0.75, 0.36)], 0.0042, 18, 8),
      ]),
      gelap,
    ),
    new THREE.Mesh(
      satu([
        ...[1, -1].flatMap((s) => [
          tiub(v3(s * 0.085, 0.262, garpu(0.262)), v3(s * 0.085, 0.5, garpu(0.5)), 0.0225, 20),
          kotak(0.036, 0.05, 0.056, 0.012).translate(s * 0.083, DEPAN.y, DEPAN.z),
        ]),
        x(0.012, 0.215).translate(0, DEPAN.y, DEPAN.z),
        ...paipDua([v3(0.215, 0.999, 0.245), v3(0.27, 0.988, 0.256), v3(0.365, 0.983, 0.226)], 0.0052, 16, 8),
        ...[1, -1].map((s) =>
          new THREE.SphereGeometry(1, 24, 12).scale(0.06, 0.03, 0.002).translate(s * 0.285, 1.172, 0.2275),
        ),
      ]),
      logam,
    ),
  );
  return {
    tetap,
    hendal,
    depan,
    ekor,
    bahan: [cat, kilat, ...(nombor ? [nombor.bahan] : []), gelap, jok, enjin, logam, putih, jingga, kanta, depan, ekor],
  };
}
