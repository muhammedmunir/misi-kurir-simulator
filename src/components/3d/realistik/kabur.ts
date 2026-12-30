/**
 * Latar kabur seperti kamera sebenar, untuk mod foto dan kamera serahan sahaja. Kaburnya dikumpul pada separuh
 * resolusi dalam corak pilin; piksel yang fokus tidak pernah dicampur, jadi muka dan parsel kekal tajam.
 */
import * as THREE from "three";
import { FullScreenQuad, Pass } from "three/examples/jsm/postprocessing/Pass.js";
import { kaburLatar } from "../latar-kabur";
import { TELEFON, TELEFON_JIMAT } from "../rupa";

export const BOLEH_KABUR = !TELEFON_JIMAT;

const VERTEKS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const KEDALAMAN = `
  uniform sampler2D dalam; uniform vec2 kamera; uniform vec3 fokus;
  float jauh(vec2 uv){
    float z = texture2D(dalam, uv).r;
    return kamera.x * kamera.y / (kamera.y - z * (kamera.y - kamera.x));
  }
  // Bulatan kabur lensa: berkadar dengan |1 - fokus / jarak|, hingga 1.
  float bulat(float d){ return clamp((abs(1.0 - fokus.x / d) - fokus.y) * 1.7, 0.0, 1.0) * fokus.z; }`;

const uniformKongsi = () => ({
  dalam: { value: null as THREE.Texture | null },
  kamera: { value: new THREE.Vector2() },
  fokus: { value: new THREE.Vector3() },
});

