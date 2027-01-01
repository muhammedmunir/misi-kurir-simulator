/**
 * Pantulan jalan di belakang pada cermin sisi, dalam pandangan penunggang sahaja. Kaca diambil daripada segi tiga cermin
 * model itu sendiri, jadi bentuk dan arahnya tepat; bingkai model kekal kelihatan di sekelilingnya.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { aturPandanganBelakang, letakKameraBelakang, pandanganBelakang } from "../pandangan-belakang";
import { penunggang } from "../player/kamera-penunggang";
import { playerMutable } from "../player/state";
import { bevel, colored, trim, tube } from "../vehicle-parts";
import { paip, telur, v3 } from "./bentuk";

const LEBAR = 512;
const TINGGI = 196;
const JAUH = 120;
/** Bahagian gambar belakang dalam setiap cermin sisi; cermin tengah kereta memaparkan semuanya. */
const HIRIS = 0.6;
/** Kaca lebih kecil daripada muka cermin, supaya bingkainya kelihatan. */
const MUAT = 0.88;

/** Kotak yang mengandungi cermin kiri pada model: [x, x, y, y, z, z]. Cermin kanan ialah pantulannya. */
const PADA_MODEL: Record<string, [number, number, number, number, number, number]> = {
  "e-moto-pantas": [0.32, 0.5, 1.25, 1.4, 0.2, 0.4],
  hatchback: [0.8, 0.9, 0.9, 1.1, 0.4, 0.65],
  sedan: [0.82, 0.92, 0.93, 1.1, 0.5, 0.7],
  van: [0.86, 0.95, 1.05, 1.35, 1.25, 1.45],
  lori: [0.98, 1.14, 1.2, 1.9, 2.2, 3],
};
/** Motor yang dilukis dengan kod: kaca bujur pada hendal, [x, y, z, separuh lebar, separuh tinggi]. */
const BUJUR: Record<string, [number, number, number, number, number]> = {
  "kapcai-110": [0.27, 1.178, 0.219, 0.06, 0.034],
  "e-skuter": [0.3, 1.306, 0.268, 0.047, 0.047],
  "kapcai-150": [0.285, 1.172, 0.225, 0.058, 0.028],
  "sport-250": [0.31, 1.098, 0.468, 0.067, 0.034],
  "e-moto-prestasi": [0.29, 1.165, 0.346, 0.055, 0.028],
};
/** Cermin basikal: pusat kaca, pengapit pada hendal, separuh lebar, separuh tinggi, dan palingan ke arah penunggang. */
const BASIKAL = { titik: [0.31, 1.2, 0.36], pangkal: [0.221, 1.0685, 0.258], lebar: 0.045, tinggi: 0.034, paling: 0.3 };
/** Keratan sarung dari bibir kaca ke belakang: [pecahan jejari, dalam]. Kaca duduk di dalam bibir, pada kedalaman 0.002. */
const KERATAN_SARUNG = [
  [0.9, 0.003],
  [0.92, -0.0004],
  [0.955, -0.0016],
  [0.99, -0.0004],
  [1.01, 0.003],
  [1.005, 0.008],
  [0.95, 0.0145],
  [0.82, 0.02],
  [0.6, 0.0242],
  [0.32, 0.0264],
  [0, 0.027],
];
/**
 * Cermin tengah di atas papan pemuka: [y, z], di sebelah dalam cermin depan. Pada bumbung ia berada di luar gambar,
 * kerana pemandu duduk hampir di bawahnya.
 */
export const TENGAH: Record<string, [number, number]> = {
  hatchback: [1.16, 0.56],
  sedan: [1.16, 0.7],
  van: [1.46, 1.25],
};

/**
 * Kereta dengan kabin yang dilukis dengan kod: cermin sisinya juga dilukis semula, kerana cermin model terlalu kasar dari
 * jarak sehasta. [pusat x, pusat y, z muka, lebar, tinggi, dalam]; sarungnya menutup cermin model.
 */
