import { alam } from "@/audio/kampung";
import { INDUSTRIAL_ACCESS_Z } from "@/world/industrial";
import * as THREE from "three";
import { TELEFON } from "../rupa";
import { gabung, pbr, seragam, suntik, tekstur, uvDunia } from "./bahan";
import { JALUR_GLSL, PANCAR_LAMPU, PANTUL_GLSL } from "./glsl";
import { PUSAT_BLOK } from "./jalan";
import {
  LEBAR_KAKI_LIMA,
  PETA,
  SEPARUH_BLOK,
  SEPARUH_JALAN_KILANG,
  SUNGAI,
  TEPI_BANDAR,
  Y,
  tinggiBentuk,
} from "./peta-tanah";
import { pecah } from "./ringkas";

export function teksturPeta(data: Uint8Array) {
  const t = new THREE.DataTexture(data, PETA.w, PETA.h);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export const PETA_GLSL = `
  vec2 uvPeta(vec2 p){ return (p - vec2(${PETA.x.toFixed(1)}, ${PETA.z.toFixed(1)})) / vec2(${PETA.lebar.toFixed(1)}, ${PETA.dalam.toFixed(1)}); }
  vec4 bacaTanah(vec2 p){
    vec2 u = uvPeta(p);
    return any(lessThan(u, vec2(0.0))) || any(greaterThan(u, vec2(1.0))) ? vec4(0.0, 0.0, 0.7, 0.0) : texture2D(petaTanah, u);
  }
`;

/** Senarai paksi dengan garis tepat di setiap sempadan, lebih jarang apabila jauh. */
function paksi(sempadan: number[], hujung: number) {
  const s = [-hujung, ...sempadan, hujung].sort((a, b) => a - b);
  const hasil: number[] = [];
  for (let i = 1; i < s.length; i++) {
    const [a, b] = [s[i - 1], s[i]];
    const dari = Math.min(Math.abs(a), Math.abs(b));
    const jauh = dari > 330 ? (TELEFON ? 26 : 16) : 5;
    const n = Math.max(1, Math.round((b - a) / jauh));
    for (let k = 0; k < n; k++) hasil.push(a + ((b - a) * k) / n);
  }
  hasil.push(hujung);
  return hasil;
}

/** Tanah di luar bandar dan di kawasan kilang, tanpa bahagian yang ditutup jalan. */
function geometriLuar() {
  const s = SEPARUH_JALAN_KILANG;
  const [za, zb] = INDUSTRIAL_ACCESS_Z;
  const xs = paksi([-TEPI_BANDAR, TEPI_BANDAR, 240 - s, 240 + s, 291, 176, 201], 660);
  const zs = paksi([-TEPI_BANDAR, TEPI_BANDAR, za - s, za + s, zb - s, zb + s, 0], 620);
  const buang = (x: number, z: number) => {
    if (Math.abs(x) < TEPI_BANDAR && Math.abs(z) < TEPI_BANDAR) return true;
    if (x < TEPI_BANDAR || x > 291) return false;
    if (INDUSTRIAL_ACCESS_Z.some((l) => Math.abs(z - l) < s)) return true;
    return Math.abs(x - 240) < s && z > za && z < zb;
  };
  const pos: number[] = [];
  for (const z of zs) for (const x of xs) pos.push(x, tinggiBentuk(x, z), z);
  const urutan: number[] = [];
  const W = xs.length;
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < W - 1; i++) {
      if (buang((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)) continue;
      const a = j * W + i;
      urutan.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(urutan);
  g.computeVertexNormals();
  return g;
}

/** `cahayaCermin` datang daripada `buatJalan`; pemanggil mesti mengecualikan tanah daripada pantulan itu. */
export function buatTanah(cahayaCermin: Record<string, THREE.IUniform>): THREE.Group {
  const kumpulan = new THREE.Group();
  kumpulan.name = "tanah-realistik";
  const simen = tekstur("aset/tex/concrete_pavement_Diffuse.webp", true);
  const aspal = tekstur("aset/tex/asphalt_02_Diffuse.webp", true);
  const bahan = suntik(pbr("leafy_grass", 2.6), {
    seragam: { simen: { value: simen }, aspalPetak: { value: aspal }, ...cahayaCermin },
    atas: `uniform sampler2D simen, aspalPetak; ${JALUR_GLSL} ${PETA_GLSL} ${PANTUL_GLSL} vec4 T; float keras;`,
    warna: `
      vec2 herot = vec2(fbm(vW.xz * 1.1) - 0.5, fbm(vW.zx * 1.1 + 31.0) - 0.5) * 1.1 + (bunyi(vW.xz * 7.0) - 0.5) * 0.16;
      T = bacaTanah(vW.xz + herot * 0.55);
      float r1 = fbm(vW.xz * 0.14), r2 = fbm(vW.xz * 1.3 + 9.0), r3 = fbm(vW.xz * 0.035 + 4.0);
      float butir = dot(diffuseColor.rgb, vec3(0.33)) * 5.5;
      vec3 hijau = mix(vec3(0.036, 0.074, 0.012), vec3(0.082, 0.112, 0.022), smoothstep(0.35, 0.68, r1));
      hijau = mix(hijau, vec3(0.03, 0.07, 0.014), smoothstep(0.5, 0.7, r3) * 0.6);
      vec3 rumput = hijau * mix(0.5, 1.35, clamp(butir, 0.0, 1.0)) * mix(0.72, 1.2, r2);
      vec3 tanahK = vec3(0.23, 0.145, 0.082) * mix(0.55, 1.25, r2) * mix(0.8, 1.15, bunyi(vW.xz * 19.0));
      float gondol = max(T.g, smoothstep(0.58, 0.72, fbm(vW.xz * 0.42 + 17.0)) * 0.62 * (1.0 - T.r));
      vec3 warnaTanah = mix(rumput, tanahK, smoothstep(0.25, 0.75, gondol + (r2 - 0.5) * 0.5));
      vec3 s = texture2D(simen, vW.xz / 2.4).rgb;
      s = mix(vec3(dot(s, vec3(0.33))), s, 0.7) * mix(0.6, 1.2, fbm(vW.xz * 0.6 + 3.0));
      s = mix(s, vec3(0.1, 0.1, 0.065), smoothstep(0.5, 0.78, fbm(vW.xz * 0.8 + 6.0)) * 0.5);
      // Sambungan papak simen setiap 3 m
      vec2 papak = abs(fract(vW.xz / 3.0) - 0.5); float pxs = fwidth(vW.x) + fwidth(vW.z);
      s *= 1.0 - 0.32 * smoothstep(0.004 + pxs * 0.22, 0.0, 0.5 - max(papak.x, papak.y)) * (1.0 - smoothstep(0.1, 0.4, pxs));
      keras = smoothstep(0.42, 0.58, T.r + (r2 - 0.5) * 0.35);
      float pangkal = T.b * smoothstep(0.75, 0.95, T.r);
      s = mix(s, s * vec3(0.4, 0.4, 0.33), pangkal * mix(0.55, 1.0, r2));
      warnaTanah = mix(warnaTanah, s, keras);
      vec3 ap = texture2D(aspalPetak, vW.xz / 3.4).rgb; ap = vec3(dot(ap, vec3(0.33))) * mix(1.1, 1.8, r1);
      float petakA = smoothstep(0.4, 0.6, T.a); warnaTanah = mix(warnaTanah, ap, petakA); keras = max(keras, petakA);
      diffuseColor.rgb = warnaTanah * mix(1.0, 0.6, clamp(hujan + basah * 0.35, 0.0, 1.0));`,
    kasar: "roughnessFactor = mix(max(roughnessFactor, 0.86), mix(0.9, 0.45, hujan), keras);",
    normal: "normal = normalize(mix(normal, normalize((viewMatrix * vec4(vNW, 0.0)).xyz), keras * 0.8 + 0.15));",
    pancar: `totalEmissiveRadiance += simenBasah(vW, vViewPosition, normal, hujan * keras * 0.8);\n${PANCAR_LAMPU}`,
  });
  const dalam = SEPARUH_BLOK - LEBAR_KAKI_LIMA + 0.02;
  const lot = gabung(
    PUSAT_BLOK.flatMap((x) =>
      PUSAT_BLOK.map((z) => new THREE.PlaneGeometry(dalam * 2, dalam * 2).rotateX(-Math.PI / 2).translate(x, Y.lot, z)),
    ),
  );
  for (const g of [uvDunia(lot), uvDunia(geometriLuar())].flatMap((x) => pecah(x, 165))) {
    const m = new THREE.Mesh(g, bahan);
    m.receiveShadow = true;
    kumpulan.add(m);
  }

  // Sungai di timur
  const air = new THREE.Mesh(
    new THREE.PlaneGeometry(SUNGAI.separuh * 2 + 22, 1300).rotateX(-Math.PI / 2).translate(SUNGAI.x, -0.42, 0),
    suntik(new THREE.MeshStandardMaterial({ color: "#26352c", roughness: 0.08, metalness: 0 }), {
      salji: false,
      warna: "diffuseColor.rgb *= mix(0.7, 1.3, fbm(vW.xz * 0.12));",
      normal: `{ vec2 r = vec2(fbm(vW.xz * vec2(1.4, 0.6) + vec2(0.0, masa * 0.5)) - 0.5, fbm(vW.zx * vec2(0.7, 1.5) + masa * 0.32) - 0.5);
        normal = normalize((viewMatrix * vec4(normalize(vec3(r.x * 0.32, 1.0, r.y * 0.32)), 0.0)).xyz); }`,
    }),
  );
  air.name = "sungai";
  // Sungai terputus di kawasan kilang yang rata.
  alam.jarakSungai = (x, z) =>
    tinggiBentuk(SUNGAI.x, z) < -0.6 ? Math.abs(x - SUNGAI.x) - SUNGAI.separuh : Number.POSITIVE_INFINITY;
  kumpulan.add(air);
  return kumpulan;
}

export function pasangPeta(data: Uint8Array) {
  seragam.petaTanah.value = teksturPeta(data);
}
