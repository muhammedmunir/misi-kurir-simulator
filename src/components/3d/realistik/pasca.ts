import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { TELEFON } from "../rupa";
import { seragam } from "./bahan";
import { BOLEH_KABUR, PassKabur } from "./kabur";
import type { Aras } from "./mutu";
import { N8AOPass } from "./vendor/n8ao";

/**
 * Pembesaran peka tepi: AMD FidelityFX Super Resolution 1.0 (EASU), lesen MIT, hak cipta 2021 Advanced Micro Devices.
 * Dua belas sampel ditimbang sepanjang arah tepi, jadi garis muka, rambut dan bumbung kekal tajam pada skala rendah.
 */
const BESAR = `
  void arahTepi(inout vec2 dir, inout float len, float w, float a, float b, float c, float d, float e){
    float dx = d - b, dy = e - a;
    float lx = clamp(abs(dx) / max(max(abs(d - c), abs(c - b)), 1e-5), 0.0, 1.0);
    float ly = clamp(abs(dy) / max(max(abs(e - c), abs(c - a)), 1e-5), 0.0, 1.0);
    dir += vec2(dx, dy) * w; len += (lx * lx + ly * ly) * w;
  }
  void sentuh(inout vec4 jumlah, vec2 o, vec2 dir, vec2 len, float lob, float clp, vec3 c){
    vec2 v = vec2(dot(o, dir), dot(o, vec2(-dir.y, dir.x))) * len;
    float d = min(dot(v, v), clp);
    float wb = 0.4 * d - 1.0, wa = lob * d - 1.0;
    float w = (1.5625 * wb * wb - 0.5625) * wa * wa;
    jumlah += vec4(c * w, w);
  }
  float terang(vec3 c){ return c.b * 0.5 + c.r * 0.5 + c.g; }
  vec3 ambil(ivec2 p, ivec2 had){ return texelFetch(tDiffuse, clamp(p, ivec2(0), had), 0).rgb; }
  vec3 besarkan(vec2 uv){
    ivec2 had = ivec2(asal) - 1;
    vec2 pp = uv * asal - 0.5; ivec2 q = ivec2(floor(pp)); pp -= floor(pp);
    vec3 b = ambil(q + ivec2(0, -1), had), c = ambil(q + ivec2(1, -1), had);
    vec3 e = ambil(q + ivec2(-1, 0), had), f = ambil(q, had), g = ambil(q + ivec2(1, 0), had), h = ambil(q + ivec2(2, 0), had);
    vec3 i = ambil(q + ivec2(-1, 1), had), j = ambil(q + ivec2(0, 1), had), k = ambil(q + ivec2(1, 1), had), l = ambil(q + ivec2(2, 1), had);
    vec3 n = ambil(q + ivec2(0, 2), had), o = ambil(q + ivec2(1, 2), had);
    float bL = terang(b), cL = terang(c), eL = terang(e), fL = terang(f), gL = terang(g), hL = terang(h);
    float iL = terang(i), jL = terang(j), kL = terang(k), lL = terang(l), nL = terang(n), oL = terang(o);
    vec2 dir = vec2(0.0); float len = 0.0;
    arahTepi(dir, len, (1.0 - pp.x) * (1.0 - pp.y), bL, eL, fL, gL, jL);
    arahTepi(dir, len, pp.x * (1.0 - pp.y), cL, fL, gL, hL, kL);
    arahTepi(dir, len, (1.0 - pp.x) * pp.y, fL, iL, jL, kL, nL);
    arahTepi(dir, len, pp.x * pp.y, gL, jL, kL, lL, oL);
    float r = dot(dir, dir);
    dir = r < 3.0517578e-5 ? vec2(1.0, 0.0) : dir / sqrt(r);
    len *= 0.5; len *= len;
    float regang = 1.0 / max(abs(dir.x), abs(dir.y));
    vec2 len2 = vec2(1.0 + (regang - 1.0) * len, 1.0 - 0.5 * len);
    float lob = 0.5 - 0.29 * len, clp = 1.0 / lob;
    vec4 t = vec4(0.0);
    sentuh(t, vec2(0.0, -1.0) - pp, dir, len2, lob, clp, b); sentuh(t, vec2(1.0, -1.0) - pp, dir, len2, lob, clp, c);
    sentuh(t, vec2(-1.0, 1.0) - pp, dir, len2, lob, clp, i); sentuh(t, vec2(0.0, 1.0) - pp, dir, len2, lob, clp, j);
    sentuh(t, vec2(0.0, 0.0) - pp, dir, len2, lob, clp, f); sentuh(t, vec2(-1.0, 0.0) - pp, dir, len2, lob, clp, e);
    sentuh(t, vec2(1.0, 1.0) - pp, dir, len2, lob, clp, k); sentuh(t, vec2(2.0, 1.0) - pp, dir, len2, lob, clp, l);
    sentuh(t, vec2(2.0, 0.0) - pp, dir, len2, lob, clp, h); sentuh(t, vec2(1.0, 0.0) - pp, dir, len2, lob, clp, g);
    sentuh(t, vec2(1.0, 2.0) - pp, dir, len2, lob, clp, o); sentuh(t, vec2(0.0, 2.0) - pp, dir, len2, lob, clp, n);
    vec3 rendah = min(min(f, g), min(j, k)), tinggi = max(max(f, g), max(j, k));
    vec3 hasil = clamp(t.rgb / t.w, rendah, tinggi);
    // Penajaman dihadkan pada julat jiran supaya tepi tidak bercahaya.
    vec3 purata = (mix(mix(f, g, pp.x), mix(j, k, pp.x), pp.y) * 2.0 + (b + c + e + h + i + l + n + o) * 0.25) * 0.25;
    vec3 lebih = (tinggi - rendah) * 0.12;
    return clamp(hasil + (hasil - purata) * tajam, rendah - lebih, tinggi + lebih);
  }`;

