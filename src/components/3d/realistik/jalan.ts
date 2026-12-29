import { INDUSTRIAL_ACCESS_Z } from "@/world/industrial";
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { gabung, pbr, seragam, suntik, uvDunia } from "./bahan";
import { JALUR_GLSL, PANCAR_LAMPU, PANTUL_GLSL } from "./glsl";
import {
  JEJARI_BUCU,
  LEBAR_KAKI_LIMA,
  SEPARUH_BLOK,
  SEPARUH_JALAN_KILANG,
  TEPI_ASPAL,
  TEPI_BANDAR,
  Y,
  rendah,
} from "./peta-tanah";

const LUAR = 160 + TEPI_ASPAL;
export const PUSAT_BLOK = [-140, -100, -60, -20, 20, 60, 100, 140];

/** Garis keliling blok berbucu bulat, lawan jam dilihat dari atas, dengan normal ke luar. */
function kelilingBlok() {
  const titik: [number, number, number, number][] = [];
  const lurus = SEPARUH_BLOK - JEJARI_BUCU;
  for (let s = 0; s < 4; s++) {
    const [c, n] = [Math.round(Math.cos((s * Math.PI) / 2)), Math.round(Math.sin((s * Math.PI) / 2))];
    const putar = (x: number, z: number): [number, number] => [x * c - z * n, x * n + z * c];
    for (let i = 0; i < 56; i++) {
      const [x, z] = putar(SEPARUH_BLOK, -lurus + (i / 56) * lurus * 2);
      titik.push([x, z, ...putar(1, 0)]);
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * (Math.PI / 2);
      const [x, z] = putar(lurus + Math.cos(a) * JEJARI_BUCU, lurus + Math.sin(a) * JEJARI_BUCU);
      titik.push([x, z, ...putar(Math.cos(a), Math.sin(a))]);
    }
  }
  return titik;
}

/** Titik di tengah garis lurus tidak mengubah bentuk; hanya bucu dan perubahan ketinggian perlu dilukis. */
const perlu = <T>(titik: T[], sama: (a: T, b: T) => boolean) =>
  titik.filter((t, i) => i === 0 || i === titik.length - 1 || !(sama(t, titik[i - 1]) && sama(t, titik[i + 1])));

/** Aspal: satu bentuk dengan lubang bagi setiap blok, ditambah jalan kilang tanpa bertindih. */
function geometriAspal() {
  const bentuk = new THREE.Shape([
    new THREE.Vector2(-LUAR, -LUAR),
    new THREE.Vector2(LUAR, -LUAR),
    new THREE.Vector2(LUAR, LUAR),
    new THREE.Vector2(-LUAR, LUAR),
  ]);
  const keliling = perlu(kelilingBlok(), (a, b) => a[2] === b[2] && a[3] === b[3]);
  for (const bx of PUSAT_BLOK)
    for (const bz of PUSAT_BLOK)
      bentuk.holes.push(new THREE.Path(keliling.map(([x, z]) => new THREE.Vector2(x + bx, z + bz))));
  const bahagian: THREE.BufferGeometry[] = [new THREE.ShapeGeometry(bentuk)];
  const petak = (x0: number, x1: number, z0: number, z1: number) =>
    bahagian.push(new THREE.PlaneGeometry(x1 - x0, z1 - z0).translate((x0 + x1) / 2, (z0 + z1) / 2, 0));
  const s = SEPARUH_JALAN_KILANG;
  for (const z of INDUSTRIAL_ACCESS_Z) petak(LUAR, 291, z - s, z + s);
  petak(240 - s, 240 + s, INDUSTRIAL_ACCESS_Z[0] + s, INDUSTRIAL_ACCESS_Z[1] - s);
  const g = gabung(bahagian);
  // Satah XY kepada tanah XZ tanpa mencerminkan koordinat.
  const p = g.attributes.position;
  const urutan: number[] = [];
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), 0, p.getY(i));
  for (let i = 0; i < p.count; i += 3) urutan.push(i, i + 2, i + 1);
  g.setIndex(urutan);
  g.computeVertexNormals();
  return uvDunia(g);
}

