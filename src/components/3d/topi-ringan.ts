/** Topi keledar rupa ringan: satu jejaring kecil yang disesuaikan dengan kepala watak, dengan cat yang sama. */
import { KOD_ASAL, gayaTopiDari } from "@/online/gaya-topi";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { HEX_VISOR, pasangCat } from "./cat-topi";
import type { JenisTopi } from "./jenis-topi";

const { degToRad, lerp, smoothstep } = THREE.MathUtils;
const ASAL: Record<JenisTopi, string> = { basikal: "#ebe7dc", terbuka: "#e0a312", penuh: "#b9bfc3" };

/** Permukaan pada bola unit; az 0 ialah hadapan, el 90 ialah ubun-ubun (darjah). */
function kisi(titik: (u: number, v: number) => [az: number, el: number, r: number], nu: number, nv: number) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [az, el, r] = titik(p.getX(i) + 0.5, p.getY(i) + 0.5);
    const [a, e] = [degToRad(az), degToRad(el)];
    p.setXYZ(i, r * Math.sin(a) * Math.cos(e), r * Math.sin(e), r * Math.cos(a) * Math.cos(e));
  }
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  return g;
}

function berwarna(g: THREE.BufferGeometry, warna: string, cat = 0) {
  const c = new THREE.Color(warna);
  const n = g.attributes.position.count;
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(Array(n).fill(c.toArray()).flat()), 3));
  return g.setAttribute("cat", new THREE.BufferAttribute(new Float32Array(n).fill(cat), 1));
}

const jauhDariMuka = (az: number) => Math.abs(((az + 540) % 360) - 180);
const BIBIR: Record<JenisTopi, (az: number) => number> = {
  basikal: (az) => 12 + 9 * Math.cos(degToRad(az)),
  terbuka: (az) => lerp(24, -44, smoothstep(jauhDariMuka(az), 48, 84)),
  penuh: () => -58,
};

function bina(jenis: JenisTopi, kod: string): THREE.BufferGeometry {
  const bibir = BIBIR[jenis];
  const visor = gayaTopiDari(kod).visor;
  const keliling = (u: number) => -180 + 360 * u;
  const bahagian = [
    berwarna(
      kisi((u, v) => [keliling(u), lerp(bibir(keliling(u)), 89.5, v), 1], 36, 12),
      "#ffffff",
      1,
    ),
    berwarna(
      kisi((u, v) => [keliling(u), bibir(keliling(u)) + lerp(-4, 3, v), 1.015], 36, 1),
      "#17181a",
    ),
  ];
  if (jenis === "basikal")
    for (const x of [-46, -16, 16, 46])
      bahagian.push(
        berwarna(
          kisi((u, v) => [x + lerp(-4, 4, v), lerp(30, 72, u), 1.012], 8, 1),
          "#17181a",
        ),
      );
  else if (jenis === "penuh" || visor !== "jernih")
    bahagian.push(
      berwarna(
        kisi((u, v) => [lerp(-62, 62, u), lerp(jenis === "penuh" ? -20 : 6, 28, v), 1.04], 16, 5),
        HEX_VISOR[visor].warna,
      ),
    );
  const g = mergeGeometries(bahagian);
  for (const b of bahagian) b.dispose();
  return g;
}

/** Kotak kepala dalam ruang ikatan rangka, dan matriks daripada ruang itu ke tulang kepala. */
function ukurKepala(akar: THREE.Object3D, kepala: THREE.Object3D): THREE.Matrix4 | null {
  const kotak = new THREE.Box3();
  const titik: THREE.Vector3[] = [];
  const v = new THREE.Vector3();
  let songsang: THREE.Matrix4 | undefined;
  let tetap: THREE.Box3 | undefined;
  akar.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const i = m.skeleton.bones.indexOf(kepala as THREE.Bone);
    if (i < 0) return;
    songsang = m.skeleton.boneInverses[i];
    tetap = m.geometry.userData.kepala;
    if (tetap) {
      kotak.copy(tetap);
      return;
    }
    const { position, skinIndex, skinWeight } = m.geometry.attributes;
    for (let k = 0; k < position.count; k++) {
      let berat = 0;
      for (let j = 0; j < 4; j++) if (skinIndex.getComponent(k, j) === i) berat += skinWeight.getComponent(k, j);
      if (berat > 0.6) {
        kotak.expandByPoint(v.fromBufferAttribute(position, k).applyMatrix4(m.bindMatrix));
        titik.push(v.clone());
      }
    }
  });
  if (!songsang || kotak.isEmpty()) return null;
  const saiz = kotak.getSize(v);
  // Sanggul dan ekor kuda memanjangkan kotak ke belakang; lebar kepala menentukan had panjangnya.
  const x = saiz.x * 0.56;
  const z = Math.min(saiz.z * 0.56, x * 1.22);
  const y = Math.max(x, z) * 1.04;
  const skala = new THREE.Vector3(x, y, z);
  const pusat = new THREE.Vector3((kotak.min.x + kotak.max.x) / 2, kotak.max.y - y * 0.94, kotak.max.z - z * 0.9);
  // Rambut di atas paras telinga mesti berada di dalam kulit topi.
  let luar = 1;
  for (const p of titik) if (p.y > pusat.y + y * 0.2) luar = Math.max(luar, p.sub(pusat).divide(skala).length());
  skala.multiplyScalar(Math.min(luar * 1.03, 1.24));
  return new THREE.Matrix4().multiplyMatrices(
    songsang,
    new THREE.Matrix4().compose(pusat, new THREE.Quaternion(), skala),
  );
}

