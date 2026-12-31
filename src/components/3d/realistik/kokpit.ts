/**
 * Kokpit motor dari mata penunggang: hendal, suis, tuil, takungan brek, kabel, pengapit garpu, kunci, tangki dan perumah
 * panel meter. Model yang dimuat turun terlalu kasar dari jarak sehasta, jadi bahagian itu disorok dan dilukis semula.
 * Semuanya hanya dilukis dalam pandangan penunggang. Koordinat kenderaan dengan hendal lurus; +x ialah kiri penunggang.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { PanelMeter } from "../dail";
import { TELEFON } from "../rupa";
import { slip } from "./barang-pemandu";
import { helaian, paip, ruas, sapu, telur, v3 } from "./bentuk";
import { DATA, type NamaModel } from "./kenderaan";
import { tiub } from "./kenderaan-bahagian";
import { type Kemasan, cantumKemasan } from "./satu-bahan";

const { lerp } = THREE.MathUtils;
/** Bucu butang dan kepingan kecil cukup satu ruas; hanya perumah besar dibundarkan penuh. */
const kotak = (w: number, h: number, d: number, r = 0.004) =>
  new RoundedBoxGeometry(w, h, d, TELEFON || Math.min(w, h, d) < 0.02 ? 1 : 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
type P3 = [number, number, number];

const getah = { warna: "#121314", kasar: 0.86, logam: 0 };
const plastik = { warna: "#1b1d1f", kasar: 0.52, logam: 0 };
const plastikLicin = { warna: "#0e0f11", kasar: 0.24, logam: 0 };
const kelabu = { warna: "#34393d", kasar: 0.5, logam: 0.1 };
const aluminium = { warna: "#a9afb3", kasar: 0.36, logam: 0.95 };
const aluminiumGelap = { warna: "#4b5156", kasar: 0.42, logam: 0.85 };
const krom = { warna: "#dfe3e6", kasar: 0.12, logam: 1 };
const keluli = { warna: "#7d8488", kasar: 0.34, logam: 1 };
const putih = { warna: "#e6e8e8", kasar: 0.45, logam: 0 };
const merah = { warna: "#b8201a", kasar: 0.4, logam: 0 };
const kuning = { warna: "#ffb80a", kasar: 0.45, logam: 0 };
const emas = { warna: "#c8953a", kasar: 0.3, logam: 0.9 };
const biru = { warna: "#2457b8", kasar: 0.3, logam: 0.8 };

type Rupa = Omit<Kemasan, "g">;
const b = (g: THREE.BufferGeometry, r: Rupa): Kemasan => ({ g, ...r });
const ubah = (s: Kemasan[], m: THREE.Matrix4) => {
  for (const x of s) x.g.applyMatrix4(m);
  return s;
};
const silinder = (r: number, t: number, sisi = 24) => new THREE.CylinderGeometry(r, r, t, ruas(sisi, 8));
const batang = (r: number, t: number, sisi = 24) => silinder(r, t, sisi).rotateZ(Math.PI / 2);
const bolt = (x: number, y: number, z: number, r = 0.0045) => [
  b(silinder(r, 0.005, 16).translate(x, y, z), keluli),
  b(new THREE.CylinderGeometry(r * 0.52, r * 0.52, 0.0012, 6).translate(x, y + 0.0026, z), getah),
];

/** Pantulan kiri ke kanan, dengan arah segi tiga dibetulkan. */
function pantul(s: Kemasan[]): Kemasan[] {
  return s.map(({ g, ...r }) => {
    const h = g.index ? g.toNonIndexed() : g.clone();
    if (!h.attributes.normal) h.computeVertexNormals();
    for (const n of ["position", "normal"]) {
      const a = h.attributes[n];
      for (let i = 0; i < a.count; i += 3) {
        const [x1, y1, z1, x2, y2, z2] = [
          a.getX(i + 1),
          a.getY(i + 1),
          a.getZ(i + 1),
          a.getX(i + 2),
          a.getY(i + 2),
          a.getZ(i + 2),
        ];
        a.setX(i, -a.getX(i));
        a.setXYZ(i + 1, -x2, y2, z2);
        a.setXYZ(i + 2, -x1, y1, z1);
      }
    }
    g.dispose();
    return { g: h, ...r };
  });
}

interface Tangan {
  genggam: { x: number; y: number; z: number };
  /** Titik pada batang di sebelah dalam genggaman, menentukan arah genggaman. */
  dalam: P3;
  tuil: Rupa;
  /** Hujung hendal. */
  hujung: Rupa;
  /** Takungan minyak brek pada kedua-dua belah (skuter) atau kanan sahaja. */
  takungan: "kanan" | "dua" | "tiada";
  /** Skuter berbadan penuh menyimpan suis pada badannya sendiri. */
  suis: boolean;
}

/** Satu belah hendal dalam ruang genggaman kiri: X ke luar, Y ke atas, Z ke hadapan. */
function sebelah(t: Tangan, kanan: boolean): Kemasan[] {
  const s: Kemasan[] = [];
  // Getah berusuk; bahagian tengahnya ditutup tangan.
  const profil: THREE.Vector2[] = [new THREE.Vector2(0.0125, -0.058)];
  for (let i = 0; i <= 26; i++) profil.push(new THREE.Vector2(i % 2 ? 0.0176 : 0.0163, lerp(-0.058, 0.062, i / 26)));
  s.push(b(new THREE.LatheGeometry(profil, ruas(24, 14)).rotateZ(-Math.PI / 2), getah));
  s.push(
    b(new THREE.TorusGeometry(0.0195, 0.0036, 8, ruas(28, 16)).rotateY(Math.PI / 2).translate(-0.06, 0, 0), getah),
  );
  s.push(b(batang(0.0158, 0.02).translate(0.074, 0, 0), t.hujung));
  s.push(b(batang(0.012, 0.006).translate(0.086, 0, 0), aluminiumGelap));

  // Tuil: batang leper yang melengkung di hadapan jari, dengan bebola di hujung.
  const tuil = paip(
    [
      v3(-0.118, 0, 0.037),
      v3(-0.096, 0, 0.05),
      v3(-0.052, -0.002, 0.0605),
      v3(0, -0.004, 0.061),
      v3(0.045, -0.004, 0.0545),
      v3(0.078, -0.003, 0.052),
    ],
    0.0068,
    30,
    12,
  ).scale(1, 0.72, 1);
  s.push(b(tuil, t.tuil), b(telur(0.0088, 0.0078, 0.0088, 0.081, -0.003, 0.052), t.tuil));
  s.push(b(kotak(0.03, 0.03, 0.036, 0.009).translate(-0.121, 0.001, 0.01), kelabu));
  s.push(b(kotak(0.03, 0.016, 0.022, 0.005).translate(-0.12, 0, 0.034), aluminiumGelap));
  s.push(b(silinder(0.0058, 0.021, 16).translate(-0.117, 0, 0.037), keluli));
  s.push(...bolt(-0.121, 0.0155, 0.002, 0.0032));

  if (t.suis) {
    // Kelopak suis dua belah, mukanya mendongak ke arah penunggang.
    const k: Kemasan[] = [
      b(kotak(0.038, 0.046, 0.046, 0.011), plastik),
      b(kotak(0.0388, 0.0014, 0.0468, 0.0006), getah),
      b(kotak(0.0312, 0.003, 0.037, 0.0014).translate(0, 0.0228, 0), plastikLicin),
    ];
    if (kanan)
      k.push(
        b(kotak(0.02, 0.007, 0.0105, 0.0025).rotateX(0.2).translate(0, 0.0262, 0.0095), merah),
        b(kotak(0.0085, 0.0012, 0.0016, 0.0004).translate(0, 0.0305, 0.0098), putih),
        b(silinder(0.0062, 0.005, 20).translate(-0.0055, 0.026, -0.009), kelabu),
        b(
          new THREE.TorusGeometry(0.0034, 0.0006, 6, 18).rotateX(Math.PI / 2).translate(-0.0055, 0.0287, -0.009),
          putih,
        ),
        b(new THREE.CylinderGeometry(0.0046, 0.0046, 0.004, 3).translate(0.0085, 0.0255, -0.009), merah),
      );
    else
      k.push(
        b(kotak(0.021, 0.004, 0.0085, 0.002).translate(0, 0.0246, 0.0105), kelabu),
        b(kotak(0.0075, 0.0085, 0.0075, 0.002).translate(0.001, 0.027, 0.0105), putih),
        b(kotak(0.0125, 0.0055, 0.0075, 0.002).translate(0.0065, 0.0258, -0.0035), kelabu),
        b(kotak(0.0055, 0.001, 0.0012, 0.0003).translate(0.0065, 0.0288, -0.0035), { ...biru, logam: 0, kasar: 0.5 }),
        b(silinder(0.0058, 0.005, 20).translate(-0.004, 0.0258, -0.0125), kuning),
      );
    s.push(...ubah(k, new THREE.Matrix4().makeRotationX(-0.82).setPosition(-0.0845, 0, 0)));
  }
  if (t.takungan === "dua" || (t.takungan === "kanan" && kanan)) {
    const k: Kemasan[] = [
      b(kotak(0.05, 0.026, 0.036, 0.007), plastik),
      b(kotak(0.053, 0.0055, 0.039, 0.0026).translate(0, 0.0145, 0), kelabu),
      b(kotak(0.03, 0.0008, 0.018, 0.0003).translate(0, 0.0174, 0), plastikLicin),
      ...bolt(-0.02, 0.0172, 0.0125, 0.0028),
      ...bolt(0.02, 0.0172, -0.0125, 0.0028),
      // Tingkap paras minyak.
      b(
        silinder(0.0062, 0.002, 18)
          .rotateX(Math.PI / 2)
          .translate(0.006, 0, -0.0184),
        krom,
      ),
      b(
        silinder(0.0046, 0.003, 18)
          .rotateX(Math.PI / 2)
          .translate(0.006, 0, -0.0186),
        { warna: "#c98b1e", kasar: 0.15, logam: 0 },
      ),
    ];
    s.push(...ubah(k, new THREE.Matrix4().makeRotationX(-0.3).setPosition(-0.137, 0.032, 0.026)));
  }

  const { x, y, z } = t.genggam;
  const X = v3(x - t.dalam[0], y - t.dalam[1], z - t.dalam[2]).normalize();
  const Z = v3(0, 0, 1).addScaledVector(X, -X.z).normalize();
  const Y = Z.clone().cross(X);
  return ubah(s, new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(x, y, z));
}
const tangan = (t: Tangan) => [...sebelah(t, false), ...pantul(sebelah(t, true))];

/** Paip atau kabel yang sama di kedua-dua belah. */
const dua = (titik: P3[], r: number, rupa: Rupa, langkah = 26, sisi = 10) =>
  [1, -1].map((s) =>
    b(
      paip(
        titik.map(([x, y, z]) => v3(x * s, y, z)),
        r,
        langkah,
        sisi,
      ),
      rupa,
    ),
  );
const kabel = (titik: P3[], r = 0.0042, rupa: Rupa = getah) =>
  b(
    paip(
      titik.map((t) => v3(...t)),
      r,
      30,
      7,
    ),
    rupa,
  );

interface Pengapit {
  y: number;
  z: number;
  /** Condong paksi kemudi dari tegak (rad). */
  condong: number;
  separuh: number;
  topi: Rupa;
  plat: Rupa;
  /** Pemegang batang hendal; motor sport memakai hendal berasingan. */
  tiang: number;
}
/** Pengapit garpu atas dengan topi garpu, nat kemudi, bolt dan suis kunci. */
function pengapit({ y, z, condong, separuh, topi, plat, tiang }: Pengapit): Kemasan[] {
  const bentuk = new THREE.Shape();
  const w = separuh + 0.032;
  bentuk.moveTo(-w, 0.012);
  bentuk.quadraticCurveTo(-w, 0.036, -w + 0.026, 0.036);
  bentuk.quadraticCurveTo(-0.045, 0.036, -0.036, 0.056);
  bentuk.quadraticCurveTo(-0.03, 0.066, 0, 0.066);
  bentuk.quadraticCurveTo(0.03, 0.066, 0.036, 0.056);
  bentuk.quadraticCurveTo(0.045, 0.036, w - 0.026, 0.036);
  bentuk.quadraticCurveTo(w, 0.036, w, 0.012);
  bentuk.quadraticCurveTo(w + 0.002, -0.028, w - 0.026, -0.03);
  bentuk.quadraticCurveTo(0.05, -0.034, 0.032, -0.05);
  bentuk.quadraticCurveTo(0, -0.062, -0.032, -0.05);
  bentuk.quadraticCurveTo(-0.05, -0.034, -w + 0.026, -0.03);
  bentuk.quadraticCurveTo(-w - 0.002, -0.028, -w, 0.012);
  for (const s of [1, -1]) {
    const lubang = new THREE.Path();
    lubang.absellipse(s * separuh * 0.52, 0.003, 0.02, 0.0095, 0, Math.PI * 2, false, 0);
    bentuk.holes.push(lubang);
  }
  const keping = new THREE.ExtrudeGeometry(bentuk, {
    depth: 0.014,
    bevelEnabled: true,
    bevelSize: 0.0025,
    bevelThickness: 0.0025,
    bevelSegments: 2,
    curveSegments: 10,
  }).rotateX(Math.PI / 2);
  const s: Kemasan[] = [b(keping, plat)];
  for (const k of [1, -1]) {
    const x = k * separuh;
    s.push(
      b(silinder(0.0265, 0.02, 32).translate(x, 0.002, 0), plat),
      b(silinder(0.0225, 0.01, 32).translate(x, 0.016, 0), topi),
      b(new THREE.TorusGeometry(0.0208, 0.0016, 6, 32).rotateX(Math.PI / 2).translate(x, 0.021, 0), topi),
      b(new THREE.CylinderGeometry(0.0105, 0.0105, 0.009, 6).translate(x, 0.0245, 0), aluminium),
      b(silinder(0.0042, 0.006, 14).translate(x, 0.0305, 0), merah),
      ...bolt(x + k * 0.004, 0.003, -0.031, 0.0036),
    );
    if (tiang) {
      s.push(
        b(kotak(0.03, tiang, 0.036, 0.008).translate(k * 0.04, tiang / 2, 0), aluminiumGelap),
        b(kotak(0.03, 0.022, 0.05, 0.008).translate(k * 0.04, tiang + 0.011, 0), aluminiumGelap),
        ...bolt(k * 0.04, tiang + 0.0235, 0.017),
        ...bolt(k * 0.04, tiang + 0.0235, -0.017),
      );
    }
  }
  // Nat kemudi.
  s.push(
    b(silinder(0.019, 0.004, 28).translate(0, 0.004, -0.028), keluli),
    b(new THREE.CylinderGeometry(0.0155, 0.0155, 0.011, 6).translate(0, 0.0105, -0.028), krom),
    b(silinder(0.0088, 0.0015, 20).translate(0, 0.0166, -0.028), getah),
  );
  return [
    ...ubah(s, new THREE.Matrix4().makeRotationX(-condong).setPosition(0, y, z)),
    ...kunci([0, y + 0.012, z + 0.044], condong + 0.32),
  ];
}

/** Suis kunci dengan kunci di dalamnya dan tag berwarna jenama. */
function kunci([x, y, z]: P3, condong: number, skala = 0.82): Kemasan[] {
  const s: Kemasan[] = [
    b(silinder(0.0185, 0.022, 28), plastik),
    b(new THREE.TorusGeometry(0.0158, 0.0022, 8, 30).rotateX(Math.PI / 2).translate(0, 0.0115, 0), krom),
    b(silinder(0.0132, 0.002, 24).translate(0, 0.0115, 0), aluminiumGelap),
    b(kotak(0.0026, 0.02, 0.008, 0.0008).translate(0, 0.02, 0), krom),
    b(kotak(0.0066, 0.023, 0.025, 0.003).translate(0, 0.039, 0), plastikLicin),
    b(new THREE.TorusGeometry(0.0072, 0.0009, 6, 22).rotateY(Math.PI / 2).translate(0, 0.0465, -0.0135), krom),
    // Tag tergantung ke arah penunggang.
    b(kotak(0.019, 0.0022, 0.036, 0.0009).rotateX(-0.75).translate(0.003, 0.034, -0.0335), kuning),
    b(kotak(0.0125, 0.0008, 0.004, 0.0003).rotateX(-0.75).translate(0.003, 0.0352, -0.0345), plastik),
    b(kotak(0.0125, 0.0008, 0.0024, 0.0003).rotateX(-0.75).translate(0.003, 0.0302, -0.0394), plastik),
  ];
  return ubah(
    s,
    new THREE.Matrix4()
      .makeRotationX(-condong)
      .setPosition(x, y, z)
      .scale(v3(skala, skala, skala)),
  );
}

function segi(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const [a, c] = [w / 2, h / 2];
  s.moveTo(r - a, -c);
  s.lineTo(a - r, -c);
  s.absarc(a - r, r - c, r, -Math.PI / 2, 0, false);
  s.lineTo(a, c - r);
  s.absarc(a - r, c - r, r, 0, Math.PI / 2, false);
  s.lineTo(r - a, c);
  s.absarc(r - a, c - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-a, r - c);
  s.absarc(r - a, r - c, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
/** Ruang panel: X ke kanan penunggang, Y ke atas skrin, Z keluar ke arah penunggang. */
const letakPanel = (p: PanelMeter) =>
  new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(p.condong - Math.PI / 2, Math.PI, 0, "YXZ"))
    .setPosition(0, p.y, p.z);

/** Perumah panel meter: badan, bingkai timbul, teduhan di atas dan butang di bawah skrin. */
function perumah(p: PanelMeter, bingkai: Rupa = plastikLicin): Kemasan[] {
  const s: Kemasan[] = [];
  if (p.bulat) {
    const r = p.lebar / 2;
    const profil = [
      [r - 0.001, 0.0035],
      [r + 0.0015, 0.0065],
      [r + 0.006, 0.0075],
      [r + 0.0098, 0.0045],
      [r + 0.0108, -0.002],
      [r + 0.009, -0.012],
      [r * 0.95, -0.03],
      [r * 0.8, -0.055],
      [0, -0.055],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    s.push(b(new THREE.LatheGeometry(profil.slice(0, 5).reverse(), ruas(56, 30)).rotateX(Math.PI / 2), bingkai));
    s.push(b(new THREE.LatheGeometry(profil.slice(4).reverse(), ruas(56, 30)).rotateX(Math.PI / 2), plastik));
    // Laci meter menjulur sedikit di atas kaca.
    s.push(
      b(
        helaian(
          (u, v) => {
            const a = lerp(0.34, Math.PI - 0.34, u);
            const j = r + 0.0125;
            const juntai = 0.024 * Math.sin(a) ** 0.7;
            return v3(Math.cos(a) * j, Math.sin(a) * j, lerp(-0.004, juntai, v));
          },
          0.0026,
          ruas(34, 18),
          4,
        ),
        plastik,
      ),
    );
    return ubah(s, letakPanel(p));
  }
  const [w, h] = [p.lebar, p.tinggi];
  s.push(b(kotak(w + 0.026, h + 0.03, 0.03, 0.011).translate(0, -0.003, -0.0165), plastik));
  const tepi = segi(w + 0.016, h + 0.016, 0.009);
  tepi.holes.push(segi(w - 0.001, h - 0.001, 0.005));
  s.push(
    b(
      new THREE.ExtrudeGeometry(tepi, {
        depth: 0.0035,
        bevelEnabled: true,
        bevelSize: 0.0012,
        bevelThickness: 0.0012,
        bevelSegments: 2,
        curveSegments: 6,
      }).translate(0, 0, -0.001),
      bingkai,
    ),
  );
  s.push(
    b(
      helaian(
        (u, v) => {
          const x = lerp(-0.5, 0.5, u) * (w + 0.03);
          const lengkung = 1 - (2 * u - 1) ** 6;
          return v3(x, h / 2 + 0.0125 + 0.006 * lengkung - 0.004 * v, lerp(-0.034, 0.012 + 0.018 * lengkung, v));
        },
        0.003,
        ruas(26, 14),
        5,
      ),
      plastik,
    ),
  );
  for (const x of [-0.016, 0.016])
    s.push(
      b(
        silinder(0.0036, 0.004, 14)
          .rotateX(Math.PI / 2)
          .translate(x, -h / 2 - 0.0125, -0.001),
        kelabu,
      ),
    );
  for (const x of [-1, 1])
    s.push(
      ...ubah(
        bolt(0, 0, 0, 0.003),
        new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x * (w / 2 + 0.0085), -h / 2 - 0.0115, -0.001),
      ),
    );
  return ubah(s, letakPanel(p));
}

/** Penutup tangki minyak: cincin aluminium, enam bolt dan kelopak lubang kunci. */
function penutupTangki({ x, y, z }: THREE.Vector3, condong: number): Kemasan[] {
  const s: Kemasan[] = [
    b(silinder(0.05, 0.005, 44).translate(0, 0.001, 0), aluminium),
    b(new THREE.TorusGeometry(0.0375, 0.0018, 8, 44).rotateX(Math.PI / 2).translate(0, 0.0042, 0), plastik),
    b(silinder(0.036, 0.007, 40).translate(0, 0.003, 0), aluminiumGelap),
    b(kotak(0.02, 0.004, 0.034, 0.0018).translate(0, 0.0076, -0.006), aluminium),
    b(silinder(0.0042, 0.0012, 14).translate(0, 0.01, -0.014), getah),
  ];
  for (let i = 0; i < 6; i++)
    s.push(...bolt(Math.cos((i * Math.PI) / 3) * 0.0435, 0.0045, Math.sin((i * Math.PI) / 3) * 0.0435, 0.0031));
  return ubah(s, new THREE.Matrix4().makeRotationX(condong).setPosition(x, y, z));
}

type Bentuk = [y: number, z: number, lebar: number, tinggi: number][];
/** Tangki yang disapu, dengan ketinggian permukaannya supaya jalur, alas dan penutup duduk tepat di atasnya. */
function tangki(bentuk: Bentuk, kuasa: number, cat: Rupa) {
  const l = new THREE.CatmullRomCurve3(
    bentuk.map(([y, z]) => v3(0, y, z)),
    false,
    "centripetal",
  );
  const w = new THREE.CatmullRomCurve3(
    bentuk.map(([, , a, h]) => v3(a, h, 0)),
    false,
    "centripetal",
  );
  const aras = (t: number, x: number) => {
    const c = l.getPoint(t);
    const u = w.getPoint(t);
    const arah = l.getTangent(t);
    const n = u.y * Math.max(0, 1 - Math.min(1, Math.abs(x) / u.x) ** kuasa) ** (1 / kuasa) + 0.0016;
    return v3(x, c.y - arah.z * n, c.z + arah.y * n);
  };
  return {
    badan: b(sapu(bentuk, kuasa, 44, 40), cat),
    aras,
    /** Helaian nipis dari `dari` hingga `ke` sepanjang tangki. */
    alas: (dari: number, ke: number, tepi: (u: number) => [number, number], rupa: Rupa) =>
      b(
        helaian(
          (u, v) => {
            const [x0, x1] = tepi(u);
            return aras(lerp(dari, ke, u), lerp(x0, x1, v));
          },
          0.0012,
          ruas(24, 16),
          rupa === getah ? 8 : 2,
        ),
        rupa,
      ),
  };
}
/** Alas getah berbentuk perisai: bahu lebar di hadapan, meruncing ke pelana. */
const perisai = (u: number): [number, number] => {
  const w = 0.03 + 0.032 * Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.72));
  return [-w, w];
};
/** Penutup hitam antara tangki dengan pengapit garpu; menutup tepi model yang dipotong. */
const kolar = (z0: number, z1: number, y0: number, y1: number, w0: number, w1: number) =>
  b(
    helaian(
      (u, v) => {
        const s = u * 2 - 1;
        return v3(s * lerp(w0, w1, v), lerp(y0, y1, v) - 0.05 * s ** 4 - 0.012 * s * s, lerp(z0, z1, v));
      },
      -0.004,
      ruas(28, 16),
      ruas(10, 6),
    ),
    { warna: "#17181a", kasar: 0.66, logam: 0 },
  );

