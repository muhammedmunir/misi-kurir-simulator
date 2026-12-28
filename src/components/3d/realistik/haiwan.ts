import { alam } from "@/audio/kampung";
import * as THREE from "three";
import { COLLIDERS } from "../player/colliders";
import { playerMutable } from "../player/state";
import { TELEFON } from "../rupa";
import { resolveCircle } from "../world-collision";
import { seragam, suntik } from "./bahan";
import { ayam, kucing, kucingDuduk, merpati } from "./bentuk-haiwan";
import { SIFAT, type Haiwan as Seekor, buatHaiwan, langkahHaiwan } from "./haiwan-logik";
import { SEPARUH_BLOK, jarakBlok, lapangan, tinggiPermukaan } from "./peta-tanah";
import { ringkas } from "./ringkas";
import { tempatOrang } from "./tempat-orang";

const HAD = 24;
const HIDUP = 48;
/** Lebih jauh daripada ini haiwan setinggi beberapa piksel, jadi jasad ringkas sudah mencukupi. */
const RINGKAS = TELEFON ? 5 : 11;
/** Bingkai antara dua jasad yang dibina. */
const JEDA = 6;
const WARNA = {
  kucing: ["#c98142", "#8b8276", "#4a4540", "#cdb795"],
  ayam: ["#ffffff", "#d8c0a8", "#8f7f78"],
  merpati: ["#ffffff", "#d9dde2", "#a9a19a"],
};

const ATAS = "attribute vec4 sendi; attribute vec3 pangkal; attribute vec4 gerak;";
/** `gerak`: fasa, ayunan kaki (rad), tunduk 0–1, terbang 0–1. */
const BUCU = `{
  float jenisS = sendi.x; vec3 titikSendi;
  if (jenisS != 1.0 && gerak.z > 0.001) {
    float ab = gerak.z * 0.62; titikSendi = transformed - vec3(0.0, 0.16, 0.0);
    transformed.yz = vec2(titikSendi.y * cos(ab) - titikSendi.z * sin(ab) + 0.16, titikSendi.y * sin(ab) + titikSendi.z * cos(ab));
  }
  titikSendi = transformed - pangkal;
  if (jenisS == 1.0) {
    float fs = gerak.x + sendi.y * 3.14159;
    float ak = (sin(fs) * gerak.y + gerak.w * 1.25) * sendi.z;
    transformed.yz = pangkal.yz + vec2(titikSendi.y * cos(ak) - titikSendi.z * sin(ak), titikSendi.y * sin(ak) + titikSendi.z * cos(ak));
    transformed.y += max(0.0, -cos(fs)) * gerak.y * 0.045 * sendi.z;
  } else if (jenisS == 2.0) {
    float ae = sin(masaH * 1.15 + instanceMatrix[3][0]) * 0.32 * sendi.z * length(titikSendi) * 6.0;
    transformed.x += ae * 0.1;
  } else if (jenisS == 3.0) {
    float ah = gerak.z * 1.15 * sendi.z;
    titikSendi.z += sin(gerak.x * 2.0) * gerak.y * 0.018;
    transformed.yz = transformed.yz - titikSendi.yz + vec2(titikSendi.y * cos(ah) - titikSendi.z * sin(ah), titikSendi.y * sin(ah) + titikSendi.z * cos(ah));
  } else if (jenisS == 4.0) {
    float aw = (sin(gerak.x) * 0.85 + 0.22) * (sendi.y > 0.5 ? 1.0 : -1.0);
    titikSendi.x *= gerak.w; titikSendi.z *= 0.3 + 0.7 * gerak.w;
    transformed = pangkal + vec3(titikSendi.x * cos(aw) - titikSendi.y * sin(aw), titikSendi.x * sin(aw) + titikSendi.y * cos(aw), titikSendi.z);
  }
}`;

