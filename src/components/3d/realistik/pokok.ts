import * as THREE from "three";
import { PANDANGAN_GLSL, pandangan } from "../pandangan";
import { TELEFON_JIMAT } from "../rupa";
import { RIMBUN_LANGIT, gabung, rawak, seragam, suntik, tembus } from "./bahan";
import { JALUR_GLSL, PANCAR_LAMPU } from "./glsl";
import { Tree, type TreeOptions } from "./vendor/ez-tree";

/** Sisi gambar pokok jauh. */
const SISI_GAMBAR = TELEFON_JIMAT ? 256 : 512;

const PUTIH = new THREE.Color(1, 1, 1);

export interface Tapak {
  x: number;
  y: number;
  z: number;
  /** Tinggi akhir (m). */
  tinggi: number;
  putar: number;
  /** Warna daun didarab dengan nilai ini. */
  warna?: THREE.Color;
}

const HERET =
  "float dit(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); } varying float vPudar;";

/** Jarak pudar dihantar sebagai nilai, bukan nombor dalam kod: semua jenis pokok berkongsi satu shader. */
const PUDAR = "uniform vec2 hadPudar;";
const hadPudar = (jarak: number) => ({ value: new THREE.Vector2(jarak - 9, jarak) });

function bahanDaun(
  map: THREE.Texture | null,
  tinta: string,
  sumber: { alphaTest: number; ayun: number; tinggi: number },
  jarak: number,
  pra = false,
) {
  const { alphaTest, ayun, tinggi } = sumber;
  return suntik(
    new THREE.MeshStandardMaterial({
      map,
      alphaTest,
      side: THREE.DoubleSide,
      roughness: 0.62,
      color: tinta,
      ...(pra
        ? { colorWrite: false, polygonOffset: true, polygonOffsetFactor: 0.5, polygonOffsetUnits: 2 }
        : { depthWrite: false }),
    }),
    {
      bucuAtas: `${HERET} ${PUDAR} uniform vec2 ayunDaun;`,
      bucu: `{ float f = (position.x * 4.6 + position.z * 3.7) / ayunDaun.y + instanceMatrix[3][0];
        float kuat = ayunDaun.x * angin * smoothstep(ayunDaun.y * 0.1, ayunDaun.y, position.y);
        transformed.x += (sin(masa * 1.3 + f) + 0.5 * sin(masa * 3.1 + f * 3.0)) * kuat;
        transformed.y += sin(masa * 2.3 + f * 2.0) * kuat * 0.5;
        vPudar = smoothstep(hadPudar.x, hadPudar.y, distance(instanceMatrix[3].xz, cameraPosition.xz) / dekatPokok); }`,
      seragam: { pandangan, hadPudar: hadPudar(jarak), ayunDaun: { value: new THREE.Vector2(ayun, tinggi) } },
      atas: `${HERET} ${JALUR_GLSL} ${PANDANGAN_GLSL}`,
      warna: `if (vPudar > dit(gl_FragCoord.xy) || length(vViewPosition) < 1.1 + dit(gl_FragCoord.yx) * 1.9 || tutupPandangan(vW) > dit(gl_FragCoord.yx + 17.0)) discard;
        float dv = fbm(vW.xz * 0.9 + vW.y); diffuseColor.rgb *= mix(vec3(0.62, 0.72, 0.55), vec3(1.25, 1.16, 0.85), dv);`,
      normal: "normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.35));",
      pancar: `${tembus("vec3(1.5, 1.25, 0.5)", "1.0")} ${RIMBUN_LANGIT} ${PANCAR_LAMPU}`,
      kasar: pra ? "if (masa > -1.0) { gl_FragColor = vec4(0.0); return; }" : "",
      tajam: Boolean(map),
    },
  );
}