/** Rambut, sanggul dan tudung yang terkeluar daripada topi ditekan ke dalamnya; bahagian di bawah bibir topi kekal. */
function muatkanRambut(akar: THREE.Object3D, p: Pakaian, jenis: JenisTopi | undefined) {
  if (!p.letak) return;
  const v = new THREE.Vector3();
  akar.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh || !m.geometry.userData.kepala) return;
    const i = m.skeleton.bones.indexOf(p.kepala as THREE.Bone);
    const { position, skinIndex, skinWeight } = m.geometry.attributes;
    m.geometry.userData.asal ??= new Float32Array(position.array);
    const asal: Float32Array = m.geometry.userData.asal;
    (position.array as Float32Array).set(asal);
    position.needsUpdate = true;
    if (!jenis) return;
    const keluar = new THREE.Matrix4().multiplyMatrices(
      m.skeleton.boneInverses[i].clone().invert(),
      p.letak as THREE.Matrix4,
    );
    const masuk = keluar.clone().invert();
    for (let k = 0; k < position.count; k++) {
      if (skinIndex.getX(k) !== i || skinWeight.getX(k) < 0.6) continue;
      v.fromBufferAttribute(position, k).applyMatrix4(masuk);
      const jauh = v.length();
      const az = THREE.MathUtils.radToDeg(Math.atan2(v.x, v.z));
      const el = THREE.MathUtils.radToDeg(Math.asin(v.y / jauh));
      if (jauh < 0.95 || el < BIBIR[jenis](az)) continue;
      v.multiplyScalar(0.95 / jauh).applyMatrix4(keluar);
      position.setXYZ(k, v.x, v.y, v.z);
    }
  });
}

/** Semua jenis topi berkongsi satu shader, jadi satu contoh cukup untuk menyusunnya di belakang skrin muat. */
export function meshTopi(jenis: JenisTopi, gaya: string): THREE.Mesh {
  const bahan = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, side: THREE.DoubleSide });
  pasangCat(bahan, gaya, ASAL[jenis], "atribut");
  const m = new THREE.Mesh(bina(jenis, gaya), bahan);
  m.name = "topi";
  m.castShadow = true;
  return m;
}

type Pakaian = { kepala: THREE.Object3D; letak: THREE.Matrix4 | null; mesh?: THREE.Mesh; kunci: string };
const pakaian = new WeakMap<THREE.Object3D, Pakaian>();

/** Pakaikan, tukar atau tanggalkan topi; dipanggil setiap bingkai selepas pose. */
export function pakaiTopiRingan(akar: THREE.Object3D, jenis: JenisTopi | undefined, gaya: string = KOD_ASAL): void {
  let p = pakaian.get(akar);
  if (!p) {
    if (!jenis) return;
    const kepala = akar.getObjectsByProperty("type", "Bone").find((b) => /head$/i.test(b.name));
    if (!kepala) return;
    p = { kepala, letak: ukurKepala(akar, kepala), kunci: "" };
    pakaian.set(akar, p);
  }
  const kunci = jenis ? `${jenis}:${gaya}` : "";
  if (kunci === p.kunci) return;
  p.kunci = kunci;
  muatkanRambut(akar, p, jenis);
  if (p.mesh) {
    p.mesh.removeFromParent();
    p.mesh.geometry.dispose();
    (p.mesh.material as THREE.Material).dispose();
    p.mesh = undefined;
  }
  if (!jenis || !p.letak) return;
  p.mesh = meshTopi(jenis, gaya);
  p.mesh.matrixAutoUpdate = false;
  p.mesh.matrix.copy(p.letak);
  p.kepala.add(p.mesh);
}
