/** Salji musim Krismas pada benda yang tidak bergerak. Di luar musim itu tiada shader yang berubah. */
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { musimKini } from "@/world/musim";
import * as THREE from "three";

export const adaSalji = () => musimKini() === "krismas";

const { center, width, depth } = WAREHOUSE;
const n = (x: number) => x.toFixed(2);

const HINGAR = `
#ifdef SALJI
  float cincangSalji(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float petakSalji(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(cincangSalji(i), cincangSalji(i + vec2(1.0, 0.0)), f.x),
      mix(cincangSalji(i + vec2(0.0, 1.0)), cincangSalji(i + 1.0), f.x), f.y);
  }
  float hingarSalji(vec2 p){ return petakSalji(p * 0.55) * 0.6 + petakSalji(p * 2.3) * 0.4; }
#endif`;

const LAPISAN = `
#ifdef SALJI
{
  vec3 atasSalji = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  vec3 titikSalji = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
  vec2 ps = titikSalji.xz;
  #ifdef SALJI_ARAH
    float arahSalji = SALJI_ARAH;
  #else
    float arahSalji = dot(nonPerturbedNormal, atasSalji);
  #endif
  // Dinding, dahan dan sisi kenderaan tidak menyimpan salji: hingar yang mahal dilangkau.
  if (arahSalji > 0.27) {
  float hs = hingarSalji(ps);
  float liput = smoothstep(0.45, 0.8, arahSalji + (hs - 0.5) * 0.35);
  // Jalan: kesan tayar di setiap lorong kekal bersih supaya garisan dan arah masih jelas.
  vec2 dj = abs(ps - clamp(floor(ps / 40.0 + 0.5), -4.0, 4.0) * 40.0);
  float sisiJalan = ps.x > 166.0 ? min(min(abs(ps.y + 120.0), abs(ps.y + 40.0)), abs(ps.x - 240.0)) : min(dj.x, dj.y);
  float diJalan = titikSalji.y < 0.2 ? 1.0 - smoothstep(4.2, 4.8, sisiJalan) : 0.0;
  float luarTayar = smoothstep(0.2, 0.6, abs(abs(sisiJalan - 2.75) - 0.75));
  liput *= mix(1.0, (0.12 + 0.6 * smoothstep(0.4, 0.7, hs)) * luarTayar, diJalan);
  // Di bawah bumbung gudang tiada salji, dan petak di halamannya disodok.
  vec2 gd = abs(ps - vec2(${n(center.x)}, ${n(center.z)}));
  if (gd.x < ${n(width / 2 + 0.1)} && gd.y < ${n(depth / 2 + 0.1)} && titikSalji.y < 4.3) liput = 0.0;
  if (ps.x > 7.5 && ps.x < 28.4 && ps.y > 7.2 && ps.y < ${n(center.z - depth / 2)} && titikSalji.y < 0.3) liput *= 0.3;
  #ifdef SALJI_TUTUP
    liput *= 1.0 - SALJI_TUTUP;
  #endif
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.75, 0.82) * (0.9 + 0.14 * hs), liput);
  roughnessFactor = mix(roughnessFactor, 0.85, liput);
  metalnessFactor *= 1.0 - liput;
  }
}
#endif`;

let terpasang = false;
function pasang() {
  if (terpasang) return;
  terpasang = true;
  const C = THREE.ShaderChunk;
  C.common += HINGAR;
  C.normal_fragment_maps += LAPISAN;
}

/**
 * Tanda bahan yang boleh ditutupi salji, sebelum shadernya disusun. `arah` dan `tutup` ialah ungkapan GLSL:
 * sejauh mana permukaan menghadap ke atas, dan sejauh mana ia berbumbung.
 */
export function bersalji<T extends THREE.Material>(
  bahan: T,
  { arah, tutup }: { arah?: string; tutup?: string } = {},
): T {
  if (!adaSalji()) return bahan;
  pasang();
  bahan.defines = {
    ...bahan.defines,
    SALJI: "",
    ...(arah && { SALJI_ARAH: arah }),
    ...(tutup && { SALJI_TUTUP: tutup }),
  };
  bahan.needsUpdate = true;
  return bahan;
}

/** Untuk `ref` pada bahan JSX: dipanggil sebelum bingkai pertama. */
export const tandaSalji = (bahan: THREE.Material | null): void => {
  if (bahan) bersalji(bahan);
};
