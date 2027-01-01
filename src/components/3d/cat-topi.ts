/** Cat dan corak topi keledar, dikira dalam shader daripada arah permukaan supaya semua bentuk topi berkongsinya. */
import { type GayaTopi, gayaTopiDari } from "@/online/gaya-topi";
import { Color, type MeshStandardMaterial, Vector2, Vector4 } from "three";

export const HEX_TOPI: Record<Exclude<GayaTopi["warna"], "asal">, string> = {
  merah: "#b3141f",
  biru: "#1653b8",
  hijau: "#157a45",
  jingga: "#e0630f",
  putih: "#ece9e1",
  hitam: "#17191c",
  emas: "#d99a2b",
};
const NOMBOR: Record<GayaTopi["corak"], number> = {
  polos: 0,
  jalur: 1,
  petak: 2,
  songket: 3,
  bunga: 4,
  salji: 5,
  hujan: 6,
  bulan: 7,
  ketupat: 8,
  gemilang: 9,
  hati: 10,
  plum: 11,
  manik: 12,
  kolam: 13,
  cop: 14,
};
const GELAP = "#1b1d21";
const CERAH = "#f3efe4";

export const HEX_VISOR: Record<GayaTopi["visor"], { warna: string; legap: number; logam: number; kasar: number }> = {
  asal: { warna: "#1b2226", legap: 0.42, logam: 0.3, kasar: 0.06 },
  jernih: { warna: "#cfdde2", legap: 0.16, logam: 0, kasar: 0.04 },
  biru: { warna: "#2f7fe0", legap: 0.9, logam: 0.95, kasar: 0.1 },
  emas: { warna: "#e8a02c", legap: 0.9, logam: 0.95, kasar: 0.12 },
};

/** Warna corak yang jelas di atas cat asasnya. */
export function aksenTopi(cat: string, corak: GayaTopi["corak"]): string {
  const { r, g, b } = new Color(cat);
  const cerah = r * 0.21 + g * 0.72 + b * 0.07 > 0.3;
  if (corak === "songket") return cerah ? "#8c1a22" : "#e3b04a";
  if (corak === "bunga") return cerah ? "#c3182c" : CERAH;
  if (corak === "salji") return cerah ? "#1f5fa8" : "#f4f8ff";
  if (corak === "hujan") return cerah ? "#2468a8" : "#a9d8f5";
  if (corak === "bulan") return cerah ? "#14574a" : "#f0c84a";
  if (corak === "ketupat") return cerah ? "#4f7d2a" : "#c4cc66";
  if (corak === "gemilang") return cerah ? "#b0121f" : "#f4f1e8";
  if (corak === "plum") return cerah ? "#c2183c" : "#ff9db4";
  if (corak === "manik") return cerah ? "#a8321c" : "#f0b02e";
  if (corak === "kolam") return cerah ? "#8a2a86" : "#ffd9ec";
  if (corak === "cop") return cerah ? "#1f49b6" : "#dfe6fb";
  if (corak === "hati") return cerah ? "#c3182c" : "#ffc9cf";
  return cerah ? GELAP : CERAH;
}