/** Satu segi tiga tanpa luas dengan atribut yang sama, supaya shader boleh disusun sebelum jasad dibina. */
function jasadKosong() {
  const g = new THREE.BufferGeometry().setIndex([0, 1, 2]);
  for (const [nama, saiz] of [
    ["position", 3],
    ["normal", 3],
    ["color", 3],
    ["sendi", 4],
    ["pangkal", 3],
  ] as const)
    g.setAttribute(nama, new THREE.BufferAttribute(new Float32Array(saiz * 3), saiz));
  return g;
}

function rupa(jenis: keyof typeof WARNA) {
  const g = jasadKosong();
  g.setAttribute("gerak", new THREE.InstancedBufferAttribute(new Float32Array(HAD * 4), 4));
  const kepala = `uniform float masaH; ${ATAS}`;
  const bahan = suntik(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }),
    {
      bucuAtas: kepala,
      bucu: BUCU,
      seragam: { masaH: seragam.masa },
      salji: false,
    },
  );
  const m = new THREE.InstancedMesh(g, bahan, HAD);
  const bayang = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  bayang.onBeforeCompile = (p) => {
    p.uniforms.masaH = seragam.masa;
    p.vertexShader = `${kepala}\n${p.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n${BUCU}`)}`;
  };
  m.customDepthMaterial = bayang;
  m.name = `haiwan-${jenis}`;
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.setColorAt(0, new THREE.Color());
  m.count = 0;
  return m;
}

const cincang = (n: number) => {
  const h = Math.sin(n * 91.7 + 17.3) * 43758.5453;
  return h - Math.floor(h);
};
/** Jejari kawasan yang muat dalam blok tanpa menyentuh jalan. */
function ruang(x: number, z: number) {
  const pusat = (v: number) => Math.max(-140, Math.min(140, Math.floor(v / 40) * 40 + 20));
  return -jarakBlok(x - pusat(x), z - pusat(z), SEPARUH_BLOK);
}

export function semaiHaiwan(): Seekor[] {
  const hasil: Seekor[] = [];
  const letak = (jenis: Seekor["jenis"], x: number, z: number, r: number, bil: number) => {
    const muat = Math.min(r, ruang(x, z) - 0.6);
    if (muat < 1.2) return;
    for (let i = 0; i < bil; i++) hasil.push(buatHaiwan(jenis, { x, z, r: muat }, Math.random));
  };
  // Kucing di hadapan kedai makan dan gerai; ayam di kebun dan halaman; merpati di taman dan padang.
  tempatOrang.forEach((t, i) => {
    if (t.jenis !== "penjaga" || cincang(i) > 0.7) return;
    letak("kucing", t.x + Math.sin(t.arah) * 5, t.z + Math.cos(t.arah) * 5, 2.6, 1);
  });
  lapangan().forEach((l, i) => {
    if (l.jenis === "kebun") letak("ayam", l.x, l.z, 4.5, 4);
    else if (l.jenis === "taman") letak("merpati", l.x, l.z, 4, 7);
    else if (i % 2) letak("merpati", l.x, l.z, 4, 5);
  });
  return hasil;
}

const m = new THREE.Matrix4();
const kedudukan = new THREE.Vector3();
const q = new THREE.Quaternion();
const skala = new THREE.Vector3();
const euler = new THREE.Euler();
const warna = new THREE.Color();

export class Haiwan {
  readonly kumpulan = new THREE.Group();
  senarai: Seekor[] | null = null;
  private readonly mesh = {
    kucing: rupa("kucing"),
    duduk: rupa("kucing"),
    ayam: rupa("ayam"),
    merpati: rupa("merpati"),
    kucingJauh: rupa("kucing"),
    dudukJauh: rupa("kucing"),
    ayamJauh: rupa("ayam"),
    merpatiJauh: rupa("merpati"),
  };
  /** Jasad mengambil 0.2 saat untuk dibina, jadi ia menunggu di belakang menu dan tidak melambatkan skrin muat. */
  private readonly tunda = [
    ["kucing", kucing],
    ["duduk", kucingDuduk],
    ["ayam", ayam],
    ["merpati", merpati],
  ] as const satisfies readonly (readonly ["kucing" | "duduk" | "ayam" | "merpati", () => THREE.BufferGeometry])[];
  private bingkai = 0;

  constructor() {
    this.kumpulan.name = "haiwan";
    this.kumpulan.add(...Object.values(this.mesh));
  }

  private binaSatu() {
    const [nama, bina] = this.tunda[this.bingkai / JEDA - 1];
    const g = bina();
    const jauh = ringkas(g, nama === "merpati" ? 0.028 : 0.04);
    for (const [mesh, geometri] of [
      [this.mesh[nama], g],
      [this.mesh[`${nama}Jauh`], jauh],
    ] as const) {
      geometri.setAttribute("gerak", mesh.geometry.attributes.gerak);
      mesh.geometry.dispose();
      mesh.geometry = geometri;
    }
  }

  /** `siap`: tirai sudah dibuka. */
  kemas(dt: number, siap: boolean) {
    if (siap && this.bingkai < this.tunda.length * JEDA && ++this.bingkai % JEDA === 0) this.binaSatu();
    // Tempat orang diisi apabila bangunan siap dibina.
    if (!this.senarai && tempatOrang.length) {
      this.senarai = semaiHaiwan();
      alam.ayam = this.senarai.filter((h) => h.jenis === "ayam");
    }
    if (!this.senarai) return;
    const p = playerMutable;
    const pemain = { x: p.pos.x, z: p.pos.z, laju: p.onFoot ? p.footSpeed : Math.abs(p.motor.speed) };
    const hujan = seragam.hujan.value > 0.4;
    const semua = Object.values(this.mesh);
    for (const x of semua) x.count = 0;
    for (const [i, h] of this.senarai.entries()) {
      const jauh = Math.hypot(h.x - pemain.x, h.z - pemain.z);
      if (jauh > HIDUP) continue;
      const r = h.jenis === "kucing" ? 0.16 : 0.1;
      langkahHaiwan(h, dt, {
        pemain,
        tolak: (x, z) => resolveCircle({ x, z }, r, COLLIDERS),
        rng: Math.random,
      });
      // Haiwan berteduh ketika hujan lebat; ia muncul semula di luar jarak dekat.
      if (hujan && jauh > 9 && h.tingkah === "rehat") continue;
      const duduk = h.jenis === "kucing" && h.tingkah === "rehat" && h.laju < 0.06;
      const nama = duduk ? "duduk" : h.jenis;
      const mesh = jauh > RINGKAS ? this.mesh[`${nama}Jauh`] : this.mesh[nama];
      const n = mesh.count;
      if (n >= HAD) continue;
      mesh.count = n + 1;
      const besar = 0.9 + cincang(i) * 0.22;
      kedudukan.set(h.x, tinggiPermukaan(h.x, h.z) + h.y, h.z);
      mesh.setMatrixAt(n, m.compose(kedudukan, q.setFromEuler(euler.set(0, h.arah, 0)), skala.setScalar(besar)));
      const senaraiWarna = WARNA[h.jenis];
      mesh.setColorAt(n, warna.set(senaraiWarna[Math.floor(cincang(i + 40) * senaraiWarna.length)]));
      const sifat = SIFAT[h.jenis];
      const terbang = Math.min(1, h.y * 3);
      const ayun = h.y > 0 ? 0 : Math.min(1, h.laju / sifat.jalan) * (h.tingkah === "lari" ? 0.85 : 0.5);
      (mesh.geometry.attributes.gerak as THREE.InstancedBufferAttribute).setXYZW(n, h.fasa, ayun, h.patuk, terbang);
    }
    for (const x of semua) {
      x.visible = x.count > 0;
      x.instanceMatrix.needsUpdate = true;
      if (x.instanceColor) x.instanceColor.needsUpdate = true;
      x.geometry.attributes.gerak.needsUpdate = true;
    }
  }

  buang() {
    for (const x of Object.values(this.mesh)) {
      x.geometry.dispose();
      (x.material as THREE.Material).dispose();
      x.customDepthMaterial?.dispose();
      x.dispose();
    }
  }
}