/** Kekuatan penajaman; tepi yang sudah licin memerlukan kurang. */
const TAJAM = 0.55;
/** Gred warna akhir: bayang sedikit biru, sorotan hangat, vignet dan butiran halus. */
const Gred = {
  uniforms: {
    tDiffuse: { value: null },
    masa: { value: 0 },
    saiz: { value: new THREE.Vector2(1, 1) },
    asal: { value: new THREE.Vector2(1, 1) },
    tajam: { value: TAJAM },
    /** Matahari pada skrin (uv) dan kekuatan pancarannya. */
    suria: { value: new THREE.Vector3() },
    laju: { value: 0 },
  },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float masa; uniform vec2 saiz; uniform vec2 asal; uniform float tajam, laju; uniform vec3 suria; varying vec2 vUv;
    ${BESAR}
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec3 c;
      if (asal.x < saiz.x - 0.5) c = besarkan(vUv);
      else {
        c = texture2D(tDiffuse, vUv).rgb;
        vec2 px = 1.0 / saiz;
        vec3 k = (texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb
          + texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb) * 0.25;
        c += (c - k) * 0.18;
      }
      ${
        TELEFON
          ? ""
          : `if (laju > 0.01) {
        // Kabur ketika laju: tengah skrin, iaitu jalan dan kenderaan, kekal tajam.
        vec2 q = vUv - vec2(0.5, 0.46);
        float kuat = smoothstep(0.24, 0.62, length(q * vec2(1.0, 0.82))) * laju;
        if (kuat > 0.01) {
          vec3 kabur = c; float mula = h(vUv * saiz + masa);
          for (int i = 0; i < 7; i++) kabur += texture2D(tDiffuse, vUv - q * kuat * 0.036 * (float(i) + mula) / 7.0).rgb;
          c = kabur / 8.0;
        }
      }
      if (suria.z > 0.005) {
        // Pancaran matahari: langit terang yang tidak terlindung dihimpun ke arah matahari.
        vec2 ke = suria.xy - vUv; float pancar = 0.0, mula = h(vUv * saiz - masa);
        for (int i = 0; i < 14; i++) {
          float t = (float(i) + mula) / 14.0;
          vec2 u = vUv + ke * t * 0.92;
          vec3 s = texture2D(tDiffuse, clamp(u, 0.0, 1.0)).rgb;
          pancar += smoothstep(0.62, 0.95, dot(s, vec3(0.3, 0.5, 0.2))) * (0.35 + 0.65 * t);
        }
        float jauh = length(ke * vec2(saiz.x / saiz.y, 1.0));
        vec3 sinar = vec3(1.0, 0.74, 0.44) * pancar / 14.0 * suria.z * smoothstep(1.25, 0.0, jauh);
        c = 1.0 - (1.0 - min(c, 1.0)) * (1.0 - sinar);
      }`
      }
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.14);
      c += mix(vec3(-0.006, 0.002, 0.016), vec3(0.02, 0.006, -0.014), smoothstep(0.1, 0.75, l));
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.24);
      vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.38;
      c += (h(vUv * saiz + masa) - 0.5) * 0.01;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/**
 * Hantaran dunia yang boleh melicinkan tepi. Dua sampel dalam format 32 bit ialah gabungan paling murah yang diukur
 * di Poco M8 Pro: kira-kira 3 FPS, berbanding 5 bagi empat sampel HalfFloat. Sasarannya dibuat hanya apabila dipakai.
 */