const GLSL = `
  uniform vec3 catTopi, aksenTopi;
  uniform float corakTopi, logamTopi;
  varying vec3 vTopi;
  float garisTopi(float jarak, float separuh, float aa){ return 1.0 - smoothstep(separuh - aa, separuh + aa, abs(jarak)); }
  vec3 bungaTopi(vec3 warna, vec3 d, vec3 pusat, float saiz, float putar, float aa){
    vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), pusat)), v = cross(pusat, u);
    vec2 q = vec2(dot(d, u), dot(d, v)) / saiz;
    float r = length(q), s = atan(q.y, q.x) + putar, n = step(0.0, dot(d, pusat)), a = aa / saiz;
    float kelopak = (1.0 - smoothstep(-a, a, r - (0.74 + 0.26 * pow(abs(cos(2.5 * s)), 0.55) + 0.02 * sin(35.0 * s)))) * n;
    float urat = garisTopi(sin(5.0 * s) * r, 0.035, a) * step(0.0, cos(5.0 * s)) * smoothstep(0.9, 0.5, r) * smoothstep(0.1, 0.25, r);
    warna = mix(warna, aksenTopi * (0.72 + 0.28 * smoothstep(0.05, 0.6, r)), kelopak);
    warna = mix(warna, aksenTopi * 0.45, urat * kelopak * 0.6);
    // Tengah merah tua dan debunga panjang membezakan bunga raya daripada kemboja.
    warna = mix(warna, vec3(0.3, 0.004, 0.02), (1.0 - smoothstep(0.16, 0.4, r)) * kelopak);
    float tangkai = garisTopi(q.x * 0.8 - q.y * 0.6, mix(0.03, 0.075, smoothstep(0.45, 0.6, r)), a)
      * step(0.0, q.x * 0.6 + q.y * 0.8) * (1.0 - smoothstep(0.84, 0.84 + a, r)) * n;
    return mix(warna, vec3(0.9, 0.55, 0.05), tangkai);
  }
  vec3 kepingTopi(vec3 warna, vec3 d, vec3 pusat, float saiz, float putar, float aa){
    vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), pusat)), v = cross(pusat, u);
    vec2 q = vec2(dot(d, u), dot(d, v)) / saiz;
    float r = length(q), n = step(0.0, dot(d, pusat)), a = aa / saiz;
    // Enam lengan yang sama dilipat menjadi satu, dengan dua pasang ranting.
    float s = abs(mod(atan(q.y, q.x) + putar, 1.0471976) - 0.5235988);
    vec2 p = r * vec2(cos(s), sin(s));
    float m = garisTopi(p.y, 0.05, a) * (1.0 - smoothstep(1.0 - a, 1.0 + a, p.x));
    for (int i = 0; i < 2; i++) {
      vec2 w = p - vec2(i == 0 ? 0.4 : 0.68, 0.0);
      float jauh = dot(w, vec2(0.5, 0.866)), had = i == 0 ? 0.32 : 0.22;
      m = max(m, garisTopi(w.x * 0.866 - w.y * 0.5, 0.045, a) * step(0.0, jauh) * (1.0 - smoothstep(had - a, had + a, jauh)));
    }
    m = max(m, garisTopi(p.x - 0.17, 0.045, a));
    return mix(warna, aksenTopi, m * n);
  }
  vec3 bulanTopi(vec3 warna, vec3 d, vec3 pusat, float saiz, float putar, float aa){
    vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), pusat)), v = cross(pusat, u);
    vec2 q = vec2(dot(d, u), dot(d, v)) / saiz;
    q = mat2(cos(putar), sin(putar), -sin(putar), cos(putar)) * q;
    float n = step(0.0, dot(d, pusat)), a = aa / saiz;
    float sabit = (1.0 - smoothstep(-a, a, length(q) - 0.9)) * smoothstep(-a, a, length(q - vec2(0.36, 0.0)) - 0.68);
    vec2 b = q - vec2(0.46, 0.0);
    float bucu = abs(mod(atan(b.y, b.x) + 0.6283185, 1.2566371) / 0.6283185 - 1.0);
    float bintang = 1.0 - smoothstep(-a, a, length(b) - mix(0.32, 0.13, bucu));
    return mix(warna, aksenTopi, max(sabit, bintang) * n);
  }
  vec3 plumTopi(vec3 warna, vec3 d, vec3 pusat, float saiz, float putar, float aa){
    vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), pusat)), v = cross(pusat, u);
    vec2 q = vec2(dot(d, u), dot(d, v)) / saiz;
    float r = length(q), n = step(0.0, dot(d, pusat)), a = aa / saiz;
    // Lima kelopak bulat yang sama dilipat menjadi satu.
    float s = mod(atan(q.y, q.x) + putar, 1.2566371) - 0.6283185;
    vec2 p = r * vec2(cos(s), sin(s));
    float jauh = length(p - vec2(0.56, 0.0));
    float bunga = (1.0 - smoothstep(0.4 - a, 0.4 + a, jauh)) * n;
    warna = mix(warna, aksenTopi * (0.7 + 0.3 * smoothstep(0.15, 0.7, r)), bunga);
    float sari = max(garisTopi(p.y, 0.028, a) * step(0.0, p.x) * (1.0 - smoothstep(0.4, 0.4 + a, r)),
      1.0 - smoothstep(0.07 - a, 0.07 + a, length(p - vec2(0.44, 0.0))));
    warna = mix(warna, vec3(0.95, 0.66, 0.1), sari * n);
    return mix(warna, vec3(0.55, 0.05, 0.1), (1.0 - smoothstep(0.13 - a, 0.13 + a, r)) * n);
  }
  vec3 copTopi(vec3 warna, vec3 d, vec3 pusat, float saiz, float putar, float aa){
    vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), pusat)), v = cross(pusat, u);
    vec2 q = vec2(dot(d, u), dot(d, v)) / saiz;
    q = mat2(cos(putar), sin(putar), -sin(putar), cos(putar)) * q;
    float r = length(q), n = step(0.0, dot(d, pusat)), a = aa / saiz;
    float dalam = 1.0 - smoothstep(0.6 - a, 0.6 + a, r), luar = smoothstep(0.96 - a, 0.96 + a, r);
    float m = max(garisTopi(r - 0.92, 0.055, a), garisTopi(r - 0.6, 0.035, a));
    // Huruf di keliling dan tarikh di tengah menjadi takuk pendek; dari jauh ia larut, bukan berkelip.
    float huruf = abs(mod(atan(q.y, q.x), 0.3926991) - 0.1963495) * r;
    m = max(m, garisTopi(huruf, 0.055, a) * garisTopi(r - 0.76, 0.065, a));
    m = max(m, garisTopi(abs(q.y) - 0.2, 0.03, a) * dalam);
    m = max(m, garisTopi(fract(q.x * 4.5) - 0.5, 0.3, a * 4.5) * garisTopi(q.y, 0.09, a) * garisTopi(q.x, 0.44, a));
    // Tiga garis beralun yang membatalkan setem, di sebelah copnya.
    float alun = abs(mod(q.y + 0.07 * sin(q.x * 9.0) + 0.2, 0.4) - 0.2);
    m = max(m, garisTopi(alun - 0.2, 0.05, a) * luar * step(0.0, q.x) * garisTopi(q.y, 0.64, a) * (1.0 - smoothstep(1.85 - a, 1.85 + a, q.x)));
    return mix(warna, aksenTopi, m * n);
  }
  vec3 catkanTopi(vec3 asas){
    vec3 d = normalize(vTopi);
    float aa = clamp(length(fwidth(d)) * 0.75, 0.002, 0.2);
    float az = atan(d.x, d.z), el = asin(clamp(d.y, -1.0, 1.0));
    if (corakTopi < 0.5) return asas;
    if (corakTopi < 1.5) {
      float j = max(garisTopi(d.x, 0.13, aa), max(garisTopi(abs(d.x) - 0.215, 0.022, aa), garisTopi(abs(d.x) - 0.275, 0.01, aa)));
      return mix(asas, aksenTopi, j);
    }
    if (corakTopi < 2.5) {
      // Jalur petak mengelilingi topi, dibingkai garis nipis.
      vec2 c = vec2(az * 22.0 / 6.2831853, (el - 0.12) / 0.27);
      vec2 g = sin(c * 3.14159265);
      vec2 w = vec2(aa * 11.0 / max(cos(el), 0.3), aa * 11.6);
      float petak = clamp(g.x / w.x, -1.0, 1.0) * clamp(g.y / w.y, -1.0, 1.0) * 0.5 + 0.5;
      float jalur = garisTopi(el - 0.39, 0.27, aa);
      float bingkai = max(garisTopi(el - 0.715, 0.018, aa), garisTopi(el - 0.065, 0.018, aa));
      return mix(asas, aksenTopi, max(petak * jalur, bingkai));
    }
    if (corakTopi < 3.5) {
      // Tenunan berlian; jejaring menipis ke ubun-ubun supaya petaknya tidak bertindih.
      vec2 c = vec2(az * 14.0 / 6.2831853, el * 2.3);
      vec2 q = abs(fract(c) - 0.5);
      float berlian = q.x + q.y, w = aa * 3.4 / max(cos(el), 0.35);
      float m = max(garisTopi(berlian - 0.5, 0.035, w), garisTopi(berlian - 0.33, 0.022, w));
      m = max(m, 1.0 - smoothstep(0.15 - w, 0.15 + w, berlian));
      m = max(m, 1.0 - smoothstep(0.06 - w, 0.06 + w, 1.0 - berlian));
      m *= 1.0 - smoothstep(1.0, 1.06, el);
      m = max(m, garisTopi(el - 1.07, 0.02, aa));
      return mix(asas, aksenTopi, m);
    }
    vec3 w = asas;
    if (corakTopi > 13.5) {
      w = copTopi(w, d, normalize(vec3(0.86, 0.42, -0.1)), 0.36, 0.25, aa);
      w = copTopi(w, d, normalize(vec3(-0.84, 0.4, 0.22)), 0.36, -0.2, aa);
      w = copTopi(w, d, normalize(vec3(0.28, 0.42, -0.86)), 0.3, 0.3, aa);
      return copTopi(w, d, normalize(vec3(0.1, 0.94, 0.3)), 0.24, -0.35, aa);
    }
    if (corakTopi > 12.5) {
      // Kolam: titik dengan garis yang melingkari setiap satunya tanpa putus.
      vec2 c = vec2(az * 10.0 / 6.2831853, el * 1.75);
      float f = cos(6.2831853 * c.x) + cos(6.2831853 * c.y), aw = aa * 20.0 / max(cos(el), 0.35);
      float m = max(garisTopi(f - 0.42, 0.13, aw), garisTopi(f + 0.42, 0.13, aw));
      m = max(m, smoothstep(1.86 - aw * 0.4, 1.86 + aw * 0.4, abs(f)));
      m *= 1.0 - smoothstep(1.02, 1.08, el);
      return mix(asas, aksenTopi, max(m, garisTopi(el - 1.1, 0.02, aa)));
    }
    if (corakTopi > 11.5) {
      // Manik kecil dalam jalur siku-siku; bulatannya larut menjadi warna rata dari jauh.
      vec2 c = vec2(az * 48.0 / 6.2831853, el * 10.0), k = floor(c);
      float siku = abs(mod(k.x, 8.0) - 4.0), jalur = mod(k.y + siku, 6.0), aw = aa * 10.0 / max(cos(el), 0.35);
      float r = length(fract(c) - 0.5), bulat = mix(1.0 - smoothstep(0.42 - aw, 0.42 + aw, r), 0.75, smoothstep(0.25, 0.6, aw));
      vec3 manik = jalur < 2.0 ? aksenTopi : jalur < 3.0 ? vec3(0.9, 0.87, 0.78) : jalur < 5.0 ? vec3(0.45, 0.02, 0.03) : vec3(0.02);
      return mix(asas, mix(asas * 0.35, manik * (1.12 - r * 0.6), bulat), 1.0 - smoothstep(0.86, 0.88, el));
    }
    if (corakTopi > 10.5) {
      w = plumTopi(w, d, normalize(vec3(0.86, 0.42, -0.22)), 0.36, 0.3, aa);
      w = plumTopi(w, d, normalize(vec3(-0.86, 0.42, -0.22)), 0.36, 1.1, aa);
      w = plumTopi(w, d, normalize(vec3(0.62, 0.02, -0.78)), 0.22, 0.6, aa);
      w = plumTopi(w, d, normalize(vec3(-0.6, 0.1, -0.8)), 0.24, 0.2, aa);
      w = plumTopi(w, d, normalize(vec3(0.05, 0.56, -0.83)), 0.32, 0.9, aa);
      w = plumTopi(w, d, normalize(vec3(0.32, 0.86, 0.4)), 0.26, 0.2, aa);
      return plumTopi(w, d, normalize(vec3(-0.36, 0.88, 0.1)), 0.24, 0.7, aa);
    }
    if (corakTopi > 9.5) {
      // Hati berselang-seli: segi empat serong dengan bulatan pada dua sisi atasnya.
      vec2 c = vec2(az * 11.0 / 6.2831853, el * 2.7 + 0.25);
      c.x += 0.5 * mod(floor(c.y), 2.0);
      vec2 q = fract(c) - vec2(0.5, 0.46);
      q.x = abs(q.x);
      float s = 0.17, aw = aa * 2.7 / max(cos(el), 0.35);
      float h = min(max(abs(q.x + q.y), abs(q.y - q.x)) * 0.7071 - s, length(q - vec2(s * 0.7071)) - s);
      return mix(asas, aksenTopi, (1.0 - smoothstep(-aw, aw, h)) * (1.0 - smoothstep(1.0, 1.1, el)));
    }
    if (corakTopi > 8.5) {
      // Jalur mendatar di keliling, dan bintang empat belas bucu di ubun-ubun.
      float j = smoothstep(-1.0, 1.0, sin(el * 26.0) / max(aa * 26.0, 0.001)) * (1.0 - smoothstep(0.72 - aa, 0.72 + aa, el));
      vec2 q = vec2(d.x, d.z - 0.08) / 0.5;
      float bucu = abs(mod(atan(q.x, q.y), 0.4487990) / 0.2243995 - 1.0);
      float bintang = (1.0 - smoothstep(-aa * 2.0, aa * 2.0, length(q) - mix(0.56, 1.0, bucu))) * step(0.0, d.y);
      return mix(asas, aksenTopi, max(j, bintang));
    }
    if (corakTopi > 7.5) {
      // Anyaman bersilang; sehelai cerah dan sehelai redup, dengan celah di antaranya.
      vec2 c = vec2(az * 12.0 / 6.2831853 + el * 1.9, az * 12.0 / 6.2831853 - el * 1.9);
      vec2 f = abs(fract(c) - 0.5);
      float selang = mod(floor(c.x) + floor(c.y), 2.0), aw = aa * 2.6 / max(cos(el), 0.35);
      float helai = 1.0 - smoothstep(0.41 - aw, 0.41 + aw, mix(f.x, f.y, selang));
      float lengkung = 1.0 - 0.45 * smoothstep(0.1, 0.5, mix(f.y, f.x, selang));
      vec3 daun = mix(asas, aksenTopi, mix(1.0, 0.5, selang)) * lengkung;
      return mix(asas, mix(asas * 0.4, daun, helai), 1.0 - smoothstep(1.02, 1.06, el));
    }
    if (corakTopi > 6.5) {
      w = bulanTopi(w, d, normalize(vec3(0.88, 0.4, -0.18)), 0.4, 0.35, aa);
      w = bulanTopi(w, d, normalize(vec3(-0.88, 0.4, -0.18)), 0.4, 0.35, aa);
      w = bulanTopi(w, d, normalize(vec3(0.0, 0.48, -0.88)), 0.34, 0.35, aa);
      w = bulanTopi(w, d, normalize(vec3(0.3, 0.88, 0.36)), 0.22, 0.6, aa);
      return bulanTopi(w, d, normalize(vec3(-0.36, 0.88, 0.1)), 0.2, 0.1, aa);
    }
    if (corakTopi > 5.5) {
      // Titisan berselang-seli yang mengecil ke ubun-ubun.
      vec2 c = vec2(az * 14.0 / 6.2831853, el * 3.4);
      c.y += 0.5 * mod(floor(c.x), 2.0);
      vec2 q = fract(c) - 0.5;
      float t = clamp((q.y + 0.36) / 0.72, 0.0, 1.0), aw = aa * 3.0 / max(cos(el), 0.35);
      float lebar = 0.72 * sqrt(t) * (1.0 - t);
      float titis = (1.0 - smoothstep(lebar - aw, lebar + aw, abs(q.x))) * step(0.02, t) * step(t, 0.98);
      float kilat = 1.0 - smoothstep(0.03, 0.03 + aw, length((q - vec2(-0.09, -0.12)) * vec2(1.0, 0.6)));
      return mix(asas, mix(aksenTopi, vec3(1.0), kilat * 0.6), titis * (1.0 - smoothstep(1.0, 1.1, el)));
    }
    if (corakTopi > 4.5) {
      w = kepingTopi(w, d, normalize(vec3(0.88, 0.4, -0.18)), 0.42, 0.2, aa);
      w = kepingTopi(w, d, normalize(vec3(-0.88, 0.4, -0.18)), 0.42, 0.7, aa);
      w = kepingTopi(w, d, normalize(vec3(0.12, 0.5, -0.86)), 0.36, 0.0, aa);
      w = kepingTopi(w, d, normalize(vec3(0.62, 0.02, -0.78)), 0.2, 0.4, aa);
      w = kepingTopi(w, d, normalize(vec3(-0.64, 0.06, -0.76)), 0.22, 0.1, aa);
      w = kepingTopi(w, d, normalize(vec3(0.34, 0.86, 0.38)), 0.26, 0.5, aa);
      return kepingTopi(w, d, normalize(vec3(-0.32, 0.9, 0.08)), 0.22, 0.9, aa);
    }
    w = bungaTopi(w, d, normalize(vec3(0.86, 0.42, -0.22)), 0.44, 0.3, aa);
    w = bungaTopi(w, d, normalize(vec3(-0.86, 0.42, -0.22)), 0.44, 1.1, aa);
    w = bungaTopi(w, d, normalize(vec3(0.22, 0.5, -0.84)), 0.34, 2.0, aa);
    w = bungaTopi(w, d, normalize(vec3(-0.42, 0.06, -0.9)), 0.24, 0.8, aa);
    w = bungaTopi(w, d, normalize(vec3(0.3, 0.86, 0.42)), 0.28, 0.2, aa);
    return bungaTopi(w, d, normalize(vec3(-0.34, 0.88, 0.1)), 0.24, 1.6, aa);
  }`;

