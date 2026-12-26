/**
 * Daun di antara kamera dan pemain ditipiskan supaya pokok tidak menutup jalan. Dikira dalam shader pokok
 * kedua-dua rupa, jadi bayang pokok kekal dan tiada lukisan tambahan.
 */
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { type MeshStandardMaterial, Vector4 } from "three";

/** xyz = kepala pemain, w = 1 semasa kamera mengikuti pemain dan 0 pada kamera lain. */
export const pandangan = { value: new Vector4() };

export function tetapkanPandangan(kepala?: { x: number; y: number; z: number }) {
  if (kepala) pandangan.value.set(kepala.x, kepala.y, kepala.z, 1);
  else pandangan.value.w = 0;
}

/**
 * `tutupPandangan(titikDunia)`: 1 pada garis pandang, 0 di luarnya. Laluan melebar ke arah pemain dan berakhir
 * sejurus selepasnya, jadi pokok di belakang pemain tidak disentuh.
 */
export const PANDANGAN_GLSL = `uniform vec4 pandangan;
float tutupPandangan(vec3 titik){
  vec3 d = pandangan.xyz - cameraPosition;
  // Batang dan daun di bawah garis pandang turut hilang, supaya tiada tunggul yang tinggal.
  float datar = clamp(dot(titik.xz - cameraPosition.xz, d.xz) / max(dot(d.xz, d.xz), 0.01), 0.0, 1.0);
  titik.y = max(titik.y, cameraPosition.y + d.y * datar);
  float t = dot(titik - cameraPosition, d) / max(dot(d, d), 0.01);
  float jarak = distance(titik, cameraPosition + d * clamp(t, 0.0, 1.0));
  float lebar = 0.9 + 1.5 * clamp(t, 0.0, 1.0);
  return pandangan.w * (1.0 - smoothstep(lebar * 0.7, lebar, jarak)) * (1.0 - smoothstep(1.0, 1.12, t));
}`;

const { center, width, depth } = WAREHOUSE;
/** Jalur perabot tinggi di sepanjang dinding belakang dan sisi gudang; meja isihan di tengah tidak termasuk. */
export const JALUR_RAK = { z: center.z + depth / 2 - 1.7, x: width / 2 - 1.45 } as const;

/** `rakTutup(titikDunia, piksel)`: benar bagi piksel rak yang perlu dibuang kerana menutup kurier. */
export const RAK_GLSL = `${PANDANGAN_GLSL}
bool rakTutup(vec3 titik, vec2 piksel){
  if (titik.z < ${JALUR_RAK.z.toFixed(2)} && abs(titik.x - ${center.x.toFixed(2)}) < ${JALUR_RAK.x.toFixed(2)}) return false;
  return tutupPandangan(titik) > fract(52.9829189 * fract(dot(piksel, vec2(0.06711056, 0.00583715))));
}`;

/** Bahan perabot gudang: rak di antara kamera dan kurier ditipiskan. */
export function tembusRak(bahan: MeshStandardMaterial | null) {
  if (!bahan || bahan.userData.tembusRak) return;
  bahan.userData.tembusRak = true;
  bahan.onBeforeCompile = (p) => {
    p.uniforms.pandangan = pandangan;
    p.vertexShader = p.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 titikRak;").replace(
      "#include <project_vertex>",
      `#include <project_vertex>
        { vec4 w = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            w = instanceMatrix * w;
          #endif
          titikRak = (modelMatrix * w).xyz; }`,
    );
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 titikRak;\n${RAK_GLSL}`)
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nif (rakTutup(titikRak, gl_FragCoord.xy)) discard;",
      );
  };
  bahan.customProgramCacheKey = () => "tembus-rak";
}
