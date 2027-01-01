/**
 * Pembina badan kereta. Permukaannya dikira daripada profil licin, kemudian tingkap, pintu, lampu dan gril dipotong tepat
 * pada garisnya, jadi tiada tepi bergerigi walau dari jarak sejengkal. Hanya separuh kiri (x >= 0) dibina; separuh kanan
 * ialah pantulannya. Dipakai oleh `scripts/jana-kereta.ts` sahaja; permainan memuat fail GLB yang dijananya.
 */
import * as THREE from "three";

export type P2 = readonly [number, number];
/** Kedudukan dan arah cahaya satu bucu. */
type Bucu = [x: number, y: number, z: number, nx: number, ny: number, nz: number];

/** Lengkung licin yang melalui semua titik tanpa melampauinya (Hermite monoton). */
export function lengkung(titik: readonly P2[]): (x: number) => number {
  const t = [...titik].sort((a, b) => a[0] - b[0]);
  const n = t.length;
  if (n === 1) return () => t[0][1];
  const d = t.slice(1).map((p, i) => (p[1] - t[i][1]) / (p[0] - t[i][0]));
  const m = t.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  });
  return (x) => {
    if (x <= t[0][0]) return t[0][1];
    if (x >= t[n - 1][0]) return t[n - 1][1];
    let i = 0;
    while (x > t[i + 1][0]) i++;
    const h = t[i + 1][0] - t[i][0];
    const s = (x - t[i][0]) / h;
    const [s2, s3] = [s * s, s * s * s];
    return (
      t[i][1] * (2 * s3 - 3 * s2 + 1) +
      m[i] * h * (s3 - 2 * s2 + s) +
      t[i + 1][1] * (3 * s2 - 2 * s3) +
      m[i + 1] * h * (s3 - s2)
    );
  };
}

export interface Profil {
  /** z di tengah: hadapan dan belakangnya mempunyai lengkung pelan sendiri. */
  pusat: number;
  /** [y, z] muka hadapan dan belakang pada garis tengah. */
  depan: readonly P2[];
  belakang: readonly P2[];
  /** [y, separuh lebar]. */
  lebar: readonly P2[];
  /** Kepetakan penjuru hadapan dan belakang dilihat dari atas; 2 ialah elips. */
  kuasa: P2;
  bawah: number;
  /** [z, y] tepi atas. */
  atas: readonly P2[];
  /** Jejari tepi atas: tetap, atau [z, jejari]. */
  bulat: number | readonly P2[];
  /** Garis lipatan pada sisi: [z, y], dan kedalamannya. */
  lipat?: { garis: readonly P2[]; dalam: number };
  /** [z, tinggi] lengkung penutup atas di garis tengah. */
  bonjol: readonly P2[];
  /** Rabung pada penutup atas: garis [z, x], tinggi dan lebarnya. */
  rabung?: { garis: readonly P2[]; tinggi: readonly P2[]; lebar: number };
}

/** Satu lapisan badan: dinding yang mengelilingi kereta dan penutup di atasnya. */
export class Tindan {
  private readonly zDepan: (y: number) => number;
  private readonly zBelakang: (y: number) => number;
  private readonly w: (y: number) => number;
  private readonly garisLipat?: (z: number) => number;
  private readonly bonjol: (z: number) => number;
  private readonly rabungX?: (z: number) => number;
  private readonly rabungY?: (z: number) => number;
  readonly atas: (z: number) => number;
  readonly bulat: (z: number) => number;

  constructor(readonly p: Profil) {
    this.zDepan = lengkung(p.depan);
    this.zBelakang = lengkung(p.belakang);
    this.w = lengkung(p.lebar);
    this.atas = lengkung(p.atas);
    this.bulat = lengkung(typeof p.bulat === "number" ? [[0, p.bulat]] : p.bulat);
    this.bonjol = lengkung(p.bonjol);
    if (p.lipat) this.garisLipat = lengkung(p.lipat.garis);
    if (p.rabung) [this.rabungX, this.rabungY] = [lengkung(p.rabung.garis), lengkung(p.rabung.tinggi)];
  }

