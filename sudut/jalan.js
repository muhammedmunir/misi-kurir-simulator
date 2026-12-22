import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { Pembina, pbr, rawak, suntik, uvDunia } from "./bahan.js";

export const JALAN = { kiri: -3.6, kanan: 3.6, zMula: 46, zAkhir: -92 };

/** Topeng lopak yang sama digunakan untuk warna, kekasaran, normal dan pantulan. */
const LOPAK = `
  uniform sampler2D pantul; uniform mat4 matriksPantul; uniform float masa;
  float lopak(vec2 p){
    float a = fbm(p * vec2(0.42, 0.2) + 3.7);
    float tepi = smoothstep(1.9, 3.4, abs(p.x)) * 0.13;
    float alur = exp(-pow((abs(abs(p.x) - 1.75) - 0.72) * 3.2, 2.0)) * 0.06;
    return smoothstep(0.518, 0.573, a + tepi + alur);
  }
  float lembap(vec2 p){ return smoothstep(0.32, 0.62, fbm(p * vec2(0.42, 0.2) + 3.7) + smoothstep(1.6, 3.6, abs(p.x)) * 0.16); }
  float topengLopak, topengLembap;
`;

export function buatJalan(scene) {
  const kumpulan = new THREE.Group();
  const cermin = new Reflector(new THREE.PlaneGeometry(1, 1), {
    textureWidth: 1024,
    textureHeight: 576,
    clipBias: 0.002,
    multisample: 0,
  });
  cermin.rotation.x = -Math.PI / 2;
  cermin.position.y = 0.004;
  cermin.updateMatrixWorld(true);
  const rt = cermin.getRenderTarget();
  rt.texture.generateMipmaps = true;
  rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
  const seragam = {
    pantul: { value: rt.texture },
    matriksPantul: { value: new THREE.Matrix4() },
    masa: { value: 0 },
  };
  const songsang = cermin.matrixWorld.clone().invert();

  const aspal = suntik(pbr("asphalt_02", 3.4, { vertexColors: false }), {
    seragam,
    atas: LOPAK,
    warna: `
      topengLopak = lopak(vW.xz); topengLembap = lembap(vW.xz);
      float besar = fbm(vW.xz * 0.35);
      diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, 0.5) * mix(1.25, 2.1, besar);
      // Tampalan aspal lama
      vec2 t1 = abs(vW.xz - vec2(1.7, 1.0)) - vec2(0.95, 2.6); vec2 t2 = abs(vW.xz - vec2(-1.5, -13.0)) - vec2(1.2, 1.7);
      float gegar = (bunyi(vW.xz * 6.0) - 0.5) * 0.12;
      float tampal = max(smoothstep(0.04, -0.02, max(t1.x, t1.y) + gegar), smoothstep(0.04, -0.02, max(t2.x, t2.y) + gegar));
      diffuseColor.rgb *= mix(1.0, 0.62, tampal);
      // Cat jalan yang haus
      float haus = smoothstep(0.3, 0.52, fbm(vW.xz * 5.0) * 0.7 + bunyi(vW.xz * 31.0) * 0.3);
      float putus = step(fract(vW.z / 6.0), 0.5);
      float garis = smoothstep(0.075, 0.055, abs(vW.x)) * putus + smoothstep(0.06, 0.045, abs(abs(vW.x) - 3.22));
      float lintas = step(abs(vW.z + 21.0), 1.7) * step(fract(vW.x / 1.05 + 0.25), 0.5) * step(abs(vW.x), 3.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.6, 0.54), clamp(garis + lintas, 0.0, 1.0) * haus * 0.88);
      // Debu tepi
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.155, 0.105), smoothstep(2.7, 3.7, abs(vW.x)) * fbm(vW.xz * 1.7) * 0.75);
      diffuseColor.rgb *= mix(1.0, 0.5, topengLembap) * mix(1.0, 0.5, topengLopak);`,
    kasar:
      "metalnessFactor = 0.0; roughnessFactor = mix(clamp(roughnessFactor * 1.05, 0.6, 1.0), 0.62, topengLembap); roughnessFactor = mix(roughnessFactor, 1.0, topengLopak);",
    normal: `
      vec2 riak = vec2(bunyi(vW.xz * 7.0 + masa * 0.7) - 0.5, bunyi(vW.zx * 7.0 - masa * 0.6) - 0.5) * 0.006;
      normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), topengLopak * 0.97));`,
    pancar: `{
      vec4 q = matriksPantul * vec4(vW, 1.0); vec2 uvP = q.xy / q.w;
      vec3 nd = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      float kos = clamp(dot(normalize(vViewPosition), nd), 0.0, 1.0);
      float fres = 0.025 + 0.975 * pow(1.0 - kos, 5.0);
      vec3 tajam = textureLod(pantul, uvP + riak, 0.0).rgb;
      vec2 kabur = (normal.xy - nd.xy) * 0.09;
      vec3 pudar = textureLod(pantul, uvP + kabur, 3.6).rgb;
      totalEmissiveRadiance += min(tajam, vec3(9.0)) * fres * topengLopak + min(pudar, vec3(4.0)) * fres * topengLembap * (1.0 - topengLopak) * 0.55;
    }`,
  });
  const { zMula, zAkhir } = JALAN;
  const pj = zMula - zAkhir;
  const g = new THREE.PlaneGeometry(7.4, pj).rotateX(-Math.PI / 2).translate(0, 0, (zMula + zAkhir) / 2);
  const jalan = new THREE.Mesh(uvDunia(g), aspal);
  jalan.receiveShadow = true;
  kumpulan.add(jalan);

  // Tanah berumput di kedua-dua belah
  const rumput = suntik(pbr("leafy_grass", 2.6, { vertexColors: false }), {
    warna: `
      float r1 = fbm(vW.xz * 0.5), r2 = fbm(vW.xz * 2.3 + 9.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04, 0.092, 0.01), 0.9) * mix(0.55, 1.25, r1);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.21, 0.15, 0.09) * (0.6 + r2), smoothstep(0.56, 0.7, r2) * 0.55);`,
    kasar: "metalnessFactor = 0.0; roughnessFactor = max(roughnessFactor, 0.85);",
  });
  const tanah = new THREE.PlaneGeometry(240, 260, 120, 130).rotateX(-Math.PI / 2);
  const p = tanah.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const luar = THREE.MathUtils.smoothstep(Math.abs(x), 17, 80);
    p.setY(
      i,
      0.05 +
        luar * (Math.sin(x * 0.05) * 1.2 + Math.cos(z * 0.043 + x * 0.02) * 1.4 + 1.2) -
        (Math.abs(x) < 6 ? 0.25 : 0),
    );
  }
  tanah.computeVertexNormals();
  const mTanah = new THREE.Mesh(uvDunia(tanah), rumput);
  mTanah.receiveShadow = true;
  kumpulan.add(mTanah);

  // Bahu jalan bercat hitam putih, longkang dan laluan pejalan kaki
  const b = new Pembina();
  const r = rawak(11);
  const konkrit = suntik(pbr("concrete_pavement", 2.4), {
    warna: `float kd = fbm(vW.xz * 1.4 + vW.y * 3.0); diffuseColor.rgb *= mix(0.62, 1.2, kd);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.09, 0.045), smoothstep(0.55, 0.75, fbm(vW.xz * 3.1 + 4.0)) * 0.5);`,
    kasar: "metalnessFactor = 0.0;",
  });
  const cat = suntik(pbr("white_plaster_02", 1.6), {
    warna:
      "float hs = fbm(vW.zy * 4.0 + vW.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.18, 0.15), smoothstep(0.5, 0.68, hs) * 0.85);",
    kasar: "metalnessFactor = 0.0;",
  });
  for (const sisi of [-1, 1]) {
    for (let z = zMula; z > zAkhir; z -= 0.9) {
      const gelap = Math.round(z / 0.9) % 2 === 0;
      b.kotak(cat, 0.17, 0.2 + r() * 0.006, 0.885, sisi * 3.69, 0.06, z - 0.45, gelap ? "#2b2b2a" : "#e9e4d6");
    }
  }
  // Longkang di kiri: dasar gelap dan jeriji besi
  const besi = new THREE.MeshStandardMaterial({
    color: "#4a4742",
    metalness: 0.75,
    roughness: 0.62,
    vertexColors: true,
  });
  const gelap = new THREE.MeshStandardMaterial({ color: "#0b0b09", roughness: 0.95, vertexColors: true });
  b.kotak(gelap, 0.46, 0.05, pj, -4.0, -0.2, (zMula + zAkhir) / 2);
  for (let z = 27; z > -46; z -= 0.055) b.kotak(besi, 0.44, 0.03, 0.02, -4.0, 0.135, z, "#8a8178");
  b.kotak(besi, 0.03, 0.05, 73, -3.8, 0.13, -9.5);
  b.kotak(besi, 0.03, 0.05, 73, -4.21, 0.13, -9.5);
  // Laluan kanan
  for (let z = zMula; z > zAkhir; z -= 1.2)
    b.kotak(
      konkrit,
      1.5,
      0.14 + r() * 0.012,
      1.185,
      4.55,
      0.075,
      z - 0.6,
      new THREE.Color().setScalar(0.8 + r() * 0.3),
    );
  // Dataran gerai
  const batu = suntik(pbr("pavement_02", 2.6), {
    warna: `diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, 0.62) * mix(0.7, 1.25, fbm(vW.xz * 0.9));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.1, 0.045), smoothstep(0.6, 0.78, fbm(vW.xz * 2.6 + 8.0)) * 0.6);`,
    kasar: "metalnessFactor = 0.0;",
  });
  b.kotak(batu, 7.4, 0.14, 9.4, 9.0, 0.07, -2.6);
  b.siap(kumpulan);
  scene.add(kumpulan);

  return {
    konkrit,
    /** Objek dalam senarai ini tidak dilukis dalam pantulan lopak. */
    tanpaPantulan: [],
    kemas(renderer, camera, masa) {
      seragam.masa.value = masa;
      camera.updateMatrixWorld();
      jalan.visible = false;
      for (const o of this.tanpaPantulan) o.visible = false;
      cermin.onBeforeRender(renderer, scene, camera);
      jalan.visible = true;
      for (const o of this.tanpaPantulan) o.visible = true;
      seragam.matriksPantul.value.copy(cermin.material.uniforms.textureMatrix.value).multiply(songsang);
    },
  };
}
