/** Roda motor dan basikal: tayar berbunga, rim, jejari dan cakera brek yang benar-benar bulat ketika berpusing. */
import * as THREE from "three";
import type { DataKenderaan } from "./kenderaan";
import { gabung, kotak, tiub } from "./kenderaan-bahagian";

type Reka = {
  rim: "aloi" | "jejari" | "kelim";
  warna: string;
  /** Bilangan jejari aloi, dan sama ada setiap satu bercabang dua. */
  bilang?: number;
  cabang?: boolean;
  /** Tinggi dinding tayar berbanding lebar penuhnya. */
  nisbah: number;
  cakera?: "depan" | "dua";
  /** Jejari cakera hadapan berbanding rim; brek belakang ialah dram apabila ditetapkan. */
  cakeraKecil?: number;
  /** Jejari cakera depan dan belakang berbanding rim. */
  saizCakera?: [number, number];
  jalur?: string;
};
const REKA: Record<string, Reka> = {
  "e-skuter": {
    rim: "aloi",
    warna: "#17181a",
    bilang: 5,
    cabang: true,
    nisbah: 0.62,
    cakera: "depan",
    saizCakera: [0.72, 0.5],
  },
  "gen-2-matic": { rim: "aloi", warna: "#b4b8ba", bilang: 5, cabang: true, nisbah: 0.62, cakera: "depan" },
  "e-moto-pantas": { rim: "kelim", warna: "#d8d5cc", nisbah: 0.72, jalur: "#e8e4d8" },
  "e-moto-prestasi": { rim: "aloi", warna: "#17181a", bilang: 7, nisbah: 0.5, cakera: "dua", jalur: "#dfe6ea" },
  "kapcai-150": {
    rim: "aloi",
    warna: "#17181a",
    bilang: 5,
    cabang: true,
    nisbah: 0.6,
    cakera: "depan",
    saizCakera: [0.58, 0.46],
  },
  "motor-150": { rim: "aloi", warna: "#1d1f22", bilang: 5, cabang: true, nisbah: 0.52, cakera: "dua" },
  "sport-250": {
    rim: "aloi",
    warna: "#17181a",
    bilang: 5,
    cabang: true,
    nisbah: 0.48,
    cakera: "dua",
    jalur: "#b3121c",
    saizCakera: [0.68, 0.5],
  },
  "kapcai-110": {
    rim: "jejari",
    warna: "#c6cacc",
    bilang: 36,
    nisbah: 0.62,
  },
  basikal: { rim: "jejari", warna: "#c6cacc", bilang: 32, nisbah: 0.9 },
};

const getah = new THREE.MeshStandardMaterial({ color: "#17181a", roughness: 0.88 });
const krom = new THREE.MeshStandardMaterial({ color: "#c2c6c8", metalness: 1, roughness: 0.2 });
const besi = new THREE.MeshStandardMaterial({ color: "#8d9194", metalness: 1, roughness: 0.36 });

/** Bunga tayar sebagai peta timbul: alur tengah dan alur condong berselang-seli. */
function bunga() {
  const k = document.createElement("canvas");
  [k.width, k.height] = [128, 256];
  const c = k.getContext("2d");
  if (!c) return null;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, 128, 256);
  c.strokeStyle = "#000";
  c.lineCap = "round";
  c.lineWidth = 7;
  for (const [y0, y1, x] of [
    [112, 66, 0],
    [144, 190, 64],
  ])
    for (const geser of [-128, 0, 128]) {
      c.beginPath();
      c.moveTo(x + 14 + geser, y0);
      c.quadraticCurveTo(x + 34 + geser, (y0 + y1) / 2, x + 70 + geser, y1);
      c.stroke();
    }
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(0, 128);
  c.lineTo(128, 128);
  c.stroke();
  const t = new THREE.CanvasTexture(k);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(26, 1);
  t.anisotropy = 8;
  return t;
}

/** Badan putaran pada gandar x; titik ialah [x, jejari]. */
const pusing = (titik: [number, number][], sisi = 72) =>
  new THREE.LatheGeometry(
    titik.map(([x, r]) => new THREE.Vector2(r, x)),
    sisi,
  ).rotateZ(-Math.PI / 2);

