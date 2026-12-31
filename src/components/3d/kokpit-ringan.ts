/**
 * Butiran kokpit motor rupa ringan: suis, tuil, takungan brek, pengapit garpu, kunci dan muka papan yang licin.
 * Dilukis hanya untuk mata penunggang, relatif kepada paksi hendal; +x ialah kiri penunggang.
 */
import { type BufferGeometry, ExtrudeGeometry } from "three";
import { type PanelMeter, garisMeterKapcai } from "./dail";
import type { Cabin } from "./driving";
import { binaPapan } from "./papan-pemuka";
import { RIDER_STEER_PIVOT_Z } from "./rider-ik";
import { SCOOTER_GRIP } from "./scooter-layout";
import { type Point, bevel, colored, loft, merge, trim, tube, tyre } from "./vehicle-parts";

const ALUMINIUM = "#aab0b4";
const GELAP = "#16181a";
const KELABU = "#3a4045";
const MERAH = "#c5281f";
const KUNING = "#ffb80a";
const PUTIH = "#e8eaea";

const PANEL: Partial<Record<string, PanelMeter["gaya"]>> = {
  "gen-2-matic": "bulat",
  "e-moto-pantas": "bulat",
  "kapcai-110": "analog",
  "motor-150": "lcd",
  "sport-250": "tft",
  "e-moto-prestasi": "tft",
};

/** Panel duduk sedikit di atas perumah meter bulat yang sedia ada pada model. */
export function panelRingan(id: string, [, y, z]: Point): PanelMeter | undefined {
  const gaya = PANEL[id];
  if (!gaya) return undefined;
  const bulat = gaya === "bulat";
  const condong = Math.PI / 2 - 0.85;
  const naik = bulat ? 0.002 : 0.016;
  return {
    gaya,
    y: y + Math.cos(condong) * naik,
    z: z - Math.sin(condong) * naik,
    condong,
    lebar: bulat ? 0.108 : 0.136,
    tinggi: bulat ? 0.108 : gaya === "analog" ? 0.104 : 0.08,
    bulat,
  };
}

const PANGKAL: Point = [0, 1, 0];
const HUJUNG: Point = [SCOOTER_GRIP.x, SCOOTER_GRIP.y, SCOOTER_GRIP.z - RIDER_STEER_PIVOT_Z];
/** Titik pada batang hendal; t = 1 di tengah genggaman. */
const batang = (t: number, sisi: number, naik = 0, depan = 0): Point => [
  sisi * (PANGKAL[0] + (HUJUNG[0] - PANGKAL[0]) * t),
  PANGKAL[1] + (HUJUNG[1] - PANGKAL[1]) * t + naik,
  PANGKAL[2] + (HUJUNG[2] - PANGKAL[2]) * t + depan,
];
/** Kotak yang sejajar dengan batang hendal dan mendongak ke arah penunggang. */
function padaBatang(t: number, sisi: number, saiz: Point, hex: string, naik: number, geser = 0, undur = 0) {
  const [x, y, z] = batang(t, sisi, 0.01);
  return bevel([geser, naik, undur], saiz, hex, Math.min(...saiz) * 0.24)
    .rotateX(-0.7)
    .rotateY(sisi * Math.atan2(-HUJUNG[2], HUJUNG[0]))
    .translate(x, y, z);
}

/** Penutup hendal kapcai: satu sayap bercat dari suis ke suis, membonjol di bawah meter. */
const SAYAP_KAPCAI: [number, number, number, number][] = [
  [0.915, 0.07, -0.088, 0.07],
  [0.945, 0.15, -0.126, 0.095],
  [0.975, 0.232, -0.138, 0.09],
  [1.01, 0.252, -0.14, 0.078],
  [1.04, 0.216, -0.132, 0.062],
  [1.066, 0.136, -0.114, 0.044],
  [1.09, 0.084, -0.088, 0.022],
];
/** Bekas trapezium di belakang muka meter, dengan garis luar yang sama. */
function bekasKapcai(): BufferGeometry {
  const g = new ExtrudeGeometry(garisMeterKapcai(0.05), { depth: 0.026, bevelEnabled: false, curveSegments: 5 })
    .scale(0.136, 0.104, 1)
    .translate(0, 0, -0.03);
  g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  return colored(g, GELAP);
}

const PLASTIK: Record<string, { atas: string; muka: string }> = {
  hatchback: { atas: "#2c3034", muka: "#363b40" },
  sedan: { atas: "#2a2d30", muka: "#45413b" },
  van: { atas: "#454a4e", muka: "#50565a" },
  lori: { atas: "#565c60", muka: "#6d7377" },
};
/** Panel tengah dan perumah meter kereta sebagai satu geometri berwarna bucu. */
export function buatPapanRingan(kelas: string, k: Cabin): BufferGeometry {
  const { kusam, perak } = binaPapan(kelas, k, PLASTIK[kelas]);
  return merge(
    [...kusam, ...perak].map(([g, warna]) => {
      const rata = g.index ? g.toNonIndexed() : g;
      if (rata !== g) g.dispose();
      rata.deleteAttribute("uv");
      return colored(rata, warna);
    }),
  );
}

