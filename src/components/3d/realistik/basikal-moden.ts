/** Basikal elektrik kurier: rangka rendah satu tiub, tali sawat, brek cakera dan skrin digital pada hendal. */
import * as THREE from "three";
import { type BadanDua, paip, paipDua, ruas, sapu, satu, sepatbor, telur, v3 } from "./bentuk";
import { kotak, tiub } from "./kenderaan-bahagian";
import { cakera } from "./roda-dua";

const DEPAN = { y: 0.345, z: 0.58 };
const BELAKANG = { y: 0.345, z: -0.52 };
const ENGKOL = { y: 0.3, z: -0.06 };
/** Skrin pada batang hendal; meter langsung dilukis di atasnya dalam pandangan penunggang. */
export const SKRIN_BASIKAL = { y: 1.094, z: 0.318, condong: 0.72, lebar: 0.062, tinggi: 0.092 };

const x = (r: number, p: number, sisi = 28) => new THREE.CylinderGeometry(r, r, p, ruas(sisi, 12)).rotateZ(Math.PI / 2);

export function buatBasikal(warna = "#e6e2d6"): BadanDua {
  const cat = new THREE.MeshPhysicalMaterial({
    color: warna,
    roughness: 0.42,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
  });
  const hitam = new THREE.MeshStandardMaterial({ color: "#17181a", roughness: 0.48, metalness: 0.25 });
  const getah = new THREE.MeshStandardMaterial({ color: "#1b1b1c", roughness: 0.92 });
  const logam = new THREE.MeshStandardMaterial({ color: "#a9adb0", metalness: 1, roughness: 0.34 });
  const kuning = new THREE.MeshStandardMaterial({ color: "#e0a312", roughness: 0.45 });
  const kaca = new THREE.MeshStandardMaterial({ color: "#07090b", roughness: 0.08, metalness: 0.2 });
  const depan = new THREE.MeshStandardMaterial({ color: "#eef3f5", roughness: 0.12, emissive: "#fff2d8" });
  const ekor = new THREE.MeshStandardMaterial({ color: "#8d0f0b", roughness: 0.2, emissive: "#ff1a0c" });

  // Tiub utama menyimpan bateri: menurun dari leher, melandai rendah, kemudian masuk ke gandar engkol.
  const utama = sapu(
    [
      [0.785, 0.372, 0.021, 0.026],
      [0.71, 0.33, 0.029, 0.041],
      [0.605, 0.238, 0.033, 0.047],
      [0.49, 0.125, 0.035, 0.049],
      [0.4, 0.028, 0.035, 0.048],
      [0.325, -0.045, 0.032, 0.04],
      [0.3, -0.066, 0.026, 0.03],
    ],
    2.7,
    56,
  );
  const rangka = [
    utama,
    tiub(v3(0, 0.68, 0.402), v3(0, 0.845, 0.34), 0.0235, 24),
    tiub(v3(0, 0.29, -0.057), v3(0, 0.64, -0.164), 0.0185, 20),
    paip([v3(0, 0.47, 0.095), v3(0, 0.487, -0.01), v3(0, 0.545, -0.137)], 0.014, 20),
    x(0.027, 0.076).translate(0, ENGKOL.y, ENGKOL.z),
    ...paipDua([v3(0.03, 0.302, -0.075), v3(0.046, 0.312, -0.2), v3(0.064, 0.343, -0.52)], 0.0098),
    ...paipDua([v3(0.014, 0.612, -0.158), v3(0.04, 0.54, -0.27), v3(0.064, 0.348, -0.52)], 0.0072),
    ...[1, -1].map((s) => kotak(0.007, 0.06, 0.05, 0.003).translate(s * 0.064, 0.347, -0.517)),
  ];
  const pelana = sapu(
    [
      [0.964, -0.082, 0.009, 0.008],
      [0.968, -0.1, 0.021, 0.016],
      [0.97, -0.17, 0.028, 0.021],
      [0.972, -0.25, 0.052, 0.024],
      [0.976, -0.325, 0.074, 0.026],
      [0.982, -0.375, 0.068, 0.02],
      [0.984, -0.396, 0.036, 0.008],
    ],
    2.3,
    36,
  );
  const rak = [
    ...paipDua([v3(0.072, 0.35, -0.54), v3(0.098, 0.58, -0.62), v3(0.112, 0.733, -0.655)], 0.0068),
    ...paipDua([v3(0.068, 0.36, -0.52), v3(0.09, 0.56, -0.505), v3(0.108, 0.733, -0.5)], 0.0058),
    ...paipDua(
      [v3(0.016, 0.62, -0.166), v3(0.075, 0.7, -0.29), v3(0.108, 0.733, -0.4), v3(0.112, 0.733, -0.82)],
      0.0068,
    ),
    ...[-0.45, -0.62, -0.8].map((z) => tiub(v3(-0.112, 0.733, z), v3(0.112, 0.733, z), 0.0055)),
  ];
  // Tali sawat karbon di sebelah kanan: gegancu besar, gegancu kecil dan dua lajur lurus.
  const [r1, r2] = [0.083, 0.042];
  const gegancu = [
    new THREE.TorusGeometry(r1, 0.0055, ruas(10), ruas(56, 28))
      .rotateY(Math.PI / 2)
      .translate(-0.05, ENGKOL.y, ENGKOL.z),
    new THREE.TorusGeometry(r2, 0.006, ruas(10), ruas(36, 20))
      .rotateY(Math.PI / 2)
      .translate(-0.05, BELAKANG.y, BELAKANG.z),
    ...Array.from({ length: 5 }, (_, i) =>
      kotak(0.005, r1, 0.013, 0.002)
        .translate(0, r1 / 2, 0)
        .rotateX((i / 5) * Math.PI * 2)
        .translate(-0.05, ENGKOL.y, ENGKOL.z),
    ),
    ...[1, -1].map((s) =>
      kotak(0.011, 0.005, 0.462, 0.002)
        .rotateX(Math.atan2(BELAKANG.y + s * r2 - (ENGKOL.y + s * r1), 0.46))
        .translate(-0.05, (BELAKANG.y + s * r2 + ENGKOL.y + s * r1) / 2, (BELAKANG.z + ENGKOL.z) / 2),
    ),
  ];
  const tetap = new THREE.Group();
  tetap.name = "badan-basikal";
  tetap.add(
    new THREE.Mesh(satu(rangka), cat),
    new THREE.Mesh(
      satu([
        ...rak,
        ...gegancu,
        sepatbor(BELAKANG, 0.366, 0.031, 38, 196),
        ...paipDua([v3(0.066, 0.35, -0.53), v3(0.03, 0.42, -0.875)], 0.0028, 4, 6),
        tiub(v3(0, 0.6, -0.152), v3(0, 0.95, -0.259), 0.0138, 20),
        tiub(v3(0, 0.628, -0.16), v3(0, 0.65, -0.167), 0.023, 20),
        ...paipDua([v3(0.02, 0.945, -0.13), v3(0.024, 0.936, -0.25), v3(0.026, 0.955, -0.36)], 0.0038, 12, 8),
        // Motor pada hab belakang dan tongkat yang dilipat.
        x(0.072, 0.07, 40).translate(0, BELAKANG.y, BELAKANG.z),
        x(0.06, 0.09, 40).translate(0, BELAKANG.y, BELAKANG.z),
        paip([v3(0.07, 0.318, -0.4), v3(0.078, 0.298, -0.3), v3(0.082, 0.3, -0.14)], 0.0075, 12, 10),
        kotak(0.02, 0.05, 0.034, 0.006).translate(0.05, 0.43, -0.505),
        // Penutup bateri dan pusat kabel.
        kotak(0.012, 0.03, 0.05, 0.005)
          .rotateX(-0.76)
          .translate(0.031, 0.55, 0.185),
      ]),
      hitam,
    ),
    new THREE.Mesh(pelana, getah),
    new THREE.Mesh(satu(cakera(0.078, 0.047).map((g) => g.translate(0, BELAKANG.y, BELAKANG.z))), logam),
    new THREE.Mesh(
      satu([
        tiub(v3(0, 0.585, -0.1475), v3(0, 0.607, -0.1542), 0.0192, 24),
        kotak(0.03, 0.036, 0.006, 0.003).rotateX(-0.36).translate(0, 0.765, 0.394),
      ]),
      kuning,
    ),
    new THREE.Mesh(kotak(0.085, 0.028, 0.018, 0.007).translate(0, 0.715, -0.838), ekor),
  );

  const hendal = new THREE.Group();
  const [g0, g1] = [v3(0.232, 1.069, 0.254), v3(0.345, 1.071, 0.221)];
  hendal.add(
    new THREE.Mesh(
      satu([
        kotak(0.122, 0.044, 0.046, 0.016).rotateX(-0.36).translate(0, 0.668, 0.408),
        ...paipDua(
          [v3(0.05, 0.665, 0.41), v3(0.055, 0.5, 0.478), v3(0.058, 0.4, 0.53), v3(0.059, 0.34, 0.582)],
          0.0128,
          24,
          14,
        ),
      ]),
      cat,
    ),
    new THREE.Mesh(
      satu([
        tiub(v3(0, 0.84, 0.342), v3(0, 0.868, 0.332), 0.026, 24),
        tiub(v3(0, 0.86, 0.335), v3(0, 1.03, 0.271), 0.0165, 20),
        paip([v3(0, 1.0, 0.283), v3(0, 1.035, 0.29), v3(0, 1.048, 0.318)], 0.0185, 14, 16),
        x(0.02, 0.05).translate(0, 1.048, 0.318),
        paip(
          [
            v3(-0.348, 1.071, 0.22),
            v3(-0.2, 1.068, 0.264),
            v3(-0.075, 1.05, 0.312),
            v3(0, 1.048, 0.318),
            v3(0.075, 1.05, 0.312),
            v3(0.2, 1.068, 0.264),
            v3(0.348, 1.071, 0.22),
          ],
          0.0125,
          60,
          14,
        ),
        // Tuil brek, pemegangnya dan kabel ke leher.
        ...paipDua([v3(0.19, 1.064, 0.285), v3(0.24, 1.056, 0.298), v3(0.32, 1.052, 0.268)], 0.0052, 16, 8),
        ...[1, -1].map((s) => kotak(0.036, 0.026, 0.034, 0.008).translate(s * 0.192, 1.062, 0.276)),
        ...paipDua(
          [v3(0.18, 1.056, 0.296), v3(0.1, 0.99, 0.385), v3(0.028, 0.88, 0.385), v3(0.012, 0.8, 0.375)],
          0.0032,
          24,
          6,
        ),
        // Rumah skrin.
        kotak(0.074, 0.014, 0.108, 0.006)
          .rotateX(-SKRIN_BASIKAL.condong)
          .translate(0, 1.086, 0.3245),
        sepatbor(DEPAN, 0.366, 0.029, 66, 204),
        ...paipDua([v3(0.062, 0.35, 0.578), v3(0.028, 0.24, 0.225)], 0.0028, 4, 6),
        x(0.021, 0.1).translate(0, DEPAN.y, DEPAN.z),
        kotak(0.02, 0.055, 0.03, 0.006).rotateX(-0.3).translate(0.05, 0.415, 0.505),
        kotak(0.056, 0.05, 0.05, 0.014).translate(0, 0.945, 0.372),
        kotak(0.02, 0.02, 0.06, 0.004).translate(0, 0.945, 0.33),
      ]),
      hitam,
    ),
    new THREE.Mesh(
      satu([
        ...[1, -1].flatMap((s) => [
          tiub(v3(g0.x * s, g0.y, g0.z), v3(g1.x * s, g1.y, g1.z), 0.0165, 18),
          telur(0.006, 0.018, 0.018, s * 0.347, 1.071, 0.22),
        ]),
      ]),
      getah,
    ),
    new THREE.Mesh(
      satu([
        ...cakera(0.078, 0.047).map((g) => g.translate(0, DEPAN.y, DEPAN.z)),
        telur(0.017, 0.013, 0.017, 0.12, 1.074, 0.302),
      ]),
      logam,
    ),
    new THREE.Mesh(
      kotak(SKRIN_BASIKAL.lebar, 0.003, SKRIN_BASIKAL.tinggi, 0.0014)
        .rotateX(-SKRIN_BASIKAL.condong)
        .translate(0, 1.0918, 0.3195),
      kaca,
    ),
    new THREE.Mesh(kotak(0.046, 0.034, 0.012, 0.0055).translate(0, 0.946, 0.396), depan),
  );
  return { tetap, hendal, depan, ekor, bahan: [cat, hitam, getah, logam, kuning, kaca, depan, ekor] };
}