export class PassKabur extends Pass {
  private readonly kongsi = uniformKongsi();
  private readonly kumpul = new THREE.ShaderMaterial({
    uniforms: {
      ...this.kongsi,
      tDiffuse: { value: null },
      nisbah: { value: 1 },
    },
    vertexShader: VERTEKS,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float nisbah; varying vec2 vUv; ${KEDALAMAN}
      const float JEJARI = 0.021;
      void main(){
        float d0 = jauh(vUv), c0 = bulat(d0);
        vec3 jumlah = min(texture2D(tDiffuse, vUv).rgb, vec3(6.0));
        float berat = 1.0;
        for (int i = 1; i <= ${TELEFON ? 22 : 44}; i++) {
          float r = sqrt(float(i) / ${TELEFON ? "22.0" : "44.0"});
          float a = float(i) * 2.39996;
          vec2 u = vUv + vec2(cos(a) * nisbah, sin(a)) * r * JEJARI;
          vec3 s = min(texture2D(tDiffuse, u).rgb, vec3(6.0));
          float d = jauh(u), c = bulat(d);
          // Benda di belakang tidak merebak ke atas benda di hadapannya.
          if (d > d0) c = min(c, c0 * 2.0);
          float m = smoothstep(r - 0.16, r + 0.02, c);
          jumlah += mix(jumlah / berat, s, m);
          berat += 1.0;
        }
        gl_FragColor = vec4(jumlah / berat, c0);
      }`,
    depthTest: false,
    depthWrite: false,
  });
  private readonly campur = new THREE.ShaderMaterial({
    uniforms: {
      ...this.kongsi,
      tDiffuse: { value: null },
      kabur: { value: null },
      piksel: { value: new THREE.Vector2() },
    },
    vertexShader: VERTEKS,
    fragmentShader: `uniform sampler2D tDiffuse, kabur; uniform vec2 piksel; varying vec2 vUv; ${KEDALAMAN}
      void main(){
        vec4 tajam = texture2D(tDiffuse, vUv);
        // Purata jiran yang turut kabur menghilangkan bintik daripada sampel yang jarang.
        vec4 k = vec4(0.0);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec4 s = texture2D(kabur, vUv + vec2(float(x), float(y)) * piksel * 1.3);
          k += vec4(s.rgb, 1.0) * (s.a + 0.002);
        }
        k.rgb /= k.a;
        // Tepi benda hadapan yang kabur melimpah sedikit; selebihnya mengikut kedalaman piksel ini sendiri.
        gl_FragColor = vec4(mix(tajam.rgb, k.rgb, smoothstep(0.03, 0.26, bulat(jauh(vUv)))), tajam.a);
      }`,
    depthTest: false,
    depthWrite: false,
  });
  private readonly skrin = new FullScreenQuad();
  private readonly separuh = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private readonly dunia: THREE.WebGLRenderTarget;
  private kuat = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly lensa: THREE.Camera,
    /** Kedalaman hantaran AO apabila AO aktif; `null` bermakna pas ini melukis dunia sendiri. */
    private readonly kedalamanAo: () => THREE.Texture | null,
  ) {
    super();
    this.dunia = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      depthTexture: new THREE.DepthTexture(1, 1),
    });
    this.enabled = false;
  }

  /** Pas ini melukis dunia sendiri apabila AO tiada, jadi pas dunia biasa dilangkau. */
  get melukisDunia(): boolean {
    return this.enabled && !this.kedalamanAo();
  }

  /** Setiap bingkai: naik atau turun beransur-ansur, dan lepaskan ingatan GPU apabila habis. */
  kemas(dt: number): void {
    const sasar = BOLEH_KABUR && kaburLatar.mahu ? 1 : 0;
    this.kuat = THREE.MathUtils.clamp(this.kuat + Math.sign(sasar - this.kuat) * dt * 2.5, 0, 1);
    const hidup = this.kuat > 0;
    if (this.enabled && !hidup) this.lepaskan();
    this.enabled = hidup;
  }

  private lepaskan() {
    this.dunia.dispose();
    this.separuh.dispose();
  }

  override render(
    renderer: THREE.WebGLRenderer,
    tulis: THREE.WebGLRenderTarget,
    baca: THREE.WebGLRenderTarget,
    _dt = 0,
  ): void {
    const { width: l, height: t } = baca;
    const ao = this.kedalamanAo();
    let sumber = baca;
    if (!ao) {
      if (this.dunia.width !== l || this.dunia.height !== t) this.dunia.setSize(l, t);
      renderer.setRenderTarget(this.dunia);
      renderer.clear();
      renderer.render(this.scene, this.lensa);
      sumber = this.dunia;
    }
    const [sl, st] = [Math.ceil(l / 2), Math.ceil(t / 2)];
    if (this.separuh.width !== sl || this.separuh.height !== st) this.separuh.setSize(sl, st);
    const { near, far } = this.lensa as THREE.PerspectiveCamera;
    const k = this.kuat * this.kuat * (3 - 2 * this.kuat);
    this.kongsi.dalam.value = ao ?? this.dunia.depthTexture;
    this.kongsi.kamera.value.set(near, far);
    // Lensa dari jauh hampir tidak mengaburkan apa-apa; tanpa ini jalan kelihatan seperti model mainan.
    this.kongsi.fokus.value.set(kaburLatar.fokus, kaburLatar.jalur, k * Math.min(1, 7.5 / kaburLatar.fokus));
    this.kumpul.uniforms.tDiffuse.value = sumber.texture;
    this.kumpul.uniforms.nisbah.value = t / l;
    this.skrin.material = this.kumpul;
    renderer.setRenderTarget(this.separuh);
    this.skrin.render(renderer);
    this.campur.uniforms.tDiffuse.value = sumber.texture;
    this.campur.uniforms.kabur.value = this.separuh.texture;
    this.campur.uniforms.piksel.value.set(1 / sl, 1 / st);
    this.skrin.material = this.campur;
    renderer.setRenderTarget(this.renderToScreen ? null : tulis);
    this.skrin.render(renderer);
  }

  override dispose(): void {
    this.lepaskan();
    this.kumpul.dispose();
    this.campur.dispose();
    this.skrin.dispose();
  }
}