  private susut(y: number, z: number) {
    const r = this.bulat(z);
    const t = Math.min(0.985, Math.max(0, (y - this.atas(z) + r) / r));
    return r * (1 - Math.sqrt(1 - t * t));
  }
  lipat(z: number) {
    return this.garisLipat?.(z) ?? (this.p.bawah + this.atas(z)) / 2;
  }
  private lebar(y: number, z: number, sebelah = 0) {
    let w = this.w(y);
    if (this.garisLipat && this.p.lipat) {
      const d = y - this.garisLipat(z);
      const k = this.p.lipat.dalam;
      // Di atas garis badan undur serta-merta; di bawahnya ada cekungan lembut.
      if (d > 0 || (d === 0 && sebelah > 0)) w -= k * (1 - Math.exp(-d / 0.035));
      else w -= k * 0.75 * (1 - Math.exp(d / 0.05)) * Math.exp(d / 0.22);
    }
    return w;
  }
  /** Separuh lebar dan separuh panjang pada aras y. */
  private ukur(y: number, z: number, sebelah = 0) {
    const s = this.susut(y, z);
    const depan = z >= this.p.pusat;
    return {
      w: this.lebar(y, z, sebelah) - s,
      a: (depan ? this.zDepan(y) - this.p.pusat : this.p.pusat - this.zBelakang(y)) - s,
      n: this.p.kuasa[depan ? 0 : 1],
    };
  }
  /** x permukaan sisi pada (y, z). */
  sisi(y: number, z: number, sebelah = 0) {
    const { w, a, n } = this.ukur(y, z, sebelah);
    const q = Math.abs(z - this.p.pusat) / a;
    return q >= 1 ? 0 : w * (1 - q ** n) ** (1 / n);
  }
  /** z permukaan hadapan (arah 1) atau belakang (arah -1) pada (x, y). */
  muka(x: number, y: number, arah: 1 | -1) {
    const z = arah > 0 ? this.zDepan(y) : this.zBelakang(y);
    const { w, a, n } = this.ukur(y, z);
    const q = Math.min(1, Math.abs(x) / w);
    return this.p.pusat + arah * a * (1 - q ** n) ** (1 / n);
  }
  /** `arah` 0 di tengah hadapan, π/2 di sisi, π di tengah belakang. */
  titik(arah: number, y: number): [number, number, number] {
    const [c, s] = [Math.cos(arah), Math.sin(arah)];
    const tanda = c >= 0 ? 1 : -1;
    const n = this.p.kuasa[c >= 0 ? 0 : 1];
    const j = (Math.abs(c) ** n + Math.abs(s) ** n) ** (-1 / n);
    let z = c >= 0 ? this.zDepan(y) : this.zBelakang(y);
    for (let k = 0; k < 3; k++) z = this.p.pusat + tanda * this.ukur(y, z).a * j * Math.abs(c);
    return [this.ukur(y, z).w * j * s, y, z];
  }
  private nilai(x: number, y: number, z: number, sebelah: number) {
    const { w, a, n } = this.ukur(y, z, sebelah);
    return (Math.abs(x) / w) ** n + (Math.abs(z - this.p.pusat) / a) ** n;
  }
  normal(x: number, y: number, z: number, sebelah = 0): [number, number, number] {
    const e = 6e-4;
    const nx = (this.nilai(x + e, y, z, sebelah) - this.nilai(Math.max(0, x - e), y, z, sebelah)) / (x < e ? e : 2 * e);
    const nz = this.nilai(x, y, z + e, sebelah) - this.nilai(x, y, z - e, sebelah);
    const [y0, y1] = [sebelah > 0 ? y : y - e, sebelah < 0 ? y : y + e];
    const ny = (this.nilai(x, y1, z, sebelah) - this.nilai(x, y0, z, sebelah)) / (y1 - y0);
    return satuan(x < 1e-6 ? 0 : nx, ny, nz / (2 * e));
  }
  /** Jarak mendatar ke permukaan pada aras y; negatif di dalam. */
  jarak(x: number, y: number, z: number) {
    const g = (a: number, b: number) => {
      const n = this.p.kuasa[b >= this.p.pusat ? 0 : 1];
      return this.nilai(a, y, b, 0) ** (1 / n);
    };
    const e = 1e-3;
    const v = g(x, z);
    return (v - 1) / Math.max(0.3, Math.hypot((g(x + e, z) - v) / e, (g(x, z + e) - v) / e));
  }
  /** Tinggi penutup atas. */
  tinggi(x: number, z: number) {
    const y = this.atas(z);
    const n = this.p.kuasa[z >= this.p.pusat ? 0 : 1];
    const g = Math.min(1, Math.max(0, this.nilai(x, y, z, 0)) ** (1 / n));
    let h = y + this.bonjol(z) * (1 - g ** 2.6);
    if (this.rabungX && this.rabungY) {
      const d = (Math.abs(x) - this.rabungX(z)) / (this.p.rabung?.lebar ?? 1);
      h += this.rabungY(z) * Math.exp(-d * d);
    }
    return h;
  }
  normalAtas(x: number, z: number): [number, number, number] {
    const e = 0.004;
    const xe = this.sisi(this.atas(z), z);
    const [x0, x1] = [Math.max(0, x - e), Math.min(xe, x + e)];
    const dx = x1 > x0 && x > 1e-6 ? (this.tinggi(x1, z) - this.tinggi(x0, z)) / (x1 - x0) : 0;
    const dz = (this.tinggi(x, z + e) - this.tinggi(x, z - e)) / (2 * e);
    return satuan(-dx, 1, -Math.max(-1.5, Math.min(1.5, dz)));
  }
  /** Arah yang membahagi keliling separuh kereta kepada `n` ruas; selekoh penjuru mendapat ruas yang lebih rapat. */
  sampel(n: number, y: number) {
    const halus = 1200;
    const jarak = [0];
    let lama = this.titik(0, y);
    let hala = 0;
    for (let i = 1; i <= halus; i++) {
      const p = this.titik((i / halus) * Math.PI, y);
      const kini = Math.atan2(lama[2] - p[2], p[0] - lama[0]);
      jarak.push(
        jarak[i - 1] + Math.hypot(p[0] - lama[0], p[2] - lama[2]) + 1.1 * Math.abs(Math.sin((kini - hala) / 2)) * 2,
      );
      [lama, hala] = [p, kini];
    }
    let k = 0;
    return Array.from({ length: n + 1 }, (_, i) => {
      const sasar = (jarak[halus] * i) / n;
      while (k < halus && jarak[k + 1] < sasar) k++;
      if (k >= halus) return Math.PI;
      const beza = jarak[k + 1] - jarak[k];
      return ((k + (beza ? (sasar - jarak[k]) / beza : 0)) / halus) * Math.PI;
    });
  }
}

