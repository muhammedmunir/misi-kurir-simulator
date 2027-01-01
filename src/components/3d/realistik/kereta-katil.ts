/** Casis dan katil lori yang dilukis dengan kod. Dipanggil oleh `kereta-lukis.ts` selepas kabinnya siap. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { type Kepingan, type P2, Tindan, bulatan, poligon } from "./kereta-bentuk";

interface Roda {
  z: number;
  y: number;
  r: number;
  x: number;
}

/** Lantai muatan; sama dengan `lantai` dalam `kenderaan-data.json`. */
export const LANTAI_KATIL = 1.0944;
const HUJUNG = { depan: 1.37, belakang: -3.31 };
/** Separuh lebar di dalam dinding, dan tepi luar tiangnya. */
const DALAM = 0.99;
export const LUAR_KATIL = 1.07;
const ATAS = 1.75;
/** Tiang sisi membahagikan dinding kepada tiga daun yang boleh direbahkan. */
const TIANG = [1.335, -0.215, -1.765, -3.275];
/** Plat belakang dan lampu tergantung di bawah lantai. */
export const BELAKANG_LORI = { plat: { y: 0.85, z: -3.331 }, lampu: { x: 0.74, y: 0.74, z: -3.335 } };

const BAMPAR = new Tindan({
  pusat: 2.95,
  bawah: 0.43,
  depan: [
    [0.43, 3.185],
    [0.5, 3.245],
    [0.68, 3.26],
    [0.78, 3.235],
  ],
  belakang: [
    [0.43, 2.72],
    [0.78, 2.7],
  ],
  lebar: [
    [0.43, 0.985],
    [0.52, 1.012],
    [0.78, 1.012],
  ],
  kuasa: [5, 14],
  atas: [[3, 0.775]],
  bulat: 0.035,
  bonjol: [[3, 0]],
});
export const mukaBampar = (x: number, y: number) => BAMPAR.muka(x, y, 1);

/** Bampar berasingan yang membalut penjuru, dengan gril bawah dan lampu kabus. Panggil sebelum `pantul`. */
export function bamparLori(k: Kepingan, halus: boolean) {
  k.tindan(BAMPAR, halus ? 40 : 18, halus ? [2, 4] : [1, 2], 2, "plastik");
  const hadapan = (_x: number, y: number, z: number, ny: number) => z > 2.9 && y < 0.8 && ny < 0.86;
  const empat = (x0: number, x1: number, y0: number, y1: number): P2[] => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  k.lapis(poligon("muka", empat(0.34, 0.62, 0.5, 0.58), 0.02, hadapan), {
    isi: "celah",
    jalur: [0.008, "kilat"],
    lekuk: 0.02,
    dari: ["plastik"],
  });
  k.lapis(poligon("muka", empat(0.68, 0.86, 0.52, 0.66), 0.03, hadapan), {
    isi: "kilat",
    jalur: [0.008, "celah"],
    lekuk: 0.012,
    dari: ["plastik"],
  });
  k.lapis(bulatan("muka", 0.77, 0.59, 0.048, hadapan), { isi: "putih", jalur: [0.01, "krom"], dari: ["kilat"] });
}

