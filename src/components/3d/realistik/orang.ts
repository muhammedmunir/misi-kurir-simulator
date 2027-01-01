import { KOD_ASAL } from "@/online/gaya-topi";
import * as THREE from "three";
import { clone as klonKulit } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { JenisTopi } from "../jenis-topi";
import { TELEFON } from "../rupa";
import { buatCawan, buatTelefon, geometriBertopi } from "./barang-watak";
import { KunciKaki, type NamaKlip, type TulangWatak, agihPuntiran } from "./gerak";
import { type ResipiRupa, SHADER_RUPA, resipi } from "./rupa-kurier";
import { buatTopi } from "./topi";

export type WarnaSeragam = "biru" | "hijau" | "merah";
const SERAGAM = { biru: 0x235ca1, hijau: 0x116356, merah: 0xb52c38 } satisfies Record<WarnaSeragam, number>;

/** Bahagian badan yang dikawal kaki; selebihnya boleh memainkan aksi lain sambil berjalan. */
const BAWAH = /^(?:pelvis|hip|knee|ankle|toe)/;
const GELUNG = ["jalan", "santai", "lari"] as const;
type Gelung = (typeof GELUNG)[number];

interface InfoKlip {
  pijak: [[number, number], [number, number]];
  fasa: number;
  laju: number;
}
interface KlipBelah {
  bawah: THREE.AnimationClip;
  atas: THREE.AnimationClip;
  tempoh: number;
  info: InfoKlip;
}
export type SetKlip = Record<NamaKlip, KlipBelah>;

const setKlip = new WeakMap<THREE.AnimationClip[], SetKlip>();

/** Belah setiap klip kepada trek kaki dan trek badan, sekali bagi setiap fail. */
export function belahKlip(animasi: THREE.AnimationClip[], maklumat: Record<string, InfoKlip>): SetKlip {
  let s = setKlip.get(animasi);
  if (!s) {
    s = Object.fromEntries(
      animasi.map((a) => {
        const bawah = a.tracks.filter((t) => BAWAH.test(t.name));
        const atas = a.tracks.filter((t) => !BAWAH.test(t.name));
        return [
          a.name,
          {
            bawah: new THREE.AnimationClip(`${a.name}-bawah`, a.duration, bawah),
            atas: new THREE.AnimationClip(`${a.name}-atas`, a.duration, atas),
            tempoh: a.duration,
            info: maklumat[a.name],
          },
        ];
      }),
    ) as SetKlip;
    setKlip.set(animasi, s);
  }
  return s;
}

export interface Arahan {
  /** `kaki`: berdiri, berjalan dan berlari mengikut anjakan sebenar. `duduk`: di kenderaan atau bangku. */
  mod: "kaki" | "duduk";
  /** Duduk tegak di kerusi: klip tangan dirakam sambil berdiri dan menyandarkan badan terlalu jauh. */
  tegak?: boolean;
  /** Klip badan di atas gerak asas; badan bawah turut mengikut apabila berdiri. */
  aksi?: NamaKlip | null;
  /** Tercampak atau bangun semula: seluruh badan mengikut klip ini pada masa yang diberi (s). */
  jatuh?: { klip: "jatuh" | "bangun"; t: number } | null;
  bercakap?: boolean;
  senyum?: number;
  /** Memegang barang: ayunan lengan diganti oleh IK bungkusan. */
  bawa?: boolean;
  /** Titik dunia yang dipandang. */
  pandang?: THREE.Vector3 | null;
  tanah?: (x: number, z: number) => number;
  /** Pentas menu berpusing di bawah kaki: jangan kunci tapak pada dunia. */
  pentas?: boolean;
}

export interface Gerak {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
}

interface Pilihan {
  warna?: WarnaSeragam;
  /** Bahan tersendiri supaya kelegapan boleh berubah bagi watak ini sahaja. */
  lutsinar?: boolean;
  /** Bahan tersendiri supaya lampu premis boleh menerangi watak ini sahaja. */
  dalaman?: boolean;
  tanpaBayang?: boolean;
}

const damp = THREE.MathUtils.damp;
const had = THREE.MathUtils.clamp;
const lembut = THREE.MathUtils.smoothstep;
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const q1 = new THREE.Quaternion();
const e1 = new THREE.Euler();
const q2 = new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
const pecahan = (x: number) => x - Math.floor(x);

/** Dunia dilukis lebih kecil daripada skrin lalu GPU memilih mip yang terlalu kabur; pincang ini memulangkannya. */
const PINCANG = "-0.7";

/** Pudar bertitik: tiada shader lut sinar yang perlu dipautkan semula setiap kali orang muncul atau pergi. */
const PUDAR = `if (opacity < 0.996 && opacity < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
`;

/** Cahaya siling kedai: lebih terang pada permukaan yang menghadap ke atas. Sifar di luar premis. */
const CAHAYA_DALAM = `#include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * cahayaDalam * (0.62 + 0.38 * inverseTransformDirection(normal, viewMatrix).y);`;
const GELAP = new THREE.Color(0, 0, 0);

/** Kulit, rambut dan pakaian kekal tajam dari sudut condong. Bahan dikongsi, jadi ia ditanda sekali sahaja. */
function tajamkan(b: THREE.MeshStandardMaterial, pudar = false, cahayaDalam = GELAP) {
  if (b.userData.tajam) return;
  b.userData.tajam = true;
  for (const t of [b.map, b.normalMap])
    if (t && t.anisotropy < 8) {
      t.anisotropy = 8;
      t.needsUpdate = true;
    }
  b.onBeforeCompile = (p) => {
    p.fragmentShader = p.fragmentShader.replace(
      "#include <map_fragment>",
      `${pudar ? PUDAR : ""}#ifdef USE_MAP
        diffuseColor *= texture2D(map, vMapUv, ${PINCANG});
      #endif`,
    );
    if (!pudar) return;
    p.uniforms.cahayaDalam = { value: cahayaDalam };
    p.fragmentShader = `uniform vec3 cahayaDalam;\n${p.fragmentShader.replace("#include <emissivemap_fragment>", CAHAYA_DALAM)}`;
  };
  b.customProgramCacheKey = () => `watak-tajam-${pudar}`;
}

