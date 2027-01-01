/** Kapcai 110: kepak putih yang lebar, enjin mendatar, ekzos krom dan raga depan, semuanya dilukis dengan kod. */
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
  sepatbor,
  telur,
  v3,
} from "./bentuk";
import { kotak, tiub } from "./kenderaan-bahagian";

const DEPAN = { y: 0.285, z: 0.62 };
const BELAKANG = { y: 0.285, z: -0.585 };
const { lerp } = THREE.MathUtils;
const x = (r: number, p: number, sisi = 28) => new THREE.CylinderGeometry(r, r, p, sisi).rotateZ(Math.PI / 2);
/** Kaki garpu selari dengan paksi kemudi. */
const garpu = (y: number) => DEPAN.z - 0.4986 * (y - DEPAN.y);

const dua = (g: THREE.BufferGeometry) => [g, cermin(g)];
type Muka = ReturnType<typeof antara>;
/** Sebahagian panel, sedikit terangkat supaya pelekat dan sisipan tidak bertindih dengan cat. */
export const potong =
  (f: Muka, u0: number, u1: number, v0: number, v1: number, angkat = 0.0025): Muka =>
  (u, v) => {
    const p = f(lerp(u0, u1, u), lerp(v0, v1, v));
    p.x += angkat;
    return p;
  };

// Muka hadapan: rabung di tengah, lipatan di sebelahnya, kemudian tepi yang bertemu perisai kaki.
const RABUNG = garis([
  [0.002, 0.9, 0.355],
  [0.002, 0.85, 0.412],
  [0.002, 0.77, 0.462],
  [0.002, 0.69, 0.466],
  [0.002, 0.605, 0.425],
]);
const LIPAT_MUKA = garis([
  [0.046, 0.9, 0.342],
  [0.056, 0.85, 0.394],
  [0.056, 0.77, 0.446],
  [0.048, 0.69, 0.452],
  [0.026, 0.605, 0.42],
]);
const TEPI_MUKA = garis([
  [0.098, 0.895, 0.295],
  [0.12, 0.84, 0.335],
  [0.12, 0.76, 0.386],
  [0.112, 0.67, 0.392],
  [0.09, 0.59, 0.385],
]);
// Perisai kaki, dari atas ke bawah.
const SAYAP_DEPAN = garis([
  [0.097, 0.888, 0.302],
  [0.119, 0.79, 0.366],
  [0.112, 0.67, 0.386],
  [0.096, 0.56, 0.36],
  [0.1, 0.44, 0.292],
  [0.112, 0.318, 0.226],
]);
const SAYAP_LIPAT = garis([
  [0.158, 0.896, 0.284],
  [0.212, 0.79, 0.32],
  [0.228, 0.67, 0.32],
  [0.226, 0.55, 0.288],
  [0.218, 0.43, 0.226],
  [0.196, 0.302, 0.17],
]);
const SAYAP_BELAKANG = garis([
  [0.186, 0.892, 0.256],
  [0.262, 0.805, 0.262],
  [0.286, 0.685, 0.24],
  [0.288, 0.56, 0.196],
  [0.28, 0.43, 0.146],
  [0.236, 0.306, 0.122],
]);
// Panel sisi, dari bawah pelana ke ekor.
const SISI_ATAS = garis([
  [0.07, 0.6, 0.03],
  [0.1, 0.668, -0.08],
  [0.118, 0.7, -0.22],
  [0.12, 0.714, -0.4],
  [0.106, 0.752, -0.58],
  [0.08, 0.788, -0.74],
  [0.05, 0.808, -0.87],
]);
const SISI_LIPAT = garis([
  [0.082, 0.578, 0.036],
  [0.126, 0.622, -0.08],
  [0.147, 0.644, -0.22],
  [0.147, 0.664, -0.4],
  [0.126, 0.712, -0.58],
  [0.092, 0.762, -0.74],
  [0.055, 0.794, -0.878],
]);
const SISI_BAWAH = garis([
  [0.078, 0.556, 0.04],
  [0.118, 0.56, -0.08],
  [0.134, 0.572, -0.22],
  [0.134, 0.602, -0.4],
  [0.112, 0.664, -0.58],
  [0.08, 0.728, -0.74],
  [0.046, 0.772, -0.87],
]);
const SISIP_ATAS = garis([
  [0.076, 0.556, 0.03],
  [0.112, 0.56, -0.08],
  [0.126, 0.572, -0.22],
  [0.126, 0.604, -0.4],
]);
const SISIP_BAWAH = garis([
  [0.07, 0.5, 0.02],
  [0.098, 0.478, -0.08],
  [0.108, 0.492, -0.2],
  [0.104, 0.57, -0.36],
]);
// Kelongsong lampu pada hendal: muka petak yang lebar, bucu di u = 2/3, kemudian isyarat di sepanjang sisi.
const TUDUNG = garis([
  [0.002, 1.05, 0.29],
  [0.092, 1.046, 0.282],
  [0.138, 1.036, 0.262],
  [0.176, 1.006, 0.2],
]);
const KENING = garis([
  [0.002, 1.016, 0.41],
  [0.096, 1.013, 0.4],
  [0.146, 1.006, 0.366],
  [0.182, 0.99, 0.246],
]);
const DAGU = garis([
  [0.002, 0.898, 0.404],
  [0.09, 0.901, 0.394],
  [0.136, 0.91, 0.36],
  [0.168, 0.936, 0.252],
]);
const BAWAH_DAGU = garis([
  [0.002, 0.87, 0.36],
  [0.07, 0.874, 0.35],
  [0.11, 0.888, 0.32],
  [0.136, 0.922, 0.24],
]);

