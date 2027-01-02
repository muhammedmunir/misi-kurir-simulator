import * as THREE from "three";
import type { JenisTopi } from "../jenis-topi";

/** Pusat tempurung kepala relatif kepada tulang `head`. */
const TENGKORAK = new THREE.Vector3(0, 0.108, 0.004);
const bertopi = new WeakMap<THREE.BufferGeometry, Map<JenisTopi, THREE.BufferGeometry>>();
/** Rambut di belakang tempurung yang lebih jauh daripada ini ialah ikatan ekor kuda. */
const EKOR_KUDA = -0.085;
/** Separuh paksi ruang dalam setiap topi, dari TENGKORAK; rambut yang melebihinya dimampatkan ke situ. */
const RUANG: Record<JenisTopi, readonly [number, number, number]> = {
  basikal: [0.098, 0.124, 0.132],
  terbuka: [0.108, 0.124, 0.134],
  penuh: [0.088, 0.1, 0.112],
};
/** Bibir belakang topi basikal: di atasnya rambut mesti berada di dalam, di bawahnya ia bebas terurai. */
const BIBIR_BELAKANG = -0.02;

/** Rambut dan topi kain dimampatkan ke dalam topi keledar supaya tidak menembusinya. */
export function geometriBertopi(
  m: THREE.SkinnedMesh,
  asal: THREE.BufferGeometry,
  jenis: JenisTopi,
): THREE.BufferGeometry {
  const semua = bertopi.get(asal) ?? new Map<JenisTopi, THREE.BufferGeometry>();
  bertopi.set(asal, semua);
  const sudah = semua.get(jenis);
  if (sudah) return sudah;
  const g = asal.clone();
  const p = g.attributes.position;
  const kepala = m.skeleton.bones.findIndex((b) => b.name === "head");
  const keTulang = m.skeleton.boneInverses[kepala].clone().multiply(m.bindMatrix);
  const kembali = keTulang.clone().invert();
  const { skinIndex, skinWeight } = g.attributes;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    let berat = 0;
    for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === kepala) berat += skinWeight.getComponent(i, k);
    if (berat < 0.5) continue;
    v.fromBufferAttribute(p, i).applyMatrix4(keTulang).sub(TENGKORAK);
    if (v.z < EKOR_KUDA && v.y < 0.03) {
      // Ikatan ekor kuda diselit ke bawah bibir topi, kemudian terurai di tengkuk.
      if (jenis === "basikal") {
        const bebas = THREE.MathUtils.smoothstep(-v.y, -BIBIR_BELAKANG, 0.1) * 0.06;
        v.z = Math.max(v.z, -RUANG.basikal[2] - bebas);
      } else v.z = Math.min(EKOR_KUDA + 0.02, v.z + 0.052);
      p.setXYZ(i, ...v.add(TENGKORAK).applyMatrix4(kembali).toArray());
      continue;
    }
    if (v.y < -0.01) continue;
    const [rx, ry, rz] = RUANG[jenis];
    const k = 1 / Math.max(Math.hypot(v.x / rx, v.y / ry, v.z / rz), 1e-3);
    if (k >= 1) continue;
    v.multiplyScalar(k).add(TENGKORAK).applyMatrix4(kembali);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  semua.set(jenis, g);
  return g;
}

let telefon: THREE.Mesh | undefined;
/** Telefon dalam tapak tangan kanan. */
export function buatTelefon(): THREE.Object3D {
  if (!telefon) {
    const badan = new THREE.BoxGeometry(0.009, 0.15, 0.073);
    telefon = new THREE.Mesh(badan, new THREE.MeshStandardMaterial({ color: "#15171a", roughness: 0.18 }));
    const skrin = new THREE.Mesh(
      new THREE.PlaneGeometry(0.066, 0.142).rotateY(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: "#20262a",
        emissive: "#dfe9ee",
        emissiveIntensity: 0.7,
        roughness: 0.15,
      }),
    );
    skrin.position.x = -0.0048;
    telefon.add(skrin);
    telefon.position.set(0.034, -0.105, 0.012);
  }
  return telefon.clone();
}

let cawan: THREE.Mesh | undefined;
/** Cawan kertas dalam genggaman kanan. */
export function buatCawan(): THREE.Object3D {
  if (!cawan) {
    const badan = new THREE.CylinderGeometry(0.038, 0.029, 0.105, 18);
    cawan = new THREE.Mesh(badan, new THREE.MeshStandardMaterial({ color: "#e9e2d3", roughness: 0.75 }));
    cawan.position.set(0.045, -0.085, 0.02);
    cawan.rotation.x = Math.PI / 2;
  }
  return cawan.clone();
}