interface Titik {
  x: number;
  z: number;
  nx: number;
  nz: number;
  /** Ketinggian bebendul di titik ini. */
  y: number;
  /** Jarak sepanjang bebendul (m). */
  s: number;
}

/** Bebendul dan kaki lima disapu di sepanjang garis; `tutup` menyambung hujung ke pangkal. */
function sapu(semua: Titik[], tutup: boolean, bebendul: number[][], laluan: number[][], lebar = LEBAR_KAKI_LIMA) {
  const titik = perlu(semua, (a, b) => a.nx === b.nx && a.nz === b.nz && Math.abs(a.y - b.y) < 1e-4);
  const n = tutup ? titik.length : titik.length - 1;
  const bibir = 0.17;
  for (let i = 0; i < n; i++) {
    const [a, b] = [titik[i], titik[(i + 1) % titik.length]];
    const sb = i + 1 === titik.length ? a.s + Math.hypot(b.x - a.x, b.z - a.z) : b.s;
    const v = (t: Titik, dalam: number, y: number) => [t.x - t.nx * dalam, y, t.z - t.nz * dalam];
    const empat = (
      sasar: number[][],
      p: number[][],
      normal: (t: Titik) => number[],
      uv: [number, number, number, number, number, number, number, number],
    ) => {
      const ns = [normal(a), normal(b), normal(b), normal(a)];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        sasar[0].push(...p[k]);
        sasar[1].push(...ns[k]);
        sasar[2].push(uv[k * 2], uv[k * 2 + 1]);
      }
    };
    const atas = () => [0, 1, 0];
    const serong = (t: Titik) => [t.nx * 0.7, 0.7, t.nz * 0.7];
    empat(
      bebendul,
      [v(a, 0, -0.05), v(b, 0, -0.05), v(b, 0.02, b.y - 0.02), v(a, 0.02, a.y - 0.02)],
      (t) => [t.nx, 0.12, t.nz],
      [a.s, 0, sb, 0, sb, 0.2, a.s, 0.2],
    );
    empat(bebendul, [v(a, 0.02, a.y - 0.02), v(b, 0.02, b.y - 0.02), v(b, 0.05, b.y), v(a, 0.05, a.y)], serong, [
      a.s,
      0.2,
      sb,
      0.2,
      sb,
      0.24,
      a.s,
      0.24,
    ]);
    empat(bebendul, [v(a, 0.05, a.y), v(b, 0.05, b.y), v(b, bibir, b.y), v(a, bibir, a.y)], atas, [
      a.s,
      0.24,
      sb,
      0.24,
      sb,
      0.36,
      a.s,
      0.36,
    ]);
    const [w0, w1] = [v(a, bibir, a.y - 0.004), v(b, bibir, b.y - 0.004)];
    const [w2, w3] = [v(b, lebar, b.y - 0.012), v(a, lebar, a.y - 0.012)];
    empat(laluan, [w0, w1, w2, w3], atas, [w0[0], w0[2], w1[0], w1[2], w2[0], w2[2], w3[0], w3[2]]);
    empat(laluan, [w3, w2, v(b, lebar + 0.02, -0.05), v(a, lebar + 0.02, -0.05)], (t) => [-t.nx, 0.1, -t.nz], [
      a.s,
      0,
      sb,
      0,
      sb,
      0.2,
      a.s,
      0.2,
    ]);
  }
}