class PassDunia extends RenderPass {
  licin = false;
  private sasaran: THREE.WebGLRenderTarget | null = null;
  constructor(
    scene: THREE.Scene,
    camera: THREE.Camera,
    private readonly nada: OutputPass,
  ) {
    super(scene, camera);
  }
  override render(gl: THREE.WebGLRenderer, tulis: THREE.WebGLRenderTarget, baca: THREE.WebGLRenderTarget) {
    this.needsSwap = this.licin;
    if (!this.licin) {
      this.lepas();
      super.render(gl, tulis, baca, 0, false);
      return;
    }
    if (!this.sasaran) {
      this.sasaran = new THREE.WebGLRenderTarget(baca.width, baca.height, {
        type: THREE.HalfFloatType,
        format: THREE.RGBFormat,
        internalFormat: "R11F_G11F_B10F",
        samples: 2,
        resolveDepthBuffer: false,
        resolveStencilBuffer: false,
      });
    }
    this.sasaran.setSize(baca.width, baca.height);
    super.render(gl, tulis, this.sasaran, 0, false);
    this.nada.render(gl, tulis, this.sasaran, 0, false);
  }
  private lepas() {
    this.sasaran?.dispose();
    this.sasaran = null;
  }
  override dispose() {
    this.lepas();
  }
}

const titik = new THREE.Vector3();
const hadap = new THREE.Vector3();
/** Kedudukan matahari pada skrin; pancaran hanya ketika ia rendah, tidak berawan dan hampir dalam pandangan. */
function kiraSuria(hasil: THREE.Vector3, kamera: THREE.Camera) {
  const arah = seragam.arahMatahari.value as THREE.Vector3;
  const warna = seragam.warnaMatahari.value as THREE.Color;
  const depan = kamera.getWorldDirection(hadap).dot(arah);
  const rendah = 1 - THREE.MathUtils.smoothstep(arah.y, 0.35, 0.8);
  // Cahaya bulan kebiruan tidak memancar.
  const hangat = THREE.MathUtils.clamp((warna.r - warna.b) / 3, 0, 1);
  const kuat = 0.85 * rendah * hangat * THREE.MathUtils.smoothstep(depan, 0.45, 0.8);
  if (kuat < 0.005) return hasil.set(0, 0, 0);
  titik.copy(arah).multiplyScalar(500).add(kamera.position).project(kamera);
  return hasil.set(titik.x * 0.5 + 0.5, titik.y * 0.5 + 0.5, kuat);
}