const warnaBadan = (nama: NamaModel) => `#${new THREE.Color(...(DATA[nama].cat as P3)).getHexString()}`;

interface Resipi {
  panel?: PanelMeter;
  /** Membelok bersama hendal. */
  hendal: () => Kemasan[];
  /** Kekal pada rangka. */
  badan?: () => Kemasan[];
  /** Cermin angin lutsinar. */
  kaca?: () => THREE.BufferGeometry;
  /** Segi tiga model yang digantikan, mengikut pusatnya. */
  sorokHendal?: (x: number, y: number, z: number) => boolean;
  sorokBadan?: (x: number, y: number, z: number) => boolean;
}

const G = (n: NamaModel) => DATA[n].genggam as { x: number; y: number; z: number };

const RESIPI: Partial<Record<NamaModel, Resipi>> = {
  basikal: {
    hendal: () => {
      const g = G("basikal");
      return [
        ...tangan({
          genggam: g,
          dalam: [0.2, 1.068, 0.264],
          tuil: aluminium,
          hujung: plastikLicin,
          takungan: "tiada",
          suis: false,
        }),
        // Loceng, dan suis bantuan motor di sebelah kiri skrin.
        b(
          new THREE.SphereGeometry(0.021, ruas(24, 14), ruas(12, 8), 0, Math.PI * 2, 0, Math.PI / 2).translate(
            -0.118,
            1.074,
            0.294,
          ),
          krom,
        ),
        b(silinder(0.022, 0.004, 28).translate(-0.118, 1.0745, 0.294), aluminiumGelap),
        ...bolt(-0.118, 1.0965, 0.294, 0.0035),
        b(kotak(0.03, 0.026, 0.03, 0.007).rotateX(-0.7).translate(0.066, 1.075, 0.3), plastik),
        b(kotak(0.011, 0.005, 0.008, 0.002).rotateX(-0.7).translate(0.066, 1.09, 0.294), putih),
        b(kotak(0.011, 0.005, 0.008, 0.002).rotateX(-0.7).translate(0.066, 1.08, 0.284), kuning),
        kabel(
          [
            [0.17, 1.07, 0.31],
            [0.12, 1.06, 0.37],
            [0.07, 1.0, 0.39],
            [0.03, 0.9, 0.36],
          ],
          0.0032,
        ),
        kabel(
          [
            [-0.17, 1.07, 0.31],
            [-0.12, 1.065, 0.375],
            [-0.07, 1.0, 0.395],
            [-0.03, 0.9, 0.36],
          ],
          0.0032,
        ),
      ];
    },
  },
  "motor-150": {
    panel: { gaya: "lcd", y: 1.118, z: 0.452, condong: 0.92, lebar: 0.142, tinggi: 0.084 },
    sorokHendal: (x, y) => y > 0.93 && (y < 1.078 || Math.abs(x) < 0.2),
    sorokBadan: (x, y, z) => y > 0.87 && Math.abs(x) < 0.175 && z > -0.12 && z < 0.3,
    hendal: () => {
      const g = G("motor-150");
      return [
        ...tangan({
          genggam: g,
          dalam: [0.2, 1.058, 0.338],
          tuil: aluminium,
          hujung: aluminium,
          takungan: "kanan",
          suis: true,
        }),
        b(
          paip(
            [
              v3(-g.x, g.y, g.z),
              v3(-0.2, 1.058, 0.338),
              v3(-0.09, 1.048, 0.382),
              v3(0, 1.047, 0.386),
              v3(0.09, 1.048, 0.382),
              v3(0.2, 1.058, 0.338),
              v3(g.x, g.y, g.z),
            ],
            0.0118,
            80,
            18,
          ),
          aluminiumGelap,
        ),
        ...pengapit({ y: 0.992, z: 0.392, condong: 0.3, separuh: 0.1, topi: biru, plat: aluminium, tiang: 0.044 }),
        ...perumah(RESIPI["motor-150"]?.panel as PanelMeter),
        b(kotak(0.05, 0.075, 0.018, 0.006).rotateX(-0.35).translate(0, 1.06, 0.468), plastik),
        kabel([
          [0.216, 1.057, 0.366],
          [0.17, 1.075, 0.43],
          [0.1, 1.05, 0.47],
          [0.06, 0.95, 0.46],
        ]),
        kabel(
          [
            [-0.216, 1.057, 0.366],
            [-0.16, 1.085, 0.435],
            [-0.09, 1.05, 0.475],
            [-0.05, 0.95, 0.46],
          ],
          0.0046,
        ),
        kabel(
          [
            [-0.235, 1.04, 0.322],
            [-0.17, 1.035, 0.365],
            [-0.11, 1.02, 0.43],
            [-0.06, 0.95, 0.44],
          ],
          0.0034,
        ),
        kabel(
          [
            [0.235, 1.04, 0.322],
            [0.17, 1.03, 0.37],
            [0.11, 1.015, 0.43],
            [0.05, 0.95, 0.44],
          ],
          0.0034,
        ),
      ];
    },
    badan: () => {
      const cat = { warna: warnaBadan("motor-150"), kasar: 0.2, logam: 0.15 };
      const bentuk: Bentuk = [
        [0.85, 0.315, 0.09, 0.03],
        [0.862, 0.28, 0.142, 0.064],
        [0.882, 0.21, 0.17, 0.088],
        [0.893, 0.12, 0.174, 0.098],
        [0.893, 0.03, 0.156, 0.096],
        [0.88, -0.05, 0.122, 0.082],
        [0.858, -0.115, 0.088, 0.05],
      ];
      const t = tangki(bentuk, 2.7, cat);
      return [
        t.badan,
        t.alas(0.56, 0.93, perisai, getah),
        ...[1, -1].map((s) => t.alas(0.14, 0.9, (u) => [s * 0.104, s * (0.104 + 0.012 * (1 - u))], putih)),
        ...penutupTangki(t.aras(0.42, 0), 0.02),
        kolar(0.26, 0.45, 0.905, 0.925, 0.155, 0.15),
      ];
    },
  },
  "sport-250": {
    panel: { gaya: "tft", y: 1.062, z: 0.53, condong: 1.02, lebar: 0.156, tinggi: 0.092, tetap: true },
    sorokHendal: (_, y) => y > 0.86,
    sorokBadan: (x, y, z) =>
      (y > 0.87 && Math.abs(x) < 0.2 && z > -0.13 && z < 0.44) || (y > 0.945 && Math.abs(x) < 0.21 && z >= 0.44),
    hendal: () => {
      const g = G("sport-250");
      return [
        ...tangan({
          genggam: g,
          dalam: [0.19, 0.966, 0.412],
          tuil: aluminiumGelap,
          hujung: aluminium,
          takungan: "kanan",
          suis: true,
        }),
        ...dua(
          [
            [0.108, 0.972, 0.418],
            [0.15, 0.972, 0.42],
            [0.2, 0.965, 0.409],
            [g.x, g.y, g.z],
          ],
          0.0118,
          aluminiumGelap,
          26,
          16,
        ),
        ...[1, -1].flatMap((s) => [
          b(
            silinder(0.031, 0.026, 32)
              .rotateX(-0.27)
              .translate(s * 0.108, 0.966, 0.41),
            plastik,
          ),
          b(kotak(0.03, 0.022, 0.03, 0.007).translate(s * 0.146, 0.97, 0.418), plastik),
          ...bolt(s * 0.146, 0.982, 0.418, 0.0036),
        ]),
        ...pengapit({ y: 0.998, z: 0.402, condong: 0.27, separuh: 0.108, topi: emas, plat: aluminiumGelap, tiang: 0 }),
        kabel([
          [0.212, 0.966, 0.44],
          [0.17, 0.995, 0.475],
          [0.11, 0.99, 0.495],
          [0.07, 0.93, 0.5],
        ]),
        kabel(
          [
            [-0.212, 0.966, 0.44],
            [-0.17, 1.002, 0.475],
            [-0.11, 0.995, 0.5],
            [-0.07, 0.93, 0.5],
          ],
          0.0048,
        ),
      ];
    },
    badan: () => {
      const cat = { warna: warnaBadan("sport-250"), kasar: 0.18, logam: 0.1 };
      const bentuk: Bentuk = [
        [0.86, 0.36, 0.11, 0.03],
        [0.868, 0.32, 0.16, 0.062],
        [0.886, 0.24, 0.182, 0.092],
        [0.905, 0.14, 0.186, 0.108],
        [0.912, 0.04, 0.172, 0.112],
        [0.902, -0.05, 0.142, 0.104],
        [0.876, -0.125, 0.104, 0.07],
      ];
      const papan = { warna: "#17181a", kasar: 0.7, logam: 0 };
      const t = tangki(bentuk, 2.8, cat);
      return [
        t.badan,
        t.alas(0.58, 0.94, perisai, getah),
        ...[1, -1].map((s) => t.alas(0.1, 0.94, (u) => [s * 0.098, s * (0.098 + 0.016 * (1 - u))], putih)),
        ...penutupTangki(t.aras(0.45, 0), 0.03),
        kolar(0.3, 0.47, 0.915, 0.958, 0.178, 0.2),
        // Papan dalam di belakang cermin angin, dengan lubang angin di kiri dan kanan.
        b(
          helaian(
            (u, v) => {
              const s = u * 2 - 1;
              const z = lerp(0.455, 0.675, v);
              return v3(s * lerp(0.2, 0.135, v), 0.955 + 0.028 * v + 0.05 * s * s * (1 - 0.5 * v), z);
            },
            0.004,
            ruas(26, 16),
            ruas(12, 8),
          ),
          papan,
        ),
        ...[1, -1].flatMap((s) => [
          b(
            kotak(0.052, 0.006, 0.05, 0.003)
              .rotateZ(s * 0.42)
              .translate(s * 0.132, 0.992, 0.535),
            plastikLicin,
          ),
          ...[0, 1, 2].map((i) =>
            b(
              kotak(0.046, 0.003, 0.005, 0.001)
                .rotateZ(s * 0.42)
                .translate(s * 0.132, 0.997, 0.52 + i * 0.015),
              kelabu,
            ),
          ),
          b(tiub(v3(s * 0.05, 0.96, 0.55), v3(s * 0.05, 1.05, 0.545), 0.006, 10), aluminiumGelap),
        ]),
        ...perumah(RESIPI["sport-250"]?.panel as PanelMeter),
        // Bingkai cermin angin.
        kabel(
          [
            [-0.196, 0.985, 0.475],
            [-0.168, 1.075, 0.462],
            [-0.09, 1.146, 0.452],
            [0, 1.165, 0.449],
            [0.09, 1.146, 0.452],
            [0.168, 1.075, 0.462],
            [0.196, 0.985, 0.475],
          ],
          0.0032,
          plastik,
        ),
      ];
    },
    kaca: () =>
      helaian(
        (u, v) => {
          const s = u * 2 - 1;
          const a = (s * Math.PI) / 2;
          const w = lerp(0.196, 0.13, v ** 1.3);
          const y = lerp(0.985 + 0.18 * Math.cos(a) ** 0.75, 0.972 + 0.012 * Math.cos(a), v);
          return v3(
            Math.sin(a) * w,
            y,
            lerp(0.475 - 0.026 * Math.cos(a), 0.68, v) + 0.02 * Math.sin(Math.PI * v) * Math.cos(a),
          );
        },
        0.0024,
        ruas(34, 20),
        ruas(16, 10),
      ),
  },
  "gen-2-matic": {
    panel: { gaya: "bulat", y: 1.236, z: 0.318, condong: 0.86, lebar: 0.122, tinggi: 0.122, bulat: true },
    sorokHendal: (x, y) => y < 1.19 && y > 1 && Math.abs(x) > 0.235,
    badan: () => dalamPerisai("gen-2-matic"),
    hendal: () => skuter("gen-2-matic", [0.2, 1.112, 0.3]),
  },
  "e-moto-pantas": {
    panel: { gaya: "bulat", y: 1.226, z: 0.37, condong: 0.9, lebar: 0.122, tinggi: 0.122, bulat: true },
    sorokHendal: (x, y) => y < 1.19 && y > 1 && Math.abs(x) > 0.262,
    badan: () => dalamPerisai("e-moto-pantas"),
    hendal: () => skuter("e-moto-pantas", [0.25, 1.098, 0.29]),
  },
  "kapcai-110": {
    sorokHendal: (x, y, z) => y > 1.015 && Math.abs(x) < 0.08 && z < 0.27,
    panel: { gaya: "analog", y: 1.096, z: 0.205, condong: 0.8, lebar: 0.168, tinggi: 0.094 },
    hendal: () => {
      const g = G("kapcai-110");
      return [
        ...tangan({
          genggam: g,
          dalam: [0.24, 1.004, 0.21],
          tuil: aluminium,
          hujung: aluminium,
          takungan: "kanan",
          suis: true,
        }),
        ...perumah(RESIPI["kapcai-110"]?.panel as PanelMeter),
        // Kelongsong meter: membalut hendal dan menutup sambungan panel.
        b(
          sapu(
            [
              [1.0, 0.112, 0.085, 0.012],
              [1.012, 0.13, 0.112, 0.026],
              [1.028, 0.175, 0.13, 0.036],
              [1.042, 0.235, 0.12, 0.03],
              [1.036, 0.285, 0.085, 0.018],
            ],
            3.2,
            32,
            40,
          ),
          { warna: "#a30f16", kasar: 0.2, logam: 0.1 },
        ),
        ...kunci([-0.072, 1.046, 0.15], 0.45, 0.62),
        kabel([
          [0.262, 1.003, 0.232],
          [0.2, 1.035, 0.27],
          [0.13, 1.03, 0.29],
          [0.08, 0.96, 0.27],
        ]),
        kabel(
          [
            [-0.262, 1.003, 0.232],
            [-0.2, 1.04, 0.27],
            [-0.13, 1.035, 0.29],
            [-0.08, 0.96, 0.27],
          ],
          0.0046,
        ),
      ];
    },
  },
  "e-moto-prestasi": {
    // Skrin kecil model diganti dengan panel lebar; cermin angin di hadapannya kekal.
    sorokHendal: (x, y, z) => y > 1.028 && Math.abs(x) < 0.07 && z < 0.425,
    panel: { gaya: "tft", y: 1.118, z: 0.4, condong: 0.92, lebar: 0.142, tinggi: 0.084 },
    hendal: () => {
      const g = G("e-moto-prestasi");
      return [
        ...tangan({
          genggam: g,
          dalam: [0.24, 1.03, 0.326],
          tuil: aluminiumGelap,
          hujung: kuning,
          takungan: "dua",
          suis: true,
        }),
        ...perumah(RESIPI["e-moto-prestasi"]?.panel as PanelMeter),
        ...pengapit({ y: 0.982, z: 0.36, condong: 0.43, separuh: 0.1, topi: emas, plat: aluminium, tiang: 0.028 }),
        kabel([
          [0.26, 1.03, 0.352],
          [0.2, 1.05, 0.4],
          [0.13, 1.03, 0.43],
          [0.09, 0.95, 0.42],
        ]),
        kabel(
          [
            [-0.26, 1.03, 0.352],
            [-0.2, 1.05, 0.4],
            [-0.13, 1.03, 0.43],
            [-0.09, 0.95, 0.42],
          ],
          0.0046,
        ),
      ];
    },
  },
};

