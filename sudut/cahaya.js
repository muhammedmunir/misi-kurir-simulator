import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import cahayaUrl from "./aset/langit/cahaya.hdr?url";
import langitUrl from "./aset/langit/langit.jpg?url";

/** Matahari petang dari kanan hadapan: menerangi muka kedai di kiri dan memberi garis cahaya pada watak. */
export const ARAH_MATAHARI = new THREE.Vector3(0.86, 0.35, -0.37).normalize();
const U_MATAHARI = 0.6074;

const KABUS_JAUH = new THREE.Color("#93a5b2");
const KABUS_MATAHARI = new THREE.Color("#ffd9a0");

/** Kabus yang lebih hangat ke arah matahari. Mesti dipanggil sebelum sebarang bahan dikompil. */
export function pasangKabus() {
  const { x, y, z } = ARAH_MATAHARI;
  THREE.ShaderChunk.fog_pars_vertex = "#ifdef USE_FOG\n varying vec3 vKabus;\n#endif";
  THREE.ShaderChunk.fog_vertex = "#ifdef USE_FOG\n vKabus = mvPosition.xyz;\n#endif";
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor; varying vec3 vKabus; uniform float fogDensity;
  #endif`;
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
    float jarakKabus = length(vKabus);
    float kabus = 1.0 - exp(-pow(jarakKabus * fogDensity, 1.35));
    float keMatahari = max(dot(normalize(vKabus), normalize((viewMatrix * vec4(${x}, ${y}, ${z}, 0.0)).xyz)), 0.0);
    vec3 warnaKabus = mix(fogColor, vec3(${KABUS_MATAHARI.toArray().join(",")}) * 1.35, pow(keMatahari, 5.0) * 0.85);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, warnaKabus, kabus);
  #endif`;
}

export async function pasangCahaya(scene, renderer) {
  scene.fog = new THREE.FogExp2(KABUS_JAUH, 0.0042);

  // Putar langit supaya mataharinya sejajar dengan cahaya berarah.
  const sudutLangit = (U_MATAHARI - 0.5) * Math.PI * 2;
  const sudutMatahari = Math.atan2(ARAH_MATAHARI.z, ARAH_MATAHARI.x);
  const putaran = sudutLangit - sudutMatahari;

  const hdr = await new RGBELoader().loadAsync(cahayaUrl);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(hdr).texture;
  scene.environmentRotation.set(0, putaran, 0);
  scene.environmentIntensity = 0.74;
  hdr.dispose();
  pmrem.dispose();

  const peta = await new THREE.TextureLoader().loadAsync(langitUrl);
  peta.colorSpace = THREE.NoColorSpace;
  peta.wrapS = THREE.RepeatWrapping;
  peta.generateMipmaps = false;
  peta.minFilter = THREE.LinearFilter;
  const kubah = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 24),
    new THREE.ShaderMaterial({
      uniforms: { peta: { value: peta }, putaran: { value: putaran }, matahari: { value: ARAH_MATAHARI } },
      vertexShader: `varying vec3 vArah;
        void main(){ vArah = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `uniform sampler2D peta; uniform float putaran; uniform vec3 matahari; varying vec3 vArah;
        void main(){
          vec3 d = normalize(vArah);
          float u = atan(d.z, d.x) + putaran;
          // Peta memegang 1084 daripada 2048 baris; tampal ke bawah ufuk.
          float v = clamp(1.0 - (0.5 - asin(clamp(d.y, -0.04, 1.0)) / 3.14159265) * 2048.0 / 1084.0, 0.0, 1.0);
          vec3 s = pow(textureLod(peta, vec2(u / 6.2831853 + 0.5, v), 0.0).rgb, vec3(2.2));
          vec3 c = 2.0 * s / max(1.0 - s, 0.02);
          float m = max(dot(d, matahari), 0.0);
          c *= mix(vec3(0.42, 0.58, 0.84), vec3(1.25, 0.9, 0.58), smoothstep(-0.1, 1.0, dot(d, matahari)));
          c += vec3(1.0, 0.72, 0.4) * (pow(m, 40.0) * 0.8 + pow(m, 1400.0) * 14.0);
          float ufuk = 1.0 - smoothstep(-0.02, 0.16, d.y);
          c = mix(c, mix(mix(vec3(0.95, 0.66, 0.42), vec3(0.42, 0.5, 0.62), smoothstep(0.4, -0.8, dot(d, matahari))), vec3(1.7, 1.05, 0.5), pow(m, 5.0)), ufuk * 0.72);
          gl_FragColor = vec4(min(c, vec3(24.0)), 1.0);
        }`,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
  kubah.frustumCulled = false;
  kubah.renderOrder = -10;
  scene.add(kubah);

  const matahari = new THREE.DirectionalLight("#ffb164", 8.4);
  matahari.castShadow = true;
  matahari.shadow.mapSize.set(4096, 4096);
  matahari.shadow.radius = 2.2;
  matahari.shadow.bias = -0.00025;
  matahari.shadow.normalBias = 0.035;
  const k = matahari.shadow.camera;
  k.left = -34;
  k.right = 34;
  k.top = 26;
  k.bottom = -26;
  k.near = 1;
  k.far = 140;
  matahari.target.position.set(0, 0, -6);
  matahari.position.copy(matahari.target.position).addScaledVector(ARAH_MATAHARI, 70);
  scene.add(matahari, matahari.target);

  // Pantulan hangat dari tanah yang disinari.
  scene.add(new THREE.HemisphereLight("#b9d2ee", "#8a6a48", 0.35));
  return { matahari, kubah };
}
