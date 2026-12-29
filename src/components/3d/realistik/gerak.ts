import * as THREE from "three";

/** Klip dalam `gerak-l.glb` dan `gerak-p.glb`; `sudut/alat/susun-watak.mjs` membinanya. */
export type NamaKlip =
  | "diam"
  | "toleh"
  | "jalan"
  | "santai"
  | "lari"
  | "duduk"
  | "cakap"
  | "dengar"
  | "lambai"
  | "telefon"
  | "mesej"
  | "minum"
  | "ketuk"
  | "silang"
  | "jatuh"
  | "bangun";

export type TulangWatak = Record<string, THREE.Object3D>;

const [a, b, c, d, e, f] = Array.from({ length: 6 }, () => new THREE.Vector3());
const [q1, q2, q3] = Array.from({ length: 3 }, () => new THREE.Quaternion());
const Y = new THREE.Vector3(0, 1, 0);

/** Putar tulang dalam ruang dunia; induk mesti sudah dikemas kini. */
function putar(tulang: THREE.Object3D, dari: THREE.Vector3, ke: THREE.Vector3) {
  q1.setFromUnitVectors(dari.normalize(), ke.normalize());
  tulang.getWorldQuaternion(q2);
  (tulang.parent as THREE.Object3D).getWorldQuaternion(q3).invert();
  tulang.quaternion.copy(q3.multiply(q1.multiply(q2)));
  tulang.updateWorldMatrix(false, true);
}

/** IK kaki yang mengekalkan arah lutut klip, dipusing separuh jalan apabila tapak dikunci pada arah lain. */
export function ikKaki(
  paha: THREE.Object3D,
  lutut: THREE.Object3D,
  buku: THREE.Object3D,
  sasar: THREE.Vector3,
  pusing: number,
  condong: number,
) {
  buku.getWorldQuaternion(q3);
  const tapak = new THREE.Quaternion().copy(q3);
  const A = a.setFromMatrixPosition(paha.matrixWorld);
  const B = b.setFromMatrixPosition(lutut.matrixWorld);
  const C = c.setFromMatrixPosition(buku.matrixWorld);
  const l1 = A.distanceTo(B);
  const l2 = B.distanceTo(C);
  const arah = d.subVectors(sasar, A);
  const jarak = Math.min(arah.length(), (l1 + l2) * 0.9985);
  arah.normalize();
  const k = (l1 * l1 - l2 * l2 + jarak * jarak) / (2 * jarak);
  const h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  const kutub = e.subVectors(B, A);
  kutub.addScaledVector(f.subVectors(C, A).normalize(), -kutub.dot(f));
  // Kaki hampir lurus tidak mempunyai arah lutut yang jelas; condongkan ke hadapan pinggul supaya lutut tidak terpusing.
  const induk = (paha.parent as THREE.Object3D).matrixWorld.elements;
  kutub.addScaledVector(f.set(induk[8], induk[9], induk[10]).normalize(), 0.04).applyAxisAngle(Y, pusing / 2);
  kutub.addScaledVector(arah, -kutub.dot(arah)).normalize();
  const lututBaru = kutub.multiplyScalar(h).addScaledVector(arah, k);
  const hujung = arah.multiplyScalar(jarak).add(A);
  putar(paha, B.sub(A), lututBaru);
  B.setFromMatrixPosition(lutut.matrixWorld);
  putar(lutut, C.setFromMatrixPosition(buku.matrixWorld).sub(B), hujung.sub(B));
  tapak.premultiply(q1.setFromAxisAngle(Y, pusing));
  if (condong) tapak.multiply(q2.setFromAxisAngle(f.set(1, 0, 0), condong));
  lutut.getWorldQuaternion(q3).invert();
  buku.quaternion.copy(q3.multiply(tapak));
  buku.updateWorldMatrix(false, true);
}

const sudut = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));

interface Tapak {
  kunci: THREE.Vector3;
  arah: number;
  pegang: boolean;
  /** Dilepaskan awal dalam pijakan ini; tidak dikunci semula sehingga kaki terangkat. */
  lepas: boolean;
  alih: THREE.Vector3;
  pusing: number;
  /** Masa langkah pembetulan, −1 apabila tiada. */
  langkah: number;
  dari: THREE.Vector3;
  dariPusing: number;
}

