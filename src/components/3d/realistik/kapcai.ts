/** Kapcai 110: badan plastik bersambung, perisai kaki, enjin mendatar dan ekzos, semuanya dilukis dengan kod. */
import * as THREE from "three";
import { type BadanDua, helaian, paip, paipDua, sapu, satu, sepatbor, telur, v3 } from "./bentuk";
import { kotak, tiub } from "./kenderaan-bahagian";

const DEPAN = { y: 0.285, z: 0.62 };
const BELAKANG = { y: 0.285, z: -0.585 };
const { lerp } = THREE.MathUtils;
const x = (r: number, p: number, sisi = 28) => new THREE.CylinderGeometry(r, r, p, sisi).rotateZ(Math.PI / 2);
/** Kaki garpu selari dengan paksi kemudi. */
const garpu = (y: number) => DEPAN.z - 0.4986 * (y - DEPAN.y);

/** Nilai licin di antara beberapa titik kawalan yang sama jaraknya. */
const lengkung = (u: number, nilai: number[]) => {
  const t = Math.min(0.9999, Math.max(0, u)) * (nilai.length - 1);
  const i = Math.floor(t);
  const f = t - i;
  const [a, b, c, d] = [-1, 0, 1, 2].map((k) => nilai[Math.min(nilai.length - 1, Math.max(0, i + k))]);
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
};

/** Permukaan perisai kaki: u dari atas ke bawah, s dari kanan (-1) ke kiri (1). Tepinya menyapu ke belakang. */
function perisai(u: number, s: number, keluar = 0) {
  const a = Math.abs(s);
  const lebar = lengkung(u, [0.098, 0.142, 0.186, 0.212, 0.21, 0.172]);
  const sapuan = lengkung(u, [0.1, 0.15, 0.19, 0.2, 0.175, 0.12]);
  const y = lerp(0.868, 0.318, u) + 0.06 * a * a * (u - 0.3);
  const z = lerp(0.37, 0.24, u ** 0.85) - sapuan * a ** 1.9;
  return v3(s * lebar, y, z + keluar);
}