/** Separuh kiri casis dan katil; separuh kanan ialah pantulannya. */
export function katilLori(k: Kepingan, roda: readonly Roda[], halus: boolean) {
  const kotak = (x: P2, y: P2, z: P2, m: string, r = 0.006) => {
    const [w, h, d] = [x, y, z].map(([a, b]) => b - a);
    // Muka di garis tengah kekal rata supaya ia bercantum dengan pantulannya.
    const g =
      halus && x[0] > 0
        ? new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1))
        : new THREE.BoxGeometry(w, h, d);
    k.tambah(g.translate((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2), m);
  };
  const { depan, belakang } = HUJUNG;
  const L = LANTAI_KATIL;

  // Lantai papan di atas rangka keluli.
  if (halus)
    for (let i = 0; i < 7; i++) {
      const w = DALAM / 7;
      kotak([i * w + 0.002, (i + 1) * w - 0.002], [L - 0.03, L], [belakang + 0.04, depan - 0.04], "kayu", 0.003);
    }
  kotak([0, DALAM], [L - 0.045, L - 0.012], [belakang + 0.03, depan - 0.03], halus ? "besi" : "kayu");
  kotak([DALAM - 0.03, LUAR_KATIL - 0.015], [L - 0.115, L + 0.005], [belakang, depan], "katil", 0.01);
  for (const z of [belakang, depan - 0.05]) kotak([0, DALAM - 0.03], [L - 0.115, L + 0.005], [z, z + 0.05], "katil");
  for (let z = 1; z > -3.1; z -= halus ? 0.52 : 1.04)
    kotak([0, 0.95], [L - 0.14, L - 0.045], [z - 0.03, z + 0.03], "besi");

  // Tiga daun sisi dengan rusuk tertekan, engsel di bawah dan selak pada tiang.
  const rusuk = (buat: (y: P2, keluar: number, m: string) => void) => {
    buat([ATAS - 0.05, ATAS], 0.034, "katil");
    for (const y of [1.27, 1.43, 1.59]) buat([y - 0.03, y + 0.03], 0.014, "katil");
  };
  for (let i = 0; i < 3; i++) {
    const z: P2 = [TIANG[i + 1] + 0.036, TIANG[i] - 0.036];
    kotak([DALAM, DALAM + 0.028], [L + 0.012, ATAS - 0.01], z, "katilGelap");
    rusuk((y, keluar, m) => kotak([DALAM + 0.002, DALAM + 0.028 + keluar], y, z, m, 0.012));
    if (!halus) continue;
    for (const s of [0.16, 0.5, 0.84]) {
      const zh = z[0] + (z[1] - z[0]) * s;
      kotak([DALAM + 0.026, DALAM + 0.064], [L - 0.03, L + 0.05], [zh - 0.035, zh + 0.035], "besi", 0.01);
    }
  }
  for (const z of TIANG) {
    kotak([DALAM - 0.02, LUAR_KATIL - 0.008], [L, ATAS + 0.012], [z - 0.034, z + 0.034], "katil", 0.01);
    if (halus)
      for (const s of [-1, 1])
        kotak(
          [LUAR_KATIL - 0.03, LUAR_KATIL],
          [1.6, 1.68],
          [z + s * 0.05 - 0.016, z + s * 0.05 + 0.016],
          "krom",
          0.006,
        );
  }
  // Pintu belakang.
  kotak([0, DALAM - 0.02], [L + 0.012, ATAS - 0.01], [belakang + 0.014, belakang + 0.04], "katilGelap");
  rusuk((y, keluar, m) => kotak([0, DALAM - 0.022], y, [belakang + 0.014 - keluar * 0.6, belakang + 0.04], m));
  // Dinding hadapan dan rangka pelindung kabin.
  kotak([0, DALAM], [L, ATAS], [depan - 0.045, depan - 0.015], "katilGelap");
  for (const x of [0.32, 0.93]) kotak([x - 0.025, x + 0.025], [L, 2.2], [depan - 0.05, depan], "katil", 0.01);
  for (const y of halus ? [1.77, 1.98, 2.19] : [1.77, 2.19])
    kotak([0, 0.955], [y - 0.022, y + 0.022], [depan - 0.047, depan - 0.003], "katil");

  // Casis, gandar dan spring.
  kotak([0.36, 0.43], [0.68, 0.9], [-3.2, 3.0], "besi", 0.01);
  for (const w of roda) {
    k.tambah(
      new THREE.CylinderGeometry(0.06, 0.06, w.x - 0.1, halus ? 12 : 6)
        .rotateZ(Math.PI / 2)
        .translate((w.x - 0.1) / 2, w.y, w.z),
      "besi",
    );
    if (halus)
      for (let i = 0; i < 4; i++)
        kotak(
          [0.5, 0.57],
          [w.y + 0.07 + i * 0.016, w.y + 0.084 + i * 0.016],
          [w.z - 0.3 - i * 0.07, w.z + 0.3 + i * 0.07],
          "besi",
        );
  }
  // Sepatbor belakang dan getah percikan.
  const b = roda[1];
  const jejari = b.r + 0.085;
  const n = halus ? 18 : 8;
  const lengkung = (r: number, balik: boolean) => {
    const baris = Array.from({ length: n + 1 }, (_, i) => {
      const a = ((8 + (164 * i) / n) * Math.PI) / 180;
      return [0.6, 1.03].map((x): [number, number, number] => [x, b.y + r * Math.sin(a), b.z + r * Math.cos(a)]);
    });
    k.jaring(balik ? baris.reverse() : baris, "plastik");
  };
  lengkung(jejari, false);
  lengkung(jejari - 0.012, true);
  kotak([0.62, 1.01], [0.2, b.y + 0.08], [b.z - jejari - 0.008, b.z - jejari + 0.004], "getah");

  // Palang pelindung sisi di antara roda.
  for (const y of [0.56, 0.8]) kotak([0.975, 1.0], [y - 0.035, y + 0.035], [-0.93, 0.18], "rim", 0.008);
  for (const z of [-0.8, 0.05]) kotak([0.945, 0.975], [0.53, L - 0.1], [z - 0.02, z + 0.02], "besi");

  // Palang belakang, lampu dan pita pemantul.
  kotak([0, 0.96], [0.56, 0.64], [-3.24, -3.19], "besi");
  kotak([0.4, 0.46], [0.6, 0.9], [-3.19, -3.14], "besi");
  const { x, y, z } = BELAKANG_LORI.lampu;
  kotak([x - 0.19, x + 0.19], [y - 0.065, y + 0.065], [z + 0.012, z + 0.06], "plastik", 0.012);
  kotak([x - 0.04, x + 0.04], [y + 0.05, L - 0.1], [z + 0.03, z + 0.06], "besi");
  for (const [dx, m] of [
    [-0.132, "putih"],
    [-0.044, "merah"],
    [0.044, "merah"],
    [0.132, "jingga"],
  ] as const)
    kotak([x + dx - 0.04, x + dx + 0.04], [y - 0.048, y + 0.048], [z, z + 0.02], m, 0.01);
  if (!halus) return;
  for (let i = 0; i < 5; i++) {
    const zp = 1 - i * 0.98;
    kotak([LUAR_KATIL - 0.016, LUAR_KATIL - 0.012], [L - 0.08, L - 0.035], [zp - 0.1, zp + 0.1], "jingga", 0.001);
  }
  for (const xp of [0.3, 0.75])
    kotak([xp - 0.1, xp + 0.1], [L - 0.08, L - 0.035], [belakang - 0.003, belakang + 0.001], "jingga", 0.001);
}