function aloi(reka: Reka, dalam: number, luar: number, lebar: number) {
  const g: THREE.BufferGeometry[] = [];
  const n = reka.bilang ?? 5;
  const titik = (sudut: number, r: number, x = 0) => new THREE.Vector3(x, Math.cos(sudut) * r, Math.sin(sudut) * r);
  // Jejari pipih yang menirus: dua hujung segi empat disambung terus.
  const batang = (a: THREE.Vector3, b: THREE.Vector3, w0: number, w1: number) => {
    const p = b.clone().sub(a);
    const h = kotak(lebar, p.length(), 1, 0.004);
    const q = h.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const t = q.getY(i) / p.length() + 0.5;
      q.setZ(i, q.getZ(i) * THREE.MathUtils.lerp(w0, w1, t));
      q.setX(i, q.getX(i) * THREE.MathUtils.lerp(1.15, 0.8, t));
    }
    h.computeVertexNormals();
    h.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize()));
    return h.translate(...a.clone().add(b).multiplyScalar(0.5).toArray());
  };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (!reka.cabang) g.push(batang(titik(a - 0.12, dalam), titik(a + 0.12, luar), 0.026, 0.017));
    else {
      const tengah = dalam + (luar - dalam) * 0.42;
      g.push(batang(titik(a, dalam), titik(a, tengah + 0.004), 0.03, 0.026));
      for (const s of [-1, 1]) g.push(batang(titik(a, tengah - 0.006), titik(a + (s * 0.72) / n, luar), 0.02, 0.014));
    }
  }
  return g;
}

/** Lubang 3 mm: lapan sisi sudah kelihatan bulat. Lengkung penuh menelan 8,000 segi tiga bagi satu cakera. */
const lubang = (x: number, y: number, r: number) =>
  new THREE.Path().setFromPoints(
    Array.from({ length: 8 }, (_, i) => {
      const a = (-i / 8) * Math.PI * 2;
      return new THREE.Vector2(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }),
  );

/** Cakera brek berlubang pada satah tegak. */
export function cakera(luar: number, x: number) {
  const s = new THREE.Shape().absarc(0, 0, luar, 0, Math.PI * 2);
  s.holes.push(new THREE.Path().absarc(0, 0, luar * 0.62, 0, Math.PI * 2, true));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = luar * (i % 2 ? 0.74 : 0.87);
    s.holes.push(lubang(Math.cos(a) * r, Math.sin(a) * r, luar * 0.035));
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false, curveSegments: 40 });
  const lengan = Array.from({ length: 5 }, (_, i) =>
    kotak(0.018, luar * 0.4, 0.004, 0.0015)
      .translate(0, luar * 0.47, 0.002)
      .rotateZ((i / 5) * Math.PI * 2),
  );
  return [g, ...lengan].map((h) => h.rotateY(Math.PI / 2).translate(x - 0.002, 0, 0));
}

const siap = new Map<string, [THREE.BufferGeometry, THREE.Material][]>();
let bungaTayar: THREE.Texture | null | undefined;

