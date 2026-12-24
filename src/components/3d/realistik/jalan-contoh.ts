/**
 * Jalan contoh di hadapan gudang (z = 0, x 0 hingga 40): daun terkumpul di tepi bebendul, sampah kecil, bunting dari
 * tiang lampu ke cucur atap gudang dan poster di tiang. Hiasan sahaja: tiada satu pun pejal, jadi trafik dan pelanggaran kekal sama.
 */
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import * as THREE from "three";
import { gabung, rawak, suntik } from "./bahan";
import { buatDaun } from "./cuaca-dekat";
import { TEPI_ASPAL, tinggiPermukaan } from "./peta-tanah";

const DAUN = 520;
const WARNA_BUNTING = ["#c8202f", "#f2efe6", "#1d3f8f", "#f2c230"];
const DEPAN_GUDANG = WAREHOUSE.center.z - WAREHOUSE.depth / 2 - 0.35;

type Titik = readonly [number, number, number];
/** Tali bunting: dari tiang lampu ke cucur atap gudang. */
export const TALI: readonly (readonly [Titik, Titik])[] = [
  [
    [30, 6.2, -5.4],
    [WAREHOUSE.center.x + 7.6, 4.6, DEPAN_GUDANG],
  ],
  [
    [5.4, 6.2, -10],
    [WAREHOUSE.center.x - 7.6, 4.6, DEPAN_GUDANG],
  ],
];
const LENDUT = 0.85;

/** Titik pada tali; paling rendah di tengah. */
export function padaTali([a, b]: readonly [Titik, Titik], t: number): Titik {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - LENDUT * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
}

const berwarna = (g: THREE.BufferGeometry, warna: string) => {
  const c = new THREE.Color(warna);
  const n = g.attributes.position.count;
  const f = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) f.set([c.r, c.g, c.b], i * 3);
  return g.setAttribute("color", new THREE.BufferAttribute(f, 3));
};

function buatBunting() {
  const bahagian: THREE.BufferGeometry[] = [];
  for (const tali of TALI) {
    const [a, b] = tali;
    const panjang = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const [ux, uz] = [(b[0] - a[0]) / panjang, (b[2] - a[2]) / panjang];
    const titik = Array.from({ length: 25 }, (_, i) => new THREE.Vector3(...padaTali(tali, i / 24)));
    const benang = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(titik), 48, 0.008, 4);
    (benang.attributes.uv.array as Float32Array).fill(0);
    bahagian.push(berwarna(benang, "#d8d4c6"));
    const bil = Math.floor(panjang / 0.42);
    for (let i = 1; i < bil; i++) {
      const [x, y, z] = padaTali(tali, i / bil);
      const g = new THREE.BufferGeometry();
      const s = 0.13;
      g.setAttribute(
        "position",
        new THREE.Float32BufferAttribute([x - ux * s, y, z - uz * s, x, y - 0.34, z, x + ux * s, y, z + uz * s], 3),
      );
      g.setAttribute("normal", new THREE.Float32BufferAttribute([uz, 0, -ux, uz, 0, -ux, uz, 0, -ux], 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0], 2));
      bahagian.push(berwarna(g, WARNA_BUNTING[i % WARNA_BUNTING.length]));
    }
  }
  // Hanya hujung bawah bendera (uv.y = 1) berkibar.
  const g = gabung(bahagian, ["position", "normal", "uv", "color"]);
  const bahan = suntik(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), {
    bucuAtas: "attribute vec2 kibar;",
    bucu: `float kb = sin(masa * 3.1 + position.x * 2.3 + position.z * 1.7) + 0.5 * sin(masa * 5.3 + position.z * 3.1);
        transformed += normal * kibar.y * kb * 0.055 * angin;`,
  });
  g.setAttribute("kibar", g.attributes.uv);
  g.deleteAttribute("uv");
  const mesh = new THREE.Mesh(g, bahan);
  mesh.name = "bunting";
  mesh.userData.noCastShadow = true;
  return mesh;
}

/** Daun kering terkumpul di tepi bebendul, sedikit di kaki lima. */
export function letakDaun(benih = 41): { x: number; y: number; z: number; pusing: number; saiz: number }[] {
  const r = rawak(benih);
  const longgok = Array.from({ length: 11 }, () => ({ x: 5 + r() * 30, sisi: r() < 0.5 ? -1 : 1 }));
  return Array.from({ length: DAUN }, () => {
    const l = longgok[Math.floor(r() * longgok.length)];
    const sebar = (r() + r() + r() - 1.5) * 2.4;
    const x = THREE.MathUtils.clamp(l.x + sebar, 4.6, 35.4);
    const luar = r() < 0.72 ? TEPI_ASPAL - 0.16 - r() ** 2 * 0.7 : TEPI_ASPAL + 0.2 + r() * 1.1;
    const z = l.sisi * luar;
    return { x, y: tinggiPermukaan(x, z) + 0.012, z, pusing: r() * Math.PI * 2, saiz: 1.25 + r() * 0.8 };
  });
}

