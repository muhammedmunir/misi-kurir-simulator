/**
 * Tangan dan wang semasa bayaran COD, dalam ruang pelanggan: dia di asalan memandang +z, kurier di hadapannya.
 *
 * Penerima memajukan masa dan menggerakkan wang; kurier hanya membaca pose tangannya. Kedudukan wang dikira daripada
 * pose sasaran, bukan tulang, jadi wang dan dua tangan sentiasa bertemu walaupun urutan bingkai berbeza.
 */
import { bayar } from "@/delivery/bayar";
import { buatBaki, buatTelefonBayar, buatWang, isiBaki, isiWang } from "@/delivery/wang-kertas";
import { Group, MathUtils, Matrix4, type Object3D, Quaternion, Vector3 } from "three";
import { solveTwoBoneIK } from "../rider-ik";
import { RUPA_BAHARU } from "../rupa";

type Tiga = readonly [number, number, number];
/** Pergelangan tangan kanan: kedudukan, putaran dan genggaman. */
interface Pose {
  titik: Vector3;
  putar: Quaternion;
  genggam: number;
}

const matriks = new Matrix4();
/** `pusat` ialah barang yang dipegang; jari dan tapak ialah arahnya. Tapak tangan kanan menghadap +X tulang, jari −Y. */
function pose(pusat: Tiga, jari: Tiga, tapak: Tiga, genggam: number, jauh = 0.125, dalam = 0.024): Pose {
  const f = new Vector3(...jari).normalize();
  const t = new Vector3(...tapak);
  t.addScaledVector(f, -t.dot(f)).normalize();
  const y = f.clone().negate();
  const putar = new Quaternion().setFromRotationMatrix(matriks.makeBasis(t, y, new Vector3().crossVectors(t, y)));
  return {
    titik: new Vector3(...pusat).addScaledVector(f, -jauh).addScaledVector(t, -dalam),
    putar,
    genggam,
  };
}

const NAMA_BAYAR = "bayar-cod";
const TEMU: Tiga = [-0.06, 1.34, 0.4];
const PELANGGAN = {
  poket: pose([-0.23, 0.82, 0.03], [0, -1, 0.12], [1, 0, 0], 0.5, 0.1, 0),
  hulur: pose(TEMU, [0.22, -0.02, 1], [0, 1, 0.12], 0.1),
  tadah: pose([TEMU[0], TEMU[1] - 0.02, TEMU[2]], [0.22, -0.05, 1], [0, 1, 0.1], 0.08),
  imbas: pose([-0.1, 1.38, 0.24], [0.3, 0.55, 0.78], [-0.1, 0.82, -0.56], 0.2, 0.11, 0.03),
};
const KURIER = {
  poket: pose([0.24, 0.84, 0.77], [0, -1, -0.12], [-1, 0, 0], 0.5, 0.1, 0),
  ambil: pose(TEMU, [-0.3, -0.1, -1], [0, -1, 0.1], 0.2),
  qr: pose([0.02, 1.28, 0.47], [-0.22, 0.06, -1], [0, 1, 0.2], 0.16, 0.115, 0.03),
};

/** Barang relatif kepada pergelangan. Wang sentiasa menghadap kurier supaya nilainya boleh dibaca. */
/** Jari rupa ringan sentiasa melengkung, jadi barang duduk di atas hujungnya (m). */
const ATAS_JARI = RUPA_BAHARU ? 0 : 0.024;
const letak = (x: Tiga, y: Tiga, z: Tiga, jauh: number, dalam: number) => ({
  titik: new Vector3(dalam + ATAS_JARI, -jauh, 0),
  putar: new Quaternion().setFromRotationMatrix(
    matriks.makeBasis(new Vector3(...x), new Vector3(...y), new Vector3(...z)),
  ),
});
const DI_TAPAK = letak([0, 0, -1], [1, 0, 0], [0, -1, 0], 0.125, 0.029);
const BAWAH_JARI = letak([0, 0, -1], [-1, 0, 0], [0, 1, 0], 0.125, 0.024);
const TELEFON = letak([0, 0, 1], [1, 0, 0], [0, 1, 0], 0.115, 0.03);

const lembut = (t: number, a: number, b: number) => MathUtils.smootherstep(t, a, b);

export const tanganBayar = {
  /** Pose dunia; sah hanya jika masanya baru ditulis. */
  kurier: { titik: new Vector3(), putar: new Quaternion(), genggam: 0 } as Pose,
  pelanggan: { titik: new Vector3(), putar: new Quaternion(), genggam: 0 } as Pose,
  masaKurier: Number.NEGATIVE_INFINITY,
  /** Titik antara dua tangan (dunia), dan sehingga bila kamera patut memandangnya (ms). */
  tumpu: new Vector3(),
  tumpuHingga: Number.NEGATIVE_INFINITY,
  /** Dua telefon memerlukan bingkai yang lebih lebar daripada sekeping wang. */
  lebar: false,
};
export const kurierBerbayar = () => performance.now() - tanganBayar.masaKurier < 200;