/** Tepi perisai kaki [x, y, z] dan muka dalamnya, diukur pada model. */
const PERISAI = {
  "gen-2-matic": {
    muka: 0.292,
    condong: 0,
    tepi: [
      [0.168, 0.985, 0.366],
      [0.203, 0.93, 0.386],
      [0.212, 0.88, 0.394],
      [0.216, 0.78, 0.418],
      [0.226, 0.68, 0.45],
      [0.22, 0.58, 0.425],
      [0.21, 0.48, 0.385],
    ],
  },
  "e-moto-pantas": {
    muka: 0.346,
    condong: 0.13,
    tepi: [
      [0.208, 0.985, 0.338],
      [0.246, 0.93, 0.352],
      [0.266, 0.88, 0.368],
      [0.274, 0.78, 0.402],
      [0.286, 0.68, 0.4335],
      [0.286, 0.58, 0.436],
      [0.272, 0.48, 0.405],
    ],
  },
} satisfies Record<string, { muka: number; condong: number; tepi: P3[] }>;
/** Sebelah dalam perisai kaki: laci barang, penyangkut beg, soket USB dan jalur krom di tepi. */
function dalamPerisai(nama: keyof typeof PERISAI): Kemasan[] {
  const { muka, condong, tepi } = PERISAI[nama];
  const laci: Kemasan[] = [
    b(kotak(0.196, 0.214, 0.05, 0.02).translate(0, 0, 0.022), plastikLicin),
    b(kotak(0.184, 0.202, 0.05, 0.018).translate(0, 0, 0.018), { warna: "#26292c", kasar: 0.6, logam: 0 }),
    b(kotak(0.05, 0.02, 0.012, 0.005).translate(0, 0.074, -0.008), krom),
    b(
      silinder(0.0055, 0.004, 18)
        .rotateX(Math.PI / 2)
        .translate(0, 0.074, -0.0145),
      getah,
    ),
    // Penyangkut beg dan soket pengecas di atas laci.
    b(kotak(0.03, 0.026, 0.012, 0.005).translate(0, 0.142, 0.002), krom),
    b(
      paip(
        [v3(0, 0.142, 0), v3(0, 0.138, -0.026), v3(0, 0.12, -0.036), v3(0, 0.108, -0.028), v3(0, 0.106, -0.018)],
        0.0052,
        26,
        12,
      ),
      krom,
    ),
    b(
      silinder(0.0125, 0.01, 26)
        .rotateX(Math.PI / 2)
        .translate(0.062, 0.138, 0.006),
      plastikLicin,
    ),
    b(new THREE.TorusGeometry(0.0125, 0.0014, 8, 28).translate(0.062, 0.138, 0.001), krom),
    b(kotak(0.0095, 0.0036, 0.002, 0.0008).translate(0.062, 0.138, 0.0002), putih),
  ];
  return [
    ...ubah(laci, new THREE.Matrix4().makeRotationX(-condong).setPosition(0, 0.8, muka)),
    ...dua(tepi as P3[], 0.0062, krom, 40, 10),
  ];
}

