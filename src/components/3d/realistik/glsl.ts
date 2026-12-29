import { SEPARUH_JALAN_KILANG, SUNGAI, TEPI_ASPAL, TEPI_BANDAR, Y } from "./peta-tanah";

/** Koordinat jalan: x = sisi dari garis tengah, y = sepanjang jalan, z = jarak ke pusat simpang, w = separuh lebar. */
export const JALUR_GLSL = `
  vec4 jalur(vec2 p){
    if (p.x > ${TEPI_BANDAR.toFixed(1)}) {
      float hz = abs(p.y + 120.0) < abs(p.y + 40.0) ? -120.0 : -40.0;
      vec2 d = vec2(p.x - 240.0, p.y - hz);
      return abs(d.y) > ${SEPARUH_JALAN_KILANG} && abs(d.x) < 9.0 ? vec4(d.x, p.y, abs(d.y), ${SEPARUH_JALAN_KILANG}) : vec4(-d.y, p.x, abs(d.x), ${SEPARUH_JALAN_KILANG});
    }
    vec2 d = p - clamp(floor(p / 40.0 + 0.5), -4.0, 4.0) * 40.0;
    return abs(d.x) < abs(d.y) ? vec4(d.x, p.y, abs(d.y), ${TEPI_ASPAL}) : vec4(-d.y, p.x, abs(d.x), ${TEPI_ASPAL});
  }
  /** Kolam cahaya lampu jalan di kedua-dua paksi (tiang di tepi, 10 m dari tengah blok). */
  vec3 cahayaLampu(vec2 p){
    if (lampu <= 0.0) return vec3(0.0);
    float t = 0.0;
    if (max(abs(p.x), abs(p.y)) < 175.0) {
      vec2 l = clamp(floor(p / 40.0 + 0.5), -4.0, 4.0) * 40.0;
      vec2 k = floor((p + 10.0) / 40.0 + 0.5) * 40.0 - 10.0;
      vec2 a = p - vec2(l.x + 3.4, k.y);
      vec2 b = p - vec2(k.x, l.y - 3.4);
      t = 1.0 / (1.0 + dot(a, a) * 0.045) + 1.0 / (1.0 + dot(b, b) * 0.045);
    } else if (p.x > 166.0) {
      float hz = abs(p.y + 129.0) < abs(p.y + 49.0) ? -129.0 : -49.0;
      float hx = p.x < 203.0 ? 188.0 : p.x < 241.0 ? 219.0 : p.x < 275.0 ? 263.0 : 287.0;
      vec2 a = p - vec2(hx, hz + 3.0);
      t = 1.0 / (1.0 + dot(a, a) * 0.045);
    }
    t = max(t - 0.05, 0.0);
    // Lampu titik sebenar menerangi kawasan di sekeliling pemain.
    return vec3(1.0, 0.62, 0.3) * t * lampu * 0.85;
  }
`;
/**
 * Pantulan pada permukaan basah yang kasar: lampu dan papan nama memanjang ke arah pemerhati, seperti pada jalan sebenar.
 * Permukaan yang memakainya tidak boleh dilukis dalam pantulan itu sendiri.
 */
export const PANTUL_GLSL = `
  uniform sampler2D pantul; uniform mat4 matriksPantul;
  vec3 pantulBasah(vec2 uv){
    vec3 c = textureLod(pantul, uv, 2.8).rgb * 0.34;
    c += min(textureLod(pantul, uv + vec2(0.0, 0.06), 3.2).rgb, vec3(6.0)) * 0.24;
    c += min(textureLod(pantul, uv - vec2(0.0, 0.05), 3.2).rgb, vec3(6.0)) * 0.18;
    c += min(textureLod(pantul, uv + vec2(0.0, 0.14), 3.8).rgb, vec3(6.0)) * 0.24;
    return min(c, vec3(5.0));
  }
  /** Tambahan bagi simen dan kaki lima; n ialah normal yang sudah dikasarkan, dalam ruang pandangan. */
  vec3 simenBasah(vec3 dunia, vec3 pandang, vec3 n, float kuat){
    if (kuat < 0.01) return vec3(0.0);
    vec4 q = matriksPantul * vec4(dunia, 1.0);
    vec3 atas = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    float f = 0.03 + 0.97 * pow(1.0 - clamp(dot(normalize(pandang), atas), 0.0, 1.0), 5.0);
    return pantulBasah(q.xy / q.w + (n.xy - atas.xy) * 0.07) * f * kuat;
  }
`;