/** Semua orang jauh berkongsi bahan ini; warnanya dibakar pada bucu oleh `scripts/bakar-orang-jauh.mjs`. */
function buatBahanJauh(cahaya: THREE.Color) {
  const b = new THREE.MeshStandardMaterial({ name: "orang-jauh", vertexColors: true, roughness: 0.82 });
  b.onBeforeCompile = (p) => {
    p.uniforms.cahayaDalam = { value: cahaya };
    p.fragmentShader = `uniform vec3 cahayaDalam;\n${p.fragmentShader.replace("#include <emissivemap_fragment>", CAHAYA_DALAM)}`;
  };
  b.customProgramCacheKey = () => "orang-jauh";
  return b;
}
const bahanJauh = buatBahanJauh(GELAP);
/** Pelanggan di dalam kedai dan di meja luar: bahan sendiri bagi setiap aras lampu, shader yang sama. */
export const cahayaPelanggan = { dalam: new THREE.Color(0, 0, 0), luar: new THREE.Color(0, 0, 0) };
const bahanPelanggan = { dalam: buatBahanJauh(cahayaPelanggan.dalam), luar: buatBahanJauh(cahayaPelanggan.luar) };

/** Kumpulan yang tersembunyi tidak mengira matriks: seorang ada kira-kira 60 tulang, dan three.js mengiranya juga. */
export function langkauTersembunyi(g: THREE.Object3D) {
  g.updateMatrixWorld = function (paksa) {
    if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, paksa);
  };
}

const MIMIK = 8;
/**
 * Shader menyimpan bilangan mimik sebagai pemalar, jadi rambut dengan 0, 1, 2, 3 dan 7 mimik menyusun lima shader.
 * Bilangannya diseragamkan; badan tanpa mimik kekal kosong kerana bucunya banyak dan shader keduanya sudah wujud.
 */
export const bilanganMimik = (jenis: string, asal: number) => (asal || jenis === "rambut" ? MIMIK : 0);

/** Tambah mimik kosong. Senarainya diubah di tempat, kerana geometri jauh dan geometri bertopi berkongsi senarai itu. */
export function samakanMimik(m: THREE.SkinnedMesh, jenis: string) {
  const { morphAttributes: a } = m.geometry;
  const sasar = bilanganMimik(jenis, a.position?.length ?? 0);
  if (!sasar) return;
  if (!a.position) {
    a.position = [];
    m.geometry.morphTargetsRelative = true;
  }
  while (a.position.length < sasar) a.position.push(new THREE.BufferAttribute(new Float32Array(0), 3));
  m.morphTargetInfluences ??= [];
  while (m.morphTargetInfluences.length < sasar) m.morphTargetInfluences.push(0);
}

/** Bilangan mimik bagi setiap jenis bahan selepas diseragamkan; setiap satu memerlukan shader sendiri. */
export const VARIAN_WATAK = { badan: [0, MIMIK], kepala: [0, MIMIK], rambut: [MIMIK] } as const;
/** Varian yang sama bagi kepala dan badan kurier yang dipilih pemain. */
export const VARIAN_RUPA = { badan: [0, MIMIK], kepala: [0, MIMIK], rambut: [MIMIK], kaca: [0] } as const;

/**
 * Tidak pernah dilukis: shader orang yang modelnya tiba selepas tirai dibuka disusun awal melalui contoh ini.
 * Memautkan satu shader semasa bermain menyekat GPU kira-kira 200 ms.
 */
export function contohWatak(): THREE.Object3D {
  const kumpulan = new THREE.Group();
  const peta = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  const warna = peta.clone();
  warna.colorSpace = THREE.SRGBColorSpace;
  const semua = [
    ...Object.entries(VARIAN_WATAK).map(([jenis, senarai]) => ({ jenis, senarai, rupa: false })),
    ...(["badan", "kepala", "rambut"] as const).map((jenis) => ({ jenis, senarai: VARIAN_RUPA[jenis], rupa: true })),
  ];
  for (const { jenis, senarai, rupa } of semua) {
    const rambut = jenis === "rambut";
    const asas = new THREE.MeshStandardMaterial({
      map: warna,
      ...(rambut
        ? { alphaTest: 0.4, side: THREE.DoubleSide }
        : { normalMap: peta, roughnessMap: peta, metalnessMap: peta }),
    });
    tajamkan(asas, true);
    const bahan = rupa
      ? bahanRupa(asas, { jenis: jenis as ResipiRupa["jenis"], uniform: {} }, false, new THREE.Color(0, 0, 0))
      : asas;
    for (const mimik of senarai) {
      const g = new THREE.BufferGeometry();
      const tambah = (n: string, saiz: number) =>
        g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(saiz * 3), saiz));
      tambah("position", 3);
      tambah("normal", 3);
      tambah("uv", 2);
      tambah("skinIndex", 4);
      tambah("skinWeight", 4);
      if (mimik)
        g.morphAttributes.position = Array.from(
          { length: mimik },
          () => new THREE.BufferAttribute(new Float32Array(9), 3),
        );
      const m = new THREE.SkinnedMesh(g, bahan);
      m.castShadow = m.receiveShadow = true;
      kumpulan.add(m);
    }
  }
  if (TELEFON) {
    const g = (kumpulan.children[0] as THREE.SkinnedMesh).geometry.clone();
    g.morphAttributes = {};
    g.setAttribute("color", g.attributes.position.clone());
    const m = new THREE.SkinnedMesh(g, bahanJauh);
    m.castShadow = m.receiveShadow = true;
    kumpulan.add(m);
  }
  return kumpulan;
}

