import * as THREE from "three";
import { rawak, suntik, tembus } from "./bahan";
import { BENTUK_GLSL, JALUR_GLSL, PANCAR_LAMPU } from "./glsl";
import { LEBAR_KAKI_LIMA, SEPARUH_BLOK, TEPI_BANDAR, jarakBlok } from "./peta-tanah";
import { PETA_GLSL } from "./tanah";

const SEL = 8;

/** Rumpun berhelai: uv.x = tinggi helai 0–1, uv.y = acak setiap helai. */
function geometriRumpun(helai: number, ruas: number, lebarAsas: number, sebar: number, benih: number) {
  const r = rawak(benih);
  const pos: number[] = [];
  const uv: number[] = [];
  const normal: number[] = [];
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
    for (let k = 0; k < ruas; k++) {
      const [s0, s1] = [k / ruas, (k + 1) / ruas];
      const st = [s0, s0, s1, s0, s1, s1];
      [di(s0, -1), di(s0, 1), di(s1, 1), di(s0, -1), di(s1, 1), di(s1, -1)].forEach((q, i) => {
        pos.push(...q);
        uv.push(st[i], h / helai);
        normal.push(dx * 0.25, 1, dz * 0.25);
      });
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

function taburSel(g: THREE.InstancedBufferGeometry, bilangan: number, benih: number) {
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
  g.setAttribute("letak", new THREE.InstancedBufferAttribute(d, 4));
  g.instanceCount = n * n;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0), SEL * 0.78);
  return g;
}

const BUCU_ATAS = `attribute vec4 letak; varying float vRumpun; varying float vTumbuh; ${PETA_GLSL} ${BENTUK_GLSL}`;

/** Letak rumpun di dunia, baca peta tanah, dan mengecil di luar jalur jarak lapisannya. */
const bucuRumpun = (dari: number, hingga: number, skala: string) => `{
  vec2 asal = (modelMatrix * vec4(letak.x, 0.0, letak.y, 1.0)).xz;
  vec4 tn = bacaTanah(asal + vec2(fbm(asal * 1.1) - 0.5, fbm(asal.yx * 1.1 + 31.0) - 0.5) * 0.6);
  float jr = distance(asal, cameraPosition.xz);
  float ada = step(max(tn.r, tn.a), 0.4) * step(0.12, tn.b) * (1.0 - smoothstep(0.35, 0.75, tn.g));
  ada *= smoothstep(${dari.toFixed(1)}, ${(dari + 5).toFixed(1)}, jr + letak.w * 3.0) * (1.0 - smoothstep(${(hingga - 6).toFixed(1)}, ${hingga.toFixed(1)}, jr + letak.w * 3.0));
  float lebat = fbm(asal * 0.42 + 17.0);
  float tb = tn.b * (0.55 + letak.w * 0.75) * mix(1.15, 0.5, smoothstep(0.56, 0.72, lebat));
  vTumbuh = tn.b; vRumpun = letak.w;
  float sk = ada * ${skala};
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

interface Lapis {
  dari: number;
  hingga: number;
  geometri: THREE.InstancedBufferGeometry;
  bahan: THREE.Material;
  kolam: THREE.Mesh[];
}

/** Rumput dan bunga hanya wujud dalam petak 8 m di sekeliling kamera; tapaknya dibaca daripada peta tanah. */
export class Rumput {
  readonly kumpulan = new THREE.Group();
  private readonly lapis: Lapis[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly unjur = new THREE.Matrix4();
  private readonly bola = new THREE.Sphere();

  constructor() {
    this.kumpulan.name = "rumput-realistik";
    const bahan = (dari: number, hingga: number, skala: string) =>
      suntik(new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide, defines: { USE_UV: "" } }), {
        bucuAtas: BUCU_ATAS,
        bucu: bucuRumpun(dari, hingga, skala),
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
        pancar: `${tembus("vec3(0.95, 1.25, 0.3)", "vUv.x * 0.8")} ${PANCAR_LAMPU}`,
      });
    const tambah = (dari: number, hingga: number, g: THREE.InstancedBufferGeometry, m: THREE.Material) =>
      this.lapis.push({ dari, hingga, geometri: g, bahan: m, kolam: [] });
    tambah(-9, 21, taburSel(geometriRumpun(9, 3, 0.011, 0.75, 19), 2100, 7), bahan(-9, 21, "(0.05 + tb * 0.56)"));
    tambah(15, 48, taburSel(geometriRumpun(6, 2, 0.026, 1.2, 23), 760, 11), bahan(15, 48, "(0.06 + tb * 0.62)"));
    tambah(42, 108, taburSel(geometriRumpun(5, 1, 0.07, 1.9, 29), 190, 13), bahan(42, 108, "(0.1 + tb * 0.72)"));
    this.tambahBunga();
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
    const bahan = suntik(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.6,
        side: THREE.DoubleSide,
        defines: { USE_UV: "" },
      }),
      {
        bucuAtas: BUCU_ATAS,
        bucu: `{
          vec2 asal = (modelMatrix * vec4(letak.x, 0.0, letak.y, 1.0)).xz;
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
    this.lapis.push({ dari: -9, hingga: 42, geometri: taburSel(g, 150, 31), bahan, kolam: [] });
  }

  kemas(kamera: THREE.Camera) {
    kamera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(
      this.unjur.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse),
    );
    const { x, z } = kamera.position;
    for (const l of this.lapis) {
      let guna = 0;
      const n = Math.ceil((l.hingga + SEL) / SEL);
      const [ci, cj] = [Math.floor(x / SEL), Math.floor(z / SEL)];
      for (let j = -n; j <= n; j++)
        for (let i = -n; i <= n; i++) {
          const [px, pz] = [(ci + i + 0.5) * SEL, (cj + j + 0.5) * SEL];
          const d = Math.hypot(px - x, pz - z);
          if (d - SEL * 0.71 > l.hingga || d + SEL * 0.71 < l.dari - 3) continue;
          // Petak yang sepenuhnya di atas aspal tidak mempunyai rumput.
          if (Math.abs(px) < TEPI_BANDAR && Math.abs(pz) < TEPI_BANDAR) {
            const bx = px - (Math.floor(px / 40) * 40 + 20);
            const bz = pz - (Math.floor(pz / 40) * 40 + 20);
            if (jarakBlok(bx, bz) > SEL * 0.71 - LEBAR_KAKI_LIMA && Math.max(Math.abs(bx), Math.abs(bz)) > SEPARUH_BLOK)
              continue;
          }
          this.bola.center.set(px, 0.3, pz);
          this.bola.radius = SEL * 0.8;
          if (!this.frustum.intersectsSphere(this.bola) && Math.hypot(px, pz) < TEPI_BANDAR) continue;
          let m = l.kolam[guna];
          if (!m) {
            m = new THREE.Mesh(l.geometri, l.bahan);
            m.frustumCulled = false;
            m.receiveShadow = true;
            m.userData.noShadow = true;
            l.kolam.push(m);
            this.kumpulan.add(m);
          }
          m.visible = true;
          m.position.set(px, 0, pz);
          m.rotation.y = (((ci + i) * 7 + (cj + j) * 13) & 3) * (Math.PI / 2);
          guna++;
        }
      for (let k = guna; k < l.kolam.length; k++) l.kolam[k].visible = false;
    }
  }

  padat(nisbah: number) {
    for (const { geometri: g } of this.lapis) g.instanceCount = Math.round(g.getAttribute("letak").count * nisbah);
  }

  buang() {
    for (const l of this.lapis) {
      l.geometri.dispose();
      l.bahan.dispose();
    }
  }
}
