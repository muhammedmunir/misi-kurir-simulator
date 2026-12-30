import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import * as THREE from "three";
import { TELEFON } from "../rupa";
import { seragam } from "./bahan";
import { DINDING_LAMPU_GLSL } from "./glsl";

const BILANGAN = TELEFON ? 2400 : 3200;
const KOTAK = [26, 18, 26] as const;
/** Lebar jaluran sebenar (m); yang lebih halus daripada satu piksel dilukis selebar satu piksel tetapi lebih lut sinar. */
const LEBAR = 0.0026;

/**
 * Titisan hujan dikira sepenuhnya dalam shader. Ia tinggal dalam ruang dunia dan berulang di sekeliling kamera, jadi
 * hujan melintas dengan betul semasa memandu. Pada waktu malam ia hanya jelas berhampiran lampu jalan.
 */
export function buatHujan(): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const benih = new Float32Array(BILANGAN * 4);
  for (let i = 0; i < benih.length; i++) benih[i] = Math.random();
  g.setAttribute("benih", new THREE.InstancedBufferAttribute(benih, 4));
  g.instanceCount = BILANGAN;
  const { center, width, depth } = WAREHOUSE;
  const vec = (v: readonly number[]) => `vec${v.length}(${v.map((n) => n.toFixed(2)).join(", ")})`;
  const bahan = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { masa: seragam.masa, lampu: seragam.lampu, hujan: seragam.hujan, angin: seragam.angin },
    vertexShader: `attribute vec4 benih; uniform float masa, lampu, hujan, angin;
      varying float legap; varying vec2 letak; varying vec3 cahaya;
      ${DINDING_LAMPU_GLSL}
      void main() {
        vec3 kotak = ${vec(KOTAK)};
        // Laju tetap bagi setiap titis: laju yang berubah akan melompatkan kedudukannya, kerana ia didarab dengan masa.
        vec3 laju = vec3(-2.6 - benih.w, -15.0 - 5.0 * benih.w, 0.7);
        vec3 asas = cameraPosition - kotak * vec3(0.5, 0.35, 0.5);
        vec3 p = asas + mod(benih.xyz * kotak + laju * masa - asas, kotak);
        vec3 a = (viewMatrix * vec4(p, 1.0)).xyz;
        vec3 b = (viewMatrix * vec4(p - laju * 0.026, 1.0)).xyz;
        float jauh = -a.z;
        float lebar = max(${LEBAR}, jauh * 0.00085);
        vec3 sisi = normalize(cross(b - a, a) + vec3(1e-5, 0.0, 0.0));
        vec3 v = mix(a, b, position.y) + sisi * position.x * lebar;
        vec2 dariGudang = abs(p.xz - ${vec([center.x, center.z])}) - ${vec([width / 2, depth / 2])};
        float teduh = step(max(dariGudang.x, dariGudang.y), 0.0);
        legap = sqrt(${LEBAR} / lebar) * smoothstep(0.7, 2.0, jauh) * smoothstep(13.0, 8.0, jauh)
          * step(benih.w, hujan) * (1.0 - teduh);
        letak = position.xy;
        cahaya = mix(vec3(0.62, 0.68, 0.74), vec3(0.055, 0.062, 0.075), lampu) + sekitarLampu(p) * 1.5;
        gl_Position = legap > 0.004 ? projectionMatrix * vec4(v, 1.0) : vec4(0.0, 0.0, 2.0, 1.0);
      }`,
    fragmentShader: `varying float legap; varying vec2 letak; varying vec3 cahaya;
      void main() {
        float k = (1.0 - letak.x * letak.x) * smoothstep(0.0, 0.25, letak.y) * smoothstep(1.0, 0.45, letak.y);
        gl_FragColor = vec4(cahaya, k * legap * 0.62);
      }`,
  });
  const mesh = new THREE.Mesh(g, bahan);
  mesh.name = "weather-rain";
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.userData.noCastShadow = true;
  mesh.renderOrder = 6;
  return mesh;
}