/** Sepatbor hadapan berabung: tengah landai, bibir sisi menurun. */
export function sepatborTajam(jejari: number, separuh: number, dari: number, ke: number, pusat = DEPAN) {
  const titik = (u: number, w: number, turun: number) => {
    const a = THREE.MathUtils.degToRad(lerp(ke, dari, u));
    const hujung = Math.min(1, Math.sin(Math.PI * u) * 3 + 0.32);
    const r = jejari - turun * hujung;
    return v3(w * separuh * hujung, pusat.y + r * Math.sin(a), pusat.z + r * Math.cos(a));
  };
  const jalur = (w0: number, t0: number, w1: number, t1: number) =>
    panel((u, v) => titik(u, lerp(w0, w1, v), lerp(t0, t1, v)), false, 40, 5);
  return [...dua(jalur(0.02, 0, 0.8, 0.008)), ...dua(jalur(0.8, 0.008, 1, 0.045))];
}

/** Pelekat nombor pada panel sisi; tulisan dibaca dari hadapan ke belakang di kiri dan sebaliknya di kanan. */
export function pelekat(f: Muka, nombor = "110") {
  const k = document.createElement("canvas");
  [k.width, k.height] = [512, 96];
  const c = k.getContext("2d");
  if (!c) return null;
  c.font = 'italic 800 92px "Barlow Condensed", "Barlow Semi Condensed", sans-serif';
  c.textBaseline = "middle";
  c.fillStyle = "#f4f2ec";
  c.fillText(nombor, 24, 52);
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i ? `rgba(244,242,236,${0.85 - i * 0.2})` : "#ffc21a";
    c.beginPath();
    c.moveTo(196 + i * 74, 22);
    c.lineTo(252 + i * 74, 22);
    c.lineTo(228 + i * 74, 78);
    c.lineTo(172 + i * 74, 78);
    c.fill();
  }
  const peta = new THREE.CanvasTexture(k);
  peta.colorSpace = THREE.SRGBColorSpace;
  peta.anisotropy = 8;
  const bahan = new THREE.MeshStandardMaterial({ map: peta, transparent: true, roughness: 0.4, depthWrite: false });
  const mesh = [1, -1].map((s) => {
    const g = new THREE.PlaneGeometry(1, 1, 24, 4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5;
      const t = f(s > 0 ? u : 1 - u, 0.5 - p.getY(i));
      p.setXYZ(i, t.x * s, t.y, t.z);
    }
    g.computeVertexNormals();
    return new THREE.Mesh(g, bahan);
  });
  return { mesh, bahan };
}

