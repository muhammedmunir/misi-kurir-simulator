/** Satu bahan bagi setiap Dataran acara: lampu, permukaan yang diterangi, payung, bendera, puncak dan percikan. */
import * as THREE from "three";
import { bersalji } from "../salji";
import { JENIS, KECIL } from "./pembina";

const HIDUP = `
  uniform float nyalaPokok, bintangPokok;
  float hidupDataran(float tingkat){ return tingkat > 8.5 ? bintangPokok : clamp(nyalaPokok - tingkat, 0.0, 1.0); }`;
const ialah = (jenis: number) => `abs(tanda.x - ${jenis.toFixed(1)}) < 0.5`;

export function bahanDataran(puncak: number) {
  const seragam = {
    /** Bilangan tingkat yang menyala, 0 hingga 9. */
    nyala: { value: 0 },
    bintang: { value: 0 },
    /** 0 apabila tiada percikan, 0 hingga 1 semasa acara ditutup. */
    percik: { value: 0 },
    masa: { value: 0 },
    malam: { value: 0 },
  };
  const bahan = bersalji(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide }),
    { tutup: "mix(0.5, 1.0, vTeras)" },
  );
  bahan.onBeforeCompile = (s) => {
    s.uniforms.nyalaPokok = seragam.nyala;
    s.uniforms.bintangPokok = seragam.bintang;
    s.uniforms.percikPokok = seragam.percik;
    s.uniforms.masaPokok = seragam.masa;
    s.uniforms.malamPokok = seragam.malam;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec2 tanda; attribute vec3 gerak;
        uniform float percikPokok, masaPokok;
        varying vec2 vTanda; varying float vJauh; varying float vTeras; varying float vLipat;${HIDUP}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vTanda = tanda; vTeras = tanda.x < 2.5 ? gerak.x : 0.0; vJauh = length(position.xz); vLipat = 0.0;
        if (${ialah(JENIS.percik)}) {
          // Tiga letupan bertindih, setiap satu jatuh dan mengecil.
          float t = clamp(percikPokok * 1.9 - tanda.y * 0.42, 0.0, 1.0);
          vec3 titik = vec3(0.0, ${puncak.toFixed(2)}, 0.0);
          vec3 bucu = (position - titik) * ${(0.07 / KECIL).toFixed(1)};
          float saiz = percikPokok > 0.0 ? smoothstep(0.0, 0.05, t) * (1.0 - t) : 0.0;
          transformed = titik + bucu * saiz + gerak * (1.0 - pow(1.0 - t, 2.5)) - vec3(0.0, 3.2 * t * t, 0.0);
        }
        if (${ialah(JENIS.payung)}) {
          float h = smoothstep(0.0, 1.0, hidupDataran(tanda.y));
          vec3 d = position - gerak;
          transformed = gerak + d * mix(vec3(0.13, 2.1, 0.13), vec3(1.0), h);
        }
        if (${ialah(JENIS.bendera)}) {
          float h = smoothstep(0.0, 1.0, hidupDataran(tanda.y));
          vec2 d = position.xz - gerak.xz;
          float jauh = length(d), fasa = jauh * 4.2 - masaPokok * 3.4 + gerak.x * 5.0;
          vec2 sisi = vec2(-d.y, d.x) / max(jauh, 1e-4);
          transformed.xz = gerak.xz + d * mix(0.1, 1.0, h) + sisi * sin(fasa) * 0.13 * jauh * h;
          transformed.y -= (1.0 - h) * gerak.y + jauh * jauh * 0.04 * h;
          vLipat = cos(fasa) * min(1.0, jauh * 1.6) * h;
        }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float masaPokok, malamPokok;
        varying vec2 vTanda; varying float vJauh; varying float vTeras; varying float vLipat;${HIDUP}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          float hidup = hidupDataran(vTanda.y);
          float cahaya = mix(0.55, 1.0, malamPokok);
          vec3 hangat = vec3(1.0, 0.7, 0.34);
          if (vTanda.x > 5.5) {
            // Kain nipis menembuskan cahaya lampu di bawah atau di belakangnya.
            diffuseColor.rgb *= 1.0 + vLipat * 0.16;
            totalEmissiveRadiance += diffuseColor.rgb * hidup * malamPokok * 0.38;
          } else if (vTanda.x > 4.5) {
            float kilau = exp(-vJauh * vJauh * 0.09) * malamPokok;
            totalEmissiveRadiance += vec3(1.0, 0.62, 0.28) * diffuseColor.rgb * kilau * (nyalaPokok / 9.0 * 0.9 + bintangPokok * 0.5);
          } else if (vTanda.x > 3.5) totalEmissiveRadiance += vColor.rgb * 3.0;
          else if (vTanda.x > 2.5) totalEmissiveRadiance += vec3(1.0, 0.78, 0.36) * bintangPokok * 2.4;
          else if (vTanda.x > 1.5) totalEmissiveRadiance += hangat * diffuseColor.rgb * hidup * malamPokok * 0.34;
          else if (vTanda.x > 0.5) {
            diffuseColor.rgb = mix(diffuseColor.rgb * 0.35, diffuseColor.rgb, hidup);
            totalEmissiveRadiance += vColor.rgb * hidup * cahaya * (2.0 + 0.5 * sin(masaPokok * 1.6 + vTanda.y * 2.1 + vJauh * 9.0));
          }
        }`,
      );
  };
  return { bahan, seragam };
}
