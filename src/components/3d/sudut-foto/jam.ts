/** Menara jam pekan: badan plaster krim, bumbung bertingkat gaya Melayu, dan empat muka jam mengikut jam permainan. */
import * as THREE from "three";
import type { Acuan, AcuanRingan } from "./acuan";

export const PUSAT_JAM = 5.35;
/** Dari paksi menara ke muka jam (m). */
export const MUKA_JAM = 1.02;
const JEJARI = 0.7;
type Dua = readonly [number, number];
const [KRIM, MERAH, GELAP] = ["#e8dcc0", "#8a3a2a", "#3b3a38"];

/** Bumbung limas segi empat dengan muka rata; `w` ialah lebar cucuran. */
function limas(w: number, wAtas: number, h: number, y: number) {
  const g = new THREE.CylinderGeometry(wAtas / Math.SQRT2, w / Math.SQRT2, h, 4, 1).toNonIndexed();
  g.computeVertexNormals();
  return g.rotateY(Math.PI / 4).translate(0, y + h / 2, 0);
}

export function strukturJam(b: Acuan) {
  b.kotak("konkrit", [4.6, 0.1, 4.6], [0, 0, 0], "#b7ae9d");
  b.kotak("konkrit", [3.5, 0.18, 3.5], [0, 0.1, 0], "#a79e8d");
  b.kotak("konkrit", [2.9, 0.18, 2.9], [0, 0.28, 0], "#bdb4a3");
  b.kotak("jubin", [2.1, 1.1, 2.1], [0, 0.46, 0], MERAH);
  b.kotak("kemas", [2.24, 0.12, 2.24], [0, 1.56, 0], KRIM);
  b.kotak("plaster", [1.6, 2.5, 1.6], [0, 1.68, 0], KRIM);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) b.kotak("kemas", [0.26, 2.5, 0.26], [x * 0.74, 1.68, z * 0.74], "#d3c39e");
  // Tingkap kekisi sempit di setiap sisi.
  for (let i = 0; i < 4; i++) {
    const [s, k] = [Math.sin((i * Math.PI) / 2), Math.cos((i * Math.PI) / 2)];
    const letak = (lebar: number, tinggi: number, y: number, keluar: number, warna: string) =>
      b.kotak(
        "kemas",
        [i % 2 ? 0.06 : lebar, tinggi, i % 2 ? lebar : 0.06],
        [s * (0.8 + keluar), y, k * (0.8 + keluar)],
        warna,
      );
    letak(0.56, 1.72, 2.02, 0, GELAP);
    for (let n = 0; n < 7; n++) letak(0.48, 0.07, 2.12 + n * 0.23, 0.035, "#6f5236");
    letak(0.7, 0.1, 1.94, 0.03, KRIM);
    letak(0.7, 0.1, 3.74, 0.03, KRIM);
  }
  b.kotak("kemas", [1.96, 0.14, 1.96], [0, 4.18, 0], MERAH);
  b.kotak("plaster", [1.94, 1.98, 1.94], [0, 4.32, 0], KRIM);
  b.kotak("kemas", [2.2, 0.14, 2.2], [0, 6.3, 0], MERAH);
  b.tambah("genting", limas(3, 1.2, 0.8, 6.4), "#a5492f");
  b.kotak("plaster", [1.06, 0.4, 1.06], [0, 7.12, 0], KRIM);
  b.tambah("genting", limas(1.9, 0.06, 1.15, 7.46), "#a5492f");
  b.tiang("besi", 0.035, 0.8, [0, 8.5, 0], "#c79a3a", 8);
}

/** Empat pasang jarum. Bucunya ditulis semula apabila minit permainan berubah, jadi tiada bahan baharu diperlukan. */
export function jarumJam() {
  const jarum = [
    { p: 0.4, l: 0.085, z: 0.034 },
    { p: 0.57, l: 0.05, z: 0.042 },
  ];
  const g = new THREE.BufferGeometry();
  const [kedudukan, normal, warna] = [0, 1, 2].map(() => new Float32Array(4 * 2 * 6 * 3));
  const gelap = new THREE.Color("#1d1c1b");
  for (let i = 0; i < warna.length; i += 3) gelap.toArray(warna, i);
  g.setAttribute("position", new THREE.BufferAttribute(kedudukan, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  g.setAttribute("color", new THREE.BufferAttribute(warna, 3));
  g.setAttribute("nyala", new THREE.BufferAttribute(new Float32Array(4 * 2 * 6), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, PUSAT_JAM, 0), 1.6);
  let terakhir = -1;
  const putar = (minit: number) => {
    const m = Math.floor(minit);
    if (m === terakhir) return;
    terakhir = m;
    let k = 0;
    for (let muka = 0; muka < 4; muka++) {
      const [s, c] = [Math.sin((muka * Math.PI) / 2), Math.cos((muka * Math.PI) / 2)];
      jarum.forEach(({ p, l, z }, i) => {
        const a = (i ? (m % 60) / 60 : (m % 720) / 720) * Math.PI * 2;
        const bucu = ([u, v]: Dua) => {
          const [x, y, d] = [
            u * Math.cos(a) + v * Math.sin(a),
            v * Math.cos(a) - u * Math.sin(a),
            MUKA_JAM - 0.035 + z,
          ];
          kedudukan.set([x * c + d * s, PUSAT_JAM + y, d * c - x * s], k);
          normal.set([s, 0, c], k);
          k += 3;
        };
        const [A, B, C, D]: Dua[] = [
          [-l / 2, -0.12],
          [l / 2, -0.12],
          [l / 4, p],
          [-l / 4, p],
        ];
        for (const t of [A, B, C, A, C, D]) bucu(t);
      });
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  };
  putar(0);
  return { geometri: g, putar };
}

export function seniJam(b: AcuanRingan) {
  for (let i = 0; i < 4; i++) {
    const letak = (g: THREE.BufferGeometry, keluar: number) =>
      g.translate(0, PUSAT_JAM, MUKA_JAM - 0.035 + keluar).rotateY((i * Math.PI) / 2);
    b.cat(letak(new THREE.TorusGeometry(JEJARI + 0.03, 0.07, 8, 36), 0.02), GELAP);
    b.cat(letak(new THREE.CircleGeometry(JEJARI, 36), 0.01), "#f6efdc", { nyala: 0.75 });
    for (let n = 0; n < 12; n++) {
      const besar = n % 3 === 0;
      const g = new THREE.PlaneGeometry(besar ? 0.07 : 0.035, besar ? 0.17 : 0.1);
      b.cat(letak(g.translate(0, JEJARI - 0.13, 0).rotateZ((n * Math.PI) / 6), 0.022), GELAP);
    }
  }
  b.cat(new THREE.SphereGeometry(0.12, 12, 9).translate(0, 8.72, 0), "#d8aa45");
}
