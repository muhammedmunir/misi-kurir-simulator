import * as THREE from "three";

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
const titik = new THREE.Vector3();
const normalMatriks = new THREE.Matrix3();
const kubus = new THREE.BoxGeometry(1, 1, 1);

/** Bucu berindeks yang belum digabung. `kod` ialah warna dan lapisan yang dibungkus dalam empat bait. */
interface Bahagian {
  kedudukan: Float32Array;
  normal: Float32Array;
  indeks: ArrayLike<number>;
  kod: readonly [number, number, number, number];
  /** Pintu gulung sahaja: jarak setiap bucu turun apabila kedai ditutup, sebagai pecahan `BIDAI_PENUH`. */
  turun?: Float32Array;
}

/** Bit dalam `cat.a` bagi pintu gulung yang turun pada waktu tutup, dan jarak turun terpanjang dalam meter. */
export const BIT_BIDAI = 128;
export const BIDAI_PENUH = 5;

/** Tempat orang di dalam bangunan: kerusi, kerusi di luar bumbung, penjaga di belakang kaunter dan pembeli di
 * hadapannya. Pekedai juga sentiasa ada, tetapi berpakaian biasa dan bukan tukang masak. */
export type JenisTempat = "duduk" | "duduk-luar" | "penjaga" | "pekedai" | "pembeli";
export type TempatOrang = { jenis: JenisTempat; matriks: THREE.Matrix4; waktu?: Waktu };
/** Unit yang ditutup pada waktu malam: `biasa` bersama waktu serahan, `lewat` bagi kopitiam. */
export type Waktu = "biasa" | "lewat";

/** Mengumpul geometri bangunan; hadapan ialah +z, tapak berpusat pada asalan, meter. */
/**
 * Kotak setiap lapisan dibesarkan sedikit (m), masing-masing dengan ukuran sendiri. Dinding, kemasan dan jubin yang
 * dilukis pada satah yang sama akan berjalur apabila kamera bergerak; perbezaan ini tidak kelihatan tetapi cukup.
 */
const LEBIH: Readonly<Record<Lapis, number>> = {
  plaster: 0,
  jubin: 0.002,
  kemas: 0.004,
  konkrit: 0.006,
  cat: 0.007,
  kayu: 0.008,
  zink: 0.009,
  genting: 0.01,
  besi: 0.011,
  kaca: 0.001,
  lampu: 0.003,
};
const LEBIH_AKSEN = 0.003;

export class Pembina {
  private readonly bahagian: Bahagian[] = [];
  private readonly timbunan: THREE.Matrix4[] = [new THREE.Matrix4()];

  readonly tempat: TempatOrang[] = [];
  /** Waktu unit yang sedang dibina; orang di dalamnya pulang sebelum pintu gulung turun. */
  waktu?: Waktu;