/** Visor topi penuh dalam ruang modelnya: sempadannya diukur pada kelim model itu. */
const VISOR_PENUH = `
  uniform vec4 visorTopi;
  uniform vec2 kilatVisor;
  float kawasanVisor(){
    float x = abs(vTopi.x), y = vTopi.y, z = vTopi.z, a = 0.006;
    float atas = 0.325 - 0.08 * x * x, bawah = -0.36 + (0.88 - z) * 0.2, belakang = 0.36 + 0.5 * (y - 0.03) * (y - 0.03);
    return smoothstep(-a, a, atas - y) * smoothstep(-a, a, y - bawah) * smoothstep(-a, a, z - belakang);
  }`;

/** Bahagian jejaring yang dicat: seluruhnya, kulit licin topi penuh, atau mengikut atribut bucu `cat`. */
const TOPENG = {
  semua: { topeng: "1.0", terang: "1.0" },
  penuh: {
    // Lapik dalam dan bibir bawah kasar. Tekstur asal membakar pantulan ke atas cat; hanya lubang angin di dagu dikekalkan.
    topeng: "smoothstep(0.52, 0.42, texture2D(roughnessMap, vRoughnessMapUv).g)",
    terang: "mix(1.0, clamp(diffuseColor.g / 0.3, 0.12, 1.0), smoothstep(-0.36, -0.4, vTopi.y) * step(0.5, vTopi.z))",
  },
  atribut: { topeng: "vCat", terang: "1.0" },
} as const;