/** Skuter berbadan penuh: genggaman dan tuil krom, panel suis pada badan, dan meter bulat berbingkai krom. */
function skuter(nama: "gen-2-matic" | "e-moto-pantas", dalam: P3): Kemasan[] {
  const g = G(nama);
  const p = RESIPI[nama]?.panel as PanelMeter;
  const suis = (kanan: boolean) => {
    const s: Kemasan[] = [
      b(kotak(0.062, 0.012, 0.034, 0.006), krom),
      b(kotak(0.056, 0.013, 0.028, 0.005).translate(0, 0.0012, 0), plastikLicin),
      b(kotak(0.013, 0.008, 0.013, 0.003).translate(-0.0165, 0.0095, 0), kanan ? merah : kelabu),
      b(silinder(0.0062, 0.007, 20).translate(0.0015, 0.0092, 0), kanan ? kelabu : kuning),
      b(kotak(0.011, 0.006, 0.013, 0.003).translate(0.0185, 0.0088, 0), kelabu),
      b(kotak(0.006, 0.0008, 0.0014, 0.0003).translate(0.0185, 0.012, 0), putih),
    ];
    return ubah(
      s,
      new THREE.Matrix4().makeRotationX(-1.02).setPosition(dalam[0] - 0.028, dalam[1] + 0.012, dalam[2] - 0.036),
    );
  };
  return [
    ...tangan({ genggam: g, dalam, tuil: krom, hujung: krom, takungan: "tiada", suis: false }),
    ...dua(
      [dalam, [lerp(dalam[0], g.x, 0.5), lerp(dalam[1], g.y, 0.5), lerp(dalam[2], g.z, 0.5)], [g.x, g.y, g.z]],
      0.0135,
      krom,
      8,
      18,
    ),
    ...suis(false),
    ...pantul(suis(true)),
    // Cincin krom di tempat genggaman keluar dari badan hendal.
    ...[1, -1].map((s) => b(telur(0.02, 0.026, 0.026, s * (dalam[0] + 0.012), dalam[1], dalam[2] - 0.004), krom)),
    ...perumah(p, krom),
    // Leher meter masuk ke dalam badan hendal.
    b(
      silinder(0.048, 0.06, 36)
        .rotateX(-0.5)
        .translate(0, p.y - 0.045, p.z + 0.03),
      plastik,
    ),
  ];
}