export function buatKapcai(warna = "#a30f16"): BadanDua {
  const cat = new THREE.MeshPhysicalMaterial({ color: warna, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.05 });
  const gelap = new THREE.MeshStandardMaterial({ color: "#1c1d1f", roughness: 0.58 });
  const jok = new THREE.MeshStandardMaterial({ color: "#141415", roughness: 0.82 });
  const logam = new THREE.MeshStandardMaterial({ color: "#9b9fa2", metalness: 1, roughness: 0.42 });
  const krom = new THREE.MeshStandardMaterial({ color: "#cfd3d5", metalness: 1, roughness: 0.16 });
  const putih = new THREE.MeshStandardMaterial({ color: "#e9e7e0", roughness: 0.4, side: THREE.DoubleSide });
  const jingga = new THREE.MeshStandardMaterial({ color: "#d2650c", roughness: 0.18 });
  const depan = new THREE.MeshStandardMaterial({ color: "#e9eef0", roughness: 0.08, emissive: "#fff0d2" });
  const ekor = new THREE.MeshStandardMaterial({ color: "#8d0f0b", roughness: 0.18, emissive: "#ff1a0c" });

  const muka = sapu(
    [
      [0.918, 0.3, 0.05, 0.024],
      [0.882, 0.342, 0.088, 0.05],
      [0.81, 0.376, 0.104, 0.054],
      [0.735, 0.392, 0.092, 0.044],
      [0.675, 0.392, 0.058, 0.026],
      [0.645, 0.388, 0.022, 0.01],
    ],
    2.2,
    36,
  );
  const luar = helaian((u, v) => perisai(u, v * 2 - 1), 0.004, 30, 34);
  const dalam = helaian((u, v) => perisai(lerp(0.015, 0.985, u), (v * 2 - 1) * 0.97, -0.0075), 0.006, 26, 30);
  const sisi = sapu(
    [
      [0.545, -0.005, 0.05, 0.03],
      [0.562, -0.05, 0.082, 0.078],
      [0.588, -0.15, 0.116, 0.118],
      [0.622, -0.27, 0.13, 0.118],
      [0.668, -0.42, 0.129, 0.094],
      [0.718, -0.58, 0.111, 0.066],
      [0.762, -0.73, 0.083, 0.043],
      [0.79, -0.84, 0.052, 0.022],
    ],
    3,
    48,
  );
  // Dua jalur putih pada perisai dan panel sisi, mengikut lengkung permukaan.
  const jalur = [1, -1].flatMap((s) => [
    helaian(
      (u, v) => {
        const a = lerp(0.18, 0.95, v);
        return perisai(lerp(0.3, 0.37, u) + 0.26 * a, s * a, 0.0035);
      },
      0.001,
      4,
      18,
    ),
  ]);
  const terowong = sapu(
    [
      [0.8, 0.31, 0.05, 0.045],
      [0.69, 0.262, 0.058, 0.066],
      [0.58, 0.186, 0.06, 0.076],
      [0.503, 0.075, 0.062, 0.078],
      [0.487, -0.045, 0.072, 0.084],
      [0.52, -0.16, 0.08, 0.09],
      [0.55, -0.27, 0.05, 0.05],
    ],
    2.6,
    36,
  );
  const pelana = sapu(
    [
      [0.69, -0.022, 0.03, 0.01],
      [0.722, -0.06, 0.083, 0.032],
      [0.742, -0.17, 0.114, 0.044],
      [0.744, -0.3, 0.123, 0.047],
      [0.768, -0.43, 0.12, 0.043],
      [0.792, -0.57, 0.105, 0.037],
      [0.808, -0.665, 0.076, 0.022],
      [0.812, -0.69, 0.04, 0.008],
    ],
    2.7,
    44,
  );

  const silinder: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) silinder.push(kotak(0.118, 0.108, 0.006, 0.002).translate(0, 0.352, 0.108 + i * 0.0145));
  silinder.push(
    kotak(0.09, 0.082, 0.13, 0.01).translate(0, 0.352, 0.14),
    kotak(0.124, 0.116, 0.052, 0.018).translate(0, 0.355, 0.226),
    x(0.036, 0.142).translate(0, 0.362, 0.226),
    // Bekas engkol, penutup klac di kanan dan penutup magnet di kiri.
    kotak(0.176, 0.165, 0.27, 0.045).translate(0, 0.315, -0.03),
    x(0.082, 0.226, 40).translate(0, 0.31, 0.022),
    x(0.062, 0.206, 40).translate(0, 0.32, -0.082),
    x(0.05, 0.24, 36).translate(0, 0.31, 0.022),
  );
  // Penyerap hentak belakang: batang, lilitan spring dan pangkalnya.
  const atas = v3(0.118, 0.6, -0.435);
  const bawah = v3(0.112, 0.315, -0.565);
  const spring = [1, -1].map((s) => {
    const titik: THREE.Vector3[] = [];
    for (let i = 0; i <= 150; i++) {
      const t = i / 150;
      const a = t * Math.PI * 2 * 9;
      const p = atas.clone().lerp(bawah, 0.1 + t * 0.62);
      titik.push(v3((p.x + Math.cos(a) * 0.022) * s, p.y + Math.sin(a) * 0.009, p.z + Math.sin(a) * 0.0205));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(titik), 230, 0.0042, 6);
  });
  const peredam = new THREE.LatheGeometry(
    [
      [0.014, 0],
      [0.026, 0.02],
      [0.038, 0.075],
      [0.041, 0.17],
      [0.04, 0.47],
      [0.034, 0.515],
      [0.016, 0.522],
      [0.013, 0.5],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    30,
  )
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(-0.02, 0.085, -0.52).normalize()))
    .translate(-0.142, 0.208, -0.3);

  const tetap = new THREE.Group();
  tetap.name = "badan-kapcai";
  tetap.add(
    new THREE.Mesh(satu([muka, luar, sisi]), cat),
    new THREE.Mesh(
      satu([
        dalam,
        terowong,
        sepatbor(BELAKANG, 0.325, 0.062, 62, 158),
        // Bawah pelana, lengan ayun, kotak rantai dan pemegang plat.
        kotak(0.15, 0.05, 0.42, 0.02)
          .rotateX(0.13)
          .translate(0, 0.6, -0.38),
        ...[1, -1].map((s) => tiub(v3(s * 0.07, 0.335, -0.13), v3(s * 0.078, 0.287, -0.6), 0.0155, 14)),
        kotak(0.022, 0.082, 0.53, 0.04).rotateX(-0.045).translate(0.092, 0.302, -0.35),
        kotak(0.07, 0.17, 0.014, 0.006).rotateX(0.42).translate(0, 0.71, -0.86),
        peredam,
        // Getah tempat kaki, pedal gear dan pedal brek.
        ...[1, -1].map((s) => tiub(v3(s * 0.145, 0.252, 0.02), v3(s * 0.25, 0.252, 0.02), 0.0145, 16)),
        ...[1, -1].map((s) => tiub(v3(s * 0.12, 0.3, -0.33), v3(s * 0.215, 0.3, -0.33), 0.012, 14)),
        kotak(0.045, 0.016, 0.03, 0.006).translate(0.17, 0.262, 0.165),
        kotak(0.045, 0.014, 0.05, 0.006).translate(-0.175, 0.262, 0.17),
        paip([v3(0.075, 0.235, -0.08), v3(0.13, 0.215, -0.15), v3(0.15, 0.225, -0.32)], 0.0085, 14, 10),
      ]),
      gelap,
    ),
    new THREE.Mesh(pelana, jok),
    new THREE.Mesh(
      satu([
        ...silinder,
        tiub(v3(-0.25, 0.246, 0.02), v3(0.25, 0.246, 0.02), 0.009, 12),
        paip([v3(0.12, 0.29, -0.01), v3(0.15, 0.262, 0.06), v3(0.165, 0.255, 0.165)], 0.0062, 14, 8),
        paip([v3(-0.12, 0.25, 0.01), v3(-0.16, 0.24, 0.08), v3(-0.172, 0.252, 0.165)], 0.0062, 14, 8),
        paip([v3(-0.115, 0.33, -0.07), v3(-0.16, 0.36, -0.1), v3(-0.175, 0.43, -0.13)], 0.0072, 14, 8),
      ]),
      logam,
    ),
    new THREE.Mesh(
      satu([
        paip(
          [
            v3(-0.01, 0.305, 0.235),
            v3(-0.03, 0.225, 0.238),
            v3(-0.07, 0.178, 0.16),
            v3(-0.11, 0.176, 0),
            v3(-0.135, 0.19, -0.18),
            v3(-0.142, 0.208, -0.305),
          ],
          0.0135,
          50,
          14,
        ),
        // Pelindung haba pada peredam bunyi.
        kotak(0.012, 0.042, 0.3, 0.006)
          .rotateX(0.162)
          .translate(-0.196, 0.254, -0.545),
        ...spring,
        ...[1, -1].flatMap((s) => [
          tiub(v3(atas.x * s, atas.y, atas.z), v3(bawah.x * s, bawah.y, bawah.z), 0.0105, 14),
          x(0.016, 0.03).translate(atas.x * s, atas.y, atas.z),
        ]),
        paip(
          [
            v3(0.1, 0.785, -0.52),
            v3(0.122, 0.835, -0.66),
            v3(0.098, 0.85, -0.82),
            v3(0, 0.85, -0.868),
            v3(-0.098, 0.85, -0.82),
            v3(-0.122, 0.835, -0.66),
            v3(-0.1, 0.785, -0.52),
          ],
          0.0088,
          56,
          12,
        ),
      ]),
      krom,
    ),
    new THREE.Mesh(satu(jalur), putih),
    new THREE.Mesh(satu([1, -1].flatMap((s) => [telur(0.032, 0.02, 0.022, s * 0.108, 0.752, -0.805)])), jingga),
    new THREE.Mesh(
      sapu(
        [
          [0.79, -0.79, 0.056, 0.022],
          [0.79, -0.85, 0.054, 0.026],
          [0.782, -0.878, 0.04, 0.016],
        ],
        3.2,
        10,
      ),
      ekor,
    ),
  );

  // Kepala: kelongsong lampu membalut hendal, dan garpu masuk ke bawah muka hadapan.
  const hendal = new THREE.Group();
  const kepala = sapu(
    [
      [1.004, 0.142, 0.085, 0.01],
      [0.998, 0.165, 0.118, 0.032],
      [0.985, 0.225, 0.136, 0.056],
      [0.968, 0.3, 0.127, 0.068],
      [0.955, 0.36, 0.104, 0.062],
      [0.95, 0.392, 0.084, 0.05],
    ],
    2.5,
    32,
  );
  const kaca = sapu(
    [
      [0.95, 0.385, 0.08, 0.047],
      [0.949, 0.402, 0.073, 0.042],
      [0.949, 0.414, 0.05, 0.028],
      [0.949, 0.418, 0.015, 0.008],
    ],
    2.6,
    14,
  );
  hendal.add(
    new THREE.Mesh(satu([kepala, sepatbor(DEPAN, 0.318, 0.056, 28, 172, 0.55)]), cat),
    new THREE.Mesh(
      satu([
        ...[1, -1].flatMap((s) => [
          tiub(v3(s * 0.082, 0.46, garpu(0.46)), v3(s * 0.082, 0.76, garpu(0.76)), 0.0165, 18),
          tiub(v3(s * 0.262, 1.003, 0.206), v3(s * 0.386, 1, 0.176), 0.0168, 18),
          telur(0.006, 0.0185, 0.0185, s * 0.388, 1, 0.1755),
          kotak(0.05, 0.036, 0.04, 0.01).translate(s * 0.232, 1.004, 0.216),
          // Cangkerang cermin pandang belakang.
          telur(0.07, 0.043, 0.014, s * 0.27, 1.178, 0.236),
        ]),
        ...paipDua([v3(0.1, 1, 0.232), v3(0.18, 1.006, 0.224), v3(0.386, 1, 0.176)], 0.0112, 20, 12),
        ...paipDua([v3(0.205, 1.015, 0.224), v3(0.232, 1.08, 0.238), v3(0.262, 1.15, 0.246)], 0.0052, 16, 8),
        x(0.066, 0.085, 36).translate(0, DEPAN.y, DEPAN.z),
        // Panel meter menghadap penunggang.
        new THREE.CylinderGeometry(0.056, 0.06, 0.016, 36)
          .rotateX(-0.62)
          .translate(0, 1.038, 0.205),
      ]),
      gelap,
    ),
    new THREE.Mesh(
      satu([
        ...[1, -1].flatMap((s) => [
          tiub(v3(s * 0.082, 0.262, garpu(0.262)), v3(s * 0.082, 0.5, garpu(0.5)), 0.0215, 20),
          kotak(0.036, 0.05, 0.06, 0.012).translate(s * 0.08, DEPAN.y, DEPAN.z),
        ]),
        x(0.012, 0.21).translate(0, DEPAN.y, DEPAN.z),
        ...paipDua([v3(0.215, 1.0, 0.24), v3(0.27, 0.99, 0.25), v3(0.365, 0.985, 0.218)], 0.0052, 16, 8),
      ]),
      logam,
    ),
    new THREE.Mesh(
      satu([
        ...[1, -1].map((s) =>
          new THREE.SphereGeometry(1, 24, 12).scale(0.062, 0.036, 0.002).translate(s * 0.27, 1.178, 0.2215),
        ),
        sapu(
          [
            [0.95, 0.378, 0.087, 0.053],
            [0.95, 0.394, 0.084, 0.05],
          ],
          2.6,
          4,
        ),
      ]),
      krom,
    ),
    new THREE.Mesh(satu([1, -1].map((s) => telur(0.022, 0.026, 0.036, s * 0.113, 0.952, 0.342))), jingga),
    new THREE.Mesh(kaca, depan),
  );
  return { tetap, hendal, depan, ekor, bahan: [cat, gelap, jok, logam, krom, putih, jingga, depan, ekor] };
}
