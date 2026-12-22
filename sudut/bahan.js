import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Hingar disimpan dalam satu tekstur berulang (R = fbm lima oktaf, G = hingar asas).
 * Mengiranya dalam setiap shader menjadikan penyusunan D3D11 memakan masa belasan saat.
 */
function teksturBunyi() {
  const SEL = 64;
  const N = 1024;
  const r = rawak(2025);
  const kisi = Float32Array.from({ length: SEL * 16 * SEL * 16 }, () => r());
  const nilai = (x, y, sel) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    let [u, v] = [x - i, y - j];
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const k = (a, b) => kisi[((b + sel) % sel) * SEL * 16 + ((a + sel) % sel)];
    return (k(i, j) * (1 - u) + k(i + 1, j) * u) * (1 - v) + (k(i, j + 1) * (1 - u) + k(i + 1, j + 1) * u) * v;
  };
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let jumlah = 0;
      let asas = 0;
      for (let o = 0; o < 5; o++) {
        const sel = SEL << o;
        const n = nilai((x / N) * sel, (y / N) * sel, sel);
        if (o === 0) asas = n;
        jumlah += n * 0.5 ** (o + 1);
      }
      d.set([jumlah * 255, asas * 255, 0, 255], (y * N + x) * 4);
    }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const petaBunyi = { value: teksturBunyi() };

const BUNYI_GLSL = `
  uniform sampler2D petaBunyi;
  float cincang(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float bunyi(vec2 p){ return texture2D(petaBunyi, p / 64.0).g; }
  float fbm(vec2 p){ return texture2D(petaBunyi, p / 64.0).r; }
`;

const pemuat = new THREE.TextureLoader();
let anisotropi = 8;
export const tetapAnisotropi = (n) => {
  anisotropi = n;
};

function tekstur(url, warna) {
  const t = pemuat.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropi;
  if (warna) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Tambah kedudukan dunia (vW) dan normal dunia kepada bahan, kemudian suntik kod warna dan permukaan. */
export function suntik(
  bahan,
  {
    atas = "",
    warna = "",
    kasar = "",
    normal = "",
    pancar = "",
    bucuAtas = "",
    bucu = "",
    tajam = false,
    seragam = {},
  },
) {
  bahan.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, seragam, { petaBunyi });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vW; varying vec3 vNW;\n${bucuAtas}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${bucu}`)
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        { vec4 w = vec4(transformed, 1.0); vec3 n = objectNormal;
          #ifdef USE_INSTANCING
            w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
          #endif
          vW = (modelMatrix * w).xyz; vNW = normalize(mat3(modelMatrix) * n); }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vW; varying vec3 vNW;\n${BUNYI_GLSL}\n${atas}`)
      .replace(
        "#include <map_fragment>",
        tajam ? "diffuseColor *= texture2D(map, vMapUv, -1.6);" : "#include <map_fragment>",
      )
      .replace("#include <color_fragment>", `#include <color_fragment>\n${warna}`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n${kasar}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${normal}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${pancar}`);
  };
  bahan.customProgramCacheKey = () => atas + warna + kasar + normal + pancar + bucuAtas + bucu + tajam;
  return bahan;
}

/** Set tekstur Poly Haven; `meter` ialah lebar satu ulangan. UV geometri mestilah dalam meter. */
export function pbr(nama, meter, pilihan = {}) {
  const map = tekstur(`aset/tex/${nama}_Diffuse.webp`, true);
  const normalMap = tekstur(`aset/tex/${nama}_nor_gl.webp`);
  const arm = tekstur(`aset/tex/${nama}_arm.webp`);
  for (const t of [map, normalMap, arm]) t.repeat.setScalar(1 / meter);
  return new THREE.MeshStandardMaterial({
    map,
    normalMap,
    roughnessMap: arm,
    metalnessMap: arm,
    aoMap: arm,
    metalness: 1,
    roughness: 1,
    vertexColors: true,
    ...pilihan,
  });
}

/** UV dalam meter mengikut paksi dominan normal, supaya tekstur sama saiz pada semua kotak. */
export function uvDunia(g) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [ax, ay, az] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    if (ay > ax && ay > az) uv.set([x, z], i * 2);
    else if (ax > az) uv.set([z, y], i * 2);
    else uv.set([x, y], i * 2);
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

const putih = new THREE.Color("#ffffff");

/** Kumpul bahagian statik mengikut bahan, kemudian gabung menjadi satu jaringan setiap bahan. */
export class Pembina {
  constructor() {
    this.bakul = new Map();
  }
  tambah(bahan, g, warna = putih, { uv = true } = {}) {
    let h = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(h.attributes)) if (!["position", "normal", "uv"].includes(k)) h.deleteAttribute(k);
    if (uv) h = uvDunia(h);
    const c = warna instanceof THREE.Color ? warna : new THREE.Color(warna);
    const n = h.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    h.setAttribute("color", new THREE.BufferAttribute(a, 3));
    if (!this.bakul.has(bahan)) this.bakul.set(bahan, []);
    this.bakul.get(bahan).push(h);
    return this;
  }
  /** Kotak berpusat pada (x, y, z). */
  kotak(bahan, w, h, d, x, y, z, warna, rotY = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rotY) g.rotateY(rotY);
    return this.tambah(bahan, g.translate(x, y, z), warna);
  }
  siap(induk, { buang = true, terima = true } = {}) {
    const hasil = [];
    for (const [bahan, senarai] of this.bakul) {
      const m = new THREE.Mesh(mergeGeometries(senarai), bahan);
      m.castShadow = buang;
      m.receiveShadow = terima;
      induk.add(m);
      hasil.push(m);
    }
    this.bakul.clear();
    return hasil;
  }
}

export function rawak(benih) {
  let a = benih >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function kanvas(w, h, lukis, warna = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  lukis(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = anisotropi;
  if (warna) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
