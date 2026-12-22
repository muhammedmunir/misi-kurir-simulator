import * as THREE from "three";

/** Pusat tempurung kepala relatif kepada tulang `head`. */
const TENGKORAK = new THREE.Vector3(0, 0.108, 0.004);
const bertopi = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

/** Rambut dan topi kain dimampatkan ke dalam topi keledar supaya tidak menembusinya. */
export function geometriBertopi(m: THREE.SkinnedMesh, asal: THREE.BufferGeometry): THREE.BufferGeometry {
  const sudah = bertopi.get(asal);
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
    if (v.y < -0.01) continue;
    const k = 0.1 / Math.max(Math.hypot(v.x / 0.88, v.y, v.z / 1.12), 1e-3);
    if (k >= 1) continue;
    v.multiplyScalar(k).add(TENGKORAK).applyMatrix4(kembali);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  bertopi.set(asal, g);
  return g;
}

let topi: THREE.Object3D | undefined;
/** Terima model topi keledar yang sudah dimuat; dipanggil sebelum penunggang pertama dibina. */
export function sediaTopi(adegan: THREE.Object3D) {
  if (topi) return;
  topi = adegan.clone();
  topi.position.set(0, 0.098, 0.012);
  topi.rotation.x = 0.05;
}

/** Topi keledar penuh dengan visor gelap; geometri dan bahan dikongsi semua penunggang. */
export const buatTopi = (): THREE.Object3D => topi?.clone() ?? new THREE.Group();

let telefon: THREE.Mesh | undefined;
/** Telefon dalam tapak tangan kanan. */
export function buatTelefon(): THREE.Object3D {
  if (!telefon) {
    const badan = new THREE.BoxGeometry(0.009, 0.15, 0.073);
    telefon = new THREE.Mesh(badan, new THREE.MeshStandardMaterial({ color: "#15171a", roughness: 0.18 }));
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