/** Bahagian yang berada di satu sebelah atau di garis tengah. Panggil selepas `pantul`. */
export function casisTunggal(k: Kepingan, roda: readonly Roda[], halus: boolean) {
  const kotak = (x: P2, y: P2, z: P2, m: string, r = 0.02) => {
    const [w, h, d] = [x, y, z].map(([a, b]) => b - a);
    const g = halus
      ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1))
      : new THREE.BoxGeometry(w, h, d);
    k.tambah(g.translate((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2), m);
  };
  // Tangki di kiri; kedudukan penutupnya sepadan dengan `tangki` lori dalam `player/aksi-stesen.ts`.
  kotak([0.46, 0.84], [0.5, 0.88], [0.24, 1.14], "rimGelap", 0.07);
  for (const z of [0.42, 0.96]) kotak([0.455, 0.848], [0.492, 0.888], [z - 0.02, z + 0.02], "rim", 0.07);
  k.tambah(
    new THREE.CylinderGeometry(0.045, 0.045, 0.03, halus ? 18 : 8).rotateZ(Math.PI / 2).translate(0.852, 0.72, 0.65),
    "kilat",
  );
  // Peti bateri dan tangki udara di kanan.
  kotak([-0.86, -0.46], [0.52, 0.88], [0.62, 1.14], "plastik", 0.015);
  k.tambah(
    new THREE.CylinderGeometry(0.12, 0.12, 0.42, halus ? 20 : 8).rotateX(Math.PI / 2).translate(-0.66, 0.72, 0.36),
    "besi",
  );
  const [d, b] = roda;
  k.tambah(
    new THREE.CylinderGeometry(0.045, 0.045, d.z - b.z - 0.5, halus ? 12 : 6)
      .rotateX(Math.PI / 2)
      .translate(0, 0.6, (d.z + b.z) / 2 - 0.25),
    "besi",
  );
  k.tambah(
    new THREE.SphereGeometry(0.17, halus ? 16 : 8, halus ? 10 : 6).scale(1, 1, 0.8).translate(0, b.y, b.z),
    "besi",
  );
  // Tayar ganti tergantung di bawah hujung casis.
  k.tambah(new THREE.CylinderGeometry(0.34, 0.34, 0.19, halus ? 28 : 12).translate(0, 0.72, -2.62), "tayar");
  const { y, z } = BELAKANG_LORI.plat;
  kotak([-0.27, 0.27], [y - 0.075, y + 0.14], [z + 0.008, z + 0.03], "besi", 0.006);
}