const satuan = (x: number, y: number, z: number): [number, number, number] => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

/** Satah tempat sesuatu garis dilukis: sisi (z, y), muka (x, y) atau atas (x, z). */
export type Paksi = "sisi" | "muka" | "atas";
const BACA: Record<Paksi, (b: readonly number[]) => P2> = {
  sisi: (b) => [b[2], b[1]],
  muka: (b) => [b[0], b[1]],
  atas: (b) => [b[0], b[2]],
};

/** Garis tertutup: negatif di dalam. */
export interface Ciri {
  nilai: (b: readonly number[]) => number;
  paksi: Paksi;
  kotak: [number, number, number, number];
  /** Hanya bahagian permukaan ini yang dipotong, diuji pada pusat segi tiga. */
  had?: (x: number, y: number, z: number, ny: number) => boolean;
}

/** Penjuru yang landai dipotong dua kali supaya menjadi lengkung; penjuru tajam dikekalkan. */
function landaikan(titik: readonly P2[]): readonly P2[] {
  let kini = titik;
  for (let k = 0; k < 2; k++) {
    const n = kini.length;
    kini = kini.flatMap((q, i): P2[] => {
      const [p, r] = [kini[(i + n - 1) % n], kini[(i + 1) % n]];
      const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const b = Math.atan2(r[1] - q[1], r[0] - q[0]);
      const beza = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
      if (beza < 0.03 || beza > 0.75) return [q];
      const s = k ? 0.25 : 0.3;
      return [
        [q[0] + (p[0] - q[0]) * s, q[1] + (p[1] - q[1]) * s],
        [q[0] + (r[0] - q[0]) * s, q[1] + (r[1] - q[1]) * s],
      ];
    });
  }
  return kini;
}