function bahanBatang(map: THREE.Texture | null, normalMap: THREE.Texture | null, tinta: string, jarak: number) {
  return suntik(new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.95, color: tinta }), {
    bucuAtas: `${HERET} ${PUDAR}`,
    bucu: "vPudar = smoothstep(hadPudar.x, hadPudar.y, distance(instanceMatrix[3].xz, cameraPosition.xz) / dekatPokok);",
    seragam: { pandangan, hadPudar: hadPudar(jarak) },
    atas: `${HERET} ${JALUR_GLSL} ${PANDANGAN_GLSL}`,
    warna: `if (vPudar > dit(gl_FragCoord.xy) || length(vViewPosition) < 1.1 + dit(gl_FragCoord.yx) * 1.9 || tutupPandangan(vW) > dit(gl_FragCoord.yx + 17.0)) discard;
      diffuseColor.rgb *= mix(0.65, 1.25, fbm(vW.xz * 3.0 + vW.y * 2.0));
      ${map ? "" : "{ float gl = fract(vW.y * 6.2 + fbm(vW.xz * 5.0 + vW.y) * 0.7); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.175, 0.145) * mix(0.6, 1.3, bunyi(vec2(vW.x + vW.z, vW.y) * 14.0)), 0.75) * mix(0.42, 1.08, smoothstep(0.0, 0.3, gl)); }"}
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.14, 0.05), smoothstep(0.5, 0.75, fbm(vW.xz * 2.0 + vW.y * 1.4)) * 0.55 * smoothstep(5.0, 0.5, vW.y));`,
    pancar: PANCAR_LAMPU,
  });
}

interface Bahagian {
  geometri: THREE.BufferGeometry;
  bahan: THREE.Material;
  daun: boolean;
  /** Lukisan kedalaman dahulu, supaya hanya helaian paling hadapan dikira cahayanya. */
  pra?: THREE.Material;
}

/**
 * Bahan rakaman dikongsi dan hanya dibuang selepas pokok terakhir. Bahan baharu bagi setiap pokok menyusun shader yang
 * sama 12 kali, dan setiap satu ditunggu oleh CPU sebelum menu dibuka.
 */
class BahanRakam {
  readonly saiz = { value: new THREE.Vector2(1, 1) };
  private readonly semua = new Map<string, THREE.Material>();

  private kongsi<T extends THREE.Material>(kunci: string, buat: () => T): T {
    const sudah = this.semua.get(kunci) as T | undefined;
    const b = sudah ?? buat();
    this.semua.set(kunci, b);
    return b;
  }

