/** Corak kain butik, dikira dalam ruang badan yang berdiri (meter) supaya ia tidak putus pada jahitan tekstur. */
import { CORAK_BAJU, type CorakBaju } from "@/data/courier-look";
import * as THREE from "three";

export const nomborCorak = (corak: CorakBaju = "polos"): number => CORAK_BAJU.indexOf(corak);

/**
 * `corakKain(letak, warna, jenis)` memulangkan warna kain. `letak` ialah kedudukan rehat; lebar motif diukur keliling
 * badan, jadi hadapan, sisi dan belakang mendapat saiz motif yang sama.
 */
export const GLSL_CORAK = /* glsl */ `
float jalurKain(float x, float lebar) {
  float w = fwidth(x) + 1e-4;
  float d = abs(fract(x) - 0.5);
  return (1.0 - smoothstep(lebar - w, lebar + w, d)) * (1.0 - smoothstep(0.35, 0.9, w));
}
vec3 corakKain(vec3 letak, vec3 warna, float jenis) {
  if (jenis < 0.5) return warna;
  float lengan = step(0.21, abs(letak.x));
  vec2 p = mix(vec2(atan(letak.x, letak.z) * 0.155, letak.y), vec2(atan(letak.z, letak.y - 1.36) * 0.05, abs(letak.x)), lengan);
  float gelap = dot(warna, vec3(0.2126, 0.7152, 0.0722));
  vec3 cerah = gelap > 0.42 ? vec3(0.035, 0.05, 0.09) : mix(warna, vec3(0.88, 0.82, 0.68), 0.86);
  if (jenis < 1.5) return mix(warna, cerah, jalurKain(p.y / 0.085, 0.2));
  if (jenis < 2.5) {
    float tebal = jalurKain(p.x / 0.0696, 0.24) + jalurKain(p.y / 0.07, 0.24);
    float halus = max(jalurKain(p.x / 0.0696 + 0.5, 0.035), jalurKain(p.y / 0.07 + 0.5, 0.035));
    return mix(mix(warna, warna * 0.32, tebal * 0.42), cerah, halus * 0.8);
  }
  // Batik: bunga lima kelopak berselang-seli, dengan sulur nipis antara baris.
  vec2 q = p / vec2(0.1218, 0.115);
  float baris = floor(q.y);
  q.x += mod(baris, 2.0) * 0.5;
  vec2 c = fract(q) - 0.5;
  float r = length(c);
  float a = atan(c.y, c.x) + baris * 0.7;
  float w = fwidth(q.y) + 1e-4;
  float kelopak = 0.27 + 0.085 * cos(a * 5.0);
  float bunga = 1.0 - smoothstep(kelopak - w, kelopak + w, r);
  float urat = (1.0 - smoothstep(0.0, 0.16 + w, abs(sin(a * 2.5)))) * step(0.09, r) * bunga;
  float putik = 1.0 - smoothstep(0.07 - w, 0.07 + w, r);
  float sulur = 1.0 - smoothstep(0.018, 0.018 + w * 1.5, abs(c.y - 0.43 + 0.05 * sin(q.x * 12.566)));
  float titik = 1.0 - smoothstep(0.035, 0.035 + w, abs(r - 0.42) + 0.02 * step(0.0, sin(a * 12.0)));
  vec3 hasil = mix(warna, cerah, max(sulur, titik * 0.55) * 0.8);
  hasil = mix(hasil, cerah, bunga);
  hasil = mix(hasil, warna * 0.75, urat * 0.7);
  return mix(hasil, vec3(0.78, 0.42, 0.06), putik);
}
`;

/** Kedudukan rehat setiap bucu mengikut tulang yang paling berat. */
export function letakRehat(
  g: THREE.BufferGeometry,
  keRehat: readonly THREE.Matrix4[] | null,
): THREE.Float32BufferAttribute {
  const { position, skinIndex, skinWeight } = g.attributes;
  const hasil = new Float32Array(position.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    if (keRehat) {
      let k = 0;
      for (let j = 1; j < 4; j++) if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, k)) k = j;
      v.applyMatrix4(keRehat[skinIndex.getComponent(i, k)]);
    }
    v.toArray(hasil, i * 3);
  }
  return new THREE.Float32BufferAttribute(hasil, 3);
}

/** Rupa ringan: bucu baju ditanda oleh `kainBaju` (0 bukan baju), dan coraknya dikira di atas warna bucu. */
export function pasangCorakRingan(bahan: THREE.MeshStandardMaterial, corak: CorakBaju): void {
  const jenis = nomborCorak(corak).toFixed(1);
  bahan.onBeforeCompile = (p) => {
    p.vertexShader = p.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 letakKain; attribute float kainBaju; varying vec3 vLetakKain; varying float vKainBaju;",
      )
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLetakKain = letakKain; vKainBaju = kainBaju;");
    p.fragmentShader = p.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vLetakKain; varying float vKainBaju;\n${GLSL_CORAK}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, corakKain(vLetakKain, diffuseColor.rgb, ${jenis}), step(0.5, vKainBaju));`,
      );
  };
  bahan.customProgramCacheKey = () => `corak-${corak}`;
}