function buatLonggokDaun() {
  const mesh = buatDaun(DAUN);
  mesh.name = "daun-longkang";
  const o = new THREE.Object3D();
  o.rotation.order = "YXZ";
  for (const [i, d] of letakDaun().entries()) {
    o.position.set(d.x, d.y, d.z);
    o.rotation.set(-1.5, d.pusing, 0.08);
    o.scale.setScalar(d.saiz);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  }
  mesh.frustumCulled = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/** Cawan kertas, tin minuman dan tisu di tepi jalan. */
function buatSampah() {
  const r = rawak(77);
  const bahagian: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const x = 6 + r() * 28;
    const z = (r() < 0.5 ? -1 : 1) * (TEPI_ASPAL - 0.2 - r() * 0.25);
    const jenis = i % 3;
    const g =
      jenis === 0
        ? new THREE.CylinderGeometry(0.04, 0.03, 0.1, 12)
        : jenis === 1
          ? new THREE.CylinderGeometry(0.032, 0.032, 0.115, 14)
          : new THREE.IcosahedronGeometry(0.045, 1).scale(1.3, 0.45, 1);
    if (jenis < 2) g.rotateZ(Math.PI / 2);
    g.rotateY(r() * Math.PI).translate(x, tinggiPermukaan(x, z) + (jenis === 2 ? 0.018 : 0.033), z);
    bahagian.push(
      berwarna(
        g,
        [
          ["#e8e3d6", "#c9603a"],
          ["#b3262c", "#2c7a4b"],
          ["#f1efe8", "#e6e2d8"],
        ][jenis][i % 2],
      ),
    );
  }
  const mesh = new THREE.Mesh(
    gabung(bahagian, ["position", "normal", "color"]),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
  );
  mesh.name = "sampah-jalan";
  mesh.userData.noCastShadow = true;
  return mesh;
}

const POSTER = [
  {
    tajuk: "GOTONG-ROYONG",
    isi: ["Ahad, 8 pagi", "Depan surau", "Sarapan disediakan"],
    latar: "#f2c230",
    tinta: "#1c2320",
  },
  { tajuk: "BILIK SEWA", isi: ["Berdekatan gudang", "Tanya di kedai runcit"], latar: "#cfcabb", tinta: "#8c1a22" },
  { tajuk: "PASAR MALAM", isi: ["Setiap Khamis", "6 petang hingga 10 malam"], latar: "#a3202a", tinta: "#f7f2e2" },
];

/** Poster yang dilekat pada tiang lampu, menghadap jalan. */
function buatPoster() {
  const kanvas = document.createElement("canvas");
  kanvas.width = 768;
  kanvas.height = 362;
  const c = kanvas.getContext("2d");
  if (c) {
    c.textAlign = "center";
    for (const [i, p] of POSTER.entries()) {
      c.fillStyle = p.latar;
      c.fillRect(i * 256, 0, 256, 362);
      c.fillStyle = p.tinta;
      c.font = "bold 34px sans-serif";
      c.fillText(p.tajuk, i * 256 + 128, 92, 232);
      c.fillRect(i * 256 + 28, 118, 200, 4);
      c.font = "24px sans-serif";
      for (const [j, t] of p.isi.entries()) c.fillText(t, i * 256 + 128, 176 + j * 42, 226);
    }
  }
  const map = new THREE.CanvasTexture(kanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const tiang = [
    { x: 30, z: -5.4 + 0.12, putar: 0, y: 1.55 },
    { x: 30 + 0.12, z: -5.4, putar: Math.PI / 2, y: 1.7 },
    { x: 5.4 - 0.12, z: -10, putar: -Math.PI / 2, y: 1.6 },
  ];
  const bahagian = tiang.map(({ x, y, z, putar }, i) => {
    const g = new THREE.PlaneGeometry(0.21, 0.297);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i) / 3);
    return g
      .rotateZ(i % 2 ? 0.03 : -0.025)
      .rotateY(putar)
      .translate(x, y, z);
  });
  const mesh = new THREE.Mesh(gabung(bahagian), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
  mesh.name = "poster-tiang";
  mesh.userData.noCastShadow = true;
  return mesh;
}

export function buatJalanContoh() {
  const kumpulan = new THREE.Group();
  kumpulan.name = "jalan-contoh";
  const daun = buatLonggokDaun();
  const isi = [daun, buatSampah(), buatBunting(), buatPoster()];
  kumpulan.add(...isi);
  return {
    kumpulan,
    buang() {
      for (const m of isi) {
        m.geometry.dispose();
        const bahan = m.material as THREE.MeshStandardMaterial;
        bahan.map?.dispose();
        bahan.dispose();
      }
      daun.dispose();
    },
  };
}