  warna(b: Bahagian, map: THREE.Texture | null): THREE.MeshBasicMaterial {
    const berwarna = b.geometri.hasAttribute("color");
    return this.kongsi(["warna", b.daun, berwarna, !!map].join(), () => {
      const m = new THREE.MeshBasicMaterial({
        map,
        alphaTest: b.daun ? 0.35 : 0,
        side: THREE.DoubleSide,
        vertexColors: berwarna,
      });
      // Kedalaman tajuk: bahagian dalam dan bawah lebih gelap supaya gambar tidak rata.
      m.onBeforeCompile = (p) => {
        p.uniforms.saizPokok = this.saiz;
        p.vertexShader = `varying vec3 vP;\n${p.vertexShader}`.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvP = position;",
        );
        p.fragmentShader = `uniform vec2 saizPokok; varying vec3 vP;\n${p.fragmentShader}`.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        diffuseColor.rgb *= mix(0.42, 1.12, smoothstep(-0.25, 0.42, vP.z / saizPokok.x)) * mix(0.6, 1.1, smoothstep(0.1, 0.9, vP.y / saizPokok.y));`,
        );
      };
      return m;
    });
  }

  normal(): THREE.ShaderMaterial {
    return this.kongsi(
      "normal",
      () =>
        new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          uniforms: { peta: { value: null }, had: { value: 0 }, saizPokok: this.saiz },
          vertexShader:
            "varying vec2 vU; varying vec3 vN; varying vec3 vP; void main(){ vU = uv; vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: `uniform sampler2D peta; uniform float had; uniform vec2 saizPokok; varying vec2 vU; varying vec3 vN; varying vec3 vP;
        void main(){ if (texture2D(peta, vU).a < had) discard;
          // Normal bebola tajuk memberi bentuk; normal daun menambah pecahan.
          vec3 bulat = normalize(vec3(vP.x, (vP.y - saizPokok.y * 0.55) * 1.2, max(vP.z, 0.0) + saizPokok.x * 0.12));
          vec3 n = normalize(mix(vN * sign(vN.z + 0.001), bulat, 0.7));
          gl_FragColor = vec4(n * 0.5 + 0.5, 1.0); }`,
        }),
    );
  }

  buang() {
    for (const b of this.semua.values()) b.dispose();
    this.semua.clear();
  }
}

/** Gambar warna dan normal pokok sebenar untuk satah jauh. */
function gambarJauh(gl: THREE.WebGLRenderer, rakam: BahanRakam, bahagian: Bahagian[], tinta: string) {
  const s = new THREE.Scene();
  const kotak = new THREE.Box3();
  for (const b of bahagian) {
    b.geometri.computeBoundingBox();
    if (b.geometri.boundingBox) kotak.union(b.geometri.boundingBox);
    s.add(new THREE.Mesh(b.geometri));
  }
  const tinggi = kotak.max.y;
  const lebar = Math.max(Math.abs(kotak.min.x), kotak.max.x, Math.abs(kotak.min.z), kotak.max.z) * 2.04;
  const kam = new THREE.OrthographicCamera(-lebar / 2, lebar / 2, tinggi * 1.02, 0, 0.1, lebar * 4 + 10);
  kam.position.set(0, 0, lebar * 2);
  const [nada, bayang, ruang] = [gl.toneMapping, gl.shadowMap.autoUpdate, gl.getRenderTarget()];
  const warnaLama = gl.getClearColor(new THREE.Color());
  const alfaLama = gl.getClearAlpha();
  gl.toneMapping = THREE.NoToneMapping;
  rakam.saiz.value.set(lebar, tinggi);
  /** `sedia` mengisi bahan kongsi bagi satu bahagian, tepat sebelum bahagian itu dilukis. */
  const ambil = (kosong: string, bahan: (b: Bahagian) => { bahan: THREE.Material; sedia: () => void }) => {
    const rt = new THREE.WebGLRenderTarget(SISI_GAMBAR, SISI_GAMBAR, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      samples: 4,
      anisotropy: 4,
    });
    s.children.forEach((m, i) => {
      const { bahan: b, sedia } = bahan(bahagian[i]);
      (m as THREE.Mesh).material = b;
      m.onBeforeRender = sedia;
    });
    gl.setClearColor(kosong, 0);
    gl.setRenderTarget(rt);
    gl.clear();
    gl.render(s, kam);
    return rt;
  };
  const map = (b: Bahagian) => (b.bahan as THREE.MeshStandardMaterial).map;
  const warna = ambil("#1f2a10", (b) => {
    const bahan = rakam.warna(b, map(b));
    return {
      bahan,
      sedia: () => {
        bahan.map = map(b);
        bahan.color.set(b.daun ? tinta : "#6d6250");
      },
    };
  });
  const normal = ambil("#8080ff", (b) => {
    const bahan = rakam.normal();
    return {
      bahan,
      sedia: () => {
        bahan.uniforms.peta.value = map(b);
        bahan.uniforms.had.value = b.daun && map(b) ? 0.35 : 0;
        bahan.uniformsNeedUpdate = true;
      },
    };
  });
  gl.setRenderTarget(ruang);
  gl.setClearColor(warnaLama, alfaLama);
  gl.toneMapping = nada;
  gl.shadowMap.autoUpdate = bayang;
  return { warna, normal, lebar, tinggi: tinggi * 1.02 };
}

/** Satu jenis tumbuhan: model penuh di sekeliling kamera, gambar bersatah di kejauhan. */
export class Jenis {
  readonly kumpulan = new THREE.Group();
  readonly tinggi: number;
  private readonly dekat: THREE.InstancedMesh[];
  private readonly pra: THREE.InstancedMesh[] = [];
  private readonly gambar: ReturnType<typeof gambarJauh>;
  private semua: Tapak[] = [];
  private kamera: THREE.Camera | null = null;
  /** Bilangan dalam pandangan; selebihnya hanya untuk bayang dan pantulan. */
  private tampak = 0;
  private jumlah = 0;
  private readonly frustum = new THREE.Frustum();
  private readonly unjur = new THREE.Matrix4();
  private readonly bola = new THREE.Sphere();
  private readonly o = new THREE.Object3D();

  constructor(
    gl: THREE.WebGLRenderer,
    rakam: BahanRakam,
    private readonly bahagian: Bahagian[],
    tintaJauh: string,
    private readonly jarak: number,
    private readonly had = 90,
  ) {
    this.gambar = gambarJauh(gl, rakam, bahagian, tintaJauh);
    this.tinggi = this.gambar.tinggi / 1.02;
    const buat = (b: Bahagian, bahan: THREE.Material) => {
      const m = new THREE.InstancedMesh(b.geometri, bahan, had);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      m.userData.noShadow = true;
      m.onBeforeRender = (_gl, _adegan, kamera) => {
        m.count = kamera === this.kamera ? this.tampak : this.jumlah;
      };
      m.onAfterRender = () => {
        m.count = this.jumlah;
      };
      this.kumpulan.add(m);
      return m;
    };
    this.dekat = bahagian.map((b) => {
      const m = buat(b, b.bahan);
      // Warna wujud sejak awal: tanpanya jenis yang jauh dari tempat mula menyusun shader kedua apabila didekati.
      if (b.daun) m.setColorAt(0, PUTIH);
      if (b.pra) {
        const pra = buat(b, b.pra);
        pra.castShadow = false;
        pra.instanceMatrix = m.instanceMatrix;
        pra.renderOrder = 1;
        m.renderOrder = 2;
        this.pra.push(pra);
      }
      return m;
    });
  }

  tanam(tapak: Tapak[]) {
    this.semua = tapak;
    const { warna, normal, lebar, tinggi } = this.gambar;
    const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    // Dua muka: separuh gambar dicerminkan dalam shader, dan cermin itu membalikkan arah segi tiganya.
    const asas = new THREE.MeshStandardMaterial({
      map: warna.texture,
      alphaTest: 0.4,
      roughness: 1,
      side: THREE.DoubleSide,
    });
    const bahan = suntik(asas, {
      seragam: { petaNormal: { value: normal.texture }, hadPudar: hadPudar(this.jarak) },
      bucuAtas:
        "uniform vec2 hadPudar; varying float vPudar; varying vec2 vTeks; varying vec3 vKanan, vKe; varying float vAcak;",
      bucu: `{ vec3 c = instanceMatrix[3].xyz; vec2 d = normalize(cameraPosition.xz - c.xz + 0.0001);
        float sk = length(instanceMatrix[0].xyz), st = length(instanceMatrix[1].xyz);
        vPudar = smoothstep(hadPudar.x, hadPudar.y, distance(c.xz, cameraPosition.xz) / dekatPokok);
        vAcak = fract(c.x * 0.731 + c.z * 0.417); float balik = vAcak > 0.5 ? -1.0 : 1.0;
        vKanan = vec3(d.y, 0.0, -d.x) * balik; vKe = vec3(d.x, 0.0, d.y); vTeks = uv;
        float hidup = step(0.001, vPudar);
        vec3 dunia = vKanan * position.x * sk * hidup + vec3(0.0, position.y * st * hidup, 0.0);
        transformed = vec3(dot(dunia, instanceMatrix[0].xyz) / (sk * sk), dunia.y / st, dot(dunia, instanceMatrix[2].xyz) / (sk * sk)); }`,
      atas: `${HERET} uniform sampler2D petaNormal; varying vec2 vTeks; varying vec3 vKanan, vKe; varying float vAcak; ${JALUR_GLSL}`,
      warna: `if (vPudar < 1.0 && vPudar <= dit(gl_FragCoord.xy)) discard;
        diffuseColor.rgb *= mix(vec3(0.72, 0.8, 0.7), vec3(1.25, 1.18, 0.95), fbm(vW.xz * 0.06 + vAcak * 3.0)) * mix(0.8, 1.2, vAcak);`,
      normal: `{ vec3 nt = texture2D(petaNormal, vTeks).xyz * 2.0 - 1.0;
        normal = normalize((viewMatrix * vec4(normalize(vKanan * nt.x + vec3(0.0, 1.0, 0.0) * (nt.y + 0.25) + vKe * nt.z), 0.0)).xyz); }`,
      pancar: `${tembus("vec3(1.3, 1.15, 0.5)", "0.75")} ${RIMBUN_LANGIT} ${PANCAR_LAMPU}`,
      tajam: true,
      salji: { arah: "(texture2D(petaNormal, vTeks).y * 2.0 - 1.0)" },
    });
    const im = new THREE.InstancedMesh(g, bahan, Math.max(1, tapak.length));
    im.count = tapak.length;
    const o = new THREE.Object3D();
    tapak.forEach((t, i) => {
      const s = t.tinggi / this.tinggi;
      o.position.set(t.x, t.y - 0.05, t.z);
      o.rotation.y = 0;
      o.scale.set(lebar * s, tinggi * s, lebar * s);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, t.warna ?? PUTIH);
    });
    im.frustumCulled = false;
    im.receiveShadow = true;
    im.userData.noShadow = true;
    this.kumpulan.add(im);
  }

  /** Dipanggil setiap bingkai selepas kamera dikemas kini. */
  kemas(kamera: THREE.Camera) {
    this.kamera = kamera;
    this.frustum.setFromProjectionMatrix(
      this.unjur.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse),
    );
    const { x, z } = kamera.position;
    const dekat = seragam.dekatPokok.value;
    const nampak: Tapak[] = [];
    const luar: Tapak[] = [];
    for (const t of this.semua) {
      const [dx, dz] = [t.x - x, t.z - z];
      const d2 = dx * dx + dz * dz;
      if (d2 > (this.jarak * dekat + 2) ** 2) continue;
      this.bola.center.set(t.x, t.y + t.tinggi / 2, t.z);
      this.bola.radius = t.tinggi * 0.8;
      if (this.frustum.intersectsSphere(this.bola)) nampak.push(t);
      else if (d2 < (38 * dekat) ** 2) luar.push(t);
    }
    this.tampak = Math.min(nampak.length, this.had);
    const pilih = nampak.concat(luar).slice(0, this.had);
    this.jumlah = pilih.length;
    pilih.forEach((t, i) => {
      this.o.position.set(t.x, t.y, t.z);
      this.o.rotation.y = t.putar;
      this.o.scale.setScalar(t.tinggi / this.tinggi);
      this.o.updateMatrix();
      this.dekat.forEach((m, k) => {
        m.setMatrixAt(i, this.o.matrix);
        if (this.bahagian[k].daun) m.setColorAt(i, t.warna ?? PUTIH);
      });
    });
    for (const m of this.pra) m.count = this.jumlah;
    for (const m of this.dekat) {
      m.count = this.jumlah;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  buang() {
    this.gambar.warna.dispose();
    this.gambar.normal.dispose();
    for (const b of this.bahagian) {
      b.geometri.dispose();
      b.bahan.dispose();
      b.pra?.dispose();
    }
  }
}

function pokokEz(
  pratetap: string,
  benih: number,
  tinta: string,
  jarak: number,
  ubah: (o: TreeOptions) => void,
): Bahagian[] {
  const t = new Tree();
  t.loadPreset(pratetap);
  t.options.seed = benih;
  ubah(t.options);
  t.generate();
  const { branchesMesh: c, leavesMesh: d } = t;
  d.geometry.computeBoundingBox();
  const tinggi = d.geometry.boundingBox?.max.y ?? 50;
  return [
    {
      geometri: c.geometry,
      bahan: bahanBatang(c.material.map, c.material.normalMap, "#b8a893", jarak),
      daun: false,
    },
    {
      geometri: d.geometry,
      bahan: bahanDaun(d.material.map, tinta, { alphaTest: 0.42, ayun: tinggi * 0.006, tinggi }, jarak),
      pra: bahanDaun(d.material.map, tinta, { alphaTest: 0.42, ayun: tinggi * 0.006, tinggi }, jarak, true),
      daun: true,
    },
  ];
}

/** Pelepah palma dilukis sekali: tulang tengah dengan anak daun yang menirus. */
function teksturPelepah() {
  const c = document.createElement("canvas");
  [c.width, c.height] = [256, 1024];
  const k = c.getContext("2d");
  if (k) {
    const r = rawak(88);
    for (let i = 0; i < 92; i++) {
      const y = 1010 - i * 10.8;
      const t = i / 92;
      const l = 124 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.94)) ** 0.55;
      for (const s of [-1, 1]) {
        const naik = 62 + r() * 26;
        k.fillStyle = `hsl(${76 + r() * 18} ${42 + r() * 16}% ${24 + r() * 17}%)`;
        k.beginPath();
        k.moveTo(128, y + 5);
        k.quadraticCurveTo(128 + s * l * 0.55, y - naik * 0.18, 128 + s * l, y - naik + r() * 12);
        k.quadraticCurveTo(128 + s * l * 0.5, y - naik * 0.34 - 7, 128, y - 5);
        k.fill();
      }
    }
    k.fillStyle = "#8d8a4c";
    k.beginPath();
    k.moveTo(122, 1024);
    k.lineTo(127, 0);
    k.lineTo(129, 0);
    k.lineTo(134, 1024);
    k.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

let pelepahKongsi: THREE.Texture | null = null;

function palma(
  o: { batang: number; jejari: number; pelepah: number; panjang: number; lengkung: number; benih: number },
  jarak: number,
): Bahagian[] {
  const r = rawak(o.benih);
  const condong = (t: number) => o.lengkung * t * t;
  const batang: THREE.BufferGeometry[] = [];
  const tiub = new THREE.CylinderGeometry(1, 1, 1, 12, 22, true);
  const p = tiub.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5;
    const gelang = 1 + 0.07 * Math.sin(t * o.batang * 15);
    const j = o.jejari * (1 - 0.42 * t + 0.6 * Math.exp(-t * 16)) * gelang;
    p.setXYZ(i, p.getX(i) * j + condong(t), t * o.batang, p.getZ(i) * j);
  }
  tiub.computeVertexNormals();
  batang.push(tiub);
  for (let i = 0; i < 7; i++) {
    const a = r() * 6.28;
    batang.push(
      new THREE.SphereGeometry(0.13, 9, 7).translate(
        condong(1) + Math.cos(a) * 0.27,
        o.batang - 0.22 - r() * 0.2,
        Math.sin(a) * 0.27,
      ),
    );
  }

  const [pos, uv] = [[] as number[], [] as number[]];
  const RUAS = 9;
  for (let i = 0; i < o.pelepah; i++) {
    const a = i * 2.39996 + r() * 0.3;
    const umur = i / o.pelepah;
    const naik = 1.32 - umur * 1.75;
    const L = o.panjang * (0.78 + 0.3 * r()) * (0.72 + 0.4 * Math.sin(Math.PI * (0.25 + umur * 0.6)));
    const juntai = 0.9 + umur * 0.75;
    const titik: [number, number, number][] = [];
    let [rr, yy, sudut] = [0.08, o.batang + 0.02, naik];
    for (let k = 0; k <= RUAS; k++) {
      titik.push([rr, yy, sudut]);
      rr += (Math.cos(sudut) * L) / RUAS;
      yy += (Math.sin(sudut) * L) / RUAS;
      sudut -= (juntai * (0.5 + k / RUAS)) / RUAS;
    }
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    const lebar = L * 0.17;
    const v = (k: number, sisi: number) => {
      const [jr, jy, js] = titik[k];
      const w = sisi * lebar * (0.55 + 0.45 * Math.sin((Math.PI * Math.min(k + 1.4, RUAS)) / RUAS));
      // Anak daun jatuh membentuk V terbalik di kedua-dua sisi tulang.
      const jatuh = Math.abs(w) * (0.28 + umur * 0.4);
      const [x, y] = [jr + Math.sin(js) * jatuh * 0.4, jy - jatuh];
      pos.push(condong(1) + x * ca - w * sa, y, x * sa + w * ca);
      uv.push(0.5 + sisi * 0.5, k / RUAS);
    };
    for (let k = 0; k < RUAS; k++)
      for (const s of [-1, 1]) {
        v(k, 0);
        v(k, s);
        v(k + 1, s);
        v(k, 0);
        v(k + 1, s);
        v(k + 1, 0);
      }
  }
  const daun = new THREE.BufferGeometry();
  daun.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  daun.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  daun.computeVertexNormals();
  pelepahKongsi ??= teksturPelepah();
  const tinggi = o.batang + o.panjang * 0.5;
  return [
    { geometri: gabung(batang), bahan: bahanBatang(null, null, "#8a7a64", jarak), daun: false },
    {
      geometri: daun,
      bahan: bahanDaun(pelepahKongsi, "#ffffff", { alphaTest: 0.4, ayun: 0.05, tinggi }, jarak),
      pra: bahanDaun(pelepahKongsi, "#ffffff", { alphaTest: 0.4, ayun: 0.05, tinggi }, jarak, true),
      daun: true,
    },
  ];
}

const tropika = (o: TreeOptions, saiz: number, bil: number) => {
  Object.assign(o.leaves, { type: "ash", size: saiz, count: bil, sizeVariance: 0.5, start: 0.05 });
};

/** Daun majmuk "ash" paling hampir dengan pokok hujan dan angsana. */
export function semaiJenis(gl: THREE.WebGLRenderer) {
  const rakam = new BahanRakam();
  const jenis = {
    hujan: new Jenis(
      gl,
      rakam,
      pokokEz("Oak Large", 4127, "#c3cf86", 72, (o) => {
        Object.assign(o.branch.length, { 0: 36, 1: 40, 2: 22, 3: 9 });
        Object.assign(o.branch.children, { 0: 10, 1: 6, 2: 4 });
        o.branch.angle[1] = 62;
        o.branch.radius[0] = 3.4;
        tropika(o, 5.4, 9);
      }),
      "#c3cc90",
      72,
      44,
    ),
    angsana: new Jenis(
      gl,
      rakam,
      pokokEz("Ash Medium", 911, "#c9d28c", 62, (o) => tropika(o, 4.6, 16)),
      "#bfca8a",
      62,
      60,
    ),
    rimba: new Jenis(
      gl,
      rakam,
      pokokEz("Oak Medium", 77, "#a9b974", 48, (o) => tropika(o, 6.4, 9)),
      "#a4b374",
      48,
      40,
    ),
    kelapa: new Jenis(
      gl,
      rakam,
      palma({ batang: 7.4, jejari: 0.17, pelepah: 24, panjang: 3.7, lengkung: 1.15, benih: 5 }, 70),
      "#ffffff",
      70,
      60,
    ),
    sawit: new Jenis(
      gl,
      rakam,
      palma({ batang: 3.1, jejari: 0.34, pelepah: 34, panjang: 4.4, lengkung: 0.1, benih: 12 }, 58),
      "#d9dfc0",
      58,
      70,
    ),
    semak: new Jenis(
      gl,
      rakam,
      pokokEz("Bush 1", 31, "#b9c886", 34, (o) => {
        for (const k of [0, 1, 2] as const) {
          o.branch.sections[k] = Math.max(2, Math.round(o.branch.sections[k] * 0.4));
          o.branch.segments[k] = 3;
        }
        o.leaves.type = "ash";
      }),
      "#aebd7c",
      34,
      90,
    ),
  };
  rakam.buang();
  return jenis;
}
export type SemuaJenis = ReturnType<typeof semaiJenis>;
