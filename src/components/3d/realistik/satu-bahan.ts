/** Menggabungkan bahagian kenderaan yang berbeza hanya pada warna, kekasaran dan logam menjadi satu jaring dan satu bahan. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Bahan yang membaca warna, kekasaran dan logam daripada bucu. Semua salinannya berkongsi satu program. */
export function buatBahanSatu() {
  const bahan = new THREE.MeshStandardMaterial({ vertexColors: true });
  bahan.name = "satu-bahan";
  bahan.customProgramCacheKey = () => "satu-bahan";
  bahan.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 sifat;\nvarying vec2 vSifat;\n")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSifat = sifat;\n");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSifat;\n")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vSifat.x;\n")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSifat.y;\n");
  };
  return bahan;
}
/** Dikongsi semua kenderaan dan tidak pernah dibuang, supaya programnya disusun sekali sahaja. */
const bahanSatu = buatBahanSatu();

/** Bahan biasa sahaja: tiada gambar, pancaran, lutsinar atau lapisan licin. */
const biasa = (b: THREE.Material | THREE.Material[]): b is THREE.MeshStandardMaterial =>
  b instanceof THREE.MeshStandardMaterial &&
  !(b instanceof THREE.MeshPhysicalMaterial) &&
  !b.map &&
  !b.bumpMap &&
  !b.normalMap &&
  !b.transparent &&
  b.side === THREE.FrontSide &&
  b.emissive.getHex() === 0;

/** Geometri dengan warna, kekasaran dan logamnya sendiri; semuanya berkongsi satu bahan. */
export interface Kemasan {
  g: THREE.BufferGeometry;
  warna: string;
  kasar: number;
  logam: number;
}

/** Cantum terus menjadi satu jaring. Geometri asal dibuang. */
export function cantumKemasan(senarai: Kemasan[]): THREE.Mesh {
  const g = mergeGeometries(
    senarai.map(({ g, warna, kasar, logam }) => {
      if (!g.attributes.normal) g.computeVertexNormals();
      const h = berwarna(g, new THREE.Color(warna), kasar, logam);
      g.dispose();
      return h;
    }),
  );
  return new THREE.Mesh(g, bahanSatu);
}

function berwarna(asal: THREE.BufferGeometry, color: THREE.Color, kasar: number, logam: number) {
  const penuh = asal.index ? asal.toNonIndexed() : asal.clone();
  const h = new THREE.BufferGeometry();
  for (const n of ["position", "normal"]) h.setAttribute(n, penuh.attributes[n]);
  const n = h.attributes.position.count;
  // Segi tiga tanpa keluasan tiada arah; arah sifar menjadi NaN pada GPU telefon dan menghitamkan skrin.
  const { normal } = h.attributes;
  for (let i = 0; i < n; i++)
    if (!(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) > 0.5)) normal.setXYZ(i, 0, 1, 0);
  const warna = new Float32Array(n * 3);
  const sifat = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    color.toArray(warna, i * 3);
    sifat.set([kasar, logam], i * 2);
  }
  h.setAttribute("color", new THREE.BufferAttribute(warna, 3));
  h.setAttribute("sifat", new THREE.BufferAttribute(sifat, 2));
  return h;
}

export function satukanBahan(akar: THREE.Group, bahan: THREE.Material = bahanSatu) {
  const calon = akar.children.filter(
    (o): o is THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> =>
      o instanceof THREE.Mesh &&
      !(o instanceof THREE.InstancedMesh) &&
      !o.children.length &&
      o.userData.noShadow !== true &&
      biasa(o.material),
  );
  if (calon.length < 2) return;
  const g = mergeGeometries(
    calon.map((m) => {
      m.updateMatrix();
      const { color, roughness, metalness } = m.material;
      return berwarna(m.geometry, color, roughness, metalness).applyMatrix4(m.matrix);
    }),
  );
  if (!g) return;
  for (const m of calon) {
    akar.remove(m);
    m.geometry.dispose();
  }
  akar.add(new THREE.Mesh(g, bahan));
}
