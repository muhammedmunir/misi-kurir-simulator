/**
 * Papan pemuka mengikut kelas kenderaan sebenar: kereta kecil dengan panel tengah trapezium, sedan dengan skrin yang
 * menonjol, van dengan unit dua din di antara bolong angin, dan lori kabin tegak dengan petak barang dan deretan suis.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Berwarna = [g: THREE.BufferGeometry, warna: string];

type Titik = [a: number, b: number];
interface Letak {
  x: number;
  y: number;
  z: number;
  condong: number;
  serong: number;
}

/** Jarak dari hab stereng ke panel tengah dan meter, dan saiz skrin serta mukanya. */
const REKA: Record<
  string,
  {
    tatal: { dx: number; dy: number; dz: number; condong: number; serong: number; separuh: number };
    skrin: { x: number; y: number; z: number; lebar: number; tinggi: number };
  }
> = {
  hatchback: {
    tatal: { dx: 0.375, dy: 0.004, dz: 0.142, condong: 0.24, serong: 0.16, separuh: 0.155 },
    skrin: { x: 0, y: 0, z: -0.002, lebar: 0.186, tinggi: 0.093 },
  },
  sedan: {
    tatal: { dx: 0.365, dy: 0.016, dz: 0.145, condong: 0.2, serong: 0.14, separuh: 0.15 },
    skrin: { x: 0, y: 0.052, z: 0.012, lebar: 0.2, tinggi: 0.1 },
  },
  van: {
    tatal: { dx: 0.415, dy: 0.006, dz: 0.128, condong: 0.2, serong: 0.12, separuh: 0.2 },
    skrin: { x: 0, y: 0.011, z: 0, lebar: 0.144, tinggi: 0.072 },
  },
  lori: {
    tatal: { dx: 0.42, dy: 0, dz: 0.142, condong: 0.16, serong: 0.2, separuh: 0.21 },
    skrin: { x: 0.0, y: 0.021, z: 0, lebar: 0.136, tinggi: 0.068 },
  },
};
const METER = { dy: 0.078, dz: 0.122, condong: 0.32, lebar: 0.272, tinggi: 0.124 };

const matriks = ({ x, y, z, condong, serong }: Letak) =>
  new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-condong, Math.PI + serong, 0, "YXZ")).setPosition(x, y, z);

/** Tempat skrin radio dan muka meter dalam ruang kenderaan. */
export function letakPapan(nama: string, k: { x: number; wheelY: number; wheelZ: number }) {
  const { tatal: t, skrin: s } = REKA[nama];
  const pusat: Letak = { ...t, x: k.x + t.dx, y: k.wheelY + t.dy, z: k.wheelZ + t.dz };
  const p = new THREE.Vector3(s.x, s.y, s.z).applyMatrix4(matriks(pusat));
  return {
    tatal: { ...pusat, separuh: t.separuh },
    skrin: { x: p.x, y: p.y, z: p.z, condong: t.condong, serong: t.serong, lebar: s.lebar, tinggi: s.tinggi },
    dail: {
      x: k.x,
      y: k.wheelY + METER.dy,
      z: k.wheelZ + METER.dz,
      condong: METER.condong,
      lebar: METER.lebar,
      tinggi: METER.tinggi,
    },
  };
}