const siku = new Vector3();
const qs = new Quaternion();
/** Rupa ringan: lengan kanan mencapai pose dunia. Rangkanya memakai paksi tangan yang sama dengan rupa baharu. */
export function capaiBayar(akar: Object3D, pose: { titik: Vector3; putar: Quaternion }): void {
  const [bahu, lengan, tangan] = ["shoulder-1", "elbow-1", "wrist-1"].map((n) => akar.getObjectByName(n));
  if (!bahu || !lengan || !tangan) return;
  akar.localToWorld(siku.set(-0.6, 0.6, -0.2));
  solveTwoBoneIK(bahu, lengan, tangan, pose.titik, siku);
  tangan.quaternion.copy(lengan.getWorldQuaternion(qs).invert().multiply(pose.putar));
}

const a = new Vector3();
const qa = new Quaternion();
function campur(hasil: Pose, dari: Pose, ke: Pose, k: number, sisi: number): void {
  hasil.titik.lerpVectors(dari.titik, ke.titik, k);
  // Tangan melengkung keluar dari badan, bukan menembusi pinggang.
  const lengkung = Math.sin(Math.PI * k);
  hasil.titik.x += sisi * 0.05 * lengkung;
  hasil.putar.copy(dari.putar).slerp(ke.putar, k);
  hasil.genggam = MathUtils.lerp(dari.genggam, ke.genggam, k);
}
/** Pose pada masa `t` antara kunci [masa, pose] yang tersusun. */
function jejak(hasil: Pose, t: number, kunci: readonly (readonly [number, Pose])[], sisi: number): void {
  let i = 0;
  while (i < kunci.length - 2 && t > kunci[i + 1][0]) i++;
  const [m0, p0] = kunci[i];
  const [m1, p1] = kunci[Math.min(i + 1, kunci.length - 1)];
  campur(hasil, p0, p1, m1 > m0 ? lembut(t, m0, m1) : 1, p0 === p1 ? 0 : sisi);
}

const P = PELANGGAN;
const K = KURIER;
const HULUR = [
  [0, P.poket],
  [0.4, P.poket],
  [1.1, P.hulur],
] as const;
/** Kurier mengambil wang, menyimpannya, kemudian memulangkan baki ke tapak tangan pelanggan. */
const TUNAI = {
  pelanggan: [
    [0, P.hulur],
    [0.6, P.hulur],
    [0.85, P.tadah],
    [2.25, P.tadah],
    [2.95, P.poket],
  ],
  kurier: [
    [0, K.poket],
    [0.5, K.ambil],
    [0.62, K.ambil],
    [1.15, K.poket],
    [1.35, K.poket],
    [1.95, K.ambil],
    [2.15, K.ambil],
    [2.6, K.poket],
  ],
  ambil: 0.56,
  simpan: 1.12,
  keluar: 1.36,
  beri: 2.05,
  habisKurier: 2.55,
  habis: 2.95,
} as const;
const TEPAT = {
  ...TUNAI,
  pelanggan: [
    [0, P.hulur],
    [0.62, P.hulur],
    [1.25, P.poket],
  ],
  habisKurier: 1.15,
  habis: 1.25,
} as const;
const QR = {
  pelanggan: [
    [0, P.hulur],
    [0.5, P.poket],
    [0.68, P.poket],
    [1.25, P.imbas],
    [2.7, P.imbas],
    [3.2, P.poket],
  ],
  kurier: [
    [0, K.poket],
    [0.4, K.poket],
    [0.95, K.qr],
    [2.9, K.qr],
    [3.4, K.poket],
  ],
} as const;

/** Barang yang bertukar tangan, dan masanya. Satu bagi setiap penerima. */
export class Pertukaran {
  readonly akar = new Group();
  private readonly wang = buatWang();
  private readonly baki = buatBaki();
  private readonly telefonKurier = buatTelefonBayar();
  private readonly telefonPelanggan = buatTelefonBayar();
  private hulur = 0;
  private t = 0;
  private id = 0;
  private readonly p: Pose = { titik: new Vector3(), putar: new Quaternion(), genggam: 0 };
  private readonly k: Pose = { titik: new Vector3(), putar: new Quaternion(), genggam: 0 };

  constructor() {
    this.akar.add(this.wang, this.baki, this.telefonKurier.akar, this.telefonPelanggan.akar);
    this.akar.name = NAMA_BAYAR;
    this.akar.matrixAutoUpdate = false;
    this.sembunyi();
  }

  buang() {
    this.telefonKurier.buang();
    this.telefonPelanggan.buang();
  }

  private sembunyi() {
    for (const o of this.akar.children) o.visible = false;
  }