/** Cahaya lampu jalan pada dinding: hanya muka yang menghadap kepala lampu, dan pudar di atasnya. */
export const DINDING_LAMPU_GLSL = `
  /** Cahaya di udara sekitar kepala lampu, untuk titisan hujan. */
  vec3 sekitarLampu(vec3 p){
    if (lampu <= 0.0 || max(abs(p.x), abs(p.z)) > 175.0) return vec3(0.0);
    vec2 l = clamp(floor(p.xz / 40.0 + 0.5), -4.0, 4.0) * 40.0;
    vec2 k = floor((p.xz + 10.0) / 40.0 + 0.5) * 40.0 - 10.0;
    vec3 a = vec3(l.x + 3.4, 5.6, k.y) - p, b = vec3(k.x, 5.6, l.y - 3.4) - p;
    return vec3(1.0, 0.66, 0.36) * lampu * (1.0 / (1.0 + dot(a, a) * 0.09) + 1.0 / (1.0 + dot(b, b) * 0.09));
  }
  float satuLampu(vec3 l, vec3 n){
    float d = dot(l, l);
    return max(dot(n, l) / sqrt(d) * 0.85 + 0.15, 0.0) / (1.0 + d * 0.045);
  }
  vec3 cahayaDinding(vec3 p, vec3 n){
    if (lampu <= 0.0 || max(abs(p.x), abs(p.z)) > 175.0) return vec3(0.0);
    vec2 l = clamp(floor(p.xz / 40.0 + 0.5), -4.0, 4.0) * 40.0;
    vec2 k = floor((p.xz + 10.0) / 40.0 + 0.5) * 40.0 - 10.0;
    float t = satuLampu(vec3(l.x + 3.4, 5.6, k.y) - p, n) + satuLampu(vec3(k.x, 5.6, l.y - 3.4) - p, n);
    return vec3(1.0, 0.62, 0.3) * t * lampu * smoothstep(9.0, 5.0, p.y) * 1.45;
  }
`;

export const PANCAR_LAMPU = "totalEmissiveRadiance += diffuseColor.rgb * cahayaLampu(vW.xz);";

/** Salinan GLSL bagi `tinggiBentuk`; rumput di luar bandar mengikut alun tanah yang sama. */
export const BENTUK_GLSL = `
  float tinggiTanah(vec2 p){
    vec2 q = vec2(max(max(-${TEPI_BANDAR.toFixed(2)} - p.x, p.x - 308.0), 0.0), max(abs(p.y) - ${TEPI_BANDAR.toFixed(2)}, 0.0));
    float d = length(q), h = ${Y.lot.toFixed(3)};
    if (d > 0.0) {
      float alun = sin(p.x * 0.052 + 1.0) * 0.9 + cos(p.y * 0.047 + p.x * 0.021) * 1.1 + sin(p.x * 0.11 - p.y * 0.09) * 0.4;
      float lereng = 15.0 + 8.0 * sin(p.x * 0.017 + p.y * 0.011) + 5.0 * sin(p.y * 0.029 - p.x * 0.013 + 2.0);
      h += smoothstep(6.0, 70.0, d) * (alun * 0.6 + 0.9) + smoothstep(p.y > 0.0 ? 75.0 : 48.0, 330.0, d) * lereng * 1.7;
    }
    float tebing = abs(p.x - ${SUNGAI.x.toFixed(1)} - sin(p.y * 0.02) * 3.0 * smoothstep(170.0, 240.0, abs(p.y)));
    float ada = max(smoothstep(151.0, 159.0, -p.y), smoothstep(11.0, 19.0, p.y));
    return h - (h + 1.25) * (1.0 - smoothstep(${(SUNGAI.separuh - 4).toFixed(1)}, ${(SUNGAI.separuh + 2.5).toFixed(1)}, tebing)) * ada;
  }
`;