/**
 * Kerja kurier di hadapan mata: slip hantaran seterusnya diikat dengan getah pada badan hendal atau tangki.
 * [x, y, z, condong ke penunggang, lebar, panjang]; tempatnya diukur pada permukaan setiap model.
 */
const SLIP: Partial<Record<NamaModel, { hendal?: boolean; letak: [number, number, number, number, number, number] }>> =
  {
    "kapcai-110": { hendal: true, letak: [0.02, 1.053, 0.146, 0.5, 0.074, 0.05] },
    "gen-2-matic": { hendal: true, letak: [0, 1.146, 0.241, 1.18, 0.08, 0.05] },
    "e-moto-pantas": { hendal: true, letak: [0, 1.128, 0.288, 0.8, 0.08, 0.052] },
    "motor-150": { letak: [0, 0.994, 0.205, -0.17, 0.1, 0.075] },
    "sport-250": { letak: [0, 1.019, 0.205, -0.05, 0.1, 0.075] },
    "e-moto-prestasi": { letak: [0, 0.926, 0.255, -0.2, 0.092, 0.075] },
  };

function kerjaKurier(nama: NamaModel, hendal: boolean): Kemasan[] {
  if (nama === "basikal" && hendal) {
    // Beg hendal dengan slip di atas tudungnya.
    const beg = [
      b(kotak(0.21, 0.13, 0.11, 0.02), { warna: "#d99a12", kasar: 0.7, logam: 0 }),
      b(kotak(0.216, 0.03, 0.116, 0.012).translate(0, 0.066, 0), plastik),
      b(kotak(0.024, 0.05, 0.006, 0.003).translate(0.06, 0.03, -0.058), getah),
      b(kotak(0.024, 0.05, 0.006, 0.003).translate(-0.06, 0.03, -0.058), getah),
      ...slip(0.1, 0.07).map(([g, warna]) => b(g.translate(0, 0.083, 0), { warna, kasar: 0.7, logam: 0 })),
    ];
    return ubah(beg, new THREE.Matrix4().makeRotationX(-0.28).setPosition(0, 1.0, 0.47));
  }
  const s = SLIP[nama];
  if (!s || !!s.hendal !== hendal) return [];
  const [x, y, z, condong, lebar, panjang] = s.letak;
  const kertas = slip(lebar, panjang).map(([g, warna]) => b(g, { warna, kasar: 0.7, logam: 0 }));
  const getahIkat = [-0.36, 0.36].map((k) =>
    b(new THREE.BoxGeometry(0.004, 0.0024, panjang * 1.25).translate(k * lebar, 0.0012, 0), getah),
  );
  return ubah([...kertas, ...getahIkat], new THREE.Matrix4().makeRotationX(-condong).setPosition(x, y, z));
}