const MASA_LANGKAH = 0.3;
const HAD_ALIH = 0.09;
/** Tapak yang tertinggal lebih jauh daripada ini semasa bergerak dilepaskan; badan tidak ditarik turun mengejarnya. */
const HAD_TINGGAL = 0.13;
const HAD_TURUN = { berdiri: 0.1, bergerak: 0.035 };
const HAD_PUSING = 0.45;

const dalam = (fasa: number, [mula, akhir]: readonly [number, number]) => {
  const x = fasa - mula - Math.floor(fasa - mula);
  return x < akhir - mula;
};

/**
 * Kaki yang memijak dikunci pada titik dunia supaya tidak menggelongsor walaupun kelajuan, pusingan atau campuran
 * klip tidak tepat. Apabila berdiri dan titik itu jauh daripada pose, kaki melangkah semula satu demi satu; itulah
 * langkah berhenti dan langkah berpusing.
 */
export class KunciKaki {
  private tapak: Tapak[] = [1, -1].map(() => ({
    kunci: new THREE.Vector3(),
    arah: 0,
    pegang: false,
    lepas: false,
    alih: new THREE.Vector3(),
    pusing: 0,
    langkah: -1,
    dari: new THREE.Vector3(),
    dariPusing: 0,
  }));
  private turun = 0;
  private kakiAkhir = 1;
  private readonly kaki: { paha: THREE.Object3D; lutut: THREE.Object3D; buku: THREE.Object3D; jari: THREE.Object3D }[];
  private readonly pinggul: THREE.Object3D;
  private readonly panjang: number;

  constructor(t: TulangWatak) {
    this.kaki = [1, -1].map((s) => ({
      paha: t[`hip${s}`],
      lutut: t[`knee${s}`],
      buku: t[`ankle${s}`],
      jari: t[`toe${s}`],
    }));
    this.pinggul = t.pelvis;
    this.panjang = (Math.abs(t.knee1.position.y) + Math.abs(t.ankle1.position.y)) * 0.997;
  }

  lepas() {
    this.turun = 0;
    for (const t of this.tapak) {
      t.pegang = t.lepas = false;
      t.langkah = -1;
      t.pusing = 0;
      t.alih.set(0, 0, 0);
    }
  }

  /** Titik dunia bebola kaki yang sedang dikunci; digunakan oleh ujian gelongsor. */
  titik(): (THREE.Vector3 | null)[] {
    return this.tapak.map((t) => (t.pegang && t.langkah < 0 ? t.kunci : null));
  }

