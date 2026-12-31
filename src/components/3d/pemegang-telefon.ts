/**
 * Pemegang telefon pada hendal: pengapit yang memeluk batang hendal atau tangkai cermin, lengan bersendi bebola, dan
 * empat cakar getah pada bucu telefon. Koordinat kenderaan dengan hendal lurus; +x ialah kiri penunggang.
 */
import {
  type BufferGeometry,
  ExtrudeGeometry,
  Matrix4,
  Quaternion,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type Point, bevel, colored, merge, tube, tyre } from "./vehicle-parts";

export interface Pasang {
  /** Titik pada batang yang diapit, arah batang di situ dan jejarinya. */
  batang: Point;
  arah: Point;
  jejari: number;
  /** Pusat telefon. */
  telefon: Point;
}

/** Skuter dan kapcai berbalut plastik, jadi pengapitnya pada tangkai cermin; yang lain terus pada batang hendal. */
const RINGAN: Record<string, Pasang> = {
  basikal: {
    batang: [0.075, 1.007, 0.375],
    arah: [0.173, -0.03, 0.034],
    jejari: 0.013,
    telefon: [0.085, 1.1, 0.46],
  },
  skuter: { batang: [0.214, 1.103, 0.387], arah: [0.128, 0.136, 0.074], jejari: 0.006, telefon: [0.128, 1.165, 0.45] },
  motor: { batang: [0.112, 1.016, 0.332], arah: [0.28, 0.04, -0.22], jejari: 0.021, telefon: [0.13, 1.105, 0.43] },
  sport: { batang: [0.168, 1.024, 0.29], arah: [0.28, 0.04, -0.22], jejari: 0.021, telefon: [0.158, 1.115, 0.385] },
};
const REALISTIK: Record<string, Pasang> = {
  basikal: { batang: [0.13, 1.058, 0.291], arah: [0.125, 0.018, -0.048], jejari: 0.0125, telefon: [0.135, 1.15, 0.33] },
  "kapcai-110": { batang: [0.232, 1.08, 0.238], arah: [0.03, 0.07, 0.01], jejari: 0.0055, telefon: [0.15, 1.17, 0.26] },
  "e-moto-prestasi": {
    batang: [0.135, 1.022, 0.35],
    arah: [0.13, 0.022, -0.02],
    jejari: 0.0128,
    telefon: [0.14, 1.12, 0.39],
  },
  "gen-2-matic": { batang: [0.2, 1.12, 0.31], arah: [0.05, 0.1, 0], jejari: 0.008, telefon: [0.15, 1.21, 0.34] },
  "e-moto-pantas": { batang: [0.22, 1.11, 0.3], arah: [0.05, 0.1, 0], jejari: 0.008, telefon: [0.15, 1.2, 0.33] },
  "motor-150": {
    batang: [0.236, 1.075, 0.246],
    arah: [0.03, 0.07, 0.01],
    jejari: 0.006,
    telefon: [0.155, 1.165, 0.265],
  },
  "sport-250": { batang: [0.2, 1, 0.4], arah: [0.05, 0.1, 0], jejari: 0.008, telefon: [0.172, 1.105, 0.42] },
};
const BESAR = ["motor-150", "e-moto-prestasi"];

export const pasangBagi = (id: string, realistik: boolean): Pasang =>
  realistik
    ? (REALISTIK[id] ?? REALISTIK["motor-150"])
    : RINGAN[id === "basikal" ? "basikal" : id === "sport-250" ? "sport" : BESAR.includes(id) ? "motor" : "skuter"];

export const TELEFON = { w: 0.077, h: 0.16, d: 0.0085 };
/** Skrin menghadap penunggang dan mendongak. */
const CONDONG = 1;
const ALUMINIUM = "#6b7479";
const HITAM = "#1b1e21";

function segiBulat(w: number, h: number, r: number) {
  const [a, b] = [w / 2, h / 2];
  const s = new Shape();
  s.moveTo(r - a, -b);
  s.lineTo(a - r, -b);
  s.quadraticCurveTo(a, -b, a, r - b);
  s.lineTo(a, b - r);
  s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(r - a, b);
  s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, r - b);
  s.quadraticCurveTo(-a, -b, r - a, -b);
  return s;
}

/** Bucu dikongsi supaya geometri ini berindeks seperti bahagian lain dan boleh digabungkan. */
const keping = (w: number, h: number, d: number, r: number, z: number, hex: string) =>
  colored(
    mergeVertices(new ExtrudeGeometry(segiBulat(w, h, r), { depth: d, bevelEnabled: false, curveSegments: 5 })),
    hex,
  ).translate(0, 0, z);
