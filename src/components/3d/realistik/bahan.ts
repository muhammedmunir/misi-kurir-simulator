import { assetUrl } from "@/lib/asset-url";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TELEFON } from "../rupa";
import { bersalji } from "../salji";
import { kecilkan } from "./tekstur-jimat";

export function rawak(benih: number) {
  let a = benih >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Hingar disimpan dalam satu tekstur berulang (R = fbm lima oktaf, G = hingar asas).
 * Mengiranya dalam setiap shader menjadikan penyusunan D3D11 memakan masa belasan saat.
 */
function teksturBunyi() {
  const SEL = 64;
  const N = 1024;
  const r = rawak(2025);
  const kisi = Float32Array.from({ length: SEL * 16 * SEL * 16 }, () => r());
  const LEBAR = SEL * 16;
  const jumlah = new Float64Array(N * N);
  const asas = new Float64Array(N * N);
  const kiri = new Int32Array(N);
  const kanan = new Int32Array(N);
  const pecahan = new Float64Array(N);
  for (let o = 0; o < 5; o++) {
    const sel = SEL << o;
    const kuat = 0.5 ** (o + 1);
    for (let x = 0; x < N; x++) {
      const v = (x / N) * sel;
      const i = Math.floor(v);
      const u = v - i;
      kiri[x] = i % sel;
      kanan[x] = (i + 1) % sel;
      pecahan[x] = u * u * (3 - 2 * u);
    }
    // Paksi x dan y memakai jadual yang sama.
    for (let y = 0; y < N; y++) {
      const [atas, bawah, v] = [kiri[y] * LEBAR, kanan[y] * LEBAR, pecahan[y]];
      for (let x = 0; x < N; x++) {
        const [a, b, u] = [kiri[x], kanan[x], pecahan[x]];
        const n =
          (kisi[atas + a] * (1 - u) + kisi[atas + b] * u) * (1 - v) +
          (kisi[bawah + a] * (1 - u) + kisi[bawah + b] * u) * v;
        if (o === 0) asas[y * N + x] = n;
        jumlah[y * N + x] += n * kuat;
      }
    }
  }
  const d = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) {
    d[k * 4] = jumlah[k] * 255;
    d[k * 4 + 1] = asas[k] * 255;
    d[k * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Nilai yang dikongsi semua bahan rupa baharu; dikemas kini sekali setiap bingkai. */
export const seragam = {
  petaBunyi: { value: teksturBunyi() as THREE.Texture },
  petaTanah: { value: null as THREE.Texture | null },
  masa: { value: 0 },
  angin: { value: 1 },
  /** Air di jalan 0–1. */
  basah: { value: 0 },
  hujan: { value: 0 },
  /** Lampu jalan 0–1. */
  lampu: { value: 0 },
  /** Minit dalam hari permainan; pintu gulung kedai mengikutinya. */
  minit: { value: 720 },
  /** Pecahan jarak pokok 3D sebelum bertukar kepada gambar. */
  dekatPokok: { value: 1 },
  pemain: { value: new THREE.Vector3() },
  arahMatahari: { value: new THREE.Vector3(0, 1, 0) },
  warnaMatahari: { value: new THREE.Color() },
};

const KEPALA = `
  uniform sampler2D petaBunyi, petaTanah;
  uniform float masa, angin, basah, hujan, lampu, minit, dekatPokok;
  uniform vec3 pemain, arahMatahari, warnaMatahari;
  float cincang(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float bunyi(vec2 p){ return texture2D(petaBunyi, p / 64.0).g; }
  float fbm(vec2 p){ return texture2D(petaBunyi, p / 64.0).r; }
`;

export const pengurus = new THREE.LoadingManager();

const SELA_CUBA_MS = [400, 1_200, 3_000];

/** Muat gambar dengan cubaan semula: pemuat memakai <img>, jadi cuba semula pada `fetch` tidak melindunginya. */
export function muatGambar(url: string, siap: (gambar: HTMLImageElement) => void, gagal?: () => void) {
  const pemuat = new THREE.ImageLoader(pengurus);
  const muat = (cubaan: number) =>
    pemuat.load(url, siap, undefined, () => {
      if (cubaan >= SELA_CUBA_MS.length) return gagal?.();
      // Skrin pembuka terus menunggu gambar ini semasa sela.
      pengurus.itemStart(url);
      setTimeout(() => {
        muat(cubaan + 1);
        pengurus.itemEnd(url);
      }, SELA_CUBA_MS[cubaan]);
    });
  muat(0);
}

export function muatTekstur(url: string) {
  const t = new THREE.Texture();
  muatGambar(assetUrl(url), (gambar) => {
    t.image = kecilkan(gambar);
    t.needsUpdate = true;
  });
  return t;
}

export function tekstur(url: string, warna = false) {
  const t = muatTekstur(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // Diukur pada Adreno 810: 4 kepada 2 menjimatkan 3 ms sebingkai.
  t.anisotropy = TELEFON ? 2 : 12;
  if (warna) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Suntikan {
  /** Fungsi GLSL tambahan bagi bucu dan serpihan. */
  atas?: string;
  bucuAtas?: string;
  bucu?: string;
  warna?: string;
  kasar?: string;
  normal?: string;
  pancar?: string;
  /** Pilih aras mip lebih tajam supaya daun jauh tidak hilang. */
  tajam?: boolean;
  /** `false` bagi benda yang bergerak; selainnya ungkapan GLSL untuk `bersalji`. */
  salji?: false | { arah?: string; tutup?: string };
  seragam?: Record<string, THREE.IUniform>;
}

/** Tambah kedudukan dunia (vW) dan normal dunia (vNW) kepada bahan, kemudian suntik kod warna dan permukaan. */
export function suntik<T extends THREE.Material>(bahan: T, s: Suntikan): T {
  const { atas = "", warna = "", kasar = "", normal = "", pancar = "", bucuAtas = "", bucu = "", tajam = false } = s;
  bahan.onBeforeCompile = (p) => {
    Object.assign(p.uniforms, seragam, s.seragam);
    p.vertexShader = p.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vW; varying vec3 vNW;\n${KEPALA}\n${bucuAtas}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${bucu}`)
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        { vec4 w = vec4(transformed, 1.0); vec3 n = objectNormal;
          #ifdef USE_INSTANCING
            w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
          #endif
          vW = (modelMatrix * w).xyz; vNW = normalize(mat3(modelMatrix) * n + vec3(0.0, 1e-5, 0.0)); }`,
      );
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vW; varying vec3 vNW;\n${KEPALA}\n${atas}`)
      .replace(
        "#include <map_fragment>",
        tajam ? "diffuseColor *= texture2D(map, vMapUv, -1.6);" : "#include <map_fragment>",
      )
      .replace("#include <color_fragment>", `#include <color_fragment>\n${warna}`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n${kasar}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${normal}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${pancar}`);
  };
  const kunci = atas + warna + kasar + normal + pancar + bucuAtas + bucu + tajam;
  bahan.customProgramCacheKey = () => kunci;
  return s.salji === false ? bahan : bersalji(bahan, s.salji);
}

/** Set tekstur Poly Haven; `meter` ialah lebar satu ulangan. UV geometri mestilah dalam meter. */
export function pbr(nama: string, meter: number, pilihan: THREE.MeshStandardMaterialParameters = {}) {
  const map = tekstur(`aset/tex/${nama}_Diffuse.webp`, true);
  const normalMap = tekstur(`aset/tex/${nama}_nor_gl.webp`);
  const arm = tekstur(`aset/tex/${nama}_arm.webp`);
  for (const t of [map, normalMap, arm]) t.repeat.setScalar(1 / meter);
  return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: arm, roughness: 1, ...pilihan });
}

/** UV dalam meter mengikut paksi dominan normal, supaya tekstur sama saiz pada semua permukaan. */
export function uvDunia(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [ax, ay, az] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    if (ay > ax && ay > az) uv.set([p.getX(i), p.getZ(i)], i * 2);
    else if (ax > az) uv.set([p.getZ(i), p.getY(i)], i * 2);
    else uv.set([p.getX(i), p.getY(i)], i * 2);
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Gabung geometri tanpa indeks dengan atribut yang sama sahaja. */
export function gabung(senarai: THREE.BufferGeometry[], atribut = ["position", "normal", "uv"]) {
  const bahagian = senarai.map((g) => {
    const h = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(h.attributes)) if (!atribut.includes(k)) h.deleteAttribute(k);
    return h;
  });
  const hasil = mergeGeometries(bahagian);
  for (const g of senarai) g.dispose();
  return hasil;
}

/** Cahaya langit dalam rimbunan ketika matahari rendah: tanpanya dedaun menjadi siluet hitam pada pagi dan petang. */
export const RIMBUN_LANGIT = `
  #ifdef USE_FOG
    totalEmissiveRadiance += diffuseColor.rgb * fogColor * (0.1 + 0.75 * (1.0 - smoothstep(0.2, 0.75, arahMatahari.y)));
  #endif
`;

/** Cahaya matahari yang menembusi daun apabila dilihat menghala ke matahari. */
export const tembus = (warna: string, kuat: string) => `{
  vec3 mv = normalize((viewMatrix * vec4(arahMatahari, 0.0)).xyz);
  float lihat = pow(max(dot(normalize(vViewPosition), -mv), 0.0), 2.0);
  totalEmissiveRadiance += diffuseColor.rgb * warnaMatahari * ${warna} * (0.017 + lihat * 0.11) * ${kuat};
}`;