/** Bahagian roda dikongsi; setiap panggilan hanya membuat mesh baharu. */
export function buatRodaDua(nama: string, w: DataKenderaan["roda"][number], depan: boolean): THREE.Group {
  const kunci = `${nama}|${depan}`;
  let bahagian = siap.get(kunci);
  if (!bahagian) {
    const reka = REKA[nama];
    const R = w.r;
    const L = (w.l ?? 0.05) * 1.05;
    const H = L * 2 * reka.nisbah;
    const Rr = R - H;
    if (bungaTayar === undefined) {
      bungaTayar = bunga();
      getah.bumpMap = bungaTayar;
      getah.bumpScale = 3;
    }
    // Keratan tayar: dari bibir rim, dinding yang mengembung, ke mahkota bulat.
    const keratan: [number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * 2 - 1;
      const s = Math.abs(a);
      const x =
        Math.sin((Math.min(1, s / 0.62) * Math.PI) / 2) * L * (s > 0.62 ? 1 - 0.3 * ((s - 0.62) / 0.38) ** 2 : 1);
      const r =
        s < 0.62 ? R - H * 0.5 * (1 - Math.cos((s / 0.62) * (Math.PI / 2))) : R - H * (0.5 + 0.5 * ((s - 0.62) / 0.38));
      keratan.push([Math.sign(a) * x, r]);
    }
    const cat = new THREE.MeshStandardMaterial({
      color: reka.warna,
      side: THREE.DoubleSide,
      metalness: reka.rim === "aloi" ? 0.55 : 1,
      roughness: reka.rim === "aloi" ? 0.38 : 0.22,
    });
    const l = L * 0.74;
    const tong = pusing([
      [-l, Rr + 0.006],
      [-l, Rr - 0.004],
      [-l * 0.82, Rr - 0.012],
      [-l * 0.3, Rr - (nama === "basikal" ? 0.012 : 0.02)],
      [l * 0.3, Rr - (nama === "basikal" ? 0.012 : 0.02)],
      [l * 0.82, Rr - 0.012],
      [l, Rr - 0.004],
      [l, Rr + 0.006],
    ]);
    const rim: THREE.BufferGeometry[] = [tong];
    const logam: THREE.BufferGeometry[] = [];
    const hab = nama === "basikal" ? 0.018 : reka.rim === "jejari" ? 0.062 : 0.036;
    const gandar = (r: number, p: number) => new THREE.CylinderGeometry(r, r, p, 32).rotateZ(Math.PI / 2);
    if (reka.rim === "aloi") {
      rim.push(...aloi(reka, hab * 0.85, Rr - 0.012, L * 0.62), gandar(hab, L * 1.25));
      logam.push(gandar(0.014, L * 2.1));
      if (reka.cakeraKecil && !depan) logam.push(gandar(Rr * 0.3, L * 1.5));
      else if (reka.cakera) {
        const c = Rr * (reka.saizCakera?.[depan ? 0 : 1] ?? reka.cakeraKecil ?? (depan ? 0.8 : 0.66));
        logam.push(...cakera(c, L * 0.78));
        if (depan && reka.cakera === "dua") logam.push(...cakera(c, -L * 0.78));
      }
    } else if (reka.rim === "kelim") {
      for (const s of [-1, 1])
        rim.push(
          pusing(
            (
              [
                [0.2, Rr - 0.006],
                [0.42, Rr * 0.8],
                [0.3, Rr * 0.62],
                [0.5, Rr * 0.5],
                [0.52, Rr * 0.2],
                [0.52, 0.001],
              ] as [number, number][]
            ).map(([x, r]) => [s * x * L, r]),
          ),
        );
      for (const s of [-1, 1])
        logam.push(new THREE.SphereGeometry(Rr * 0.44, 32, 16).scale(0.42, 1, 1).translate(s * L * 0.42, 0, 0));
    } else {
      const n = reka.bilang ?? 32;
      const x = nama === "basikal" ? 0.03 : L * 0.55;
      const V = THREE.Vector3;
      for (let i = 0; i < n; i++) {
        const s = i % 2 ? 1 : -1;
        const a = (i / n) * Math.PI * 2;
        const b = a + (i % 4 < 2 ? 0.85 : -0.85);
        logam.push(
          tiub(
            new V(s * x, Math.sin(b) * hab * 0.92, Math.cos(b) * hab * 0.92),
            new V(s * 0.004, Math.sin(a) * (Rr - 0.01), Math.cos(a) * (Rr - 0.01)),
            nama === "basikal" ? 0.0013 : 0.0019,
            5,
          ),
        );
      }
      logam.push(gandar(hab, x * 1.9), gandar(hab * 0.42, x * 2.7));
    }
    bahagian = [
      [pusing(keratan, 96), getah],
      [gabung(rim), cat],
      [gabung(logam), reka.rim === "aloi" ? besi : krom],
    ];
    if (reka.jalur) {
      const warna = new THREE.MeshStandardMaterial({ color: reka.jalur, roughness: 0.6, side: THREE.DoubleSide });
      // Dinding putih tayar klasik, atau garis nipis pada bibir rim motor sport.
      const [r0, r1, t] =
        reka.rim === "kelim" ? [Rr + 0.004, R - H * 0.42, L * 0.9] : [Rr - 0.004, Rr + 0.002, l + 0.0008];
      const cincin = [-1, 1].map((s) =>
        reka.rim === "kelim"
          ? pusing([
              [s * (L * 0.76), r0],
              [s * (L * 0.93), r0 + (r1 - r0) * 0.3],
              [s * (L * 1.02), r0 + (r1 - r0) * 0.65],
              [s * (L * 1.03), r1],
            ])
          : new THREE.RingGeometry(r0, r1, 72).rotateY(Math.PI / 2).translate(s * t, 0, 0),
      );
      bahagian.push([gabung(cincin), warna]);
    }
    siap.set(kunci, bahagian);
  }
  const akar = new THREE.Group();
  for (const [g, b] of bahagian) akar.add(new THREE.Mesh(g, b));
  return akar;
}