const SARUNG: Record<string, [number, number, number, number, number, number]> = {
  hatchback: [0.812, 1.004, 0.462, 0.172, 0.158, 0.14],
  sedan: [0.835, 1.012, 0.526, 0.172, 0.152, 0.15],
  van: [0.87, 1.196, 1.315, 0.19, 0.29, 0.115],
  suv: [0.877, 1.212, 0.53, 0.19, 0.185, 0.155],
  lori: [1.046, 1.605, 2.86, 0.19, 0.3, 0.07],
};
/** Cermin dipalingkan ke arah pemandu (rad). */
const KE_PEMANDU = 0.17;
/** Bentuk kaca: segi empat bulat yang lebih rendah di hujung luar. `x` positif ialah hujung luar. */
function bentukCermin(w: number, h: number) {
  const s = new THREE.Shape();
  s.moveTo(-w * 0.5, -h * 0.2);
  s.bezierCurveTo(-w * 0.5, -h * 0.46, -w * 0.4, -h * 0.5, -w * 0.2, -h * 0.5);
  s.bezierCurveTo(w * 0.24, -h * 0.5, w * 0.5, -h * 0.46, w * 0.5, -h * 0.08);
  s.bezierCurveTo(w * 0.5, h * 0.36, w * 0.36, h * 0.44, w * 0.1, h * 0.48);
  s.bezierCurveTo(-w * 0.3, h * 0.53, -w * 0.5, h * 0.5, -w * 0.5, h * 0.2);
  return s;
}
/** Sarung yang menirus ke hadapan dan kaca yang duduk sedikit di dalam bibirnya. */
export function cerminKemas(nama: string, sisi: number, butir = 9) {
  const [x, y, z, w, h, d] = SARUNG[nama];
  const garis = bentukCermin(w, h).getPoints(butir);
  const keratan = [
    [0.93, 0.006],
    [0.97, 0],
    [1, 0.008],
    [1, d * 0.4],
    [0.94, d * 0.66],
    [0.8, d * 0.86],
    [0.52, d * 0.99],
    [0, d * 1.04],
  ];
  const n = garis.length;
  const titik: number[] = [];
  for (const [skala, dalam] of keratan) for (const p of garis) titik.push(sisi * p.x * skala, p.y * skala, dalam);
  const indeks: number[] = [];
  for (let k = 0; k < keratan.length - 1; k++)
    for (let i = 0; i < n; i++) {
      const [a, b] = [k * n + i, k * n + ((i + 1) % n)];
      if (sisi > 0) indeks.push(a, b, a + n, b, b + n, a + n);
      else indeks.push(a, a + n, b, b, a + n, b + n);
    }
  const sarung = new THREE.BufferGeometry();
  sarung.setAttribute("position", new THREE.Float32BufferAttribute(titik, 3));
  sarung.setIndex(indeks);
  sarung.computeVertexNormals();
  const kaca = new THREE.ShapeGeometry(bentukCermin(w * 0.93, h * 0.93), butir);
  const muka = kaca.toNonIndexed().rotateY(Math.PI);
  kaca.dispose();
  if (sisi > 0) muka.scale(-1, 1, 1);
  if (sisi > 0) {
    const p = muka.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      const [a, b] = [new THREE.Vector3().fromBufferAttribute(p, i), new THREE.Vector3().fromBufferAttribute(p, i + 1)];
      p.setXYZ(i, b.x, b.y, b.z);
      p.setXYZ(i + 1, a.x, a.y, a.z);
    }
  }
  return {
    kaca: petakanSisi(
      muka
        .translate(0, 0, 0.005)
        .rotateY(sisi * KE_PEMANDU)
        .translate(sisi * x, y, z),
      sisi,
    ),
    sarung: sarung.rotateY(sisi * KE_PEMANDU).translate(sisi * x, y, z),
  };
}

/** Koordinat gambar mengikut kedudukan mendatar dalam ruang kenderaan; kiri jalan sentiasa di kiri (+x). */
function petakan(g: THREE.BufferGeometry, dari: number, lebar: number) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox as THREE.Box3;
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++)
    uv.set(
      [dari + (lebar * (p.getX(i) - min.x)) / (max.x - min.x), 0.08 + (0.84 * (p.getY(i) - min.y)) / (max.y - min.y)],
      i * 2,
    );
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}
const petakanSisi = (g: THREE.BufferGeometry, sisi: number) => petakan(g, sisi > 0 ? 1 - HIRIS : 0, HIRIS);