  /** Letakkan barang pada tangan; `u` memindahkannya dari tangan pertama ke tangan kedua. */
  private pegang(o: Object3D, dari: Pose, di: typeof DI_TAPAK, ke?: Pose, di2?: typeof DI_TAPAK, u = 0) {
    o.visible = true;
    o.position.copy(di.titik).applyQuaternion(dari.putar).add(dari.titik);
    o.quaternion.copy(dari.putar).multiply(di.putar);
    if (!ke || !di2 || u <= 0) return;
    o.position.lerp(a.copy(di2.titik).applyQuaternion(ke.putar).add(ke.titik), u);
    o.quaternion.slerp(qa.copy(ke.putar).multiply(di2.putar), u);
  }

  /**
   * Majukan satu bingkai. `menunggu`: pelanggan berdiri menghulur wang; `boleh`: dia masih di hadapan kurier.
   * `jarak` ialah jarak kedua-duanya. Pulangkan benar jika tangan kanan pelanggan sedang digunakan.
   */
  kemas(dt: number, g: Object3D, menunggu: boolean, boleh: boolean, jarak = 0.8): boolean {
    this.sembunyi();
    // Bayaran yang dipilih sebelum pelanggan sampai menunggu dia menghulurkan tangan dahulu.
    const berjalan = boleh && bayar.id > 0 && this.hulur >= 1.1;
    if (berjalan && this.id !== bayar.id) {
      this.id = bayar.id;
      this.t = 0;
      bayar.bermula = performance.now();
    }
    if (!berjalan) this.id = 0;
    if (!menunggu && !(boleh && bayar.id > 0)) {
      this.hulur = 0;
      return false;
    }
    const { p, k } = this;
    let kurier = false;
    let habis = false;
    let pandang = false;
    if (!berjalan) {
      this.hulur += dt;
      jejak(p, this.hulur, HULUR, -1);
      if (this.hulur > 0.34) {
        isiWang(this.wang);
        this.pegang(this.wang, p, DI_TAPAK);
      }
      pandang = this.hulur > 0.3 && this.hulur < 2.5;
    } else {
      this.t += dt;
      const t = this.t;
      if (bayar.cara === "tunai") {
        const m = bayar.baki > 0 ? TUNAI : TEPAT;
        jejak(p, t, m.pelanggan, -1);
        jejak(k, t, m.kurier, 1);
        kurier = t < m.habisKurier;
        habis = t >= m.habis;
        if (t < m.simpan) this.pegang(this.wang, p, DI_TAPAK, k, BAWAH_JARI, lembut(t, m.ambil - 0.06, m.ambil + 0.06));
        if (bayar.baki > 0 && t > m.keluar && !habis) {
          isiBaki(this.baki, bayar.baki);
          this.pegang(this.baki, k, BAWAH_JARI, p, DI_TAPAK, lembut(t, m.beri - 0.08, m.beri + 0.08));
        }
      } else {
        jejak(p, t, QR.pelanggan, -1);
        jejak(k, t, QR.kurier, 1);
        kurier = t < 3.35;
        habis = t >= 3.2;
        if (t < 0.45) this.pegang(this.wang, p, DI_TAPAK);
        else if (t > 0.6 && !habis) {
          this.telefonPelanggan.lukis("imbas", bayar.jumlah);
          this.pegang(this.telefonPelanggan.akar, p, TELEFON);
        }
        if (t > 0.42 && kurier) {
          this.telefonKurier.lukis(bayar.siap ? "siap" : "qr", bayar.jumlah);
          this.pegang(this.telefonKurier.akar, k, TELEFON);
        }
      }
      pandang = !habis;
    }
    // Ruang pelanggan ke dunia; jarak lebih daripada biasa dikongsi oleh kedua-dua lengan.
    const lebih = jarak - 0.8;
    g.updateWorldMatrix(true, false);
    this.akar.matrix.copy(g.matrixWorld);
    this.akar.matrixWorldNeedsUpdate = true;
    g.getWorldQuaternion(qa);
    for (const [dari, ke] of [
      [p, tanganBayar.pelanggan],
      [k, tanganBayar.kurier],
    ]) {
      ke.titik.copy(dari.titik);
      ke.titik.z += lebih * MathUtils.clamp(dari.titik.z / 0.8, 0, 1);
      ke.titik.applyMatrix4(g.matrixWorld);
      ke.putar.copy(qa).multiply(dari.putar);
      ke.genggam = dari.genggam;
    }
    for (const o of this.akar.children) o.position.z += lebih * MathUtils.clamp(o.position.z / 0.8, 0, 1);
    tanganBayar.lebar = berjalan && bayar.cara === "qr";
    tanganBayar.tumpu.set(TEMU[0], TEMU[1], TEMU[2] + lebih / 2).applyMatrix4(g.matrixWorld);
    if (pandang) tanganBayar.tumpuHingga = performance.now() + 200;
    if (kurier) tanganBayar.masaKurier = performance.now();
    return !habis;
  }
}