export const panelKokpit = (nama: string): PanelMeter | undefined => RESIPI[nama as NamaModel]?.panel;

/** Geometri yang berkongsi bucu dengan asalnya, tanpa segi tiga yang digantikan. */
export function tapisGeometri(g: THREE.BufferGeometry, buang: (x: number, y: number, z: number) => boolean) {
  const { position: p } = g.attributes;
  const asal = g.index;
  const n = asal?.count ?? p.count;
  const i = (k: number) => asal?.getX(k) ?? k;
  const kekal: number[] = [];
  for (let k = 0; k < n; k += 3) {
    const [a, c, d] = [i(k), i(k + 1), i(k + 2)];
    const pusat = (f: "getX" | "getY" | "getZ") => (p[f](a) + p[f](c) + p[f](d)) / 3;
    if (!buang(pusat("getX"), pusat("getY"), pusat("getZ"))) kekal.push(a, c, d);
  }
  const h = new THREE.BufferGeometry();
  h.attributes = g.attributes;
  h.boundingBox = g.boundingBox;
  h.boundingSphere = g.boundingSphere;
  h.setIndex(kekal);
  return h;
}

export interface Kokpit {
  hendal: THREE.Group;
  badan: THREE.Group;
  /** Tunjuk atau sorok; geometri model yang digantikan bertukar bersama. */
  tunjuk: (ya: boolean) => void;
  buang: () => void;
}