/** Segi tiga cermin model yang menghadap ke belakang, dikecilkan dan diangkat sedikit daripada mukanya. */
export function kacaModel(badan: THREE.BufferGeometry, nama: string, sisi: number): THREE.BufferGeometry | null {
  const had = PADA_MODEL[nama];
  if (!had || !badan.index) return null;
  const { position } = badan.attributes;
  const t = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [normal, tepi, pusat] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const arah = new THREE.Vector3();
  const titik: THREE.Vector3[] = [];
  for (let i = 0; i < badan.index.count; i += 3) {
    t.forEach((v, k) => v.fromBufferAttribute(position, (badan.index as THREE.BufferAttribute).getX(i + k)));
    pusat.copy(t[0]).add(t[1]).add(t[2]).divideScalar(3);
    const x = pusat.x * sisi;
    if (x < had[0] || x > had[1] || pusat.y < had[2] || pusat.y > had[3] || pusat.z < had[4] || pusat.z > had[5])
      continue;
    normal.subVectors(t[1], t[0]).cross(tepi.subVectors(t[2], t[0]));
    if (normal.z > -0.75 * normal.length()) continue;
    arah.add(normal);
    titik.push(...t.map((v) => v.clone()));
  }
  if (!titik.length) return null;
  arah.normalize();
  const tengah = new THREE.Box3().setFromPoints(titik).getCenter(new THREE.Vector3());
  // Muka cermin model sedikit cembung, jadi hanya tepinya ditarik masuk dan kedalamannya dikekalkan.
  for (const v of titik) {
    const dalam = v.dot(arah);
    v.sub(tengah).multiplyScalar(MUAT).add(tengah);
    v.addScaledVector(arah, dalam - v.dot(arah) + 0.0025);
  }
  return petakanSisi(new THREE.BufferGeometry().setFromPoints(titik), sisi);
}

/** Sarung licin, sendi bebola, tangkai melengkung dan pengapit bagi sebelah cermin basikal. */
function cerminBasikal(sisi: number) {
  const { titik, pangkal, lebar, tinggi, paling } = BASIKAL;
  const [x, y, z] = titik;
  const letak = (g: THREE.BufferGeometry) => g.rotateY(sisi * paling).translate(sisi * x, y, z);
  const profil = new THREE.SplineCurve(KERATAN_SARUNG.map(([r, d]) => new THREE.Vector2(r, d))).getPoints(30);
  const sarung = new THREE.LatheGeometry(profil, 44).rotateX(Math.PI / 2).scale(lebar, tinggi, 1);
  const kaca = (dalam: number) =>
    new THREE.CircleGeometry(0.925, 40).scale(lebar, tinggi, 1).rotateY(Math.PI).translate(0, 0, dalam);
  const sendi = v3(sisi * (x - 0.004), y - tinggi * 0.62, z + 0.024);
  const tangkai = paip(
    [
      v3(sisi * pangkal[0], pangkal[1], pangkal[2]),
      v3(sisi * (pangkal[0] + 0.004), pangkal[1] + 0.03, pangkal[2] + 0.02),
      v3(sisi * (x - 0.032), y - 0.055, z - 0.002),
      sendi,
    ],
    0.0042,
    26,
    12,
  );
  return {
    kaca: petakanSisi(letak(kaca(0.002)).toNonIndexed(), sisi),
    badan: [
      colored(letak(sarung), "#202326"),
      // Dari luar, kaca tidak dilukis dengan pantulan; warna langit yang redup menggantikannya.
      colored(letak(kaca(0.0025)), "#8fa3ad"),
      colored(tangkai, "#17191b"),
      colored(telur(0.0085, 0.0085, 0.0085, sendi.x, sendi.y, sendi.z), "#17191b"),
      colored(
        new THREE.CylinderGeometry(0.0172, 0.0172, 0.014, 28)
          .rotateZ(Math.PI / 2)
          .translate(sisi * pangkal[0], pangkal[1], pangkal[2]),
        "#17191b",
      ),
    ],
  };
}

function kacaBujur(x: number, y: number, z: number, a: number, b: number, sisi: number) {
  const g = new THREE.CircleGeometry(1, 40).scale(a, b, 1).rotateY(Math.PI);
  return petakanSisi(g.toNonIndexed().translate(sisi * x, y, z), sisi);
}

/** Cangkerang cermin tengah dan tangkainya ke cermin depan. */
const buatTengah = () => [
  bevel([0, 0, 0], [0.23, 0.07, 0.024], trim, 0.006),
  tube([0, 0, 0.008], [0, 0.038, 0.06], 0.008, trim, 10),
  tube([0, 0.034, 0.052], [0, 0.042, 0.07], 0.021, trim, 18),
];

export class CerminBaharu {
  readonly kaca: THREE.Mesh;
  /** Bahagian yang tiada pada model: cermin basikal dan cermin tengah kereta. */
  readonly badan: THREE.Mesh | null = null;
  private readonly sarung: THREE.Mesh | null = null;
  /** Cermin motor sport melekat pada badan, jadi ia tidak berpusing bersama hendal. */
  readonly padaBadan: boolean = false;
  private readonly sasaran = new THREE.WebGLRenderTarget(LEBAR, TINGGI, { type: THREE.HalfFloatType });
  private readonly bahan = new THREE.MeshBasicMaterial({ map: this.sasaran.texture, color: "#e3eaed", fog: false });
  private readonly kamera = new THREE.PerspectiveCamera(34, LEBAR / TINGGI, 0.2, JAUH);
  private bingkai = 0;