  /** Tandakan tempat orang; lantai pada y, menghadap +z sebelum diputar. */
  orang(jenis: JenisTempat, x: number, y: number, z: number, putarY = 0) {
    const m = new THREE.Matrix4().makeRotationY(putarY).setPosition(x, y, z);
    const matriks = m.premultiply(this.timbunan[this.timbunan.length - 1]);
    this.tempat.push({ jenis, matriks, ...(this.waktu && { waktu: this.waktu }) });
  }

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
    const { position, normal } = asal.attributes;
    const indeks = asal.index?.array ?? Uint32Array.from({ length: position.count }, (_, i) => i);
    this.simpan(lapis, position.array as Float32Array, normal.array as Float32Array, indeks, cat, null);
    asal.dispose();
    return this;
  }

  /** Seperti `tambah`, untuk geometri yang dikongsi: ia tidak dibuang dan alihannya diberi berasingan. */
  salin(lapis: Lapis, { attributes: { position, normal }, index }: THREE.BufferGeometry, m: THREE.Matrix4, cat: Warna) {
    const indeks = (index as THREE.BufferAttribute).array;
    this.simpan(lapis, position.array as Float32Array, normal.array as Float32Array, indeks, cat, m);
    return this;
  }

  /** Salin bucu ke ruang bangunan. `setempat` ialah alihan tambahan sebelum timbunan semasa. */
  private simpan(
    lapis: Lapis,
    kedudukan: Float32Array,
    normal: Float32Array,
    indeks: ArrayLike<number>,
    cat: Warna,
    setempat: THREE.Matrix4 | null,
  ) {
    const induk = this.timbunan[this.timbunan.length - 1];
    const m = setempat ? new THREE.Matrix4().multiplyMatrices(induk, setempat) : induk;
    const topeng = cat === "dinding" ? 1 : cat === "aksen" ? 2 : 0;
    warna.set(topeng ? "#ffffff" : cat).convertLinearToSRGB();
    const b: Bahagian = {
      kedudukan: new Float32Array(kedudukan),
      normal: new Float32Array(normal),
      indeks,
      kod: [warna.r * 255, warna.g * 255, warna.b * 255, LAPIS[lapis] + topeng * 16 + (this.dalaman ? 64 : 0)],
    };
    ubah(b, m);
    this.bahagian.push(b);
  }

  /** Kotak berpusat pada (x, z) dengan tapak pada y. */
  kotak(
    lapis: Lapis,
    [w, h, d]: readonly [number, number, number],
    [x, y, z]: readonly [number, number, number],
    cat: Warna,
    { putarX = 0, putarY = 0, putarZ = 0 }: Pilihan = {},
  ) {
    const m = new THREE.Matrix4().makeTranslation(x, y + h / 2, z);
    if (putarY) m.multiply(new THREE.Matrix4().makeRotationY(putarY));
    if (putarZ) m.multiply(new THREE.Matrix4().makeRotationZ(putarZ));
    if (putarX) m.multiply(new THREE.Matrix4().makeRotationX(putarX));
    const lebih = 2 * (LEBIH[lapis] + (lapis === "plaster" && cat !== "dinding" ? LEBIH_AKSEN : 0));
    m.scale(titik.set(w + lebih, h + lebih, d + lebih));
    const { position, normal } = kubus.attributes;
    const indeks = (kubus.index as THREE.BufferAttribute).array;
    this.simpan(lapis, position.array as Float32Array, normal.array as Float32Array, indeks, cat, m);
    return this;
  }

  /** Pintu gulung yang tergulung pada `atas`; shader menurunkannya sejauh `h` apabila unit ditutup. */
  bidai([x, atas, z]: readonly [number, number, number], w: number, h: number, waktu: Waktu) {
    this.kotak("besi", [w, 0.05, 0.05], [x, atas - 0.05, z], "#ffffff");
    const b = this.bahagian[this.bahagian.length - 1];
    const turun = new Float32Array(b.kedudukan.length / 3);
    const { position } = kubus.attributes;
    for (let i = 0; i < turun.length; i++) turun[i] = position.getY(i) < 0 ? h / BIDAI_PENUH : 0;
    b.turun = turun;
    b.kod = [0, waktu === "lewat" ? 255 : 0, 0, LAPIS.besi + BIT_BIDAI];
    return this;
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
    ubah(g, new THREE.Matrix4().multiplyMatrices(induk, m).multiply(induk.clone().invert()));
  }

  siap() {
    let [bucu, bilangan] = [0, 0];
    for (const b of this.bahagian) {
      bucu += b.kedudukan.length / 3;
      bilangan += b.indeks.length;
    }
    const kedudukan = new Float32Array(bucu * 3);
    const normal = new Int8Array(bucu * 4);
    const cat = new Uint8Array(bucu * 4);
    const indeks = bucu > 65535 ? new Uint32Array(bilangan) : new Uint16Array(bilangan);
    let [v, k] = [0, 0];
    for (const b of this.bahagian) {
      const n = b.kedudukan.length / 3;
      kedudukan.set(b.kedudukan, v * 3);
      for (let i = 0; i < b.indeks.length; i++) indeks[k++] = b.indeks[i] + v;
      for (let i = 0; i < n; i++, v++) {
        // Segi tiga tanpa keluasan tiada arah. Bentuk jauh boleh memilih bucunya, lalu GPU telefon mengira NaN.
        const arah = b.normal.subarray(i * 3, i * 3 + 3);
        if (Math.hypot(arah[0], arah[1], arah[2]) < 0.5) arah.set([0, 1, 0]);
        for (let c = 0; c < 4; c++) {
          if (c < 3) normal[v * 4 + c] = b.normal[i * 3 + c] * 127;
          cat[v * 4 + c] = b.turun && c === 0 ? b.turun[i] * 255 : b.kod[c];
        }
      }
    }
    this.bahagian.length = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(kedudukan, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(normal, 4, true));
    g.setAttribute("cat", new THREE.BufferAttribute(cat, 4));
    g.setIndex(new THREE.BufferAttribute(indeks, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

function ubah({ kedudukan: p, normal: n }: Bahagian, m: THREE.Matrix4) {
  normalMatriks.getNormalMatrix(m);
  const e = m.elements;
  const k = normalMatriks.elements;
  for (let i = 0; i < p.length; i += 3) {
    const [x, y, z, a, b, c] = [p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]];
    p[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
    p[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    p[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const u = k[0] * a + k[3] * b + k[6] * c;
    const v = k[1] * a + k[4] * b + k[7] * c;
    const w = k[2] * a + k[5] * b + k[8] * c;
    const s = 1 / (Math.sqrt(u * u + v * v + w * w) || 1);
    n[i] = u * s;
    n[i + 1] = v * s;
    n[i + 2] = w * s;
  }
}