function jaring(d: number[][]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(d[0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(d[1], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(d[2], 2));
  // Betulkan arah segi tiga supaya mengikut normal.
  const [p, n] = [g.attributes.position, g.attributes.normal];
  const [a, b, c, q] = [0, 0, 0, 0].map(() => new THREE.Vector3());
  const urutan: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    q.fromBufferAttribute(n, i);
    urutan.push(i, ...(b.cross(c).dot(q) >= 0 ? [i + 1, i + 2] : [i + 2, i + 1]));
  }
  g.setIndex(urutan);
  return mergeVertices(g);
}

function geometriKakiLima() {
  const bebendul: number[][] = [[], [], []];
  const laluan: number[][] = [[], [], []];
  const keliling = kelilingBlok();
  for (const bx of PUSAT_BLOK)
    for (const bz of PUSAT_BLOK) {
      let s = 0;
      sapu(
        keliling.map(([x, z, nx, nz], i) => {
          if (i > 0) s += Math.hypot(x - keliling[i - 1][0], z - keliling[i - 1][1]);
          const y = Y.kakiLima + (Y.aspal + 0.015 - Y.kakiLima) * rendah(bx, bz, x, z);
          return { x: x + bx, z: z + bz, nx, nz, y, s };
        }),
        true,
        bebendul,
        laluan,
      );
    }
  // Tepi luar jalan lingkar; sela di timur untuk dua jalan masuk kilang.
  const lurus = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, lebar?: number) => {
    const j = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(j / 4));
    sapu(
      Array.from({ length: n + 1 }, (_, i) => ({
        x: x0 + ((x1 - x0) * i) / n,
        z: z0 + ((z1 - z0) * i) / n,
        nx,
        nz,
        y: Y.kakiLima,
        s: (j * i) / n,
      })),
      false,
      bebendul,
      laluan,
      lebar,
    );
  };
  const T = TEPI_BANDAR;
  lurus(-T, -LUAR, T, -LUAR, 0, 1);
  lurus(-T, LUAR, T, LUAR, 0, -1);
  lurus(-LUAR, -T, -LUAR, T, 1, 0);
  const s = SEPARUH_JALAN_KILANG;
  const [za, zb] = INDUSTRIAL_ACCESS_Z;
  for (const [a, b] of [
    [-T, za - s],
    [za + s, zb - s],
    [zb + s, T],
  ])
    lurus(LUAR, a, LUAR, b, -1, 0);
  for (const z of INDUSTRIAL_ACCESS_Z) {
    const dalam = z === za ? 1 : -1;
    lurus(LUAR + 1.4, z - dalam * s, 291, z - dalam * s, 0, dalam, 0.7);
    lurus(LUAR + 1.4, z + dalam * s, 240 - s, z + dalam * s, 0, -dalam, 0.7);
    lurus(240 + s, z + dalam * s, 291, z + dalam * s, 0, -dalam, 0.7);
  }
  lurus(240 - s, za + s, 240 - s, zb - s, 1, 0, 0.7);
  lurus(240 + s, za + s, 240 + s, zb - s, -1, 0, 0.7);
  return [jaring(bebendul), jaring(laluan)];
}

/** Topeng lopak yang sama digunakan untuk warna, kekasaran, normal dan pantulan. */
const ATAS = `
  ${PANTUL_GLSL}
  ${JALUR_GLSL}
  vec4 J; float topengLopak, topengLembap, topengBesi, lurus;
  float airBertakung(vec2 p, vec4 j){
    float a = fbm(p * 0.31 + 3.7);
    float tepi = smoothstep(j.w * 0.45, j.w * 0.95, abs(j.x)) * 0.115;
    float alur = exp(-pow((abs(abs(j.x) - 2.7) - 0.78) * 2.6, 2.0)) * 0.05 * lurus;
    return a + tepi + alur;
  }
`;