  constructor(
    nama: string,
    bahagian: Record<string, THREE.BufferGeometry>,
    private readonly belakang: number,
    private readonly aras: number,
  ) {
    const kaca: THREE.BufferGeometry[] = [];
    const cangkerang: THREE.BufferGeometry[] = [];
    const sarung: THREE.BufferGeometry[] = [];
    for (const sisi of [1, -1]) {
      const bujur = BUJUR[nama];
      if (bujur) {
        kaca.push(kacaBujur(...bujur, sisi));
        this.padaBadan = nama === "sport-250";
      }
      if (nama === "basikal") {
        const c = cerminBasikal(sisi);
        kaca.push(c.kaca);
        cangkerang.push(...c.badan);
      }
      if (SARUNG[nama]) {
        const c = cerminKemas(nama, sisi);
        kaca.push(c.kaca);
        sarung.push(c.sarung);
        this.padaBadan = true;
        continue;
      }
      for (const n of ["stereng", "badan"]) {
        const g = bahagian[n] && kacaModel(bahagian[n], nama, sisi);
        if (g) {
          kaca.push(g);
          this.padaBadan = n === "badan";
          break;
        }
      }
    }
    const tengah = TENGAH[nama];
    if (tengah) {
      const [y, z] = tengah;
      // Dipalingkan ke arah pemandu di sebelah kanan kabin.
      const letak = (g: THREE.BufferGeometry) => g.rotateX(0.12).rotateY(-0.32).translate(0, y, z);
      kaca.push(
        petakan(
          letak(new THREE.PlaneGeometry(0.212, 0.054).rotateY(Math.PI).translate(0, 0, -0.0126)).toNonIndexed(),
          0,
          1,
        ),
      );
      cangkerang.push(...buatTengah().map(letak));
    }
    for (const g of kaca)
      for (const n of Object.keys(g.attributes)) if (n !== "position" && n !== "uv") g.deleteAttribute(n);
    this.kaca = new THREE.Mesh(mergeGeometries(kaca), this.bahan);
    this.kaca.name = "cermin-sisi";
    this.kaca.userData.noShadow = true;
    this.kaca.visible = false;
    for (const g of kaca) g.dispose();
    if (sarung.length) {
      // Anak kepada kaca: hanya wujud dalam pandangan pemandu, jadi rupa kereta dari luar tidak berubah.
      this.sarung = new THREE.Mesh(
        mergeGeometries(sarung),
        new THREE.MeshStandardMaterial({ color: "#1b1d1f", roughness: 0.38, side: THREE.DoubleSide }),
      );
      this.sarung.userData.noShadow = true;
      this.kaca.add(this.sarung);
      for (const g of sarung) g.dispose();
    }
    if (cangkerang.length) {
      this.badan = new THREE.Mesh(
        mergeGeometries(cangkerang),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
      );
      this.badan.userData.noShadow = true;
      for (const g of cangkerang) g.dispose();
    }
  }

  /** Dipanggil selepas matriks dunia dikira dan sebelum gambar utama dilukis. */
  lukis(gl: THREE.WebGLRenderer, scene: THREE.Scene) {
    this.kaca.visible = penunggang.aktif;
    if (!penunggang.aktif) {
      this.bingkai = 0;
      pandanganBelakang.aktif = false;
      return;
    }
    letakKameraBelakang(this.kamera, playerMutable.motor, this.belakang, this.aras);
    aturPandanganBelakang(this.kamera);
    if (this.bingkai++ % pandanganBelakang.setiap !== 1) return;
    const [asal, bayang] = [gl.getRenderTarget(), gl.shadowMap.autoUpdate];
    gl.shadowMap.autoUpdate = false;
    this.kaca.visible = false;
    gl.setRenderTarget(this.sasaran);
    gl.clear();
    gl.render(scene, this.kamera);
    gl.setRenderTarget(asal);
    gl.shadowMap.autoUpdate = bayang;
    this.kaca.visible = true;
  }

  buang() {
    pandanganBelakang.aktif = false;
    this.sasaran.dispose();
    this.bahan.dispose();
    this.kaca.geometry.dispose();
    for (const m of [this.badan, this.sarung]) {
      m?.geometry.dispose();
      (m?.material as THREE.Material | undefined)?.dispose();
    }
  }
}

/** Cermin kenderaan yang sedang dipandu; dilukis oleh `DuniaRealistik` bersama laluan lukisan yang lain. */
export const cerminSisi: { semasa: CerminBaharu | null } = { semasa: null };
