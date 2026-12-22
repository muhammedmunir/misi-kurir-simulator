import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { N8AOPass } from "./vendor/n8ao";

/** Gred warna akhir: bayang sedikit biru, sorotan hangat, vignet dan butiran halus. */
const Gred = {
  uniforms: { tDiffuse: { value: null }, masa: { value: 0 }, saiz: { value: new THREE.Vector2(1, 1) } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float masa; uniform vec2 saiz; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 px = 1.0 / saiz;
      vec3 k = (texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb
        + texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb) * 0.25;
      c += (c - k) * 0.18;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.14);
      c += mix(vec3(-0.006, 0.002, 0.016), vec3(0.02, 0.006, -0.014), smoothstep(0.1, 0.75, l));
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.24);
      vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.38;
      c += (h(vUv * saiz + masa) - 0.5) * 0.01;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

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
  const bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), 0.2, 0.75, 1.25);
  const smaa = new SMAAPass(s.x, s.y);
  const gred = new ShaderPass(Gred);
  gred.uniforms.saiz.value.copy(s);
  // Tanpa AO, dunia dilukis terus oleh hantaran biasa.
  const terus = new RenderPass(scene, camera);
  terus.enabled = false;
  for (const p of [terus, ao, bloom, new OutputPass(), smaa, gred]) komposer.addPass(p);
  return {
    komposer,
    mutu({ ao: adaAo, bloom: adaBloom }: { ao: boolean; bloom: boolean }) {
      ao.enabled = adaAo;
      terus.enabled = !adaAo;
      bloom.enabled = adaBloom;
    },
    lukis(masa: number, malam: number) {
      renderer.getDrawingBufferSize(s);
      if (s.x !== gred.uniforms.saiz.value.x || s.y !== gred.uniforms.saiz.value.y) {
        komposer.setSize(s.x, s.y);
        gred.uniforms.saiz.value.copy(s);
      }
      bloom.strength = 0.2 + 0.22 * malam;
      bloom.threshold = 1.25 - 0.55 * malam;
      gred.uniforms.masa.value = masa % 10;
      komposer.render();
    },
    /** Lukis semua hantaran tanpa dunia, supaya shadernya siap sebelum bingkai pertama. */
    panaskan() {
      const { mask } = camera.layers;
      const kemasBayang = renderer.shadowMap.autoUpdate;
      camera.layers.disableAll();
      renderer.shadowMap.autoUpdate = false;
      komposer.render(0);
      renderer.shadowMap.autoUpdate = kemasBayang;
      camera.layers.mask = mask;
    },
    buang() {
      for (const p of komposer.passes) p.dispose();
      komposer.dispose();
    },
  };
}