const WARNA = `
  J = jalur(vW.xz); float sisi = J.x, panjang = J.y, simpang = J.z, had = J.w, lebarPx = fwidth(vW.x) + fwidth(vW.z);
  lurus = smoothstep(had + 0.6, had + 3.5, simpang);
  float air = airBertakung(vW.xz, J);
  float ambang = mix(0.75, 0.55, basah);
  topengLopak = smoothstep(ambang, ambang + 0.055, air) * step(0.01, basah);
  topengLembap = clamp(smoothstep(ambang - 0.24, ambang + 0.02, air) * smoothstep(0.0, 0.35, basah) + hujan * 0.85, 0.0, 1.0);

  float besar = fbm(vW.xz * 0.21), sederhana = fbm(vW.xz * 1.1 + 5.0);
  vec3 asas = mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, 0.45);
  diffuseColor.rgb = asas * mix(0.95, 1.6, besar) * mix(0.88, 1.1, sederhana);
  // Laluan tayar yang licin dan kesan minyak di tengah lorong
  float lorong = abs(abs(sisi) - 2.75);
  diffuseColor.rgb *= 1.0 - lurus * (0.3 * mix(0.6, 1.2, besar) * exp(-pow((lorong - 0.75) * 2.3, 2.0)) + 0.24 * exp(-lorong * lorong * 9.0) * fbm(vW.xz * vec2(1.6)));

  // Tampalan aspal lama: satu calon setiap 11 m jalan
  vec2 petak = vec2(floor(panjang / 11.0), floor(sisi / had + 5.0) + floor((vW.x + vW.z) / 40.0) * 7.0);
  float acak = cincang(petak);
  vec2 saiz = vec2(0.7 + 0.9 * cincang(petak + 3.1), 0.9 + 2.6 * cincang(petak + 7.7));
  vec2 pusat = vec2(sign(sisi) * had * (0.32 + 0.3 * cincang(petak + 1.3)), (petak.x + 0.5) * 11.0);
  vec2 beza = abs(vec2(sisi, panjang) - pusat) - saiz;
  float gegar = (bunyi(vW.xz * 5.0) - 0.5) * 0.16;
  float tepiTampal = max(beza.x, beza.y) + gegar;
  float tampal = step(0.5, acak) * lurus * smoothstep(0.03, -0.03, tepiTampal);
  diffuseColor.rgb *= mix(1.0, 0.6 + 0.25 * sederhana, tampal);
  diffuseColor.rgb *= 1.0 - 0.45 * step(0.5, acak) * lurus * smoothstep(0.05, 0.0, abs(tepiTampal));

  // Retak halus berangkai di kawasan yang haus
  float kawasan = smoothstep(0.58, 0.74, fbm(vW.xz * 0.13 + 21.0));
  float urat = abs(fbm(vW.xz * 1.9 + 11.0) - 0.5);
  float retak = (1.0 - smoothstep(0.004, 0.013 + lebarPx * 0.35, urat)) * kawasan * (1.0 - smoothstep(0.05, 0.3, lebarPx));
  diffuseColor.rgb *= 1.0 - mix(0.35, 0.7, kawasan) * retak;

  // Cat jalan yang haus
  float haus = smoothstep(0.24, 0.5, fbm(vW.xz * 4.0) * 0.66 + bunyi(vW.xz * 29.0) * 0.34);
  float px = max(lebarPx * 0.7, 0.008);
  #define GARIS(v, t) (1.0 - smoothstep(t - px, t + px, abs(v)))
  float bersambung = step(simpang, 15.0);
  float putus = max(step(fract(panjang / 5.0), 0.46), bersambung);
  float putih = GARIS(sisi, 0.065) * putus;
  float utama = step(abs(vW.x), had) * lurus + step(abs(vW.z), had) * lurus;
  float tepiGaris = step(0.5, utama);
  putih += GARIS(abs(sisi) - (had - 0.62), 0.05) * (1.0 - tepiGaris);
  float kuning = (GARIS(abs(sisi) - (had - 0.52), 0.045) + GARIS(abs(sisi) - (had - 0.72), 0.045)) * tepiGaris;
  putih *= step(had + 2.4, simpang); kuning *= step(had + 2.4, simpang);
  putih += step(abs(simpang - had - 1.35), 1.05) * step(fract(sisi / 0.92 + 0.27), 0.54) * step(abs(sisi), had - 0.35);
  vec2 delta = vW.xz - clamp(floor(vW.xz / 40.0 + 0.5), -4.0, 4.0) * 40.0;
  float menghala = abs(delta.x) < abs(delta.y) ? -sign(delta.y) : -sign(delta.x);
  putih += step(abs(simpang - had - 2.95), 0.16) * step(0.12, sisi * menghala) * step(abs(sisi), had - 0.6);
  float cat = clamp(putih, 0.0, 1.0) * haus * 0.86;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.585, 0.53), cat);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.35, 0.045), clamp(kuning, 0.0, 1.0) * haus * 0.82);

  // Alur simen, jeriji longkang dan penutup lurang
  float alurTepi = smoothstep(had - 0.36, had - 0.34, abs(sisi)) * step(had + 2.6, simpang);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.19, 0.17) * mix(0.6, 1.25, sederhana), alurTepi * 0.8);
  float u = mod(panjang, 13.333) - 6.667;
  float jeriji = step(abs(u), 0.42) * alurTepi;
  float bar = smoothstep(0.32, 0.38 + lebarPx * 6.0, abs(fract(u / 0.075) - 0.5));
  topengBesi = jeriji;
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.006), vec3(0.085, 0.078, 0.07), bar), jeriji);
  vec2 lurangP = vec2(sisi - 1.55 * sign(cincang(petak + 9.0) - 0.5), mod(panjang, 26.667) - 13.333);
  float lr = length(lurangP);
  float lurang = lurus * smoothstep(0.35, 0.34, lr);
  float timbul = smoothstep(0.25, 0.4, abs(fract(lurangP.x * 9.0) - 0.5)) * smoothstep(0.25, 0.4, abs(fract(lurangP.y * 9.0) - 0.5));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.055, 0.05) * (0.6 + timbul * 0.9), lurang);
  diffuseColor.rgb *= 1.0 - 0.6 * lurus * smoothstep(0.035, 0.0, abs(lr - 0.37));
  topengBesi = max(topengBesi, lurang);

  // Debu dan pasir di tepi, kemudian gelapkan permukaan yang lembap
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.145, 0.1), smoothstep(had - 1.3, had - 0.1, abs(sisi)) * fbm(vW.xz * 1.7) * 0.62 * (1.0 - jeriji));
  diffuseColor.rgb *= mix(1.0, 0.5, topengLembap) * mix(1.0, 0.5, topengLopak);
`;

