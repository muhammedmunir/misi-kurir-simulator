import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Lapisan bahan; nombor yang sama dibaca oleh shader dalam `bahan-bangunan.ts`. */
export const LAPIS = {
  plaster: 0,
  kemas: 1,
  genting: 2,
  zink: 3,
  konkrit: 4,
  kayu: 5,
  kaca: 6,
  besi: 7,
  cat: 8,
  jubin: 9,
  lampu: 10,
} as const;
export type Lapis = keyof typeof LAPIS;

/** Warna tetap, atau warna yang dipilih bagi setiap bangunan: dinding, aksen atau bumbung. */
export type Warna = string | "dinding" | "aksen";

type Pilihan = { putarX?: number; putarY?: number; putarZ?: number };
export type Bukaan = { x: number; y: number; w: number; h: number };

const warna = new THREE.Color();

/** Mengumpul geometri bangunan; hadapan ialah +z, tapak berpusat pada asalan, meter. */
export class Pembina {
  private readonly bahagian: THREE.BufferGeometry[] = [];
  private readonly timbunan: THREE.Matrix4[] = [new THREE.Matrix4()];

  /** Permukaan di dalam ruang berbumbung: diberi cahaya lampu siling sendiri. */
  private dalaman = false;

  constructor(readonly dekat: boolean) {}

  /** Lukis `isi` sebagai ruang dalam yang berlampu. */
  berlampu(isi: () => void) {
    this.dalaman = true;
    isi();
    this.dalaman = false;
  }

  /** Lukis `isi` dalam ruang yang dialih dan diputar, contohnya dinding sisi. */
  dalam(x: number, y: number, z: number, putarY: number, isi: () => void) {
    const m = new THREE.Matrix4().makeRotationY(putarY).setPosition(x, y, z);
    this.timbunan.push(new THREE.Matrix4().multiplyMatrices(this.timbunan[this.timbunan.length - 1], m));
    isi();
    this.timbunan.pop();
  }

  tambah(lapis: Lapis, asal: THREE.BufferGeometry, cat: Warna) {
    const g = asal.index ? asal.toNonIndexed() : asal;
    if (g !== asal) asal.dispose();
    g.applyMatrix4(this.timbunan[this.timbunan.length - 1]);
    const n = g.attributes.position.count;
    const topeng = cat === "dinding" ? 1 : cat === "aksen" ? 2 : 0;
    warna.set(topeng ? "#ffffff" : cat).convertLinearToSRGB();
    const c = new Uint8Array(n * 4);
    const isi = [warna.r * 255, warna.g * 255, warna.b * 255, LAPIS[lapis] + topeng * 16 + (this.dalaman ? 64 : 0)];
    for (let i = 0; i < n; i++) c.set(isi, i * 4);
    const asli = g.attributes.normal;
    const normal = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) normal.set([asli.getX(i) * 127, asli.getY(i) * 127, asli.getZ(i) * 127, 0], i * 4);
    const hasil = new THREE.BufferGeometry();
    hasil.setAttribute("position", g.attributes.position);
    hasil.setAttribute("normal", new THREE.BufferAttribute(normal, 4, true));
    hasil.setAttribute("cat", new THREE.BufferAttribute(c, 4));
    this.bahagian.push(hasil);
    return this;
  }

  /** Kotak berpusat pada (x, z) dengan tapak pada y. */
  kotak(
    lapis: Lapis,
    [w, h, d]: readonly [number, number, number],
    [x, y, z]: readonly [number, number, number],
    cat: Warna,
    { putarX = 0, putarY = 0, putarZ = 0 }: Pilihan = {},
  ) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (putarX) g.rotateX(putarX);
    if (putarZ) g.rotateZ(putarZ);
    if (putarY) g.rotateY(putarY);
    return this.tambah(lapis, g.translate(x, y + h / 2, z), cat);
  }

  tiang(lapis: Lapis, r: number, h: number, [x, y, z]: readonly [number, number, number], cat: Warna, sisi = 10) {
    return this.tambah(lapis, new THREE.CylinderGeometry(r, r, h, sisi).translate(x, y + h / 2, z), cat);
  }

  /** Bentuk 2D pada satah x-y, ditebalkan ke arah −z daripada z. */
  bentuk(lapis: Lapis, titik: readonly (readonly [number, number])[], z: number, tebal: number, cat: Warna) {
    const s = new THREE.Shape(titik.map(([x, y]) => new THREE.Vector2(x, y)));
    return this.tambah(
      lapis,
      new THREE.ExtrudeGeometry(s, { depth: tebal, bevelEnabled: false }).translate(0, 0, z - tebal),
      cat,
    );
  }

  /** Dinding menghadap +z dengan bukaan sebenar. Muka luar pada z. */
  dinding(
    [x0, x1]: readonly [number, number],
    [y0, y1]: readonly [number, number],
    z: number,
    tebal: number,
    bukaan: readonly Bukaan[],
    cat: Warna = "dinding",
    lapis: Lapis = "plaster",
  ) {
    const aras = [...new Set([y0, y1, ...bukaan.flatMap((b) => [b.y, b.y + b.h])])]
      .filter((y) => y >= y0 && y <= y1)
      .sort((a, b) => a - b);
    for (let i = 0; i + 1 < aras.length; i++) {
      const [bawah, atas] = [aras[i], aras[i + 1]];
      if (atas - bawah < 1e-4) continue;
      const lubang = bukaan.filter((b) => b.y < atas - 1e-4 && b.y + b.h > bawah + 1e-4).sort((a, b) => a.x - b.x);
      let kiri = x0;
      for (const b of [...lubang, { x: x1 + 1, y: 0, w: 2, h: 0 }]) {
        const kanan = Math.min(x1, b.x - b.w / 2);
        if (kanan - kiri > 1e-3)
          this.kotak(lapis, [kanan - kiri, atas - bawah, tebal], [(kiri + kanan) / 2, bawah, z - tebal / 2], cat);
        kiri = Math.max(kiri, b.x + b.w / 2);
      }
    }
    return this;
  }

  /** Alih bahagian terakhir yang ditambah. */
  pindahAkhir(m: THREE.Matrix4) {
    const g = this.bahagian[this.bahagian.length - 1];
    const induk = this.timbunan[this.timbunan.length - 1];
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(induk, m).multiply(induk.clone().invert()));
  }

  siap() {
    const g = mergeGeometries(this.bahagian);
    for (const b of this.bahagian) b.dispose();
    this.bahagian.length = 0;
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
