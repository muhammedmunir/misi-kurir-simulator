/**
 * Daun di antara kamera dan pemain ditipiskan supaya pokok tidak menutup jalan. Dikira dalam shader pokok
 * kedua-dua rupa, jadi bayang pokok kekal dan tiada lukisan tambahan.
 */
import { Vector4 } from "three";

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