function poligon(titik: Titik[], jejari: number) {
  const s = new THREE.Shape();
  const n = titik.length;
  const ke = ([a, b]: Titik, [c, d]: Titik): Titik => {
    const p = Math.hypot(c - a, d - b);
    const t = Math.min(jejari, p * 0.45) / p;
    return [a + (c - a) * t, b + (d - b) * t];
  };
  titik.forEach((p, i) => {
    const masuk = ke(p, titik[(i + n - 1) % n]);
    const keluar = ke(p, titik[(i + 1) % n]);
    if (i) s.lineTo(...masuk);
    else s.moveTo(...masuk);
    s.quadraticCurveTo(...p, ...keluar);
  });
  s.closePath();
  return s;
}
const segi = (x: number, y: number, w: number, h: number): Titik[] => [
  [x - w / 2, y - h / 2],
  [x + w / 2, y - h / 2],
  [x + w / 2, y + h / 2],
  [x - w / 2, y + h / 2],
];
/** Kepingan pejal; muka hadapannya di `z`. */
function keping(s: THREE.Shape, tebal: number, z: number, serong = 0.003) {
  const g = new THREE.ExtrudeGeometry(s, {
    depth: tebal,
    bevelSize: serong,
    bevelThickness: serong,
    bevelOffset: -serong,
    bevelSegments: 2,
    curveSegments: 6,
  }).translate(0, 0, z - tebal - serong);
  return toCreasedNormals(g, 0.7);
}
/** Bingkai mengikut garis luar yang sama; `t` ialah lebar jalurnya. */
function bingkai(titik: Titik[], jejari: number, t: number, tebal: number, z: number) {
  const s = poligon(titik, jejari);
  const cx = titik.reduce((a, p) => a + p[0], 0) / titik.length;
  const cy = titik.reduce((a, p) => a + p[1], 0) / titik.length;
  const separuhW = Math.max(...titik.map((p) => Math.abs(p[0] - cx)));
  const separuhH = Math.max(...titik.map((p) => Math.abs(p[1] - cy)));
  const [kx, ky] = [1 - t / separuhW, 1 - t / separuhH];
  s.holes.push(
    poligon(
      titik.map(([x, y]): Titik => [cx + (x - cx) * kx, cy + (y - cy) * ky]),
      jejari * 0.8,
    ),
  );
  return keping(s, tebal, z, 0.0014);
}
const kotak = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.002) =>
  // Butang sekecil ini hanya beberapa piksel dari tempat duduk, jadi bucunya tidak perlu dibundarkan.
  (Math.min(w, h) < 0.014
    ? new THREE.BoxGeometry(w, h, d)
    : new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1))
  ).translate(x, y, z);

const HITAM = "#0d0e10";
const BUTANG = "#2d3033";
const GARIS = "#c9cdcf";

interface Bahagian {
  kusam: Berwarna[];
  perak: Berwarna[];
}

/** Bolong angin dengan ruang gelap, bilah dan tab pengarah. `tegak` bagi bilah menegak lori. */
function bolong(o: Bahagian, x: number, y: number, w: number, h: number, bilah: string, perak: boolean, tegak = false) {
  const titik = segi(x, y, w, h);
  o[perak ? "perak" : "kusam"].push([bingkai(titik, 0.009, 0.0045, 0.012, 0.007), perak ? "#a7adb0" : bilah]);
  o.kusam.push([kotak(w - 0.006, h - 0.006, 0.004, x, y, -0.001), "#050607"]);
  const n = tegak ? 6 : Math.max(3, Math.round(h / 0.0125));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n - 0.5;
    const g = tegak ? new THREE.BoxGeometry(0.0028, h - 0.01, 0.011) : new THREE.BoxGeometry(w - 0.01, 0.0028, 0.011);
    if (tegak) g.rotateY(0.45);
    else g.rotateX(0.45);
    o.kusam.push([g.translate(x + (tegak ? t * (w - 0.01) : 0), y + (tegak ? 0 : t * (h - 0.01)), 0.0015), bilah]);
  }
  o.kusam.push([kotak(0.011, 0.011, 0.008, x, y, 0.007), BUTANG]);
}
/** Tombol putar: gelang, badan beralur dan garis penunjuk. */
function tombol(o: Bahagian, x: number, y: number, r: number, sudut: number, gelang = "#a7adb0") {
  const silinder = (a: number, b: number, t: number, z: number) =>
    new THREE.CylinderGeometry(a, b, t, 20).rotateX(Math.PI / 2).translate(x, y, z);
  o.perak.push([silinder(r, r, 0.006, 0.004), gelang]);
  o.kusam.push([silinder(r * 0.8, r * 0.86, 0.018, 0.011), "#1b1d1f"]);
  o.kusam.push([
    new THREE.BoxGeometry(0.0022, r * 0.6, 0.001)
      .translate(0, r * 0.42, 0)
      .rotateZ(sudut)
      .translate(x, y, 0.0206),
    "#f2f4f4",
  ]);
}
function deretan(o: Bahagian, n: number, x: number, y: number, jarak: number, w: number, h: number, z = 0.004) {
  for (let i = 0; i < n; i++) {
    const a = x + (i - (n - 1) / 2) * jarak;
    o.kusam.push([kotak(w, h, 0.007, a, y, z), BUTANG]);
    o.kusam.push([new THREE.BoxGeometry(w * 0.4, 0.0016, 0.001).translate(a, y, z + 0.0038), GARIS]);
  }
}

