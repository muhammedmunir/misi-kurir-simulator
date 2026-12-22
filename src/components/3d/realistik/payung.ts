import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const RUSUK = 8;
const JEJARI = 0.54;
const TINGGI = 0.23;
/** Panjang batang dari genggaman ke puncak kanopi. */
export const BATANG = 0.93;
const KAIN = ["#1d2733", "#8c2a26", "#24504a", "#2c4a78", "#c79a3c", "#4b3a5c", "#d8d2c4", "#1f2022"].map(
  (w) => new THREE.Color(w),
);

/** Kanopi lapan panel; tepi setiap panel melengkung ke dalam di antara dua rusuk. Puncak pada y = 0. */
function kanopi(): THREE.BufferGeometry {
  const p: number[] = [];
  const titik = (panel: number, u: number, t: number) => {
    const a = ((panel + u) / RUSUK) * Math.PI * 2;
    const kendur = Math.sin(u * Math.PI);
    const r = JEJARI * t * (1 - 0.075 * kendur * t);
    return [Math.sin(a) * r, -TINGGI * t ** 2.1 + 0.03 * kendur * t * t, Math.cos(a) * r];
  };
  const indeks: number[] = [];
  const [LEBAR, DALAM] = [4, 6];
  // Bucu tidak dikongsi antara panel, jadi kelim di setiap rusuk kekal tajam.
  for (let i = 0; i < RUSUK; i++)
    for (let k = 0; k <= DALAM; k++)
      for (let j = 0; j <= LEBAR; j++) {
        const a = p.length / 3;
        p.push(...titik(i, j / LEBAR, Math.max(0.02, k / DALAM)));
        if (k < DALAM && j < LEBAR) indeks.push(a, a + LEBAR + 1, a + LEBAR + 2, a, a + LEBAR + 2, a + 1);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(indeks);
  g.computeVertexNormals();
  return g;
}

/** Batang, rusuk, hulu melengkung dan hujung besi. Genggaman pada asalan, puncak pada y = BATANG. */
function rangka(): THREE.BufferGeometry {
  const bahagian: THREE.BufferGeometry[] = [
    new THREE.CylinderGeometry(0.0055, 0.0055, BATANG, 7).translate(0, BATANG / 2, 0),
    new THREE.CylinderGeometry(0.004, 0.006, 0.055, 7).translate(0, BATANG + 0.025, 0),
    new THREE.CylinderGeometry(0.013, 0.013, 0.15, 9),
    new THREE.TorusGeometry(0.03, 0.012, 7, 12, Math.PI).rotateX(Math.PI).translate(0.03, -0.075, 0),
  ];
  return mergeGeometries(bahagian.map((g) => g.toNonIndexed()));
}

const m = new THREE.Matrix4();
const skala = new THREE.Vector3();
const kedudukan = new THREE.Vector3();
const q = new THREE.Quaternion();
const putar = new THREE.Quaternion();
const ATAS = new THREE.Vector3(0, 1, 0);

/** Semua payung dilukis dalam dua lukisan. */
export class Payung {
  readonly akar = new THREE.Group();
  private readonly kain: THREE.InstancedMesh;
  private readonly besi: THREE.InstancedMesh;

  constructor(private readonly had: number) {
    const cat = new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide });
    this.kain = new THREE.InstancedMesh(kanopi(), cat, had);
    this.besi = new THREE.InstancedMesh(
      rangka(),
      new THREE.MeshStandardMaterial({ color: "#23262a", roughness: 0.4, metalness: 0.4 }),
      had,
    );
    for (let i = 0; i < had; i++) this.kain.setColorAt(i, KAIN[i % KAIN.length]);
    this.akar.name = "payung";
    for (const x of [this.kain, this.besi]) {
      x.count = 0;
      x.frustumCulled = false;
      this.akar.add(x);
    }
    this.kain.castShadow = true;
  }

  mula() {
    this.kain.count = this.besi.count = 0;
  }

  /** `buka` 0–1. Kain dilipat rapat ke batang sebelum dibuka. */
  tambah(tangan: THREE.Vector3, puncak: THREE.Vector3, buka: number, i: number) {
    const n = this.kain.count;
    if (n >= this.had || buka < 0.02) return;
    const arah = kedudukan.subVectors(puncak, tangan).normalize();
    q.setFromUnitVectors(ATAS, arah).multiply(putar.setFromAxisAngle(ATAS, i * 1.7));
    this.besi.setMatrixAt(n, m.compose(tangan, q, skala.setScalar(1)));
    const lebar = 0.08 + 0.92 * buka;
    const hujung = kedudukan.multiplyScalar(BATANG).add(tangan);
    this.kain.setMatrixAt(n, m.compose(hujung, q, skala.set(lebar, 1 + (1 - buka) * 1.6, lebar)));
    this.kain.setColorAt(n, KAIN[(i * 5) % KAIN.length]);
    this.kain.count = this.besi.count = n + 1;
  }

  siap() {
    this.kain.instanceMatrix.needsUpdate = this.besi.instanceMatrix.needsUpdate = true;
    if (this.kain.instanceColor) this.kain.instanceColor.needsUpdate = true;
  }

  buang() {
    for (const x of [this.kain, this.besi]) {
      x.geometry.dispose();
      (x.material as THREE.Material).dispose();
      x.dispose();
    }
  }
}
