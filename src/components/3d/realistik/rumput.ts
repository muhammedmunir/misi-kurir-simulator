import * as THREE from "three";
import { TELEFON } from "../rupa";
import { rawak, suntik, tembus } from "./bahan";
import { BENTUK_GLSL, JALUR_GLSL, PANCAR_LAMPU } from "./glsl";
import { TEPI_BANDAR, bacaPeta } from "./peta-tanah";
import { PETA_GLSL } from "./tanah";

const SEL = 8;
/** sin bagi 0 hingga 3 suku pusingan; cos ialah nilai seterusnya. */
const SIN = [0, 1, 0, -1];
type Seragam = Record<string, THREE.IUniform>;

/** Rumpun berhelai: uv.x = tinggi helai 0–1, uv.y = acak setiap helai. */
function geometriRumpun(helai: number, ruas: number, lebarAsas: number, sebar: number, benih: number) {
  const r = rawak(benih);
  const pos: number[] = [];
  const uv: number[] = [];
  const normal: number[] = [];
  const urutan: number[] = [];
  for (let h = 0; h < helai; h++) {
    const a = r() * 6.28;
    const cx = (r() - 0.5) * sebar;
    const cz = (r() - 0.5) * sebar;
    const tinggi = 0.55 + r() * 0.55;
    const condong = 0.12 + r() * 0.42;
    const lebar = lebarAsas * (0.7 + r() * 0.6);
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const di = (s: number, sisi: number) => [
      cx + dx * condong * s * s - dz * lebar * sisi * (1 - s * 0.9),
      tinggi * s * (1 - 0.16 * s * condong),
      cz + dz * condong * s * s + dx * lebar * sisi * (1 - s * 0.9),
    ];
    // Bucu dikongsi antara ruas dan hujungnya satu titik: hampir separuh kerja bucu berbanding segi tiga berasingan.
    const mula = pos.length / 3;
    for (let k = 0; k <= ruas; k++)
      for (const sisi of k < ruas ? [-1, 1] : [0]) {
        pos.push(...di(k / ruas, sisi));
        uv.push(k / ruas, h / helai);
        normal.push(dx * 0.25, 1, dz * 0.25);
      }
    for (let k = 0; k < ruas; k++) {
      const i = mula + k * 2;
      urutan.push(i, i + 1, i + 2);
      if (k < ruas - 1) urutan.push(i + 1, i + 3, i + 2);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(urutan);
  return g;
}

/** Letak n x n rumpun dalam satu petak, disimpan sebagai tekstur supaya semua petak dilukis dengan satu arahan. */
export function taburSel(bilangan: number, benih: number) {
  const r = rawak(benih);
  const n = Math.ceil(Math.sqrt(bilangan));
  const d = new Float32Array(n * n * 4);
  for (let i = 0; i < n * n; i++)
    d.set(
      [
        (((i % n) + 0.5 + (r() - 0.5) * 1.5) / n - 0.5) * SEL,
        ((Math.floor(i / n) + 0.5 + (r() - 0.5) * 1.5) / n - 0.5) * SEL,
        r() * 6.283,
        r(),
      ],
      i * 4,
    );
  // Susunan rawak: kepadatan dikurangkan dengan melukis sebahagian rumpun sahaja.
  for (let i = n * n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    for (let k = 0; k < 4; k++) [d[i * 4 + k], d[j * 4 + k]] = [d[j * 4 + k], d[i * 4 + k]];
  }
  return { n, d };
}

function teksturData(d: Float32Array, w: number, h: number) {
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}

/** Sama seperti syarat `ada` dalam shader: sekurang-kurangnya satu titik petak ini boleh ditumbuhi rumput. */
export function petakBerumput(peta: Uint8Array, px: number, pz: number): boolean {
  const h = SEL / 2 + 1;
  for (let z = -h; z <= h; z += 0.5)
    for (let x = -h; x <= h; x += 0.5)
      if (
        bacaPeta(peta, px + x, pz + z, 0) <= 0.4 &&
        bacaPeta(peta, px + x, pz + z, 3) <= 0.4 &&
        bacaPeta(peta, px + x, pz + z, 2) >= 0.12
      )
        return true;
  return false;
}

const BUCU_ATAS = `uniform sampler2D petaRumpun, petaPetak; uniform vec2 susun, tinggiRumpun; uniform vec4 jalurJarak; varying float vRumpun; varying float vTumbuh; ${PETA_GLSL} ${BENTUK_GLSL}`;

/** Rumpun ke berapa dan petak ke berapa bagi salinan ini; petak diputar suku pusingan supaya coraknya tidak berulang. */
const LETAK = `
  int nomborPetak = gl_InstanceID / int(susun.y), nomborRumpun = gl_InstanceID - nomborPetak * int(susun.y);
  vec4 letak = texelFetch(petaRumpun, ivec2(nomborRumpun % int(susun.x), nomborRumpun / int(susun.x)), 0);
  vec4 petak = texelFetch(petaPetak, ivec2(nomborPetak, 0), 0);
  letak.xy = vec2(letak.x * petak.w + letak.y * petak.z, letak.y * petak.w - letak.x * petak.z) + petak.xy;`;

/** Letak rumpun di dunia, baca peta tanah, dan mengecil di luar jalur jarak lapisannya. */
const BUCU_RUMPUN = `{
  ${LETAK}
  vec2 asal = letak.xy;
  vec4 tn = bacaTanah(asal + vec2(fbm(asal * 1.1) - 0.5, fbm(asal.yx * 1.1 + 31.0) - 0.5) * 0.6);
  float jr = distance(asal, cameraPosition.xz);
  float ada = step(max(tn.r, tn.a), 0.4) * step(0.12, tn.b) * (1.0 - smoothstep(0.35, 0.75, tn.g));
  ada *= smoothstep(jalurJarak.x, jalurJarak.y, jr + letak.w * 3.0) * (1.0 - smoothstep(jalurJarak.z, jalurJarak.w, jr + letak.w * 3.0));
  float lebat = fbm(asal * 0.42 + 17.0);
  float tb = tn.b * (0.55 + letak.w * 0.75) * mix(1.15, 0.5, smoothstep(0.56, 0.72, lebat));
  vTumbuh = tn.b; vRumpun = letak.w;
  float sk = ada * (tinggiRumpun.x + tb * tinggiRumpun.y);
  float lb = ada * (0.3 + tb * 0.25);
  float cc = cos(letak.z), ss = sin(letak.z);
  transformed = vec3(transformed.x * cc - transformed.z * ss, transformed.y, transformed.x * ss + transformed.z * cc) * vec3(lb, sk, lb);
  float k = uv.x * uv.x * sk;
  float g1 = sin(masa * 1.7 + asal.x * 0.5 + asal.y * 0.35) * 0.5 + 0.5, g2 = sin(masa * 4.3 + asal.x * 2.7 + uv.y * 9.0);
  transformed.x += k * (g1 * 0.2 + g2 * 0.035) * angin; transformed.z += k * g1 * 0.08 * angin;
  vec2 tolak = asal - pemain.xz; float dt = length(tolak);
  transformed.xz += normalize(tolak + 0.001) * smoothstep(0.75, 0.15, dt) * k * 0.7; transformed.y *= 1.0 - 0.5 * smoothstep(0.6, 0.1, dt);
  transformed += vec3(letak.x, tinggiTanah(asal) - 0.012, letak.y);
}`;

/** Petak paling banyak dalam satu lapisan; lapisan jauh memerlukan kira-kira 330. */
const HAD_PETAK = 1024;

interface Lapis {
  dari: number;
  hingga: number;
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry>;
  /** x = lebar tekstur rumpun, y = rumpun setiap petak pada kepadatan semasa. */
  susun: THREE.Vector2;
  semua: number;
  petak: THREE.DataTexture;
}

/** Petak di bawah kamera, atau `null` jika kamera terlalu jauh: di situ `i++` tidak lagi mengubah nombor. */
export function selDiKeliling(x: number, z: number): [number, number] | null {
  if (!(Math.abs(x) < 1e6 && Math.abs(z) < 1e6)) return null;
  return [Math.floor(x / SEL), Math.floor(z / SEL)];
}

/** Rumput dan bunga hanya wujud dalam petak 8 m di sekeliling kamera; tapaknya dibaca daripada peta tanah. */
export class Rumput {
  readonly kumpulan = new THREE.Group();
  private readonly lapis: Lapis[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly unjur = new THREE.Matrix4();
  private readonly bola = new THREE.Sphere();
  private readonly berumput = new Map<number, boolean>();
  private readonly calon: { d: number; x: number; z: number; putar: number }[] = [];

  constructor(private readonly peta: Uint8Array) {
    this.kumpulan.name = "rumput-realistik";
    // Jarak dan tinggi dihantar sebagai nilai, bukan nombor dalam kod: ketiga-tiga lapisan berkongsi satu shader.
    const bahan = (seragam: Seragam) =>
      suntik(new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide, defines: { USE_UV: "" } }), {
        seragam,
        bucuAtas: BUCU_ATAS,
        bucu: BUCU_RUMPUN,
        atas: `varying float vRumpun; varying float vTumbuh; ${JALUR_GLSL}`,
        warna: `
          float r1 = fbm(vW.xz * 0.14), lebat = fbm(vW.xz * 0.55), r3 = fbm(vW.xz * 0.035 + 4.0);
          vec3 pangkal = mix(vec3(0.026, 0.05, 0.01), vec3(0.045, 0.068, 0.014), vUv.y);
          vec3 hujung = mix(vec3(0.085, 0.19, 0.022), vec3(0.24, 0.285, 0.052), smoothstep(0.34, 0.74, r1 * 0.6 + lebat * 0.4 + (vUv.y - 0.5) * 0.34));
          hujung = mix(hujung, vec3(0.06, 0.15, 0.025), smoothstep(0.5, 0.7, r3) * 0.55);
          hujung = mix(hujung, vec3(0.36, 0.3, 0.12), step(0.9, vRumpun) * 0.55);
          diffuseColor.rgb = mix(pangkal, hujung, pow(vUv.x, 0.8)) * mix(1.0, 0.72, hujan);`,
        // Helai nipis: normal menghala ke atas supaya bahagian belakang tidak menjadi hitam.
        normal: "normal = normalize((viewMatrix * vec4(normalize(vNW + vec3(0.0, 1.2, 0.0)), 0.0)).xyz);",
        salji: { arah: "(0.3 + 0.7 * vUv.x)" },
        pancar: `${tembus("vec3(0.95, 1.25, 0.3)", "vUv.x * 0.8")} ${PANCAR_LAMPU}`,
      });
    const tambah = (
      dari: number,
      hingga: number,
      g: THREE.InstancedBufferGeometry,
      bilangan: number,
      benih: number,
      tinggi: [asas: number, tumbuh: number],
    ) =>
      this.tambahLapis(dari, hingga, g, bilangan, benih, (s) =>
        bahan({
          ...s,
          jalurJarak: { value: new THREE.Vector4(dari, dari + 5, hingga - 6, hingga) },
          tinggiRumpun: { value: new THREE.Vector2(...tinggi) },
        }),
      );
    if (TELEFON) {
      // Helai lebih lebar dan kurang ruas: skrin telefon tidak menunjukkan bezanya, tetapi segi tiganya seperlima.
      tambah(-9, 17, geometriRumpun(6, 2, 0.017, 0.85, 19), 2100, 7, [0.05, 0.56]);
      tambah(11, 40, geometriRumpun(5, 1, 0.045, 1.4, 23), 760, 11, [0.06, 0.62]);
      tambah(34, 74, geometriRumpun(3, 1, 0.12, 1.9, 29), 190, 13, [0.1, 0.72]);
    } else {
      tambah(-9, 21, geometriRumpun(9, 3, 0.011, 0.75, 19), 2100, 7, [0.05, 0.56]);
      tambah(15, 48, geometriRumpun(6, 2, 0.026, 1.2, 23), 760, 11, [0.06, 0.62]);
      tambah(42, 108, geometriRumpun(5, 1, 0.07, 1.9, 29), 190, 13, [0.1, 0.72]);
    }
    this.tambahBunga();
  }

  private tambahLapis(
    dari: number,
    hingga: number,
    g: THREE.InstancedBufferGeometry,
    bilangan: number,
    benih: number,
    bahan: (seragam: Seragam) => THREE.Material,
  ) {
    const { n, d } = taburSel(bilangan, benih);
    const susun = new THREE.Vector2(n, n * n);
    const petak = teksturData(new Float32Array(HAD_PETAK * 4), HAD_PETAK, 1);
    g.instanceCount = 0;
    const m = new THREE.Mesh(
      g,
      bahan({ petaRumpun: { value: teksturData(d, n, n) }, petaPetak: { value: petak }, susun: { value: susun } }),
    );
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.userData.noShadow = true;
    this.kumpulan.add(m);
    this.lapis.push({ dari, hingga, mesh: m, susun, semua: n * n, petak });
  }

  private tambahBunga() {
    const pos: number[] = [];
    const c: number[] = [];
    const uv: number[] = [];
    for (let i = 0; i < 6; i++) {
      const [a, d] = [(i / 6) * 6.283, 0.42];
      const T = (s: number, q: number, y: number) => [Math.cos(a + q) * s, y, Math.sin(a + q) * s];
      pos.push(
        ...T(0.12, 0, 0),
        ...T(0.8, d, 0.16),
        ...T(0.8, -d, 0.16),
        ...T(0.8, -d, 0.16),
        ...T(0.8, d, 0.16),
        ...T(1, 0, 0.1),
      );
      pos.push(...T(0.24, 0, 0.09), ...T(0.24, -1.05, 0.09), 0, 0.14, 0);
      for (let k = 0; k < 9; k++) {
        c.push(...(k < 6 ? [1, 1, 1] : [1, 0.55, 0.05]));
        uv.push(1, k < 6 ? 0 : 1);
      }
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const bahan = (seragam: Seragam) =>
      suntik(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.6,
          side: THREE.DoubleSide,
          defines: { USE_UV: "" },
        }),
        {
          seragam,
          bucuAtas: BUCU_ATAS,
          bucu: `{
          ${LETAK}
  vec2 asal = letak.xy;
          vec4 tn = bacaTanah(asal);
          float kelompok = smoothstep(0.6, 0.68, fbm(asal * 0.33 + 41.0));
          float ada = kelompok * step(max(max(tn.r, tn.a), tn.g), 0.25) * step(0.36, tn.b) * (1.0 - smoothstep(34.0, 42.0, distance(asal, cameraPosition.xz)));
          vRumpun = floor(fbm(asal * 0.05 + 3.0) * 23.0) + step(0.75, letak.w);
          vTumbuh = 0.0;
          transformed = transformed * (0.03 + letak.w * 0.03) * ada;
          transformed.x += sin(masa * 1.7 + asal.x * 0.5 + asal.y * 0.35) * 0.04 * angin;
          transformed += vec3(letak.x, tinggiTanah(asal) + (0.12 + tn.b * 0.4 * (0.5 + letak.w * 0.5)) * ada, letak.y);
        }`,
          atas: "varying float vRumpun;",
          warna: `
          float j = mod(floor(vRumpun + 0.5), 5.0);
          vec3 w = j < 0.5 ? vec3(0.9) : j < 1.5 ? vec3(0.95, 0.62, 0.06) : j < 2.5 ? vec3(0.85, 0.2, 0.42) : j < 3.5 ? vec3(0.9, 0.86, 0.6) : vec3(0.46, 0.27, 0.8);
          diffuseColor.rgb *= mix(w, vec3(1.0), vUv.y);`,
          pancar: tembus("vec3(1.0)", "0.7"),
        },
      );
    this.tambahLapis(-9, 42, g, 150, 31, bahan);
  }

  kemas(kamera: THREE.Camera) {
    kamera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(
      this.unjur.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse),
    );
    const { x, z } = kamera.position;
    const sel = selDiKeliling(x, z);
    if (!sel) return;
    const [ci, cj] = sel;
    for (const l of this.lapis) {
      this.calon.length = 0;
      const n = Math.ceil((l.hingga + SEL) / SEL);
      for (let j = cj - n; j <= cj + n; j++)
        for (let i = ci - n; i <= ci + n; i++) {
          const [px, pz] = [(i + 0.5) * SEL, (j + 0.5) * SEL];
          const d = Math.sqrt((px - x) ** 2 + (pz - z) ** 2);
          if (d - SEL * 0.71 > l.hingga || d + SEL * 0.71 < l.dari - 3) continue;
          this.bola.center.set(px, 0.3, pz);
          this.bola.radius = SEL * 0.8;
          // Di luar bandar tanah beralun, jadi bola pada aras jalan tidak boleh dipercayai.
          if (Math.max(Math.abs(px), Math.abs(pz)) < TEPI_BANDAR && !this.frustum.intersectsSphere(this.bola)) continue;
          if (!this.adaRumput(i, j, px, pz)) continue;
          this.calon.push({ d, x: px, z: pz, putar: (i * 7 + j * 13) & 3 });
        }
      // Terdekat dahulu: helai di belakangnya ditolak oleh ujian kedalaman.
      this.calon.sort((a, b) => a.d - b.d);
      const data = l.petak.image.data as unknown as Float32Array;
      const guna = Math.min(HAD_PETAK, this.calon.length);
      for (let k = 0; k < guna; k++) {
        const c = this.calon[k];
        data.set([c.x, c.z, SIN[c.putar], SIN[(c.putar + 1) & 3]], k * 4);
      }
      l.petak.needsUpdate = true;
      l.mesh.geometry.instanceCount = guna * l.susun.y;
      l.mesh.visible = guna > 0;
    }
  }

  private adaRumput(i: number, j: number, px: number, pz: number): boolean {
    const kunci = i * 4096 + j;
    let ada = this.berumput.get(kunci);
    if (ada === undefined) {
      ada = petakBerumput(this.peta, px, pz);
      this.berumput.set(kunci, ada);
    }
    return ada;
  }

  padat(nisbah: number) {
    for (const l of this.lapis) l.susun.y = Math.max(1, Math.round(l.semua * nisbah));
  }

  buang() {
    for (const l of this.lapis) {
      l.petak.dispose();
      l.mesh.geometry.dispose();
      (l.mesh.material as THREE.Material).dispose();
    }
  }
}
