import { assetUrl } from "@/lib/asset-url";
import * as THREE from "three";

/**
 * Awan rupa ringan: satu gambar langit 225 KB dibaca pada kubah langit yang sudah dilukis, jadi tiada draw call
 * tambahan. Hanya bentuk awan diambil; warnanya mengikut waktu dan cuaca.
 */
export function pasangAwan(bahan: THREE.MeshBasicMaterial) {
  const kosong = new THREE.DataTexture(new Uint8Array([0, 0, 255, 255]), 1, 1);
  kosong.needsUpdate = true;
  const uniform = {
    petaAwan: { value: kosong as THREE.Texture },
    warnaAwan: { value: new THREE.Color("#ffffff") },
    tebalAwan: { value: 0 },
  };
  bahan.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniform);
    shader.vertexShader = `varying vec3 vArah;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n  vArah = position;",
    );
    shader.fragmentShader =
      `uniform sampler2D petaAwan;\nuniform vec3 warnaAwan;\nuniform float tebalAwan;\nvarying vec3 vArah;\n${shader.fragmentShader}`.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  vec3 arahLangit = normalize(vArah);
  if (arahLangit.y > 0.0 && tebalAwan > 0.0) {
    // Peta memegang 1084 daripada 2048 baris panorama.
    float v = 1.0 - (0.5 - asin(min(arahLangit.y, 1.0)) / 3.14159265) * 2048.0 / 1084.0;
    vec3 gambar = texture2D(petaAwan, vec2(atan(arahLangit.z, arahLangit.x) / 6.2831853 + 0.5, v)).rgb;
    // Awan hampir kelabu; langit biru jauh lebih biru daripada merah.
    float awan = smoothstep(0.5, 0.92, gambar.r / max(gambar.b, 0.01));
    float ufuk = smoothstep(0.02, 0.14, arahLangit.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, warnaAwan * (0.72 + 0.34 * gambar.r), awan * ufuk * tebalAwan);
  }`,
      );
  };
  bahan.customProgramCacheKey = () => "langit-awan";

  let dibuang = false;
  let tekstur: THREE.Texture | undefined;
  // Tanpa gambar (rangkaian gagal) langit kekal seperti biasa.
  new THREE.TextureLoader().load(assetUrl("aset/langit/langit-siang.jpg"), (t) => {
    if (dibuang) return t.dispose();
    t.wrapS = THREE.RepeatWrapping;
    // Tanpa mipmap: sempadan u = 0/1 tidak menjadi garisan.
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    tekstur = t;
    uniform.petaAwan.value = t;
  });
  return {
    /** `siang` 0 hingga 1; awan malam gelap dan nipis. */
    kemas(ufuk: THREE.Color, siang: number, hujan: boolean) {
      uniform.warnaAwan.value.copy(ufuk).lerp(PUTIH, 0.75 * siang * (hujan ? 0.12 : 1));
      uniform.tebalAwan.value = tekstur ? (hujan ? 0.5 : 0.25 + 0.6 * siang) : 0;
    },
    buang() {
      dibuang = true;
      tekstur?.dispose();
      kosong.dispose();
    },
  };
}

const PUTIH = new THREE.Color("#ffffff");