/** Raga dawai di hadapan muka, bergantung pada rangka seperti raga pasar. */
function raga(): THREE.BufferGeometry[] {
  const [atas, bawah] = [0.862, 0.7];
  /** Sudut raga pada pecahan tinggi `t`: mulutnya lebih lebar daripada tapaknya. */
  const bingkai = (t: number) => ({
    y: lerp(bawah, atas, t),
    w: lerp(0.115, 0.15, t),
    d: lerp(0.5, 0.492, t),
    h: lerp(0.655, 0.7, t),
  });
  const g: THREE.BufferGeometry[] = [];
  for (const [t, r] of [
    [0, 0.0042],
    [0.5, 0.0032],
    [1, 0.006],
  ]) {
    const { y, w, d, h } = bingkai(t);
    const sudut = [v3(-w, y, d), v3(w, y, d), v3(w, y, h), v3(-w, y, h)];
    sudut.forEach((p, i) => g.push(tiub(p, sudut[(i + 1) % 4], r, 6)));
  }
  const [a, b] = [bingkai(0), bingkai(1)];
  for (let i = 0; i <= 6; i++) {
    const k = i / 3 - 1;
    g.push(tiub(v3(k * a.w, a.y, a.h), v3(k * b.w, b.y, b.h), 0.0032, 5));
    g.push(tiub(v3(k * a.w, a.y, a.d), v3(k * a.w, a.y, a.h), 0.0032, 5));
  }
  for (let i = 1; i < 5; i++)
    for (const s of [1, -1])
      g.push(tiub(v3(s * a.w, a.y, lerp(a.d, a.h, i / 5)), v3(s * b.w, b.y, lerp(b.d, b.h, i / 5)), 0.0032, 5));
  // Dua lengan ke rangka di belakang muka.
  for (const s of [1, -1]) g.push(tiub(v3(s * 0.07, a.y, a.d), v3(s * 0.06, 0.72, 0.4), 0.007, 8));
  return g;
}