export function poligon(paksi: Paksi, asal: readonly P2[], jejari: number, had?: Ciri["had"]): Ciri {
  const titik = landaikan(asal);
  let luas = 0;
  titik.forEach(([a, b], i) => {
    const [c, d] = titik[(i + 1) % titik.length];
    luas += a * d - c * b;
  });
  const luar = luas > 0 ? titik : [...titik].reverse();
  const n = luar.length;
  const arah = luar.map(([a, b], i) => {
    const [c, d] = luar[(i + 1) % n];
    const l = Math.hypot(c - a, d - b);
    return [(c - a) / l, (d - b) / l] as const;
  });
  // Poligon dikecilkan sebanyak jejari, kemudian jaraknya dikembangkan semula: penjurunya menjadi bulat.
  const dalam = luar.map(([a, b], i): P2 => {
    const [u, v] = [arah[(i + n - 1) % n], arah[i]];
    const [px, py] = [-u[1] - v[1], u[0] + v[0]];
    const skala = jejari / Math.max(0.2, 1 + u[0] * v[0] + u[1] * v[1]);
    return [a + px * skala, b + py * skala];
  });
  const baca = BACA[paksi];
  const a = luar.map((p) => p[0]);
  const b = luar.map((p) => p[1]);
  return {
    paksi,
    had,
    kotak: [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)],
    nilai: (bucu) => {
      const [x, y] = baca(bucu);
      let d = Number.POSITIVE_INFINITY;
      let tanda = 1;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [xi, yi] = dalam[i];
        const [ex, ey] = [dalam[j][0] - xi, dalam[j][1] - yi];
        const [wx, wy] = [x - xi, y - yi];
        const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
        d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
        const c1 = y >= yi;
        const c2 = y < dalam[j][1];
        const c3 = ex * wy > ey * wx;
        if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) tanda = -tanda;
      }
      return tanda * Math.sqrt(d) - jejari;
    },
  };
}

export function bulatan(paksi: Paksi, a: number, b: number, r: number, had?: Ciri["had"]): Ciri {
  const baca = BACA[paksi];
  return {
    paksi,
    had,
    kotak: [a - r, a + r, b - r, b + r],
    nilai: (p) => {
      const [x, y] = baca(p);
      return Math.hypot(x - a, y - b) - r;
    },
  };
}

interface Segi {
  b: [Bucu, Bucu, Bucu];
  m: string;
  pintu: boolean;
  /** Sebahagian daripada penutup belakang yang terbuka semasa memuat. */
  but?: boolean;
}
const campur = (p: Bucu, q: Bucu, t: number): Bucu => {
  const l = (i: number) => p[i] + (q[i] - p[i]) * t;
  return [l(0), l(1), l(2), ...satuan(l(3), l(4), l(5))];
};

export interface Lapisan {
  /** Bahan di dalam garis; tiada = kekal; null = dibuang. */
  isi?: string | null;
  /** Jalur di sebelah dalam garis: [lebar, bahan]. */
  jalur?: readonly [number, string];
  /** Kedalaman isi berbanding permukaan, dicapai di hujung jalur. */
  lekuk?: number;
  /** Bahagian ini berpusing bersama pintu depan. */
  pintu?: boolean;
  /** Bahan yang boleh dipotong; asalnya cat sahaja. */
  dari?: readonly string[];
}

/** Himpunan segi tiga separuh kiri badan. */
export class Kepingan {
  private segi: Segi[] = [];
  /** `tepat` ialah sisihan terbesar garis potongan daripada bentuk asalnya, dalam meter. */
  constructor(private readonly tepat: number) {}

