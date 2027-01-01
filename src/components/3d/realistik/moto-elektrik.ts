/** Motor elektrik prestasi: blok bateri bersirip, rangka aluminium, garpu terbalik dan lampu LED, dilukis dengan kod. */
import * as THREE from "three";
import { type BadanDua, helaian, paip, paipDua, sapu, satu, sepatbor, telur, v3 } from "./bentuk";
import { kotak, tiub } from "./kenderaan-bahagian";

const DEPAN = { y: 0.3, z: 0.66 };
const BELAKANG = { y: 0.31, z: -0.64 };
const { lerp } = THREE.MathUtils;
const x = (r: number, p: number, sisi = 32) => new THREE.CylinderGeometry(r, r, p, sisi).rotateZ(Math.PI / 2);
const garpu = (y: number) => DEPAN.z - 0.4557 * (y - DEPAN.y);
export const SKRIN_MOTO = { y: 1.083, z: 0.366, condong: 0.86, lebar: 0.074, tinggi: 0.1 };

export function buatMotoElektrik(warna = "#e4e6e6"): BadanDua {
  const cat = new THREE.MeshPhysicalMaterial({ color: warna, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.05 });
  const gelap = new THREE.MeshStandardMaterial({ color: "#1a1b1d", roughness: 0.52, metalness: 0.2 });
  const jok = new THREE.MeshStandardMaterial({ color: "#131314", roughness: 0.84 });
  const logam = new THREE.MeshStandardMaterial({ color: "#8f9497", metalness: 1, roughness: 0.4 });
  const kuning = new THREE.MeshStandardMaterial({ color: "#e0a312", roughness: 0.4, metalness: 0.25 });
  const kaca = new THREE.MeshStandardMaterial({ color: "#07090b", roughness: 0.08, metalness: 0.2 });
  const depan = new THREE.MeshStandardMaterial({ color: "#eef3f5", roughness: 0.1, emissive: "#f2f6ff" });
  const ekor = new THREE.MeshStandardMaterial({ color: "#8d0f0b", roughness: 0.18, emissive: "#ff1a0c" });

  const tangki = sapu(
    [
      [0.79, 0.385, 0.05, 0.03],
      [0.815, 0.33, 0.112, 0.068],
      [0.835, 0.21, 0.152, 0.09],
      [0.832, 0.08, 0.155, 0.092],
      [0.808, -0.04, 0.128, 0.074],
      [0.775, -0.13, 0.088, 0.042],
      [0.765, -0.17, 0.04, 0.012],
    ],
    2.9,
    44,
  );
  // Sayap sisi menirus ke hadapan dan memeluk rangka.
  const sayap = [1, -1].map((s) =>
    helaian(
      (u, v) => {
        const tinggi = lerp(0.19, 0.05, u ** 1.4);
        const y = lerp(0.79, 0.735, u) - (v - 0.35) * tinggi;
        const cembung = Math.sin(Math.PI * v) * 0.018;
        return v3(s * (lerp(0.146, 0.168, Math.sin(Math.PI * u)) + cembung), y, lerp(-0.03, 0.43, u) - 0.05 * v);
      },
      s * 0.006,
      22,
      12,
    ),
  );
  const buntut = sapu(
    [
      [0.7, -0.17, 0.07, 0.035],
      [0.722, -0.27, 0.112, 0.055],
      [0.768, -0.43, 0.112, 0.047],
      [0.815, -0.59, 0.092, 0.036],
      [0.846, -0.72, 0.062, 0.021],
      [0.856, -0.78, 0.036, 0.01],
    ],
    2.8,
    36,
  );
  const pelana = sapu(
    [
      [0.782, -0.095, 0.045, 0.012],
      [0.782, -0.14, 0.108, 0.03],
      [0.77, -0.24, 0.136, 0.036],
      [0.784, -0.36, 0.13, 0.036],
      [0.826, -0.46, 0.112, 0.034],
      [0.856, -0.57, 0.096, 0.026],
      [0.872, -0.66, 0.066, 0.014],
      [0.876, -0.68, 0.03, 0.006],
    ],
    2.7,
    44,
  );
  const bateri = sapu(
    [
      [0.285, 0.13, 0.085, 0.11],
      [0.31, 0.127, 0.118, 0.158],
      [0.4, 0.118, 0.128, 0.178],
      [0.6, 0.1, 0.128, 0.182],
      [0.73, 0.088, 0.12, 0.175],
    ],
    7,
    20,
    36,
  );
  const sirip = Array.from({ length: 8 }, (_, i) => {
    const y = 0.36 + i * 0.041;
    return kotak(0.276, 0.013, 0.3, 0.005).translate(0, y, 0.15 - 0.088 * y);
  });
  const titikSpring = Array.from({ length: 121 }, (_, i) => {
    const t = i / 120;
    const a = t * Math.PI * 14;
    return v3(
      Math.cos(a) * 0.034,
      lerp(0.66, 0.45, t) + Math.sin(a) * 0.008,
      lerp(-0.215, -0.29, t) + Math.sin(a) * 0.032,
    );
  });

  const tetap = new THREE.Group();
  tetap.name = "badan-moto";
  tetap.add(
    new THREE.Mesh(satu([tangki, ...sayap, buntut]), cat),
    new THREE.Mesh(
      satu([
        bateri,
        ...sirip,
        sepatbor(BELAKANG, 0.345, 0.066, 74, 142, 0.5),
        kotak(0.17, 0.05, 0.3, 0.02).rotateX(0.28).translate(0, 0.7, -0.36),
        kotak(0.07, 0.24, 0.014, 0.006).rotateX(0.62).translate(0, 0.735, -0.79),
        kotak(0.12, 0.12, 0.2, 0.03).translate(0, 0.4, -0.17),
        ...[1, -1].flatMap((s) => [
          tiub(v3(s * 0.13, 0.35, -0.2), v3(s * 0.22, 0.35, -0.2), 0.0125, 14),
          tiub(v3(s * 0.12, 0.5, -0.42), v3(s * 0.2, 0.5, -0.42), 0.011, 14),
          kotak(0.012, 0.13, 0.05, 0.005)
            .rotateX(0.5)
            .translate(s * 0.135, 0.4, -0.21),
        ]),
        // Tali sawat di kiri dan penutup hujungnya.
        kotak(0.02, 0.012, 0.46, 0.004)
          .rotateX(-0.045)
          .translate(0.088, 0.41, -0.4),
        kotak(0.02, 0.012, 0.46, 0.004).rotateX(0.13).translate(0.088, 0.275, -0.4),
        x(0.083, 0.02).translate(0.088, BELAKANG.y, BELAKANG.z),
      ]),
      gelap,
    ),
    Object.assign(new THREE.Mesh(pelana, jok), { name: "pelana" }),
    new THREE.Mesh(
      satu([
        ...paipDua(
          [
            v3(0.045, 0.83, 0.375),
            v3(0.105, 0.77, 0.29),
            v3(0.143, 0.665, 0.1),
            v3(0.14, 0.52, -0.1),
            v3(0.118, 0.385, -0.215),
          ],
          0.0215,
          44,
          14,
        ),
        ...paipDua([v3(0.12, 0.6, -0.03), v3(0.105, 0.68, -0.22), v3(0.075, 0.78, -0.52)], 0.0115, 24, 10),
        // Motor pacuan dan lengan ayun.
        x(0.108, 0.235, 44).translate(0, 0.365, -0.17),
        x(0.084, 0.262, 44).translate(0, 0.365, -0.17),
        ...[1, -1].map((s) =>
          kotak(0.028, 0.062, 0.45, 0.014)
            .rotateX(-0.12)
            .translate(s * 0.114, 0.338, -0.42),
        ),
        kotak(0.21, 0.05, 0.07, 0.018).translate(0, 0.37, -0.27),
        tiub(v3(0, 0.68, -0.205), v3(0, 0.42, -0.3), 0.012, 12),
        x(0.014, 0.27).translate(0, BELAKANG.y, BELAKANG.z),
      ]),
      logam,
    ),
    new THREE.Mesh(
      satu([
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(titikSpring), 240, 0.0062, 7),
        new THREE.TorusGeometry(0.084, 0.004, 8, 48).rotateY(Math.PI / 2).translate(0.13, 0.365, -0.17),
        new THREE.TorusGeometry(0.084, 0.004, 8, 48).rotateY(Math.PI / 2).translate(-0.13, 0.365, -0.17),
      ]),
      kuning,
    ),
    new THREE.Mesh(kotak(0.09, 0.016, 0.03, 0.006).translate(0, 0.848, -0.782), ekor),
  );

  const hendal = new THREE.Group();
  const muka = sapu(
    [
      [0.905, 0.4, 0.075, 0.06],
      [0.9, 0.45, 0.108, 0.094],
      [0.89, 0.52, 0.106, 0.092],
      [0.882, 0.565, 0.082, 0.068],
      [0.88, 0.578, 0.05, 0.04],
    ],
    2.7,
    24,
  );
  const cermin = sapu(
    [
      [0.965, 0.515, 0.08, 0.004],
      [1.02, 0.478, 0.088, 0.004],
      [1.075, 0.436, 0.06, 0.004],
    ],
    2.6,
    16,
  );
  hendal.add(
    new THREE.Mesh(satu([sepatbor(DEPAN, 0.333, 0.056, 42, 158, 0.55)]), cat),
    new THREE.Mesh(
      satu([
        muka,
        ...[1, -1].flatMap((s) => [
          tiub(v3(s * 0.1, 0.5, garpu(0.5)), v3(s * 0.1, 0.95, garpu(0.95)), 0.0265, 22),
          tiub(v3(s * 0.262, 1.032, 0.32), v3(s * 0.382, 1.022, 0.286), 0.0168, 18),
          kotak(0.05, 0.034, 0.04, 0.01).translate(s * 0.232, 1.032, 0.332),
          telur(0.064, 0.036, 0.013, s * 0.29, 1.165, 0.362),
          kotak(0.024, 0.06, 0.05, 0.01).translate(s * 0.095, 0.41, garpu(0.41) - 0.045),
        ]),
        paip(
          [
            v3(-0.382, 1.022, 0.286),
            v3(-0.2, 1.034, 0.34),
            v3(-0.07, 1.012, 0.36),
            v3(0.07, 1.012, 0.36),
            v3(0.2, 1.034, 0.34),
            v3(0.382, 1.022, 0.286),
          ],
          0.0128,
          60,
          14,
        ),
        ...paipDua([v3(0.232, 1.045, 0.338), v3(0.262, 1.1, 0.356), v3(0.284, 1.14, 0.368)], 0.005, 14, 8),
        kotak(0.088, 0.014, 0.114, 0.006).rotateX(-SKRIN_MOTO.condong).translate(0, 1.0755, 0.3725),
        kotak(0.03, 0.05, 0.03, 0.008).translate(0, 1.035, 0.376),
        x(0.034, 0.13).translate(0, DEPAN.y, DEPAN.z),
      ]),
      gelap,
    ),
    new THREE.Mesh(
      satu([
        ...[1, -1].flatMap((s) => [
          tiub(v3(s * 0.1, 0.3, garpu(0.3)), v3(s * 0.1, 0.52, garpu(0.52)), 0.0185, 20),
          kotak(0.036, 0.062, 0.058, 0.012).translate(s * 0.098, DEPAN.y, DEPAN.z),
          new THREE.SphereGeometry(1, 24, 12).scale(0.057, 0.03, 0.002).translate(s * 0.29, 1.165, 0.3485),
        ]),
        kotak(0.262, 0.034, 0.07, 0.014)
          .rotateX(-0.43)
          .translate(0, 0.745, garpu(0.745) - 0.015),
        kotak(0.262, 0.026, 0.07, 0.012)
          .rotateX(-0.43)
          .translate(0, 0.955, garpu(0.955) - 0.015),
        ...paipDua([v3(0.215, 1.03, 0.352), v3(0.27, 1.022, 0.372), v3(0.36, 1.012, 0.336)], 0.0052, 16, 8),
      ]),
      logam,
    ),
    new THREE.Mesh(
      satu([
        cermin,
        kotak(SKRIN_MOTO.lebar, 0.003, SKRIN_MOTO.tinggi, 0.0014)
          .rotateX(-SKRIN_MOTO.condong)
          .translate(0, 1.0808, 0.3678),
      ]),
      kaca,
    ),
    new THREE.Mesh(
      satu([
        telur(0.043, 0.036, 0.016, 0, 0.868, 0.578),
        // Lampu siang: alis LED di atas kanta utama.
        paip(
          [
            v3(-0.082, 0.915, 0.548),
            v3(-0.045, 0.932, 0.568),
            v3(0, 0.936, 0.574),
            v3(0.045, 0.932, 0.568),
            v3(0.082, 0.915, 0.548),
          ],
          0.0058,
          24,
          8,
        ),
      ]),
      depan,
    ),
  );
  return { tetap, hendal, depan, ekor, bahan: [cat, gelap, jok, logam, kuning, kaca, depan, ekor] };
}