export interface Jalan {
  kumpulan: THREE.Group;
  /** Seragam pantulan untuk `PANTUL_GLSL`. */
  cahayaCermin: Record<string, THREE.IUniform>;
  tanpaPantulan: THREE.Object3D[];
  kemas(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void;
  buang(): void;
}

export function buatJalan(): Jalan {
  const kumpulan = new THREE.Group();
  kumpulan.name = "jalan-realistik";
  const cermin = new Reflector(new THREE.PlaneGeometry(1, 1), {
    textureWidth: 960,
    textureHeight: 540,
    clipBias: 0.002,
    multisample: 0,
  });
  cermin.rotation.x = -Math.PI / 2;
  cermin.position.y = Y.aspal + 0.004;
  cermin.updateMatrixWorld(true);
  const rt = cermin.getRenderTarget();
  rt.texture.generateMipmaps = true;
  rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
  const songsang = cermin.matrixWorld.clone().invert();
  const cahayaCermin = { pantul: { value: rt.texture }, matriksPantul: { value: new THREE.Matrix4() } };

  const aspal = suntik(pbr("asphalt_02", 3.4), {
    seragam: cahayaCermin,
    atas: ATAS,
    warna: WARNA,
    kasar:
      "roughnessFactor = mix(clamp(roughnessFactor * 1.05, 0.62, 1.0), 0.5, topengLembap); roughnessFactor = mix(roughnessFactor, 0.45, topengBesi * 0.8); roughnessFactor = mix(roughnessFactor, 1.0, topengLopak);",
    normal: `
      vec3 nd = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      vec2 riak = vec2(bunyi(vW.xz * 7.0 + masa * 0.7) - 0.5, bunyi(vW.zx * 7.0 - masa * 0.6) - 0.5) * 0.006;
      if (hujan > 0.0) {
        vec2 sel = floor(vW.xz * 3.2); vec2 dl = fract(vW.xz * 3.2) - 0.5; float rn = cincang(sel);
        float umur = fract(masa * 1.3 + rn * 7.0); float gel = length(dl - (rn - 0.5) * 0.4);
        riak += normalize(dl + 0.001) * sin((gel - umur * 0.5) * 60.0) * smoothstep(0.08, 0.0, abs(gel - umur * 0.5)) * (1.0 - umur) * 0.03 * hujan;
      }
      normal = normalize(mix(normal, nd, topengLopak * 0.97));`,
    pancar: `if (max(topengLopak, topengLembap) > 0.004) {
      vec4 q = matriksPantul * vec4(vW, 1.0); vec2 uvP = q.xy / q.w;
      float kos = clamp(dot(normalize(vViewPosition), nd), 0.0, 1.0);
      float fres = 0.025 + 0.975 * pow(1.0 - kos, 5.0);
      vec3 jelas = textureLod(pantul, uvP + riak, 0.0).rgb;
      vec3 pudar = pantulBasah(uvP + (normal.xy - nd.xy) * 0.09);
      totalEmissiveRadiance += min(jelas, vec3(9.0)) * fres * topengLopak + pudar * (fres + 0.012) * topengLembap * (1.0 - topengLopak);
    }
    ${PANCAR_LAMPU}`,
  });
  const jalan = new THREE.Mesh(geometriAspal(), aspal);
  jalan.name = "aspal";
  jalan.position.y = Y.aspal;
  jalan.receiveShadow = true;

  const [gBebendul, gLaluan] = geometriKakiLima();
  const basahKering =
    "diffuseColor.rgb *= mix(1.0, 0.58, clamp(hujan + basah * smoothstep(0.5, 0.62, fbm(vW.xz * 0.5)) * 0.7, 0.0, 1.0));";
  const bebendul = new THREE.Mesh(
    gBebendul,
    suntik(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.86, defines: { USE_UV: "" } }), {
      atas: JALUR_GLSL,
      warna: `
        float simpang = jalur(vW.xz).z;
        float kotor = fbm(vW.xz * 2.4 + vW.y * 9.0), halusi = fbm(vW.xz * 13.0);
        vec3 simen = vec3(0.27, 0.255, 0.225) * mix(0.6, 1.2, kotor) * mix(0.82, 1.14, halusi);
        float belang = step(0.5, fract(vUv.x / 1.8));
        vec3 dicat = mix(vec3(0.028), vec3(0.62, 0.6, 0.54), belang) * mix(0.75, 1.1, halusi);
        float bercat = step(simpang, 13.5) * smoothstep(0.62, 0.5, fbm(vW.xz * 3.7 + vW.y * 6.0));
        diffuseColor.rgb = mix(simen, dicat, bercat);
        diffuseColor.rgb *= 1.0 - 0.75 * step(abs(fract(vUv.x / 0.9) - 0.5), 0.008);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.085, 0.04), smoothstep(0.5, 0.72, fbm(vW.xz * 1.3 + 8.0)) * 0.6 * smoothstep(0.16, 0.03, vW.y));
        ${basahKering}`,
      pancar: PANCAR_LAMPU,
    }),
  );
  const laluan = new THREE.Mesh(
    gLaluan,
    suntik(pbr("pavement_02", 2.2), {
      seragam: cahayaCermin,
      atas: `${JALUR_GLSL} ${PANTUL_GLSL}`,
      warna: `
        float kawan = fbm(vW.xz * 0.35 + 2.0);
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, 0.7) * mix(0.72, 1.35, kawan);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.095, 0.035), smoothstep(0.55, 0.74, fbm(vW.xz * 1.9 + 8.0)) * 0.62);
        ${basahKering}`,
      kasar: "roughnessFactor = mix(roughnessFactor, 0.42, clamp(hujan * 0.8 + basah * 0.2, 0.0, 1.0));",
      pancar: `totalEmissiveRadiance += simenBasah(vW, vViewPosition, normal, hujan * 0.8);\n${PANCAR_LAMPU}`,
    }),
  );
  for (const m of [bebendul, laluan]) m.receiveShadow = true;
  kumpulan.add(jalan, bebendul, laluan);

  // Kedua-duanya membaca pantulan, jadi ia tidak boleh dilukis ke dalamnya.
  const tanpaPantulan: THREE.Object3D[] = [jalan, laluan];
  return {
    kumpulan,
    cahayaCermin,
    tanpaPantulan,
    kemas(renderer, scene, camera) {
      if (seragam.basah.value < 0.02) return;
      camera.updateMatrixWorld();
      const nampak = tanpaPantulan.map((o) => o.visible);
      for (const o of tanpaPantulan) o.visible = false;
      cermin.onBeforeRender(renderer, scene, camera, cermin.geometry, cermin.material as THREE.Material, kumpulan);
      tanpaPantulan.forEach((o, i) => {
        o.visible = nampak[i];
      });
      const m = (cermin.material as THREE.ShaderMaterial).uniforms.textureMatrix.value as THREE.Matrix4;
      cahayaCermin.matriksPantul.value.copy(m).multiply(songsang);
    },
    buang() {
      cermin.dispose();
      for (const m of [jalan, bebendul, laluan]) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    },
  };
}