/** Nilai bertukar melalui seragam, jadi semua gaya memakai satu shader bagi setiap jenis `mod`. */
export function pasangCat(
  bahan: MeshStandardMaterial,
  kod: string | undefined,
  asal: string,
  mod: keyof typeof TOPENG = "semua",
): void {
  const { warna, corak, visor } = gayaTopiDari(kod);
  const v = HEX_VISOR[visor];
  const cat = warna === "asal" ? asal : HEX_TOPI[warna];
  const seragam = {
    catTopi: { value: new Color(cat) },
    aksenTopi: { value: new Color(aksenTopi(cat, corak)) },
    corakTopi: { value: NOMBOR[corak] },
    visorTopi: { value: new Vector4(...new Color(v.warna).toArray(), v.legap < 0.3 ? v.legap : 1) },
    logamTopi: { value: warna === "emas" ? 1 : 0 },
    kilatVisor: { value: new Vector2(v.kasar, v.logam) },
  };
  const penuh = mod === "penuh";
  if (penuh && v.legap < 0.3) bahan.transparent = true;
  const { topeng, terang } = TOPENG[mod];
  const [bucu, serpihan, salin] =
    mod === "atribut"
      ? ["attribute float cat;\nvarying float vCat;\n", "varying float vCat;\n", "vCat = cat;"]
      : ["", "", ""];
  bahan.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, seragam);
    s.vertexShader = `varying vec3 vTopi;\n${bucu}${s.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>\nvTopi = position; ${salin}`,
    );
    s.fragmentShader = `${serpihan}${s.fragmentShader}`
      .replace("#include <common>", `#include <common>\n${GLSL}${penuh ? VISOR_PENUH : ""}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float topengCat = ${topeng};
        diffuseColor.rgb = mix(diffuseColor.rgb, catkanTopi(catTopi) * ${terang}, topengCat);
        ${penuh ? "float adaVisor = kawasanVisor(); diffuseColor = mix(diffuseColor, visorTopi, adaVisor);" : ""}`,
      );
    // Topi penuh asal mempunyai peta logam; cat menggantikannya sepenuhnya.
    s.fragmentShader = s.fragmentShader.replace(
      "#include <metalnessmap_fragment>",
      `#include <metalnessmap_fragment>
        float emasTopi = topengCat * logamTopi;
        ${
          penuh
            ? `roughnessFactor = mix(mix(roughnessFactor, 0.28, step(roughnessFactor, 0.5)), kilatVisor.x, adaVisor);
        metalnessFactor = mix(0.0, kilatVisor.y, adaVisor);
        emasTopi *= 1.0 - adaVisor;`
            : ""
        }
        roughnessFactor = mix(roughnessFactor, 0.24, emasTopi);
        metalnessFactor = mix(metalnessFactor, 0.7, emasTopi);`,
    );
  };
  bahan.customProgramCacheKey = () => `topi-${mod}`;
}