const TATAL: Record<string, (o: Bahagian, plastik: string) => void> = {
  hatchback(o, plastik) {
    const luar: Titik[] = [
      [-0.155, 0.116],
      [0.155, 0.116],
      [0.148, 0],
      [0.112, -0.16],
      [-0.112, -0.16],
      [-0.148, 0],
    ];
    o.kusam.push([keping(poligon(luar, 0.02), 0.1, -0.004), plastik]);
    o.kusam.push([
      keping(
        poligon(
          luar.map(([x, y]): Titik => [x * 0.95, y * 0.95]),
          0.018,
        ),
        0.006,
        0,
      ),
      HITAM,
    ]);
    o.perak.push([bingkai(luar, 0.02, 0.0062, 0.012, 0.005), "#b4babd"]);
    for (const s of [-1, 1]) bolong(o, s * 0.069, 0.083, 0.122, 0.04, "#25282b", false);
    deretan(o, 6, 0, -0.06, 0.03, 0.024, 0.008);
    o.kusam.push([kotak(0.076, 0.026, 0.004, 0, -0.104, 0.001), "#16332c"]);
    o.kusam.push([new THREE.BoxGeometry(0.03, 0.009, 0.001).translate(-0.012, -0.104, 0.0036), "#8fd6bd"]);
    for (const s of [-1, 1]) tombol(o, s * 0.066, -0.104, 0.018, s * -0.7);
    deretan(o, 4, 0, -0.138, 0.03, 0.024, 0.009);
  },
  sedan(o, plastik) {
    const luar: Titik[] = [
      [-0.15, 0.062],
      [0.15, 0.062],
      [0.146, -0.06],
      [0.116, -0.175],
      [-0.116, -0.175],
      [-0.146, -0.06],
    ];
    o.kusam.push([keping(poligon(luar, 0.018), 0.1, 0), plastik]);
    // Skrin berdiri di hadapan panel, dengan badannya sendiri.
    o.kusam.push([kotak(0.222, 0.122, 0.024, 0, 0.052, 0.008, 0.01), HITAM]);
    o.perak.push([bingkai(segi(0, 0.052, 0.224, 0.124), 0.01, 0.0022, 0.01, 0.0195), "#8f9598"]);
    for (const s of [-1, 1]) bolong(o, s * 0.08, -0.042, 0.108, 0.044, "#2a2d2f", true);
    o.kusam.push([kotak(0.03, 0.02, 0.008, 0, -0.042, 0.005), "#a3201a"]);
    o.kusam.push([kotak(0.226, 0.066, 0.006, 0, -0.114, 0.002, 0.006), "#17191b"]);
    for (const s of [-1, 0, 1]) tombol(o, s * 0.074, -0.112, 0.0225, s * 0.8 + 0.3);
    deretan(o, 4, 0, -0.158, 0.034, 0.027, 0.01);
  },
  van(o, plastik) {
    o.kusam.push([keping(poligon(segi(0, -0.045, 0.4, 0.23), 0.016), 0.1, 0), plastik]);
    for (const s of [-1, 1]) bolong(o, s * 0.146, 0.004, 0.074, 0.1, "#2b2e30", true);
    // Unit dua din: muka hitam, skrin, tombol dan deretan butang di bawahnya.
    o.kusam.push([kotak(0.184, 0.106, 0.01, 0, 0.004, 0.002, 0.004), HITAM]);
    o.perak.push([bingkai(segi(0, 0.004, 0.19, 0.112), 0.005, 0.0024, 0.008, 0.006), "#9aa0a3"]);
    deretan(o, 5, 0, -0.037, 0.029, 0.023, 0.01, 0.007);
    o.kusam.push([kotak(0.034, 0.013, 0.01, 0.05, -0.067, 0.004), "#b3231c"]);
    o.kusam.push([kotak(0.25, 0.066, 0.006, 0, -0.115, 0.002, 0.006), "#2b2e30"]);
    tombol(o, 0.085, -0.114, 0.023, 0.6);
    tombol(o, 0.028, -0.114, 0.023, -0.5);
    tombol(o, -0.029, -0.114, 0.023, 0.1, "#2f6fd0");
    o.kusam.push([kotak(0.05, 0.034, 0.004, -0.088, -0.114, 0.006), "#060708"]);
  },
  lori(o, plastik) {
    o.kusam.push([keping(poligon(segi(0, -0.03, 0.42, 0.25), 0.018), 0.1, 0), plastik]);
    // Petak barang terbuka di sebelah kiri, bolong berbilah tegak di sebelah pemandu.
    o.kusam.push([bingkai(segi(-0.143, 0.01, 0.106, 0.118), 0.008, 0.005, 0.014, 0.007), "#4c4f51"]);
    o.kusam.push([kotak(0.098, 0.11, 0.003, -0.143, 0.01, 0.001), "#060708"]);
    o.kusam.push([kotak(0.098, 0.005, 0.02, -0.143, 0.006, 0.004), "#4c4f51"]);
    bolong(o, 0.146, 0.01, 0.072, 0.122, "#3a3d3f", false, true);
    o.kusam.push([kotak(0.176, 0.122, 0.008, 0.004, 0.01, 0.001, 0.004), "#2b2d2f"]);
    o.kusam.push([kotak(0.166, 0.09, 0.008, 0.002, 0.019, 0.003, 0.003), HITAM]);
    deretan(o, 6, 0.002, -0.037, 0.026, 0.02, 0.011, 0.007);
    // Suis kerusi goyang.
    for (let i = 0; i < 6; i++) {
      const x = 0.11 - i * 0.036;
      o.kusam.push([kotak(0.029, 0.04, 0.006, x, -0.094, 0.002), "#1a1c1e"]);
      o.kusam.push([
        kotak(0.023, 0.034, 0.01, 0, 0, 0)
          .rotateX(i % 2 ? 0.14 : -0.14)
          .translate(x, -0.094, 0.006),
        i ? BUTANG : "#a3201a",
      ]);
      o.kusam.push([new THREE.BoxGeometry(0.009, 0.0022, 0.001).translate(x, -0.085, 0.0125), GARIS]);
    }
    tombol(o, -0.146, -0.094, 0.022, 0.5, "#6a6e70");
  },
};