export function buatKokpitRingan(id: string, cat: string): BufferGeometry | null {
  const gaya = PANEL[id];
  if (!gaya) return null;
  const besar = gaya === "lcd" || gaya === "tft";
  const sport = id === "sport-250";
  const g: BufferGeometry[] = [];
  for (const s of [1, -1]) {
    const kanan = s < 0;
    g.push(
      padaBatang(0.7, s, [0.046, 0.05, 0.052], GELAP, 0),
      padaBatang(0.7, s, [0.036, 0.006, 0.042], KELABU, 0.027),
      padaBatang(0.7, s, [0.022, 0.008, 0.011], kanan ? MERAH : PUTIH, 0.032, 0, 0.011),
      padaBatang(0.7, s, [0.015, 0.007, 0.011], kanan ? PUTIH : KUNING, 0.032, 0, -0.01),
      // Tuil di hadapan jari, dengan bebola di hujungnya.
      tube(batang(0.62, s, 0.012, 0.03), batang(0.76, s, 0.012, 0.075), 0.0095, KELABU, 10),
      tube(batang(0.76, s, 0.012, 0.075), [s * 0.29, 1.05, -0.142], 0.0075, ALUMINIUM, 10),
      tube([s * 0.29, 1.05, -0.142], [s * 0.372, 1.046, -0.168], 0.0072, ALUMINIUM, 10),
      tube([s * 0.368, 1.046, -0.167], [s * 0.38, 1.046, -0.171], 0.0105, ALUMINIUM, 10),
      // Kabel melengkung ke kepala motor.
      tube(batang(0.6, s, 0.014, 0.03), [s * 0.11, 1.05, 0.03], 0.0045, tyre, 6),
      tube([s * 0.11, 1.05, 0.03], [s * 0.05, 0.98, 0.07], 0.0045, tyre, 6),
      tube([s * 0.334, SCOOTER_GRIP.y, HUJUNG[2]], [s * 0.35, SCOOTER_GRIP.y, HUJUNG[2]], 0.019, ALUMINIUM, 14),
    );
    if (kanan && gaya !== "bulat")
      g.push(
        padaBatang(0.52, s, [0.054, 0.03, 0.038], GELAP, 0.036, 0, 0.018),
        padaBatang(0.52, s, [0.057, 0.007, 0.041], KELABU, 0.053, 0, 0.018),
      );
  }
  if (besar) {
    const topi = sport || id === "e-moto-prestasi" ? "#c8953a" : "#2f62c4";
    g.push(
      loft(
        sport ? KELABU : ALUMINIUM,
        [
          [1.0, 0.112, -0.052, 0.036],
          [1.014, 0.114, -0.054, 0.038],
          [1.018, 0.108, -0.049, 0.033],
        ],
        0.55,
        28,
      ),
      tube([0, 1.016, -0.03], [0, 1.028, -0.034], 0.015, ALUMINIUM, 6),
      tube([0, 1.018, -0.03], [0, 1.031, -0.035], 0.008, GELAP, 10),
    );
    for (const s of [1, -1])
      g.push(
        tube([s * 0.083, 1.01, -0.004], [s * 0.083, 1.032, -0.012], 0.023, topi, 20),
        tube([s * 0.083, 1.03, -0.011], [s * 0.083, 1.038, -0.014], 0.01, ALUMINIUM, 6),
      );
  } else
    g.push(
      // Kelongsong hendal yang licin menutup papan bersegi pada model.
      loft(
        cat,
        gaya === "analog"
          ? SAYAP_KAPCAI
          : [
              [0.905, 0.09, -0.092, 0.09],
              [0.955, 0.176, -0.118, 0.148],
              [1.0, 0.188, -0.126, 0.146],
              [1.05, 0.182, -0.12, 0.126],
              [1.082, 0.142, -0.1, 0.09],
              [1.096, 0.09, -0.074, 0.05],
            ],
        0.62,
        40,
      ),
      ...(gaya === "analog" ? [] : [bevel([0, 1.03, -0.122], [0.2, 0.012, 0.012], ALUMINIUM, 0.003)]),
      // Kunci di bawah meter.
      tube([-0.07, 1.066, -0.098], [-0.07, 1.08, -0.112], 0.014, ALUMINIUM, 18),
      tube([-0.07, 1.079, -0.111], [-0.07, 1.082, -0.114], 0.01, GELAP, 14),
      bevel([-0.07, 1.094, -0.127], [0.006, 0.022, 0.02], GELAP, 0.002),
      bevel([-0.068, 1.064, -0.137], [0.016, 0.026, 0.004], KUNING, 0.001),
    );
  if (gaya !== "bulat") {
    const [y, z] = besar ? [sport ? 1.086 : 1.098, sport ? -0.145 : -0.058] : [1.128, -0.075];
    // Perumah skrin segi empat dengan teduhan di atasnya.
    const papan = besar
      ? [
          bevel([0, 0, -0.0172], [0.162, 0.106, 0.026], GELAP, 0.008),
          bevel([0, 0.056, 0.006], [0.168, 0.008, 0.044], trim, 0.002),
        ]
      : [bekasKapcai()];
    for (const p of papan)
      g.push(
        p
          .rotateX(-0.85)
          .rotateY(Math.PI)
          .translate(0, y + 0.0135, z - 0.0105),
      );
  }
  const satu = merge(g);
  // Bucu yang kedua-dua segi tiganya saling membatal tiada arah; ia akan menjadi titik hitam pada GPU telefon.
  const { normal } = satu.attributes;
  for (let i = 0; i < normal.count; i++)
    if (!(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) > 0.5)) normal.setXYZ(i, 0, 1, 0);
  return satu;
}
