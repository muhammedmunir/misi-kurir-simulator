/** Menggabungkan bahagian kenderaan yang berbeza hanya pada warna, kekasaran dan logam menjadi satu jaring dan satu bahan. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Dikongsi semua kenderaan dan tidak pernah dibuang, supaya programnya disusun sekali sahaja. */
const bahanSatu = new THREE.MeshStandardMaterial({ vertexColors: true });
bahanSatu.name = "satu-bahan";
bahanSatu.customProgramCacheKey = () => "satu-bahan";
bahanSatu.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec2 sifat;\nvarying vec2 vSifat;\n")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSifat = sifat;\n");
  s.fragmentShader = s.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vSifat;\n")
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vSifat.x;\n")
    .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSifat.y;\n");
};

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

export function satukanBahan(akar: THREE.Group) {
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
      const asal = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      const h = new THREE.BufferGeometry();
      for (const n of ["position", "normal"]) h.setAttribute(n, asal.attributes[n]);
      h.applyMatrix4(m.matrix);
      const { color, roughness, metalness } = m.material;
      const n = h.attributes.position.count;
      const warna = new Float32Array(n * 3);
      const sifat = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        color.toArray(warna, i * 3);
        sifat.set([roughness, metalness], i * 2);
      }
      h.setAttribute("color", new THREE.BufferAttribute(warna, 3));
      h.setAttribute("sifat", new THREE.BufferAttribute(sifat, 2));
      return h;
    }),
  );
  if (!g) return;
  for (const m of calon) {
    akar.remove(m);
    m.geometry.dispose();
  }
  akar.add(new THREE.Mesh(g, bahanSatu));
}