  /** `tempoh` ialah tempoh memijak kaki kiri dan kanan dalam fasa bersama; null apabila berdiri. */
  kemas(
    dt: number,
    fasa: number,
    tempoh: readonly [readonly [number, number], readonly [number, number]] | null,
    tanah?: (x: number, z: number) => number,
    /** Berapa meter pinggul sudah direndahkan oleh pose; tapak kaki kekal di tanah dan lutut yang membengkok. */
    rendah = 0,
  ) {
    const data = this.kaki.map((k, i) => {
      const t = this.tapak[i];
      const jari = new THREE.Vector3().setFromMatrixPosition(k.jari.matrixWorld);
      const buku = new THREE.Vector3().setFromMatrixPosition(k.buku.matrixWorld);
      const arah = Math.atan2(jari.x - buku.x, jari.z - buku.z);
      const pijak = !tempoh || dalam(fasa, tempoh[i]);
      if (!pijak || !tempoh) t.lepas = false;
      if (pijak && !t.pegang && !t.lepas) {
        t.pegang = true;
        t.kunci.copy(jari).add(t.alih);
        t.arah = arah + t.pusing;
      }
      if (!pijak || (tempoh && t.langkah >= 0)) {
        if (!pijak) t.pegang = false;
        t.langkah = -1;
      }
      return { jari, buku, arah, angkat: 0 };
    });
    for (const [i, t] of this.tapak.entries()) {
      const x = data[i];
      if (!t.pegang) {
        const r = Math.exp(-11 * dt);
        t.alih.multiplyScalar(r);
        t.pusing *= r;
        continue;
      }
      if (t.langkah >= 0) {
        t.langkah += dt / MASA_LANGKAH;
        const p = Math.min(1, t.langkah);
        const s = p * p * (3 - 2 * p);
        t.alih.copy(t.dari).multiplyScalar(1 - s);
        t.pusing = t.dariPusing * (1 - s);
        x.angkat = 0.055 * Math.sin(Math.PI * p) * Math.min(1, 0.45 + t.dari.length() * 3);
        if (p === 1) {
          t.langkah = -1;
          t.kunci.copy(x.jari);
          t.arah = x.arah;
        }
        continue;
      }
      t.alih.set(t.kunci.x - x.jari.x, 0, t.kunci.z - x.jari.z);
      t.pusing = sudut(t.arah - x.arah);
      if (tempoh) {
        // Pusingan tajam semasa bergerak: tapak berpusing pada bebola kaki, bukan diseret.
        const lebih = Math.abs(t.pusing) - 0.7;
        if (lebih > 0) t.arah -= Math.sign(t.pusing) * lebih;
        if (t.alih.length() > HAD_TINGGAL) {
          t.pegang = false;
          t.lepas = true;
        }
      }
    }
    if (!tempoh && this.tapak.every((t) => t.langkah < 0)) {
      const perlu = this.tapak.map((t) => Math.max(t.alih.length() / HAD_ALIH, Math.abs(t.pusing) / HAD_PUSING));
      let i = perlu[0] > perlu[1] ? 0 : 1;
      if (perlu[1 - i] > 1 && this.kakiAkhir === i) i = 1 - i;
      if (perlu[i] > 1) {
        const t = this.tapak[i];
        t.langkah = 0;
        t.dari.copy(t.alih);
        t.dariPusing = t.pusing;
        this.kakiAkhir = i;
      }
    }

    // Pinggul turun sedikit apabila kaki yang dikunci hampir melebihi jangkauan.
    let perluTurun = 0;
    const aras = tanah?.(this.pinggul.matrixWorld.elements[12], this.pinggul.matrixWorld.elements[14]) ?? 0;
    const sasar = data.map((x, i) => {
      const t = this.tapak[i];
      const s = x.buku.sub(x.jari).applyAxisAngle(Y, t.pusing).add(x.jari).add(t.alih);
      s.y += x.angkat + rendah;
      if (tanah) s.y += THREE.MathUtils.clamp(tanah(s.x, s.z) - aras, -0.14, 0.14);
      const h = a.setFromMatrixPosition(this.kaki[i].paha.matrixWorld);
      const datar = Math.hypot(s.x - h.x, s.z - h.z);
      if (t.pegang)
        perluTurun = Math.max(perluTurun, h.y - s.y - Math.sqrt(Math.max(0.09, this.panjang ** 2 - datar ** 2)));
      return s;
    });
    const sasarTurun = Math.min(perluTurun, tempoh ? HAD_TURUN.bergerak : HAD_TURUN.berdiri);
    this.turun = THREE.MathUtils.damp(this.turun, sasarTurun, sasarTurun > this.turun ? 45 : 14, dt);
    this.pinggul.position.y -= this.turun;
    this.pinggul.updateWorldMatrix(false, true);
    for (const [i, k] of this.kaki.entries()) {
      const { alih, pusing } = this.tapak[i];
      if (alih.lengthSq() + pusing * pusing + this.turun + data[i].angkat + Math.abs(rendah) < 1e-6 && !tanah) continue;
      ikKaki(k.paha, k.lutut, k.buku, sasar[i], pusing, data[i].angkat * 3);
    }
  }
}

/** Sebahagian putaran pergelangan dipindahkan ke lengan bawah, seperti tulang hasta sebenar. */
export function agihPuntiran(siku: THREE.Object3D, tangan: THREE.Object3D, bahagian = 0.6) {
  const q = tangan.quaternion;
  const puntir = sudut(2 * Math.atan2(q.y, q.w)) * bahagian;
  siku.quaternion.multiply(q1.setFromAxisAngle(Y, puntir));
  q.premultiply(q1.setFromAxisAngle(Y, -puntir));
  siku.updateWorldMatrix(false, true);
}