export function buatPasca(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const s = renderer.getDrawingBufferSize(new THREE.Vector2());
  const sasaran = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType });
  const komposer = new EffectComposer(renderer, sasaran);
  komposer.setPixelRatio(1);
  const ao = new N8AOPass(scene, camera, s.x, s.y);
  Object.assign(ao.configuration, {
    gammaCorrection: false,
    aoRadius: 1.6,
    distanceFalloff: 1,
    intensity: 3,
    halfRes: true,
    depthAwareUpsampling: true,
  });
  ao.configuration.color = new THREE.Color("#0b0f1c");
  ao.setQualityMode("Medium");
  // Pengesanan automatik melukis seluruh dunia dua kali lagi setiap bingkai hanya kerana ada kaca dan titisan hujan.
  ao.configuration.transparencyAware = false;
  ao.autoDetectTransparency = false;
  const bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), 0.2, 0.75, 1.25);
  // Satu piksel NaN yang masuk ke bloom menjadi tompok hitam besar selama satu bingkai, jadi ia dibuang di sini.
  bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace(
    /vec4 texel = [^;]+;/,
    `$&
      if (any(equal(floatBitsToUint(texel.rgb) & 0x7f800000u, uvec3(0x7f800000u)))) texel = vec4(0.0);`,
  );
  const smaa = new SMAAPass(s.x, s.y);
  const gred = new ShaderPass(Gred);
  gred.uniforms.saiz.value.copy(s);
  gred.uniforms.asal.value.copy(s);
  let skala = 1;
  // Tanpa AO, dunia dilukis terus oleh hantaran biasa.
  const nada = new OutputPass();
  const terus = new PassDunia(scene, camera, nada);
  terus.enabled = false;
  let adaAo = true;
  const kabur = new PassKabur(scene, camera, () => (adaAo ? ao.beautyRenderTarget.depthTexture : null));
  for (const p of [terus, ao, kabur, bloom, nada, smaa, gred]) komposer.addPass(p);
  return {
    komposer,
    /** Pilihan pemain; diabaikan pada kualiti yang sudah ada SMAA. */
    tepiLicin: false,
    mutu({
      ao: denganAo,
      bloom: adaBloom,
      smaa: adaSmaa,
      skala: baharu,
    }: Pick<Aras, "ao" | "bloom" | "smaa" | "skala">) {
      skala = baharu;
      adaAo = ao.enabled = denganAo;
      bloom.enabled = adaBloom;
      smaa.enabled = adaSmaa;
    },
    /** Latar kabur sedang dipakai: masa bingkainya bukan ukuran untuk kualiti semasa memandu. */
    get mengabur() {
      return kabur.enabled;
    },
    lukis(masa: number, malam: number, laju = 0, dt = 0) {
      kabur.kemas(dt);
      terus.enabled = !adaAo && !kabur.melukisDunia;
      terus.licin = this.tepiLicin && terus.enabled && !bloom.enabled && !smaa.enabled;
      nada.enabled = !terus.licin;
      gred.uniforms.tajam.value = terus.licin ? 0.3 : TAJAM;
      renderer.getDrawingBufferSize(s);
      gred.uniforms.saiz.value.copy(s);
      s.multiplyScalar(skala).round();
      const { asal } = gred.uniforms;
      if (!s.equals(asal.value)) {
        komposer.setSize(s.x, s.y);
        asal.value.copy(s);
      }
      bloom.strength = 0.2 + 0.22 * malam;
      bloom.threshold = 1.25 - 0.55 * malam;
      gred.uniforms.masa.value = masa % 10;
      if (!TELEFON) {
        kiraSuria(gred.uniforms.suria.value, camera);
        gred.uniforms.laju.value = laju;
      }
      komposer.render();
    },
    /** Mesh skrin penuh AO, untuk menyusun shadernya sebelum kualiti dinaikkan. */
    meshAo(): THREE.Object3D {
      // Hantaran pertama menukar shader ini apabila GPU menyokong mip kedalaman; tetapkan sekarang.
      ao.depthMipsSupported = Boolean(ao.configuration.depthMips) && renderer.extensions.has("EXT_color_buffer_float");
      ao.configureAOPass(ao.configuration.depthBufferType, false);
      const o = new THREE.Object3D();
      for (const q of Object.values(ao) as { _mesh?: THREE.Mesh }[]) if (q?._mesh) o.add(q._mesh.clone());
      return o;
    },
    /** Lukis semua hantaran tanpa dunia, supaya shadernya siap sebelum bingkai pertama. */
    panaskan() {
      const { mask } = camera.layers;
      const kemasBayang = renderer.shadowMap.autoUpdate;
      camera.layers.disableAll();
      renderer.shadowMap.autoUpdate = false;
      // Shader latar kabur turut siap, supaya kamera serahan yang pertama tidak tersentak.
      kabur.enabled = BOLEH_KABUR;
      komposer.render(0);
      kabur.enabled = false;
      renderer.shadowMap.autoUpdate = kemasBayang;
      camera.layers.mask = mask;
    },
    buang() {
      for (const p of komposer.passes) p.dispose();
      komposer.dispose();
    },
  };
}