export function buatKokpit(nama: string, badan: THREE.Object3D | null, stereng: THREE.Object3D | null): Kokpit | null {
  const r = RESIPI[nama as NamaModel];
  if (!r) return null;
  const hendal = new THREE.Group();
  const tetap = new THREE.Group();
  hendal.name = "kokpit-hendal";
  tetap.name = "kokpit-badan";
  hendal.add(cantumKemasan([...r.hendal(), ...kerjaKurier(nama as NamaModel, true)]));
  const badanKokpit = [...(r.badan?.() ?? []), ...kerjaKurier(nama as NamaModel, false)];
  if (badanKokpit.length) tetap.add(cantumKemasan(badanKokpit));
  let kaca: THREE.MeshStandardMaterial | null = null;
  if (r.kaca) {
    kaca = new THREE.MeshStandardMaterial({
      color: "#1a2126",
      roughness: 0.06,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const m = new THREE.Mesh(r.kaca(), kaca);
    m.userData.noShadow = true;
    tetap.add(m);
  }
  const tukar: { m: THREE.Mesh; asal: THREE.BufferGeometry; tapis: THREE.BufferGeometry }[] = [];
  for (const [o, f] of [
    [badan, r.sorokBadan],
    [stereng, r.sorokHendal],
  ] as const)
    if (f)
      o?.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh) tukar.push({ m, asal: m.geometry, tapis: tapisGeometri(m.geometry, f) });
      });
  hendal.visible = tetap.visible = false;
  return {
    hendal,
    badan: tetap,
    tunjuk(ya) {
      if (hendal.visible === ya) return;
      hendal.visible = tetap.visible = ya;
      for (const t of tukar) t.m.geometry = ya ? t.tapis : t.asal;
    },
    buang() {
      for (const t of tukar) {
        t.m.geometry = t.asal;
        t.tapis.dispose();
      }
      for (const k of [hendal, tetap]) for (const m of k.children) (m as THREE.Mesh).geometry.dispose();
      kaca?.dispose();
    },
  };
}