/** Perumah meter: gerbang yang menganjur ke arah pemandu di bahagian atas dan menyurut di bawah. */
function perumahMeter(o: Bahagian, plastik: string) {
  const luar = poligon(
    [
      [-0.166, -0.085],
      [0.166, -0.085],
      [0.17, 0.02],
      [0.142, 0.083],
      [-0.142, 0.083],
      [-0.17, 0.02],
    ],
    0.05,
  );
  luar.holes.push(
    poligon(
      [
        [-0.137, -0.062],
        [0.137, -0.062],
        [0.14, 0.02],
        [0.12, 0.063],
        [-0.12, 0.063],
        [-0.14, 0.02],
      ],
      0.036,
    ),
  );
  const g = new THREE.ExtrudeGeometry(luar, {
    depth: 0.1,
    bevelSize: 0.005,
    bevelThickness: 0.005,
    bevelSegments: 3,
    curveSegments: 10,
  }).translate(0, 0, -0.035);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    if (z > 0) p.setZ(i, z * (0.14 + 0.86 * THREE.MathUtils.smoothstep(p.getY(i), -0.07, 0.085)));
  }
  g.computeVertexNormals();
  o.kusam.push([toCreasedNormals(g, 0.7), plastik]);
  o.kusam.push([kotak(0.29, 0.14, 0.004, 0, 0, -0.006), "#0a0b0c"]);
}

/** Panel tengah dan perumah meter dalam ruang kenderaan. */
export function binaPapan(
  nama: string,
  k: { x: number; wheelY: number; wheelZ: number },
  warna: { atas: string; muka: string },
): Bahagian {
  const letak = letakPapan(nama, k);
  const tengah: Bahagian = { kusam: [], perak: [] };
  TATAL[nama](tengah, warna.muka);
  const meter: Bahagian = { kusam: [], perak: [] };
  perumahMeter(meter, warna.atas);
  const pindah = (s: Berwarna[], m: THREE.Matrix4) => s.map(([g, w]): Berwarna => [g.applyMatrix4(m), w]);
  const mt = matriks(letak.tatal);
  const mm = matriks({ ...letak.dail, serong: 0 });
  return {
    kusam: [...pindah(tengah.kusam, mt), ...pindah(meter.kusam, mm)],
    perak: [...pindah(tengah.perak, mt), ...pindah(meter.perak, mm)],
  };
}