export function buatKapcai(warna = "#a30f16"): BadanDua {
  const cat = new THREE.MeshPhysicalMaterial({ color: warna, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.05 });
  const kilat = new THREE.MeshPhysicalMaterial({
    color: "#121315",
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const gelap = new THREE.MeshStandardMaterial({ color: "#1c1d1f", roughness: 0.58 });
  const jok = new THREE.MeshStandardMaterial({ color: "#141415", roughness: 0.82 });
  const logam = new THREE.MeshStandardMaterial({ color: "#9b9fa2", metalness: 1, roughness: 0.42 });
  const krom = new THREE.MeshStandardMaterial({ color: "#cfd3d5", metalness: 1, roughness: 0.16 });
  const putih = new THREE.MeshStandardMaterial({ color: "#e9e7e0", roughness: 0.4 });
  const susu = new THREE.MeshPhysicalMaterial({
    color: "#dedbd0",
    roughness: 0.36,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
  });
  const jingga = new THREE.MeshStandardMaterial({ color: "#d2650c", roughness: 0.18 });
  const depan = new THREE.MeshStandardMaterial({ color: "#e9eef0", roughness: 0.08, emissive: "#fff0d2" });
  const ekor = new THREE.MeshStandardMaterial({ color: "#8d0f0b", roughness: 0.18, emissive: "#ff1a0c" });

  // Teras gelap di sebalik panel, supaya celah di antara panel tidak menunjukkan jalan di belakangnya.
  const teras = [
    sapu(
      [
        [0.9, 0.29, 0.07, 0.03],
        [0.81, 0.345, 0.098, 0.05],
        [0.7, 0.35, 0.07, 0.04],
        [0.6, 0.345, 0.022, 0.018],
      ],
      2.4,
      24,
    ),
    sapu(
      [
        [0.57, 0, 0.055, 0.04],
        [0.6, -0.15, 0.1, 0.08],
        [0.65, -0.4, 0.108, 0.07],
        [0.725, -0.62, 0.09, 0.045],
        [0.78, -0.85, 0.045, 0.016],
      ],
      3,
      30,
    ),
  ];
  const mukaTepi = antara(LIPAT_MUKA, TEPI_MUKA, 0.004);
  const sayapDalam = antara(SAYAP_LIPAT, SAYAP_BELAKANG, 0.006);
  const sisiAtas = antara(SISI_ATAS, SISI_LIPAT, 0.004);
  const sisiBawah = antara(SISI_LIPAT, SISI_BAWAH, 0.003);
  const panelCat = [
    ...dua(panel(mukaTepi)),
    ...dua(panel(sisiAtas, true, 40, 6)),
    ...dua(panel(sisiBawah, true, 40, 6)),
    // Penutup ekor di antara kedua-dua panel sisi.
    helaian(
      (u, v) => {
        const p = SISI_ATAS.getPoint(lerp(0.72, 1, u));
        return v3(p.x * (1 - 2 * v), p.y + 0.012 * Math.sin(Math.PI * v), p.z);
      },
      0.004,
      14,
      12,
    ),
  ];
  // Kepak putih yang menahan percikan air dan angin daripada kaki penunggang.
  const kepak = [
    ...dua(panel(antara(SAYAP_DEPAN, SAYAP_LIPAT, 0.004), false, 30, 6)),
    ...dua(panel(sayapDalam, false, 30, 6)),
  ];
  const panelHitam = [
    ...dua(panel(antara(RABUNG, LIPAT_MUKA))),
    ...dua(panel(antara(SISIP_ATAS, SISIP_BAWAH, 0.006), true)),
  ];
  // Bahagian dalam perisai kaki: plastik kelabu tua yang menghadap lutut penunggang.
  const dalam = dua(
    helaian(
      (u, v) => {
        const p = antara(SAYAP_DEPAN, SAYAP_BELAKANG)(lerp(0.02, 0.98, u), v * 0.985);
        return p.add(v3(-0.012 * v - 0.004, 0, -0.022 * (1 - v) - 0.008));
      },
      0.005,
      26,
      10,
    ),
  );
  const jalur = [...dua(helaian(potong(sisiBawah, 0.12, 0.93, 0.12, 0.24), 0.0005, 30, 2))];
  const nombor = pelekat(potong(sisiAtas, 0.2, 0.62, 0.2, 0.86, 0.0035));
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
      [0.668, -0.012, 0.05, 0.026],
      [0.698, -0.05, 0.094, 0.056],
      [0.719, -0.17, 0.122, 0.067],
      [0.722, -0.3, 0.131, 0.069],
      [0.746, -0.43, 0.13, 0.065],
      [0.771, -0.57, 0.116, 0.058],
      [0.79, -0.7, 0.094, 0.044],
      [0.8, -0.755, 0.074, 0.028],
      [0.802, -0.772, 0.04, 0.01],
    ],
    3.1,
    48,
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
      [0.024, 0.02],
      [0.034, 0.07],
      [0.047, 0.16],
      [0.051, 0.24],
      [0.051, 0.53],
      [0.047, 0.55],
      [0.018, 0.556],
      [0.015, 0.53],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    30,
  )
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(-0.02, 0.085, -0.52).normalize()))
    .translate(-0.148, 0.21, -0.27);

  const tetap = new THREE.Group();
  tetap.name = "badan-kapcai";
  tetap.add(
    new THREE.Mesh(satu(panelCat), cat),
    new THREE.Mesh(satu(kepak), susu),
    new THREE.Mesh(satu(panelHitam), kilat),
    ...(nombor?.mesh ?? []),
    new THREE.Mesh(
      satu([
        ...dalam,
        ...teras,
        terowong,
        sepatbor(BELAKANG, 0.325, 0.062, 62, 158),
        // Bawah pelana, lengan ayun, kotak rantai dan pemegang plat.
        kotak(0.15, 0.05, 0.42, 0.02)
          .rotateX(0.13)
          .translate(0, 0.6, -0.38),
        ...[1, -1].map((s) => tiub(v3(s * 0.07, 0.335, -0.13), v3(s * 0.078, 0.287, -0.6), 0.0155, 14)),
        kotak(0.022, 0.082, 0.53, 0.04).rotateX(-0.045).translate(0.092, 0.302, -0.35),
        kotak(0.07, 0.17, 0.014, 0.006).rotateX(0.42).translate(0, 0.71, -0.86),
        // Getah pada bibir kepak.
        ...dua(new THREE.TubeGeometry(SAYAP_BELAKANG, 30, 0.0055, 8)),
        ...raga(),
        // Getah tempat kaki, pedal gear dan pedal brek.
        ...[1, -1].map((s) => tiub(v3(s * 0.145, 0.252, 0.02), v3(s * 0.25, 0.252, 0.02), 0.0145, 16)),
        ...[1, -1].map((s) => tiub(v3(s * 0.12, 0.3, -0.33), v3(s * 0.215, 0.3, -0.33), 0.012, 14)),
        kotak(0.045, 0.016, 0.03, 0.006).translate(0.17, 0.262, 0.165),
        kotak(0.045, 0.014, 0.05, 0.006).translate(-0.175, 0.262, 0.17),
        paip([v3(0.075, 0.235, -0.08), v3(0.13, 0.215, -0.15), v3(0.15, 0.225, -0.32)], 0.0085, 14, 10),
      ]),
      gelap,
    ),
    Object.assign(new THREE.Mesh(pelana, jok), { name: "pelana" }),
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
            v3(-0.148, 0.21, -0.275),
          ],
          0.0135,
          50,
          14,
        ),
        peredam,
        // Pelindung haba pada peredam bunyi.
        kotak(0.012, 0.042, 0.3, 0.006)
          .rotateX(0.162)
          .translate(-0.216, 0.258, -0.56),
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
  const lampu = antara(KENING, DAGU);
  // Kanta duduk sedikit di dalam bingkai hitam; isyarat menyambung bentuknya hingga ke sisi.
  const kaca = (u0: number, u1: number) => dua(panel(potong(lampu, u0, u1, 0.12, 0.86, 0), true, 18));
  const kepalaDalam = sapu(
    [
      [0.985, 0.14, 0.1, 0.02],
      [0.985, 0.2, 0.122, 0.038],
      [0.958, 0.28, 0.108, 0.05],
      [0.946, 0.355, 0.066, 0.044],
    ],
    2.6,
    22,
  );
  hendal.add(
    new THREE.Mesh(
      satu([
        ...dua(panel(antara(TUDUNG, KENING), true, 18)),
        ...dua(panel(antara(DAGU, BAWAH_DAGU), true, 18)),
        ...sepatborTajam(0.32, 0.062, 30, 170),
        // Kelongsong hendal: satu sayap dari suis ke suis, dengan bonggol di tengah yang memegang meter.
        rentang(
          [
            [0, 1.0, 0.2, 0.05, 0.098],
            [0.05, 1.0, 0.2, 0.05, 0.097],
            [0.1, 1.002, 0.204, 0.043, 0.08],
            [0.145, 1.003, 0.208, 0.033, 0.055],
            [0.185, 1.003, 0.21, 0.027, 0.038],
            [0.212, 1.003, 0.209, 0.022, 0.028],
          ],
          2.5,
        ),
        sapu(
          [
            [1.0795, 0.174, 0.074, 0.059],
            [1.07, 0.184, 0.084, 0.064],
            [1.048, 0.222, 0.096, 0.052],
            [1.026, 0.27, 0.1, 0.034],
            [1.01, 0.32, 0.09, 0.02],
          ],
          3.4,
          24,
          36,
        ),
      ]),
      cat,
    ),
    new THREE.Mesh(satu([kepalaDalam, ...dua(panel((u, v) => lampu(u, v).add(v3(0, 0, -0.005)), true, 18))]), kilat),
    new THREE.Mesh(
      satu([
        ...[1, -1].flatMap((s) => [
          tiub(v3(s * 0.082, 0.46, garpu(0.46)), v3(s * 0.082, 0.7, garpu(0.7) - 0.004), 0.0165, 18),
          tiub(v3(s * 0.262, 1.003, 0.206), v3(s * 0.386, 1, 0.176), 0.0168, 18),
          telur(0.006, 0.0185, 0.0185, s * 0.388, 1, 0.1755),
          kotak(0.05, 0.036, 0.04, 0.01).translate(s * 0.232, 1.004, 0.216),
          // Cangkerang cermin pandang belakang.
          telur(0.07, 0.043, 0.014, s * 0.27, 1.178, 0.236),
        ]),
        ...paipDua([v3(0.1, 1, 0.232), v3(0.18, 1.006, 0.224), v3(0.386, 1, 0.176)], 0.0112, 20, 12),
        ...paipDua([v3(0.205, 1.015, 0.224), v3(0.232, 1.08, 0.238), v3(0.262, 1.15, 0.246)], 0.0052, 16, 8),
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
      ]),
      krom,
    ),
    new THREE.Mesh(satu(kaca(0.7, 0.96)), jingga),
    new THREE.Mesh(satu(kaca(0, 0.62)), depan),
  );
  return {
    tetap,
    hendal,
    depan,
    ekor,
    bahan: [cat, susu, kilat, ...(nombor ? [nombor.bahan] : []), gelap, jok, logam, krom, putih, jingga, depan, ekor],
  };
}
