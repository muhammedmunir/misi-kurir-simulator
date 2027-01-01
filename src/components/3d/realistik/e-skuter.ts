/**
 * E-Skuter: skuter elektrik bandar. Perisai rata dengan lampu LED bulat, lantai kaki rendah di atas bateri, badan
 * belakang berlipatan tegas dan motor pada hab roda. Semuanya dilukis dengan kod.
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

const DEPAN = { y: 0.2312, z: 0.6699 };
const BELAKANG = { y: 0.2502, z: -0.577 };
const { lerp } = THREE.MathUtils;
const x = (r: number, p: number, sisi = 32) => new THREE.CylinderGeometry(r, r, p, sisi).rotateZ(Math.PI / 2);
const garpu = (y: number) => 0.6699 - 0.3309 * (y - 0.2312);
const dua = (g: THREE.BufferGeometry) => [g, cermin(g)];

// Perisai hadapan: tengah, lipatan panel tengah, bucu luar, dan tepi yang membelok ke arah kaki.
const TENGAH = garis([
  [0, 1.0, 0.392],
  [0, 0.9, 0.446],
  [0, 0.78, 0.492],
  [0, 0.66, 0.514],
  [0, 0.555, 0.506],
]);
const LIPAT = garis([
  [0.078, 0.997, 0.384],
  [0.092, 0.9, 0.433],
  [0.104, 0.78, 0.478],
  [0.114, 0.66, 0.498],
  [0.118, 0.55, 0.488],
]);
const BUCU = garis([
  [0.142, 0.988, 0.352],
  [0.176, 0.9, 0.386],
  [0.2, 0.78, 0.414],
  [0.214, 0.66, 0.428],
  [0.214, 0.525, 0.416],
]);
const TEPI = garis([
  [0.15, 0.982, 0.312],
  [0.184, 0.9, 0.332],
  [0.208, 0.78, 0.35],
  [0.221, 0.66, 0.358],
  [0.22, 0.52, 0.345],
]);
// Skirt gelap dari bawah perisai, menyusur lantai, ke bawah badan belakang.
const SKIRT_ATAS = garis([
  [0.214, 0.525, 0.416],
  [0.219, 0.47, 0.335],
  [0.212, 0.41, 0.235],
  [0.204, 0.388, 0.1],
  [0.19, 0.392, -0.04],
  [0.18, 0.43, -0.16],
  [0.182, 0.468, -0.27],
]);
const SKIRT_BAWAH = garis([
  [0.18, 0.44, 0.43],
  [0.19, 0.36, 0.34],
  [0.186, 0.3, 0.22],
  [0.178, 0.282, 0.08],
  [0.168, 0.288, -0.06],
  [0.156, 0.33, -0.18],
  [0.15, 0.4, -0.27],
]);
// Badan di bawah pelana.
const BADAN_ATAS = garis([
  [0.108, 0.786, 0.012],
  [0.136, 0.792, -0.12],
  [0.146, 0.8, -0.32],
  [0.134, 0.815, -0.53],
  [0.1, 0.826, -0.71],
  [0.034, 0.83, -0.822],
]);
const BADAN_LIPAT = garis([
  [0.128, 0.66, 0.022],
  [0.166, 0.668, -0.11],
  [0.187, 0.69, -0.31],
  [0.174, 0.722, -0.53],
  [0.126, 0.756, -0.71],
  [0.042, 0.776, -0.838],
]);
const BADAN_BAWAH = garis([
  [0.136, 0.4, 0.0],
  [0.172, 0.418, -0.11],
  [0.184, 0.47, -0.3],
  [0.166, 0.575, -0.53],
  [0.116, 0.654, -0.71],
  [0.036, 0.7, -0.832],
]);

export function buatESkuter(warna = "#126a66"): BadanDua {
  const cat = new THREE.MeshPhysicalMaterial({
    color: warna,
    metalness: 0.2,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const kilat = new THREE.MeshPhysicalMaterial({
    color: "#101113",
    roughness: 0.3,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const gelap = new THREE.MeshStandardMaterial({ color: "#1c1d1f", roughness: 0.68 });
  const kelabu = new THREE.MeshStandardMaterial({ color: "#3a3d40", roughness: 0.74 });
  const jok = new THREE.MeshStandardMaterial({ color: "#181819", roughness: 0.82 });
  const logam = new THREE.MeshStandardMaterial({ color: "#a8adb0", metalness: 1, roughness: 0.32 });
  const putih = new THREE.MeshStandardMaterial({ color: "#e6e8e6", roughness: 0.4 });
  const merah = new THREE.MeshStandardMaterial({ color: "#b3201b", roughness: 0.4 });
  const jingga = new THREE.MeshStandardMaterial({ color: "#c96a12", roughness: 0.14 });
  const kanta = new THREE.MeshStandardMaterial({ color: "#5d666c", roughness: 0.1, metalness: 0.5 });
  const depan = new THREE.MeshStandardMaterial({ color: "#eef3f4", roughness: 0.1, emissive: "#f2f4ff" });
  const ekor = new THREE.MeshStandardMaterial({ color: "#8d0f0b", roughness: 0.18, emissive: "#ff1a0c" });

  const lipatBadan = antara(BADAN_LIPAT, BADAN_BAWAH, 0.004);
  // Lampu bulat tertanam pada panel tengah, menghadap sedikit ke atas.
  const lampu = (g: THREE.BufferGeometry, keluar = 0) =>
    g
      .rotateX(Math.PI / 2)
      .translate(0, 0, keluar)
      .rotateX(-0.27)
      .translate(0, 0.752, 0.494);
  const gelang = (r: number, tebal: number) => new THREE.TorusGeometry(r, tebal, 12, 48);

  const tetap = new THREE.Group();
  tetap.name = "badan-e-skuter";
  const nombor = pelekat(potong(lipatBadan, 0.2, 0.52, 0.12, 0.36, 0.0025), "EV");
  tetap.add(
    new THREE.Mesh(
      satu([
        ...dua(panel(antara(TENGAH, LIPAT, 0), false, 26, 6)),
        ...dua(panel(antara(LIPAT, BUCU, 0.006), false, 26, 8)),
        ...dua(panel(antara(BUCU, TEPI, 0.003), false, 26, 4)),
        ...dua(panel(antara(BADAN_ATAS, BADAN_LIPAT, 0.004), true, 34, 7)),
        ...dua(panel(potong(lipatBadan, 0, 1, 0, 0.72, 0), true, 34, 7)),
      ]),
      cat,
    ),
    new THREE.Mesh(
      satu([
        // Panel hitam licin di sekeliling lampu, dan cincinnya.
        ...dua(
          helaian(
            (u, v) => {
              const p = antara(TENGAH, LIPAT)(lerp(0.34, 0.93, u), v * 0.86);
              return p.add(v3(0, 0.001, 0.004));
            },
            0.003,
            18,
            6,
          ),
        ),
        lampu(new THREE.CylinderGeometry(0.079, 0.086, 0.034, 48), 0.008),
        ...dua(panel(potong(lipatBadan, 0, 1, 0.72, 1, 0.001), true, 34, 3)),
      ]),
      kilat,
    ),
    ...(nombor?.mesh ?? []),
    new THREE.Mesh(
      satu([
        ...dua(panel(antara(SKIRT_ATAS, SKIRT_BAWAH, 0.006), true, 40, 7)),
        // Sebelah dalam perisai dan dinding hadapan badan pelana.
        helaian(
          (u, v) => {
            const p = TEPI.getPoint(v);
            const s = 1 - u * 2;
            return v3(s * (p.x - 0.004), p.y - 0.004, p.z - 0.002 - 0.018 * (1 - s ** 4));
          },
          0.006,
          24,
          20,
        ),
        // Bucu atas perisai dan leher stereng.
        sapu(
          [
            [0.985, 0.35, 0.146, 0.012],
            [0.996, 0.35, 0.11, 0.022],
            [1.004, 0.348, 0.05, 0.02],
          ],
          3,
          6,
        ),
        // Lantai kaki di atas peti bateri.
        kotak(0.385, 0.06, 0.4, 0.02).translate(0, 0.366, 0.15),
        kotak(0.33, 0.1, 0.5, 0.03).translate(0, 0.32, 0.08),
        sapu(
          [
            [0.36, 0.335, 0.2, 0.03],
            [0.45, 0.352, 0.205, 0.03],
            [0.54, 0.36, 0.205, 0.03],
          ],
          4,
          8,
        ),
        // Ruang roda hadapan dan isi badan belakang.
        kotak(0.33, 0.2, 0.03, 0.012)
          .rotateX(-0.25)
          .translate(0, 0.49, 0.41),
        sapu(
          [
            [0.6, 0.005, 0.12, 0.19],
            [0.61, -0.12, 0.155, 0.18],
            [0.65, -0.3, 0.165, 0.15],
            [0.71, -0.52, 0.15, 0.1],
            [0.75, -0.7, 0.1, 0.066],
            [0.775, -0.805, 0.03, 0.036],
          ],
          4,
          30,
        ),
        // Pemegang plat dan sepatbor belakang.
        kotak(0.11, 0.24, 0.022, 0.01)
          .rotateX(0.24)
          .translate(0, 0.615, -0.838),
        ...sepatborTajam(0.285, 0.06, 95, 168, BELAKANG),
        // Lengan ayun di kedua-dua belah.
        ...[1, -1].map((s) =>
          kotak(0.026, 0.05, 0.42, 0.012)
            .rotateX(0.14)
            .translate(s * 0.108, 0.286, -0.4),
        ),
        x(0.026, 0.2).translate(0, 0.318, -0.2),
      ]),
      gelap,
    ),
    new THREE.Mesh(
      satu([
        // Alas getah lantai dan sirip hab motor.
        ...Array.from({ length: 6 }, (_, i) => kotak(0.26, 0.006, 0.014, 0.002).translate(0, 0.398, 0.02 + i * 0.044)),
        x(0.112, 0.112, 40).translate(0, BELAKANG.y, BELAKANG.z),
        x(0.085, 0.142, 40).translate(0, BELAKANG.y, BELAKANG.z),
      ]),
      kelabu,
    ),
    Object.assign(
      new THREE.Mesh(
        sapu(
          [
            [0.79, 0.034, 0.05, 0.014],
            [0.812, 0.0, 0.1, 0.034],
            [0.82, -0.09, 0.128, 0.042],
            [0.822, -0.21, 0.142, 0.042],
            [0.832, -0.33, 0.147, 0.043],
            [0.856, -0.4, 0.142, 0.043],
            [0.868, -0.53, 0.134, 0.04],
            [0.872, -0.67, 0.108, 0.034],
            [0.866, -0.765, 0.05, 0.014],
          ],
          3.2,
          52,
        ),
        jok,
      ),
      { name: "pelana" },
    ),
    new THREE.Mesh(
      satu([
        // Pemegang pembonceng, gelang lampu dan rod penyerap hentak.
        paip(
          [
            v3(0.142, 0.822, -0.5),
            v3(0.15, 0.856, -0.62),
            v3(0.124, 0.872, -0.78),
            v3(0, 0.876, -0.848),
            v3(-0.124, 0.872, -0.78),
            v3(-0.15, 0.856, -0.62),
            v3(-0.142, 0.822, -0.5),
          ],
          0.011,
          56,
          12,
        ),
        ...[1, -1].map((s) => tiub(v3(s * 0.128, 0.6, -0.47), v3(s * 0.128, 0.27, -0.56), 0.009, 12)),
        x(0.014, 0.25).translate(0, BELAKANG.y, BELAKANG.z),
        ...dua(helaian(potong(antara(BUCU, TEPI, 0.003), 0.02, 0.98, 0.42, 0.56, 0.003), 0.0008, 24, 2)),
      ]),
      logam,
    ),
    new THREE.Mesh(
      satu(
        [1, -1].flatMap((s) =>
          Array.from({ length: 8 }, (_, i) =>
            new THREE.TorusGeometry(0.021, 0.0042, 8, 22)
              .rotateX(Math.PI / 2 - 0.27)
              .translate(s * 0.128, 0.545 - i * 0.024, -0.485 - i * 0.0065),
          ),
        ),
      ),
      merah,
    ),
    new THREE.Mesh(satu(dua(helaian(potong(lipatBadan, 0.02, 0.97, 0.02, 0.055, 0.002), 0.0006, 30, 2))), putih),
    new THREE.Mesh(
      satu([
        ...dua(panel(potong(antara(LIPAT, BUCU, 0.006), 0.72, 0.79, 0.3, 0.92, 0.002), false, 5, 10)),
        ...[1, -1].map((s) => telur(0.03, 0.013, 0.012, s * 0.092, 0.668, -0.838)),
      ]),
      jingga,
    ),
    new THREE.Mesh(lampu(new THREE.CylinderGeometry(0.058, 0.058, 0.01, 40), 0.021), kanta),
    new THREE.Mesh(
      satu([
        gelang(0.0635, 0.0062).translate(0, 0, 0.0265).rotateX(-0.27).translate(0, 0.752, 0.494),
        lampu(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 28), 0.0245).translate(0, 0.012, 0.0035),
      ]),
      depan,
    ),
    new THREE.Mesh(
      sapu(
        [
          [0.738, -0.79, 0.09, 0.012],
          [0.74, -0.835, 0.07, 0.017],
          [0.74, -0.853, 0.05, 0.01],
        ],
        3.5,
        10,
      ),
      ekor,
    ),
  );

  const hendal = new THREE.Group();
  hendal.add(
    new THREE.Mesh(satu(sepatborTajam(0.264, 0.062, 28, 152, DEPAN)), cat),
    new THREE.Mesh(
      satu([
        // Kelopak kecil di hadapan meter.
        ...dua(
          panel(
            (u, v) => {
              const a = (v * Math.PI) / 2;
              const w = lerp(0.066, 0.104, u);
              return v3(Math.sin(a) * w, lerp(1.206, 1.07, u), lerp(0.318, 0.362, u) - 0.05 * (1 - Math.cos(a)));
            },
            false,
            14,
            12,
          ),
        ),
      ]),
      kilat,
    ),
    new THREE.Mesh(
      satu([
        rentang(
          [
            [0, 1.098, 0.3, 0.046, 0.054],
            [0.07, 1.1, 0.3, 0.042, 0.048],
            [0.13, 1.105, 0.299, 0.028, 0.032],
            [0.19, 1.108, 0.297, 0.018, 0.02],
          ],
          2.5,
        ),
        tiub(v3(0, 0.985, 0.338), v3(0, 1.09, 0.304), 0.03, 20),
        ...[1, -1].flatMap((s) => [
          tiub(v3(s * 0.248, 1.107, 0.291), v3(s * 0.368, 1.104, 0.277), 0.0168, 18),
          telur(0.006, 0.0185, 0.0185, s * 0.37, 1.104, 0.2768),
          kotak(0.046, 0.036, 0.04, 0.01).translate(s * 0.224, 1.108, 0.296),
          // Cermin bulat dan but getah pada kaki garpu.
          telur(0.052, 0.052, 0.014, s * 0.3, 1.306, 0.284),
          ...Array.from({ length: 7 }, (_, i) =>
            x(0.024 - (i % 2) * 0.003, 0.001, 18)
              .rotateZ(Math.PI / 2)
              .scale(1, 16, 1)
              .rotateX(-0.32)
              .translate(s * 0.08, 0.43 + i * 0.0155, garpu(0.43 + i * 0.0155)),
          ),
          tiub(v3(s * 0.08, DEPAN.y, DEPAN.z), v3(s * 0.08, 0.43, garpu(0.43)), 0.0205, 16),
        ]),
        ...paipDua([v3(0.12, 1.106, 0.298), v3(0.2, 1.108, 0.296), v3(0.368, 1.104, 0.277)], 0.0112, 18, 12),
        ...paipDua([v3(0.214, 1.12, 0.302), v3(0.24, 1.19, 0.312), v3(0.292, 1.276, 0.296)], 0.0056, 16, 8),
        kotak(0.21, 0.034, 0.06, 0.012).rotateX(-0.32).translate(0, 0.548, garpu(0.548)),
        kotak(0.028, 0.07, 0.042, 0.01).translate(0.062, 0.3, garpu(0.3) - 0.052),
      ]),
      gelap,
    ),
    new THREE.Mesh(
      satu([
        ...[1, -1].map((s) => tiub(v3(s * 0.08, 0.52, garpu(0.52)), v3(s * 0.08, 0.6, garpu(0.6)), 0.0155, 16)),
        x(0.012, 0.2).translate(0, DEPAN.y, DEPAN.z),
        ...paipDua([v3(0.21, 1.104, 0.322), v3(0.26, 1.093, 0.334), v3(0.352, 1.09, 0.316)], 0.0052, 16, 8),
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
      ...[cat, kilat, gelap, kelabu, jok, logam, putih, merah, jingga, kanta, depan, ekor],
      ...(nombor ? [nombor.bahan] : []),
    ],
  };
}