  private grid(baris: Bucu[][], m: string) {
    for (let i = 0; i + 1 < baris.length; i++)
      for (let j = 0; j + 1 < baris[i].length; j++) {
        const [a, b, c, d] = [baris[i][j], baris[i + 1][j], baris[i + 1][j + 1], baris[i][j + 1]];
        this.tiga(a, b, c, m);
        this.tiga(a, c, d, m);
      }
  }
  private tiga(a: Bucu, b: Bucu, c: Bucu, m: string, pintu = false) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-9) return;
    this.segi.push({ b: [a, b, c], m, pintu });
  }

  /** Dinding dan penutup satu lapisan. `baris` ialah bilangan ruas di bawah dan di atas garis lipatan. */
  tindan(t: Tindan, n: number, baris: P2, lajur: number, m = "cat") {
    const arah = t.sampel(n, (t.p.bawah + t.atas(t.p.pusat)) / 2);
    const tengah = (t.p.bawah + t.atas(t.p.pusat)) / 2;
    const rujuk = arah.map((a) => t.titik(a, tengah)[2]);
    const bucu = (a: number, y: number, sebelah: number): Bucu => {
      const [x, yy, z] = t.titik(a, y);
      const hujung = a < 1e-9 || a > Math.PI - 1e-9;
      return [hujung ? 0 : x, yy, z, ...t.normal(hujung ? 0 : x, yy, z, sebelah)];
    };
    const tepi: Bucu[] = [];
    const bawah = arah.map((a, i) => {
      const had = t.lipat(rujuk[i]);
      return Array.from({ length: baris[0] + 1 }, (_, j) => {
        const v = j / baris[0];
        return bucu(a, t.p.bawah + (had - t.p.bawah) * v, v === 1 ? -1 : 0);
      });
    });
    const atas = arah.map((a, i) => {
      const dari = t.lipat(rujuk[i]);
      const ke = t.atas(rujuk[i]);
      const lurus = Math.max(dari, ke - t.bulat(rujuk[i]));
      // Tepi bulat mendapat barisnya sendiri; tanpanya kilauan di bahu kereta patah.
      const rendah = Math.max(1, baris[1] - 3);
      const y = [
        ...Array.from({ length: rendah + 1 }, (_, j) => dari + ((lurus - dari) * j) / rendah),
        ...[0.5, 0.85, 1].map((s) => lurus + (ke - lurus) * s),
      ];
      const hasil = y.map((yy, j) => bucu(a, yy, j === 0 ? 1 : 0));
      const akhir = hasil[hasil.length - 1];
      const n2 = t.normalAtas(akhir[0], akhir[2]);
      const s = satuan(akhir[3] + n2[0], akhir[4] + n2[1], akhir[5] + n2[2]);
      hasil[hasil.length - 1] = [akhir[0], akhir[1], akhir[2], ...s];
      tepi.push(hasil[hasil.length - 1]);
      return hasil;
    });
    this.grid(bawah, m);
    this.grid(atas, m);
    this.grid(
      tepi.map((e) =>
        Array.from({ length: lajur + 1 }, (_, k): Bucu => {
          if (!k) return e;
          const x = e[0] * (1 - k / lajur);
          const y = e[1] + t.tinggi(x, e[2]) - t.tinggi(e[0], e[2]);
          return [x, y, e[2], ...t.normalAtas(x, e[2])];
        }),
      ),
      m,
    );
    return this;
  }

  /** Permukaan bebas: baris demi baris titik, arah cahayanya dikira daripada bentuknya. */
  jaring(baris: readonly (readonly [number, number, number])[][], m: string, pintu = false, tepiNormal?: Bucu[]) {
    const g = new THREE.BufferGeometry();
    const n = baris[0].length;
    g.setAttribute("position", new THREE.Float32BufferAttribute(baris.flat(2), 3));
    const indeks: number[] = [];
    for (let i = 0; i + 1 < baris.length; i++)
      for (let j = 0; j + 1 < n; j++) {
        const a = i * n + j;
        indeks.push(a, a + n, a + n + 1, a, a + n + 1, a + 1);
      }
    g.setIndex(indeks);
    g.computeVertexNormals();
    const { normal } = g.attributes;
    const b = baris.map((r, i) =>
      r.map((p, j): Bucu => {
        const k = i * n + j;
        const s = (j >= n - 2 && tepiNormal?.[i]) || null;
        return s ? [...p, s[3], s[4], s[5]] : [...p, normal.getX(k), normal.getY(k), normal.getZ(k)];
      }),
    );
    const mula = this.segi.length;
    this.grid(b, m);
    if (pintu) for (let i = mula; i < this.segi.length; i++) this.segi[i].pintu = true;
    g.dispose();
  }

  /** Tambah bentuk three.js siap. Geometri asal dibuang. */
  tambah(g: THREE.BufferGeometry, m: string, pintu = false) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const { position: p, normal: n } = g.attributes;
    const jumlah = g.index ? g.index.count : p.count;
    const bucu = (k: number): Bucu => {
      const i = g.index ? g.index.getX(k) : k;
      return [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)];
    };
    for (let k = 0; k < jumlah; k += 3) this.tiga(bucu(k), bucu(k + 1), bucu(k + 2), m, pintu);
    g.dispose();
    return this;
  }

  /**
   * Pecahkan tepi yang dilintasi garis dua kali, supaya selepas ini setiap tepi melintasinya sekali sahaja.
   * Keputusan dibuat bagi setiap tepi, jadi dua segi tiga berjiran sentiasa berpecah di tempat yang sama.
   */
  private pecah(segi: Segi[], f: (b: Bucu) => number): Segi[] {
    const LANGKAH = 12;
    const titik = (p: Bucu, q: Bucu): Bucu | null => {
      const [a, b] = [f(p), f(q)];
      const l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      if (a * b < 0 || l < 0.004 || Math.abs(a) + Math.abs(b) > l * 1.3) return null;
      const tanda = a + b >= 0 ? 1 : -1;
      // Arah bacaan tetap, supaya jiran yang membaca tepi ini dari hujung sebaliknya mendapat titik yang sama.
      const balik = p[0] - q[0] || p[1] - q[1] || p[2] - q[2];
      const [u, v] = balik > 0 ? [q, p] : [p, q];
      let [dalam, di]: [number, Bucu | null] = [-this.tepat, null];
      for (let i = 1; i < LANGKAH; i++) {
        const t = campur(u, v, i / LANGKAH);
        const n = f(t) * tanda;
        if (n < dalam - 1e-7) [dalam, di] = [n, t];
      }
      return di;
    };
    let kini = segi;
    for (let k = 0; k < 6; k++) {
      let berubah = false;
      const baharu: Segi[] = [];
      for (const s of kini) {
        const [a, b, d] = s.b;
        const t = (x: Bucu, y: Bucu, z: Bucu) => baharu.push({ b: [x, y, z], m: s.m, pintu: s.pintu, but: s.but });
        const belah = [titik(a, b), titik(b, d), titik(d, a)];
        const n = belah.filter(Boolean).length;
        if (!n) {
          const pusat = campur(campur(a, b, 0.5), d, 1 / 3);
          const nilai = s.b.map(f);
          if (nilai.every((x) => x > this.tepat) && f(pusat) < -this.tepat) {
            berubah = true;
            t(a, b, pusat);
            t(b, d, pusat);
            t(d, a, pusat);
          } else baharu.push(s);
          continue;
        }
        berubah = true;
        const [ab, bd, da] = belah;
        if (ab && bd && da) {
          t(a, ab, da);
          t(ab, b, bd);
          t(da, bd, d);
          t(ab, bd, da);
          continue;
        }
        // Putar supaya kes yang sama dikendalikan sekali.
        const p = n === 1 ? belah.findIndex(Boolean) : (belah.findIndex((x) => !x) + 1) % 3;
        const [x, y, z] = [s.b[p], s.b[(p + 1) % 3], s.b[(p + 2) % 3]];
        const xy = belah[p] as Bucu;
        if (n === 1) {
          t(x, xy, z);
          t(xy, y, z);
        } else {
          const yz = belah[(p + 1) % 3] as Bucu;
          t(xy, y, yz);
          t(x, xy, yz);
          t(x, yz, z);
        }
      }
      kini = baharu;
      if (!berubah) break;
    }
    return kini;
  }

  /** Belah sepanjang garis; pulangkan segi tiga di dalam dan di luar. Lengkung garis diikut di dalam setiap segi tiga. */
  private belah(asal: Segi[], ciri: (b: Bucu) => number): [Segi[], Segi[]] {
    const simpanan = new Map<Bucu, number>();
    const f = (b: Bucu) => {
      let v = simpanan.get(b);
      if (v === undefined) {
        v = ciri(b);
        if (Math.abs(v) < this.tepat * 0.4) v = 0;
        simpanan.set(b, v);
      }
      return v;
    };
    /** Titik pada garis di antara dua bucu yang berlainan tanda. */
    const potong = (p: Bucu, q: Bucu): Bucu => {
      let [t0, t1] = [0, 1];
      const tanda = f(p) < 0 ? 1 : -1;
      for (let k = 0; k < 22; k++) {
        const t = (t0 + t1) / 2;
        if (ciri(campur(p, q, t)) * tanda < 0) t0 = t;
        else t1 = t;
      }
      const hasil = campur(p, q, (t0 + t1) / 2);
      simpanan.set(hasil, 0);
      return hasil;
    };
    const dalam: Segi[] = [];
    const luar: Segi[] = [];
    for (const s of this.pecah(asal, f)) {
      const v = s.b.map(f);
      if (v.every((x) => x >= 0)) {
        luar.push(s);
        continue;
      }
      if (v.every((x) => x <= 0)) {
        dalam.push(s);
        continue;
      }
      const ke = (nilai: number) => (nilai < 0 ? dalam : luar);
      const t = (w: number, x: Bucu, y: Bucu, z: Bucu) =>
        ke(w).push({ b: [x, y, z], m: s.m, pintu: s.pintu, but: s.but });
      /** Rantai titik dari p ke q; titik tengahnya ditarik ke arah bucu yang bertentangan tanda sehingga jatuh pada garis. */
      const rantai = (p: Bucu, q: Bucu, sasar: (w: number) => Bucu, dalamnya = 0): Bucu[] => {
        const m = campur(p, q, 0.5);
        const w = ciri(m);
        if (Math.abs(w) < this.tepat || dalamnya > 4) return [p, q];
        const arah = sasar(-w);
        if (f(arah) * w >= 0) return [p, q];
        simpanan.set(m, w);
        const x = potong(m, arah);
        return [...rantai(p, x, sasar, dalamnya + 1).slice(0, -1), ...rantai(x, q, sasar, dalamnya + 1)];
      };
      const sifar = v.indexOf(0);
      if (sifar >= 0) {
        const [z, a, b] = [s.b[sifar], s.b[(sifar + 1) % 3], s.b[(sifar + 2) % 3]];
        const c = rantai(z, potong(a, b), (w) => (w * f(a) > 0 ? a : b));
        for (let i = 0; i + 1 < c.length; i++) {
          t(f(a), a, c[i + 1], c[i]);
          t(f(b), b, c[i], c[i + 1]);
        }
        continue;
      }
      const sunyi = v.findIndex((x, i) => x * v[(i + 1) % 3] < 0 && x * v[(i + 2) % 3] < 0);
      const [r, r1, r2] = [s.b[sunyi], s.b[(sunyi + 1) % 3], s.b[(sunyi + 2) % 3]];
      const seberang = campur(r1, r2, 0.5);
      const c = rantai(potong(r, r1), potong(r, r2), (w) => (w * f(r) > 0 ? r : seberang));
      const k = Math.floor((c.length - 1) / 2);
      for (let i = 0; i + 1 < c.length; i++) {
        t(f(r), r, c[i], c[i + 1]);
        t(f(r1), c[i], i < k ? r1 : r2, c[i + 1]);
      }
      t(f(r1), r1, r2, c[k]);
    }
    return [dalam, luar];
  }

  private asing(c: Ciri, dari: readonly string[], tambah = 0) {
    const baca = BACA[c.paksi];
    const [a0, a1, b0, b1] = [c.kotak[0] - tambah, c.kotak[1] + tambah, c.kotak[2] - tambah, c.kotak[3] + tambah];
    const kena: Segi[] = [];
    const lain: Segi[] = [];
    for (const s of this.segi) {
      let ya = dari.includes(s.m);
      if (ya) {
        const t = s.b.map(baca);
        ya =
          Math.max(t[0][0], t[1][0], t[2][0]) > a0 &&
          Math.min(t[0][0], t[1][0], t[2][0]) < a1 &&
          Math.max(t[0][1], t[1][1], t[2][1]) > b0 &&
          Math.min(t[0][1], t[1][1], t[2][1]) < b1;
      }
      if (ya && c.had) {
        const [p, q, r] = s.b;
        ya = c.had(
          (p[0] + q[0] + r[0]) / 3,
          (p[1] + q[1] + r[1]) / 3,
          (p[2] + q[2] + r[2]) / 3,
          (p[4] + q[4] + r[4]) / 3,
        );
      }
      (ya ? kena : lain).push(s);
    }
    return [kena, lain] as const;
  }

  lapis(c: Ciri, { isi, jalur, lekuk = 0, pintu, dari = ["cat"] }: Lapisan) {
    const [kena, lain] = this.asing(c, dari);
    const [dalam, luar] = this.belah(kena, c.nilai);
    let teras = dalam;
    let cincin: Segi[] = [];
    if (jalur) [teras, cincin] = this.belah(dalam, (b) => c.nilai(b) + jalur[0]);
    const hasil: Segi[] = [];
    if (isi !== null)
      for (const s of teras)
        hasil.push({ b: s.b, m: isi ?? s.m, pintu: pintu === undefined ? s.pintu : pintu, but: s.but });
    if (jalur)
      for (const s of cincin)
        hasil.push({ b: s.b, m: jalur[1], pintu: pintu === undefined ? s.pintu : false, but: s.but });
    if (lekuk) {
      const lebar = jalur?.[0] ?? 0.006;
      const pindah = new Map<Bucu, Bucu>();
      const tolak = (b: Bucu) => {
        let x = pindah.get(b);
        if (!x) {
          const d = lekuk * Math.min(1, Math.max(0, -c.nilai(b) / lebar));
          x = [b[0] - b[3] * d, b[1] - b[4] * d, b[2] - b[5] * d, b[3], b[4], b[5]];
          pindah.set(b, x);
        }
        return x;
      };
      for (const s of hasil) s.b = [tolak(s.b[0]), tolak(s.b[1]), tolak(s.b[2])];
    }
    this.segi = [...lain, ...luar, ...hasil];
    return this;
  }

  /** Celah panel: garis nipis di sebelah dalam sempadan, selebihnya kekal. */
  celah(c: Ciri, lebar: number, pintu?: boolean, dari: readonly string[] = ["cat"]) {
    return this.lapis(c, { jalur: [lebar, "celah"], pintu, dari });
  }

  /** Tandakan semua permukaan di dalam garis, apa pun bahannya, sebagai penutup belakang. Panggil paling akhir. */
  tandaBut(c: Ciri) {
    const [kena, lain] = this.asing(c, [...new Set(this.segi.map((s) => s.m))]);
    const [dalam, luar] = this.belah(kena, c.nilai);
    this.segi = [...lain, ...luar, ...dalam.map((s) => ({ ...s, but: true }))];
    return this;
  }

  get bilang() {
    return this.segi.length;
  }

  /** Salin semua bahagian ke sebelah kanan. Panggil sebelum menambah bahagian yang tidak setangkup. */
  pantul() {
    const t = (b: Bucu): Bucu => [-b[0], b[1], b[2], -b[3], b[4], b[5]];
    const pindah = new Map<Bucu, Bucu>();
    const ambil = (b: Bucu) => {
      let x = pindah.get(b);
      if (!x) {
        x = t(b);
        pindah.set(b, x);
      }
      return x;
    };
    this.segi.push(
      ...this.segi.map(
        (s): Segi => ({ b: [ambil(s.b[0]), ambil(s.b[2]), ambil(s.b[1])], m: s.m, pintu: s.pintu, but: s.but }),
      ),
    );
    return this;
  }

  /** `uv` memberi petak warna bagi setiap bahan. `pilih` mengehadkan segi tiga yang diambil. */
  geometri(uv: (m: string, pintu: boolean, but?: boolean) => P2, pilih?: (m: string, pintu: boolean) => boolean) {
    const p: number[] = [];
    const n: number[] = [];
    const t: number[] = [];
    const indeks: number[] = [];
    const sudah = new Map<string, number>();
    for (const s of this.segi) {
      if (pilih && !pilih(s.m, s.pintu)) continue;
      const [u, v] = uv(s.m, s.pintu, s.but);
      const tiga = s.b.map((b) => {
        const k = `${Math.round(b[0] * 2e4)},${Math.round(b[1] * 2e4)},${Math.round(b[2] * 2e4)},${Math.round(b[3] * 60)},${Math.round(b[4] * 60)},${Math.round(b[5] * 60)},${u},${v}`;
        let i = sudah.get(k);
        if (i === undefined) {
          i = p.length / 3;
          sudah.set(k, i);
          p.push(b[0], b[1], b[2]);
          n.push(b[3], b[4], b[5]);
          t.push(u, v);
        }
        return i;
      });
      if (tiga[0] !== tiga[1] && tiga[1] !== tiga[2] && tiga[0] !== tiga[2]) indeks.push(...tiga);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2));
    g.setIndex(indeks);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