/** Warna kain mengikut topeng dalam alfa tekstur (1 = asal, 0.25 = kain seragam). */
function bahanSeragam(asal: THREE.MeshStandardMaterial, warna: WarnaSeragam, pudar: boolean, cahayaDalam: THREE.Color) {
  const b = asal.clone();
  // Sedikit kelabu supaya kain kelihatan seperti dicelup, bukan plastik.
  const kain = { value: new THREE.Color(SERAGAM[warna]).lerp(new THREE.Color(0x39414a), 0.22) };
  const terang = (asal.userData.kain as number).toFixed(4);
  b.onBeforeCompile = (p) => {
    p.uniforms.warnaKain = kain;
    p.uniforms.cahayaDalam = { value: cahayaDalam };
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 warnaKain;\nuniform vec3 cahayaDalam;")
      .replace("#include <emissivemap_fragment>", CAHAYA_DALAM)
      .replace(
        "#include <map_fragment>",
        `${pudar ? PUDAR : ""}vec4 kain = texture2D(map, vMapUv, ${PINCANG});
      float topeng = clamp((1.0 - kain.a) / 0.749, 0.0, 1.0);
      float cahayaKain = dot(kain.rgb, vec3(0.2126, 0.7152, 0.0722)) / ${terang};
      // Tenunan kain: hilang sendiri apabila benang lebih kecil daripada piksel.
      vec2 benang = vMapUv * vec2(620.0, 620.0);
      vec2 lebar = fwidth(benang);
      float nampak = topeng * (1.0 - smoothstep(0.25, 0.7, max(lebar.x, lebar.y)));
      vec2 tenun = sin(benang * 6.2831853);
      cahayaKain *= 1.0 + 0.09 * nampak * tenun.x * tenun.y;
      diffuseColor.rgb *= mix(kain.rgb, warnaKain * cahayaKain, topeng);`,
      );
  };
  b.customProgramCacheKey = () => `seragam-${terang}-${pudar}`;
  return b;
}