const bebola = (p: Vector3, r: number, hex: string) =>
  colored(new SphereGeometry(r, 10, 8).translate(p.x, p.y, p.z), hex);

/** `badan` bermula dengan pemegang; `pemegang` ialah bilangan indeksnya, supaya telefon boleh ditanggalkan. */
export function buatPemegang({ batang, arah, jejari, telefon }: Pasang) {
  const letak = new Matrix4()
    .makeRotationFromQuaternion(
      new Quaternion()
        .setFromAxisAngle(new Vector3(0, 1, 0), Math.PI)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -CONDONG)),
    )
    .setPosition(...telefon);
  const { w, h, d } = TELEFON;
  const buaian: BufferGeometry[] = [
    keping(0.046, 0.058, 0.01, 0.01, -d / 2 - 0.012, HITAM),
    keping(0.03, 0.03, 0.008, 0.008, -d / 2 - 0.02, ALUMINIUM),
  ];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const [x, y] = [sx * (w / 2 + 0.004), sy * 0.047];
      buaian.push(
        tube([sx * 0.014, sy * 0.018, -d / 2 - 0.008], [x, y, -d / 2 - 0.006], 0.0042, ALUMINIUM, 6),
        // Cakar getah melepasi tepi telefon dan sedikit di atas mukanya.
        bevel([x, y, 0], [0.007, 0.02, d + 0.014], tyre, 0.002),
      );
    }
  for (const g of buaian) g.applyMatrix4(letak);

  const arahBatang = new Vector3(...arah).normalize();
  const pusat = new Vector3(...batang);
  const sendiAtas = new Vector3(0, 0, -d / 2 - 0.03).applyMatrix4(letak);
  // Pengapit menghala ke telefon dari sisi batang yang terdekat.
  const keluar = sendiAtas.clone().sub(pusat);
  keluar.addScaledVector(arahBatang, -keluar.dot(arahBatang)).normalize();
  const sendiBawah = pusat.clone().addScaledVector(keluar, jejari + 0.022);
  const hujung = (p: Vector3, t: number, v = arahBatang) => p.clone().addScaledVector(v, t).toArray() as Point;
  const silang = arahBatang.clone().cross(keluar);
  const tengah = sendiBawah.clone().lerp(sendiAtas, 0.5);
  const pemegang = merge([
    ...buaian,
    tube(hujung(pusat, -0.012), hujung(pusat, 0.012), jejari + 0.0065, HITAM, 14),
    tube(hujung(pusat, -0.0135), hujung(pusat, 0.0135), jejari + 0.003, tyre, 14),
    // Bolt pengapit pada sisi bertentangan.
    tube(
      hujung(pusat.clone().addScaledVector(keluar, -jejari - 0.007), -0.012, silang),
      hujung(pusat.clone().addScaledVector(keluar, -jejari - 0.007), 0.012, silang),
      0.0035,
      ALUMINIUM,
      6,
    ),
    tube(hujung(pusat, jejari, keluar), sendiBawah.toArray() as Point, 0.007, ALUMINIUM),
    bebola(sendiBawah, 0.0105, ALUMINIUM),
    tube(sendiBawah.toArray() as Point, sendiAtas.toArray() as Point, 0.0075, HITAM),
    // Tombol pengetat lengan.
    tube(hujung(tengah, 0.005, silang), hujung(tengah, 0.02, silang), 0.009, tyre, 6),
    bebola(sendiAtas, 0.0105, ALUMINIUM),
  ]);
  const badanTelefon = keping(w, h, d, 0.011, -d / 2, "#23272a").applyMatrix4(letak);
  const bilangan = pemegang.index?.count ?? pemegang.attributes.position.count;
  const badan = merge([pemegang, badanTelefon]);

  const [sw, sh] = [w - 0.005, h - 0.005];
  const skrin = new ShapeGeometry(segiBulat(sw, sh, 0.009), 5);
  const { position, uv } = skrin.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / sw + 0.5, position.getY(i) / sh + 0.5);
  skrin.translate(0, 0, d / 2 + 0.0006).applyMatrix4(letak);
  // Lengan dalam ruang telefon, untuk memastikan ia sentiasa berada di belakang telefon.
  const songsang = letak.clone().invert();
  const lengan = [0, 0.25, 0.5, 0.75, 1].map((t) => sendiBawah.clone().lerp(sendiAtas, t).applyMatrix4(songsang));
  return { badan, pemegang: bilangan, skrin, lengan };
}
