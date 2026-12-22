import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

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

let topi: THREE.Group | undefined;
/** Topi keledar separuh muka dengan visor gelap; geometri dan bahan dikongsi semua penunggang. */
export function buatTopi(): THREE.Object3D {
  if (!topi) {
    topi = new THREE.Group();
    const cat = new THREE.MeshPhysicalMaterial({
      color: "#c98a10",
      roughness: 0.28,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      side: THREE.DoubleSide,
    });
    const hitam = new THREE.MeshStandardMaterial({ color: "#17181a", roughness: 0.6, side: THREE.DoubleSide });
    const kubah = new THREE.SphereGeometry(0.128, 40, 26, 0, Math.PI * 2, 0, 2.02);
    const p = kubah.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      // Bahagian muka dibuka, bahagian belakang menutup tengkuk.
      p.setXYZ(i, x * 0.94, Math.max(y, -0.055 + Math.max(0, z / 0.128) * 0.085), z * 1.12);
    }
    kubah.computeVertexNormals();
    const tali = [-1, 1].map((s) =>
      new THREE.BoxGeometry(0.004, 0.12, 0.018).rotateZ(s * -0.22).translate(s * 0.098, -0.09, 0.012),
    );
    const jalur = new THREE.TorusGeometry(0.13, 0.006, 8, 44).rotateX(Math.PI / 2).scale(0.94, 1, 1.12);
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.139, 30, 12, 0.3, Math.PI - 0.6, 1.33, 0.62)
        .scale(0.96, 1, 1.14)
        .translate(0, 0.012, 0),
      new THREE.MeshPhysicalMaterial({
        color: "#26313a",
        transparent: true,
        opacity: 0.42,
        roughness: 0.05,
        side: THREE.DoubleSide,
      }),
    );
    topi.add(
      new THREE.Mesh(kubah, cat),
      new THREE.Mesh(mergeGeometries([jalur.translate(0, 0.031, 0), ...tali]), hitam),
      visor,
    );
    topi.position.set(0, 0.112, 0.008);
    topi.rotation.x = 0.03;
  }
  return topi.clone();
}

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