/** Kulit, rambut, janggut dan seragam yang dipilih pemain. */
function bahanRupa(asal: THREE.MeshStandardMaterial, r: ResipiRupa, pudar: boolean, cahayaDalam: THREE.Color) {
  const b = asal.clone();
  const { uniform, warna } = SHADER_RUPA[r.jenis];
  b.onBeforeCompile = (p) => {
    Object.assign(p.uniforms, r.uniform, { cahayaDalam: { value: cahayaDalam } });
    if (r.jenis === "badan")
      p.vertexShader = p.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 letakKain; varying vec3 vLetakKain;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLetakKain = letakKain;");
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 cahayaDalam;\n${uniform}`)
      .replace("#include <emissivemap_fragment>", CAHAYA_DALAM)
      .replace("#include <map_fragment>", `${pudar ? PUDAR : ""}${warna.replaceAll("PINCANG", PINCANG)}`);
  };
  // Hanya supaya `hantarTekstur` menemui peta yang dipakai melalui uniform.
  Object.assign(b, { petaTopeng: r.topeng ?? null, petaJanggut: r.janggut ?? null });
  b.customProgramCacheKey = () => `rupa-${r.jenis}-${pudar}`;
  return b;
}

const kotak = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.25);

/** Satu orang: model, campuran klip mengikut kelajuan sebenar, kunci kaki, pandangan, muka dan tangan. */

/** Topi naik dari hadapan dada, melepasi dahi, kemudian turun ke kepala (ruang tulang kepala). */
function laluanTopi(k: number, hasil: THREE.Vector3): THREE.Vector3 {
  const lengkung = 2 * k * (1 - k);
  return hasil.set(0, 0.45 * lengkung - 0.4 * k * k, 0.3 * lengkung + 0.34 * k * k);
}

export class Watak {
  readonly akar: THREE.Object3D;
  readonly tulang: TulangWatak = {};
  readonly kaki: KunciKaki;
  /** Lengkung jari 0–1 bagi tangan kiri dan kanan; null mengikut klip. */
  readonly genggam: [number | null, number | null] = [null, null];
  /** Tangan kanan dibebaskan daripada bungkusan (mengetuk atau melambai). */
  kananBebas = false;
  /** Masa (s) tangan kekal di tempatnya sebelum lengan turun; kurier menunggu penerima memegang kotak. */
  tahan = 0;
  /** Lengan yang baru melepaskan bungkusan belum boleh turun: penerima belum memegangnya. */
  beku = false;
  /** Ditetapkan oleh pose penunggang motor dan basikal. */
  topi: JenisTopi | false = false;
  /** Kod gaya topi; "asal" bagi watak yang bukan pemain. */
  gayaTopi: string = KOD_ASAL;
  /** Topi di tangan semasa memakai atau menanggalkannya: 0 di kepala, 1 di hadapan dada dan belum kelihatan. */
  angkatTopi = 0;
  private topiLonggar = false;
  private readonly topiAsas = new THREE.Vector3();
  /** 0–1: badan membongkok ke peti kenderaan. Ditetapkan setiap bingkai oleh pose parsel. */
  tunduk = 0;
  private bongkok = 0;
  pandang: THREE.Vector3 | null = null;
  laju = 0;

  private readonly pengadun: THREE.AnimationMixer;
  private readonly aksi: Record<NamaKlip, { bawah: THREE.AnimationAction; atas: THREE.AnimationAction }>;
  private readonly set: SetKlip;
  private readonly rangka: THREE.Object3D[];
  private readonly bersih: Float32Array;
  private readonly pinggulBersih = new THREE.Vector3();
  private readonly muka: { influences: number[]; dict: Record<string, number> }[] = [];
  private readonly kulit: THREE.SkinnedMesh[] = [];
  private readonly bahanSendiri: THREE.Material[] = [];
  private readonly lutsinar: boolean;
  /** Cahaya lampu premis pada orang di dalamnya; hanya bagi watak `lutsinar` atau `dalaman`. */
  readonly cahayaDalam = new THREE.Color(0, 0, 0);
  /** Lengan setiap sisi: pose akhir bingkai lepas, dan pose permulaan apabila pegangan bertukar. */
  private readonly lengan: {
    tulang: THREE.Object3D[];
    akhir: THREE.Quaternion[];
    dari: THREE.Quaternion[];
    pegang: boolean;
    t: number;
  }[];

  private lama: THREE.Vector3 | null = null;
  private arahLama = 0;
  private masa = Math.random() * 60;
  private fasa = 0.55;
  private lajuLama = 0;
  private lajuMula = 0;
  private dt = 0;
  private pecut = 0;
  private belok = 0;
  private berat = new Map<NamaKlip, number>();
  private masaAksi = new Map<NamaKlip, number>();
  private duduk = 0;
  private bawa = 0;
  private beratJatuh = { jatuh: 0, bangun: 0 };
  private baring = 0;
  private angkat = -1;
  /** Badan mengendap apabila berhenti dari larian: kedudukan dan laju pegas. */
  private endap = 0;
  private lajuEndap = 0;
  /** Jumlah pinggul direndahkan oleh pose pada bingkai ini, dalam meter. */
  private turunBadan = 0;
  private readonly rentak = Math.random() * 60;
  /** Membongkok untuk mengangkat kenderaan: 0 berdiri, 1 paling rendah. */
  rendah = 0;
  /** 0–1: mencangkung dengan belakang hampir tegak. */
  cangkung = 0;
  private toleh = 8 + Math.random() * 14;
  private lihat = { yaw: 0, pitch: 0, mata: 0 };
  private lirik = { t: 0, x: 0, y: 0 };
  private kelip = Math.random() * 4;
  private cakap = 0;
  private senyum = 0;
  private telefon?: THREE.Object3D;
  private cawan?: THREE.Object3D;
  private topiMesh?: THREE.Object3D;
  private topiKini: JenisTopi | false = false;
  private gayaKini = "";
  private satuJaring?: THREE.SkinnedMesh;
  private geometriAsal = new Map<THREE.SkinnedMesh, THREE.BufferGeometry>();

  constructor(sumber: THREE.Object3D, gerak: Gerak, pilihan: Pilihan = {}) {
    this.akar = klonKulit(sumber);
    this.lutsinar = !!pilihan.lutsinar;
    this.akar.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.tulang[o.name] = o;
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      this.kulit.push(m);
      m.boundingSphere = kotak;
      const bahan = m.material as THREE.MeshStandardMaterial;
      const rupa = resipi.get(bahan);
      samakanMimik(m, rupa?.jenis ?? bahan.name);
      tajamkan(bahan);
      if (rupa) m.material = bahanRupa(bahan, rupa, this.lutsinar, this.cahayaDalam);
      else if (bahan.userData.kain && pilihan.warna)
        m.material = bahanSeragam(bahan, pilihan.warna, this.lutsinar, this.cahayaDalam);
      else if (pilihan.lutsinar || pilihan.dalaman) {
        // Klon tidak membawa `onBeforeCompile`.
        const klon = bahan.clone();
        klon.userData.tajam = false;
        tajamkan(klon, true, this.cahayaDalam);
        m.material = klon;
      }
      if (m.material !== bahan) this.bahanSendiri.push(m.material as THREE.Material);
      if (m.morphTargetInfluences && m.morphTargetDictionary)
        this.muka.push({ influences: m.morphTargetInfluences, dict: m.morphTargetDictionary });
      if (pilihan.tanpaBayang) {
        m.userData.noShadow = true;
        m.castShadow = m.receiveShadow = false;
      }
    });
    this.rangka = Object.values(this.tulang);
    this.bersih = new Float32Array(this.rangka.length * 4);
    this.kaki = new KunciKaki(this.tulang);
    this.lengan = [1, -1].map((s) => {
      const tulang = ["clavicle", "shoulder", "elbow", "wrist"].map((n) => this.tulang[`${n}${s}`]);
      return {
        tulang,
        akhir: tulang.map((b) => b.quaternion.clone()),
        dari: tulang.map((b) => b.quaternion.clone()),
        pegang: false,
        t: 1,
      };
    });
    this.set = belahKlip(gerak.animations, gerak.scene.userData.klip);
    this.pengadun = new THREE.AnimationMixer(this.akar);
    this.aksi = Object.fromEntries(
      Object.entries(this.set).map(([n, k]) => {
        const mula = (c: THREE.AnimationClip) => this.pengadun.clipAction(c).setEffectiveWeight(0);
        return [n, { bawah: mula(k.bawah), atas: mula(k.atas) }];
      }),
    ) as typeof this.aksi;
    this.aksi.diam.bawah.setEffectiveWeight(1);
    this.aksi.diam.atas.setEffectiveWeight(1);
    this.hidupkan();
    this.pengadun.update(0);
    this.simpan();
  }

  /** Boleh dipanggil semula selepas `buang`: StrictMode memasang kesan yang sama dua kali. */
  hidupkan() {
    for (const { bawah, atas } of Object.values(this.aksi)) {
      bawah.play();
      atas.play();
    }
  }

  private simpan() {
    for (const [i, b] of this.rangka.entries()) b.quaternion.toArray(this.bersih, i * 4);
    this.pinggulBersih.copy(this.tulang.pelvis.position);
  }

  private pulih() {
    for (const [i, b] of this.rangka.entries()) b.quaternion.fromArray(this.bersih, i * 4);
    this.tulang.pelvis.position.copy(this.pinggulBersih);
  }

  /** Mulakan gerakan mengangkat: badan merendah dan bangun semula. */
  angkatBarang() {
    this.angkat = 0;
  }

  /** Lompatan kedudukan (muncul semula, turun kenderaan): jangan kira sebagai langkah. */
  letak(laju = 0) {
    this.lama = null;
    this.lajuMula = laju;
    this.kaki.lepas();
  }

  private ukur(dt: number) {
    this.akar.updateWorldMatrix(true, false);
    const e = this.akar.matrixWorld.elements;
    const arah = Math.atan2(e[8], e[10]);
    const kini = v1.set(e[12], e[13], e[14]);
    if (!this.lama || this.lama.distanceToSquared(kini) > 1.4) {
      this.lama ??= new THREE.Vector3();
      this.lama.copy(kini);
      this.arahLama = arah;
      this.kaki.lepas();
      this.lajuLama = this.laju = this.lajuMula;
      this.lajuMula = 0;
      return 0;
    }
    const gerak = v2.subVectors(kini, this.lama);
    this.lama.copy(kini);
    const maju = gerak.x * Math.sin(arah) + gerak.z * Math.cos(arah);
    const jarak = Math.hypot(gerak.x, gerak.z) * (maju < -0.3 * Math.hypot(gerak.x, gerak.z) ? -1 : 1);
    const laju = Math.min(6.5, Math.abs(jarak) / dt);
    this.laju = damp(this.laju, laju, 16, dt);
    const pusing = Math.atan2(Math.sin(arah - this.arahLama), Math.cos(arah - this.arahLama)) / dt;
    this.arahLama = arah;
    this.belok = damp(this.belok, had(pusing, -6, 6), 9, dt);
    this.pecut = damp(this.pecut, had((this.laju - this.lajuLama) / dt, -14, 14), 7, dt);
    this.lajuLama = this.laju;
    return jarak;
  }

  private campur(dt: number, a: Arahan, jarak: number) {
    const v = this.laju;
    const gerak = lembut(v, 0.12, 0.7);
    const lari = lembut(v, 1.9, 3.2);
    const santai = (1 - lembut(v, 0.8, 1.05)) * (1 - lari);
    const w: Record<Gelung, number> = { jalan: (1 - lari) * (1 - santai), santai, lari };
    let langkah = 0;
    const tempoh: [[number, number], [number, number]] = [
      [0, 0],
      [0, 0],
    ];
    for (const n of GELUNG) {
      const { info, tempoh: t } = this.set[n];
      langkah += w[n] * info.laju * t;
      for (const i of [0, 1])
        for (const j of [0, 1]) {
          // Kaki kanan setengah kitaran di belakang; tempohnya dibaca relatif kepada fasa bersama.
          const pusat = i === 0 ? 0 : 0.5;
          const mula = pecahan(info.pijak[i][0] - info.fasa - pusat + 0.25) - 0.25 + pusat;
          tempoh[i][j] += w[n] * (j === 0 ? mula : mula + info.pijak[i][1] - info.pijak[i][0]);
        }
    }
    // Langkah pertama bermula dengan satu kaki di bawah badan dan kaki sebelah arah pusingan terangkat.
    if (gerak < 0.02) this.fasa = this.belok > 0.4 ? 0.76 : 0.26;
    else this.fasa = pecahan(this.fasa + jarak / (langkah * Math.max(gerak, 0.3)));

    const berdiri = 1 - gerak;
    let jumlah = 0;
    if (a.aksi && !this.berat.has(a.aksi)) {
      this.berat.set(a.aksi, 0);
      this.masaAksi.set(a.aksi, 0);
    }
    for (const [n, lamaW] of this.berat) {
      const baru = damp(lamaW, n === a.aksi ? 1 : 0, 7, dt);
      const t = (this.masaAksi.get(n) ?? 0) + dt;
      this.masaAksi.set(n, t);
      if (baru < 0.004 && n !== a.aksi) {
        this.berat.delete(n);
        this.aksi[n].bawah.setEffectiveWeight(0);
        this.aksi[n].atas.setEffectiveWeight(0);
        continue;
      }
      this.berat.set(n, baru);
      jumlah += baru;
    }
    // Badan yang jatuh tidak berjalan: beratnya menggantikan semua klip lain.
    let baring = 0;
    for (const n of ["jatuh", "bangun"] as const) {
      const asal = this.beratJatuh[n];
      if (!asal && a.jatuh?.klip !== n) continue;
      // Kedua-dua klip bertemu pada pose terbaring yang sama, jadi pertukarannya pantas; bangun ke berdiri lebih lembut.
      const w = damp(asal, a.jatuh?.klip === n ? 1 : 0, a.jatuh ? 16 : 6, dt);
      this.beratJatuh[n] = w < 0.004 ? 0 : w;
      baring += this.beratJatuh[n];
    }
    const muat = baring > 1 ? 1 / baring : 1;
    baring = Math.min(1, baring);
    this.baring = baring;
    this.duduk = damp(this.duduk, a.mod === "duduk" ? 1 : 0, 9, dt);
    if (this.duduk < 0.004) this.duduk = 0;
    if (this.duduk > 0.996) this.duduk = 1;
    const skala = (jumlah > 1 ? 1 / jumlah : 1) * (1 - baring);
    const letak = (n: NamaKlip, bawah: number, atas: number, t: number) => {
      const k = this.aksi[n];
      k.bawah.setEffectiveWeight(bawah);
      k.atas.setEffectiveWeight(atas);
      k.bawah.time = k.atas.time = t;
    };
    let atasAksi = baring;
    let bawahAksi = baring;
    for (const n of ["jatuh", "bangun"] as const) {
      const w = this.beratJatuh[n] * muat;
      const t = a.jatuh?.klip === n ? a.jatuh.t : this.aksi[n].atas.time;
      if (w || this.aksi[n].atas.getEffectiveWeight()) letak(n, w, w, Math.min(t, this.set[n].tempoh - 1e-3));
    }
    for (const [n, berat] of this.berat) {
      const { tempoh: t } = this.set[n];
      const sekali = n === "lambai" || n === "ketuk";
      const m = this.masaAksi.get(n) ?? 0;
      const atas = berat * skala;
      // Klip mengetuk melangkah ke pintu; kurier sudah berdiri di tempatnya.
      const bawah = n === "ketuk" ? 0 : atas * berdiri * (1 - this.duduk);
      letak(n, bawah, atas, sekali ? Math.min(m, t) : m % t);
      atasAksi += atas;
      bawahAksi += bawah;
    }
    const atas = 1 - atasAksi;
    const bawah = 1 - bawahAksi;
    const tegak = 1 - this.duduk;
    if (!this.berat.has("duduk"))
      letak("duduk", bawah * this.duduk, atas * this.duduk, this.masa % this.set.duduk.tempoh);

    // Berdiri lama: sekali-sekala menoleh ke sekeliling.
    this.toleh -= dt;
    const panjangToleh = this.set.toleh.tempoh;
    if (this.toleh < -panjangToleh || gerak > 0.3 || a.pandang) this.toleh = 9 + Math.random() * 16;
    const kerling = this.toleh < 0 ? Math.min(1, -this.toleh / 0.5, (panjangToleh + this.toleh) / 0.5) : 0;
    const diam = berdiri * tegak;
    if (!this.berat.has("toleh")) letak("toleh", 0, atas * diam * kerling, had(-this.toleh, 0, panjangToleh));
    if (!this.berat.has("diam"))
      letak("diam", bawah * diam, atas * diam * (1 - kerling), this.masa % this.set.diam.tempoh);
    for (const n of GELUNG) {
      const k = this.set[n];
      const b = gerak * tegak * w[n];
      letak(n, bawah * b, atas * b, pecahan(this.fasa + k.info.fasa) * k.tempoh);
    }
    this.pengadun.update(0);
    return gerak < (this.pecut < -1 ? 0.6 : 0.12) ? null : tempoh;
  }

  private badan(dt: number, a: Arahan) {
    const t = this.tulang;
    this.bawa = damp(this.bawa, a.bawa ? 1 : 0, 8, dt);
    const kaki = 1 - this.duduk;
    const pinggulAsal = t.pelvis.position.y;
    const condong = (had(this.pecut * 0.022, -0.11, 0.13) + this.laju * 0.006) * kaki;
    const sisi = had(-this.belok * this.laju * 0.02, -0.17, 0.17) * kaki;
    t.pelvis.rotateOnAxis(X, condong * 0.5).rotateOnAxis(Z, sisi * 0.55);
    this.bongkok = damp(this.bongkok, this.tunduk, 10, dt);
    this.tunduk = 0;
    t.spine0.rotateX(condong * 0.5 - this.bawa * 0.035 + this.bongkok * 0.24);
    t.spine.rotateX(this.bongkok * 0.2);
    t.neck.rotateX(this.bongkok * 0.1);
    t.spine.rotateZ(sisi * 0.45);
    t.spine2.rotateY(had(this.belok * 0.035, -0.14, 0.14) * kaki);
    // Brek dari larian: lutut menyerap berat, kemudian badan tegak semula.
    const tolak = this.pecut < -3 ? had(-this.pecut / 9, 0, 1) * kaki * (1 - this.baring) : 0;
    this.lajuEndap += (tolak * 95 - this.endap * 70 - this.lajuEndap * 11) * dt;
    this.endap = had(this.endap + this.lajuEndap * dt, -0.25, 1);
    if (Math.abs(this.endap) > 0.004) {
      const s = this.endap;
      t.pelvis.position.y -= 0.13 * Math.max(0, s);
      t.pelvis.position.z -= 0.05 * s;
      t.spine0.rotateX(0.16 * s);
      t.neck.rotateX(-0.08 * s);
    }
    // Berdiri: berat berpindah perlahan dari kaki ke kaki dan dada bernafas. Tapak kaki kekal dikunci.
    const rehat = a.pentas ? 0 : (1 - lembut(this.laju, 0.05, 0.5)) * kaki * (1 - this.baring);
    if (rehat > 0.01) {
      const m = this.masa + this.rentak;
      const alih = Math.tanh(2.2 * Math.sin(m * 0.62)) * rehat;
      const nafas = Math.sin(m * 1.7) * rehat;
      t.pelvis.position.x += 0.034 * alih;
      t.pelvis.position.y -= 0.007 * Math.abs(alih);
      t.pelvis.rotateOnAxis(Z, 0.05 * alih);
      t.spine0.rotateZ(-0.045 * alih);
      t.spine.rotateX(-0.012 * nafas);
      t.spine2.rotateX(-0.016 * nafas);
      t.neck.rotateX(0.02 * nafas);
    }
    if (this.rendah > 0.005) {
      const s = this.rendah;
      t.pelvis.position.y -= 0.24 * s;
      t.pelvis.position.z -= 0.16 * s;
      t.spine0.rotateX(0.4 * s);
      t.spine.rotateX(0.32 * s);
      t.neck.rotateX(-0.25 * s);
    }
    if (this.cangkung > 0.005) {
      const s = this.cangkung;
      t.pelvis.position.y -= 0.5 * s;
      t.pelvis.position.z -= 0.2 * s;
      t.spine0.rotateX(0.34 * s);
      t.spine.rotateX(0.2 * s);
      t.neck.rotateX(-0.06 * s);
    }
    if (this.angkat >= 0) {
      this.angkat += dt / 0.62;
      const s = Math.sin(Math.PI * Math.min(1, this.angkat)) ** 2;
      t.pelvis.position.y -= 0.2 * s;
      t.pelvis.position.z -= 0.09 * s;
      t.spine0.rotateX(0.2 * s);
      t.spine.rotateX(0.22 * s);
      t.neck.rotateX(-0.12 * s);
      if (this.angkat >= 1) this.angkat = -1;
    }
    this.turunBadan = pinggulAsal - t.pelvis.position.y;
  }

  /** Condong badan semasa duduk di kerusi dihadkan antara 3° ke belakang dan 11° ke hadapan. */
  private tegakkan() {
    const { pelvis, spine0, neck } = this.tulang;
    this.akar.getWorldQuaternion(q1);
    v1.setFromMatrixPosition(neck.matrixWorld);
    v1.sub(v2.setFromMatrixPosition(pelvis.matrixWorld)).applyQuaternion(q2.copy(q1).invert());
    const condong = Math.atan2(v1.z, v1.y);
    const putar = (had(condong, -0.05, 0.19) - condong) * this.duduk;
    if (Math.abs(putar) < 1e-3) return;
    // Putaran mengelilingi paksi kanan badan, ditulis dalam ruang induk tulang.
    (spine0.parent as THREE.Object3D).getWorldQuaternion(q2).invert();
    v1.copy(X).applyQuaternion(q1).applyQuaternion(q2);
    spine0.quaternion.premultiply(q2.setFromAxisAngle(v1, putar));
    spine0.updateWorldMatrix(false, true);
  }

  private pandangan(dt: number, sasar: THREE.Vector3 | null) {
    const { head, neck } = this.tulang;
    let yaw = had(this.belok * 0.09, -0.4, 0.4) * (1 - this.duduk);
    let pitch = 0;
    if (sasar) {
      v1.setFromMatrixPosition(head.matrixWorld);
      const dx = sasar.x - v1.x;
      const dz = sasar.z - v1.z;
      const beza = Math.atan2(dx, dz) - this.arahLama;
      yaw = Math.atan2(Math.sin(beza), Math.cos(beza));
      if (Math.abs(yaw) > 1.9) yaw = 0;
      pitch = had(-Math.atan2(sasar.y - v1.y - 0.08, Math.hypot(dx, dz)), -0.4, 0.45);
    }
    const l = this.lihat;
    // Mata sampai dahulu, kepala menyusul.
    l.mata = damp(l.mata, had(yaw - l.yaw, -0.42, 0.42), 22, dt);
    l.yaw = damp(l.yaw, had(yaw, -1.05, 1.05), 4.5, dt);
    l.pitch = damp(l.pitch, pitch, 4.5, dt);
    this.lirik.t -= dt;
    if (this.lirik.t < 0)
      this.lirik = {
        t: 0.5 + Math.random() * 2.4,
        x: (Math.random() - 0.5) * (sasar ? 0.09 : 0.36),
        y: (Math.random() - 0.5) * 0.1,
      };
    // Condong yang ditambah pada badan ditolak semula supaya pandangan kekal rata.
    neck.rotateY(l.yaw * 0.4).rotateX(l.pitch * 0.35);
    head.rotateY(l.yaw * 0.6).rotateX(l.pitch * 0.65);
    for (const s of [1, -1]) {
      const mata = this.tulang[`eye${s}`];
      if (mata) mata.rotation.set(this.lirik.y, l.mata + this.lirik.x, 0);
    }
  }

  private wajah(dt: number, a: Arahan) {
    this.kelip -= dt;
    if (this.kelip < 0) this.kelip = 2 + Math.random() * 3.8;
    this.cakap = damp(this.cakap, a.bercakap ? 1 : 0, 9, dt);
    this.senyum = damp(this.senyum, a.senyum ?? 0, 4, dt);
    const t = this.masa;
    // Suku kata tidak sekata: dua gelombang menentukan bila mulut terbuka, satu lagi memilih bentuknya.
    const buka = this.cakap * Math.max(0, Math.sin(t * 13.7) * 0.6 + Math.sin(t * 7.9 + 1.3) * 0.5);
    const bentuk = Math.sin(t * 5.3) * 0.5 + 0.5;
    const nilai: Record<string, number> = {
      kelip: this.kelip < 0.17 ? Math.sin((this.kelip / 0.17) * Math.PI) : 0,
      senyum: Math.max(0, this.senyum) * (1 - buka * 0.4),
      muram: Math.max(0, -this.senyum),
      kening: Math.max(0, this.senyum) * 0.25 + this.cakap * Math.max(0, Math.sin(t * 1.7)) * 0.35,
      a: buka * bentuk * 0.75,
      o: buka * (1 - bentuk) * 0.6,
      i: buka * 0.25,
      m: this.cakap * Math.max(0, -Math.sin(t * 13.7)) * 0.4,
    };
    for (const { influences, dict } of this.muka)
      for (const [n, i] of Object.entries(dict)) influences[i] = nilai[n] ?? 0;
  }

  /** Pose asas satu bingkai. Panggil selepas kedudukan induk dikemas kini. */
  kemas(delta: number, a: Arahan) {
    const dt = had(delta, 1e-3, 0.1);
    this.masa += dt;
    this.dt = dt;
    this.pulih();
    // Bingkai tersekat: anjakannya dibahagi masa sebenar, bukan masa yang dihadkan, supaya langkah tidak melonjak.
    const jarak = this.ukur(had(delta, 1e-3, 0.5));
    const tempoh = this.campur(dt, a, jarak);
    this.simpan();
    this.badan(dt, a);
    this.akar.updateMatrixWorld(true);
    if (this.duduk < 0.5 && this.baring < 0.3 && !a.pentas) {
      this.kaki.kemas(dt, this.fasa, tempoh, a.tanah, this.turunBadan);
    } else this.kaki.lepas();
    if (a.tegak && this.duduk > 0) this.tegakkan();
    this.pandangan(dt, this.baring > 0.3 ? null : (a.pandang ?? this.pandang));
    this.wajah(dt, a);
    this.barang(a.aksi ?? null);
  }

  /** Tangan ini bertukar tugas tanpa dilepaskan: lancarkan peralihannya. */
  tukarTangan(sisi: 1 | -1) {
    const l = this.lengan[sisi === 1 ? 0 : 1];
    l.t = 0;
    for (const [j, q] of l.akhir.entries()) l.dari[j].copy(q);
  }

  /** Selepas permainan memegangkan tangan pada hendal atau bungkusan. */
  siapkanTangan(kiri: boolean, kanan = kiri) {
    for (const [i, s] of [1, -1].entries()) {
      const pegang = i === 0 ? kiri : kanan;
      const l = this.lengan[i];
      if (pegang !== l.pegang) {
        l.pegang = pegang;
        l.t = pegang ? 0 : -this.tahan / 0.32;
        for (const [j, q] of l.akhir.entries()) l.dari[j].copy(q);
      }
      if (l.t < 1) {
        if (pegang || !this.beku || l.t > 0) l.t = Math.min(1, l.t + this.dt / 0.32);
        const k = lembut(Math.max(0, l.t), 0, 1);
        for (const [j, b] of l.tulang.entries()) b.quaternion.copy(q1.copy(l.dari[j]).slerp(b.quaternion, k));
      }
      for (const [j, b] of l.tulang.entries()) l.akhir[j].copy(b.quaternion);
      if (pegang) agihPuntiran(this.tulang[`elbow${s}`], this.tulang[`wrist${s}`]);
      const g = this.genggam[i];
      if (g === null) continue;
      for (const j of [1, 2, 3, 4])
        for (const [r, sudut] of [
          ["a", 0.85],
          ["b", 1.25],
          ["c", 0.75],
        ] as const)
          this.tulang[`jari${j}${r}${s}`].quaternion.setFromAxisAngle(Z, -s * sudut * g * (1 + (j - 2) * 0.05));
      // Ibu jari melilit dari bawah pemegang; sudutnya diselesaikan daripada panjang tulang dan jejari pemegang 16.5 mm.
      const k = g / 0.85;
      this.tulang[`jari0a${s}`].quaternion.setFromEuler(e1.set(0.52 * k, -s * 0.4 * k, s * 0.08 * k));
      this.tulang[`jari0c${s}`].quaternion.setFromEuler(e1.set(0, s * 0.045 * k, s * 0.29 * k));
    }
    const longgar = this.angkatTopi > 0.15;
    if (this.topi !== this.topiKini || (this.topi && (this.gayaTopi !== this.gayaKini || longgar !== this.topiLonggar)))
      this.pakaiTopi(this.topi, longgar);
    if (this.topiMesh) {
      this.topiMesh.visible = this.angkatTopi < 0.999;
      this.topiMesh.position.copy(laluanTopi(this.angkatTopi, v1)).add(this.topiAsas);
    }
  }

  private barang(aksi: NamaKlip | null) {
    const telefon = aksi === "telefon" || aksi === "mesej";
    if (telefon && !this.telefon) {
      this.telefon = buatTelefon();
      this.tulang["wrist-1"].add(this.telefon);
    }
    if (this.telefon) this.telefon.visible = (this.berat.get("telefon") ?? 0) + (this.berat.get("mesej") ?? 0) > 0.6;
    if (aksi === "minum" && !this.cawan) {
      this.cawan = buatCawan();
      this.tulang["wrist-1"].add(this.cawan);
    }
    if (this.cawan) this.cawan.visible = (this.berat.get("minum") ?? 0) > 0.3;
  }

  /** Pergelangan tangan pada sisi topi (dunia), mengikut `angkatTopi`. */
  sisiTopi(sisi: number, hasil: THREE.Vector3): THREE.Vector3 {
    laluanTopi(this.angkatTopi, hasil).add(v2.set(sisi * 0.155, 0.045, -0.03));
    this.tulang.head.updateWorldMatrix(true, false);
    return this.tulang.head.localToWorld(hasil);
  }

  private pakaiTopi(pakai: JenisTopi | false, longgar = false) {
    this.topiKini = pakai;
    this.topiLonggar = longgar;
    this.gayaKini = this.gayaTopi;
    this.topiMesh?.removeFromParent();
    this.topiMesh = pakai ? buatTopi(pakai, this.gayaTopi) : undefined;
    if (this.topiMesh) {
      this.tulang.head.add(this.topiMesh);
      this.topiAsas.copy(this.topiMesh.position);
    }
    for (const m of this.kulit) {
      const asal = this.geometriAsal.get(m) ?? m.geometry;
      this.geometriAsal.set(m, asal);
      // Rambut hanya dipotong apabila topi sudah menutupinya.
      m.geometry = pakai && !longgar ? geometriBertopi(m, asal, pakai) : asal;
    }
  }

  kelegapan(nilai: number) {
    if (!this.lutsinar) return;
    for (const m of this.kulit) (m.material as THREE.Material).opacity = nilai;
  }

  bayang(ada: boolean) {
    for (const m of this.kulit) m.castShadow = ada;
    if (this.satuJaring) this.satuJaring.castShadow = ada;
  }

  /** Jaring tunggal bagi jarak jauh: satu lukisan menggantikan badan, kepala dan rambut. Hanya untuk watak tanpa topi. */
  pasangJauh(g: THREE.BufferGeometry) {
    const badan = this.kulit.find((m) => (m.material as THREE.Material).name === "badan");
    if (!badan?.parent || this.satuJaring) return;
    const m = new THREE.SkinnedMesh(g, bahanJauh);
    m.name = "orang-jauh";
    m.position.copy(badan.position);
    m.quaternion.copy(badan.quaternion);
    m.scale.copy(badan.scale);
    m.bind(badan.skeleton, badan.bindMatrix);
    m.boundingSphere = kotak;
    m.receiveShadow = true;
    m.visible = false;
    badan.parent.add(m);
    this.satuJaring = m;
  }

  /** Jaring jauh tidak boleh pudar, jadi panggil dengan `false` selagi orang itu belum pejal. */
  jauhkan(jauh: boolean, kedai?: keyof typeof bahanPelanggan) {
    if (!this.satuJaring) return;
    this.satuJaring.material = kedai ? bahanPelanggan[kedai] : bahanJauh;
    if (this.satuJaring.visible === jauh) return;
    this.satuJaring.visible = jauh;
    for (const m of this.kulit) m.visible = !jauh;
  }

  buang() {
    this.pengadun.stopAllAction();
    for (const b of this.bahanSendiri) b.dispose();
    for (const m of this.kulit) m.skeleton.dispose();
  }
}
