/** Kereta trafik dan parkir: satu InstancedMesh bagi setiap model, cat dan lampu mengikut instans. */
import { assetUrl } from "@/lib/asset-url";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TELEFON } from "../rupa";
import {
  DATA,
  MODEL,
  type NamaModel,
  type SeragamKenderaan,
  bahagian,
  bahanAsal,
  bahanKenderaan,
  failBadan,
  failJalan,
  khas,
  teksturPlat,
} from "./kenderaan";
import { ringkas, ringkasRapat } from "./ringkas";

/** Model rupa baharu bagi setiap model kereta permainan. */
export const PENGGANTI: Record<string, NamaModel> = {
  "car-kit/sedan": "sedan",
  "car-kit/taxi": "teksi",
  "car-kit/van": "van-kecil",
  "car-kit/suv": "suv",
  "car-kit/hatchback-sports": "hatchback",
  "car-kit/delivery": "van",
  "car-kit/delivery-flat": "lori",
};

export const useModelJalan = (nama: NamaModel) => useGLTF(assetUrl(failJalan(nama))).scene;
// Tanpa ini setiap model menunggu yang sebelumnya selesai dimuat turun. Kenderaan yang belum dimiliki turut disertakan,
// supaya membeli, bertukar kenderaan atau bertemu pemain lain tidak memerlukan muat turun lagi.
for (const nama of new Set([...Object.values(PENGGANTI), ...Object.values(MODEL), "gen-2-matic", "motor-150", "topi"]))
  useGLTF.preload(assetUrl(failBadan(nama)));
// Kurier wajib ada sebelum tirai dibuka, tetapi modulnya hanya sampai selepas dunia dibina. Yang lain hanya muncul
// di alamat, gudang atau taraf tertentu.
for (const n of ["kurier-l", "kurier-p", "gerak-l", "gerak-p", "dok", "kerja-l", "kerja-p", "doktor-l", "doktor-p"])
  useGLTF.preload(assetUrl(`/aset/orang/${n}.glb`));

const WARNA = ["#e4e5e2", "#a9adb0", "#54595d", "#141618", "#5b1218", "#1c3158", "#8f1418", "#9c9584"].map(
  (w) => new THREE.Color(w),
);
const PUTIH = new THREE.Color("#dfe0dc");

/** Warna cat tetap bagi satu kereta; van kerja kebanyakannya putih dan teksi kekal dengan catnya. */
export function warnaKereta(nama: NamaModel, benih: number): THREE.Color {
  const [r, g, b] = DATA[nama].cat;
  if (nama === "teksi") return new THREE.Color(r, g, b);
  // Van kecil mempunyai panel putih di sekeliling lampu, jadi hanya warna cerah sesuai.
  if (nama === "van-kecil") return benih % 3 ? PUTIH : WARNA[1];
  if (nama === "van" && benih % 4 !== 3) return PUTIH;
  return WARNA[benih % WARNA.length];
}

/** Petak cantuman bagi kereta jauh: lekuk pintu dan jejari roda tidak kelihatan pada jarak itu. */
const SEL_JAUH = 0.13;
/** Tekstur kereta dibahagi 16 x 16 semasa mencantum, supaya cat, cermin dan lampu tidak bercampur. */
const PETAK_UV = 16;
/** Telefon melangkau model penuh: yang dekat memakai badan 5,000 segi tiga, yang sederhana pula roda yang dicantum. */
const SEL_RODA = 0.05;

/** Bentuk jauh dipakai oleh trafik dan kereta parkir; mencantumnya sekali cukup. */
const jauhDikongsi = new WeakMap<THREE.Object3D, THREE.BufferGeometry>();

/**
 * Badan dan empat roda sebagai satu geometri, untuk kereta yang tidak bergerak. Tahap 2 ialah untuk jarak jauh dan
 * hasilnya dikongsi, jadi salin sebelum mengubahnya.
 */
export function gabungKereta(nama: NamaModel, adegan: THREE.Object3D, lod: 0 | 1 | 2): THREE.BufferGeometry {
  if (lod === 2) {
    const ada = jauhDikongsi.get(adegan);
    if (ada) return ada;
    const g = ringkasRapat(gabungAsal(nama, adegan, "~1"), SEL_JAUH, PETAK_UV);
    jauhDikongsi.set(adegan, g);
    return g;
  }
  if (!TELEFON) return gabungAsal(nama, adegan, lod ? "~1" : "");
  return gabungAsal(nama, adegan, "~1", lod === 1);
}

function gabungAsal(
  nama: NamaModel,
  adegan: THREE.Object3D,
  ekor: "" | "~1",
  rodaRingan = false,
): THREE.BufferGeometry {
  const g = bahagian(adegan, nama);
  const [depan, belakang] = DATA[nama].roda;
  const semua = [
    g[`badan${ekor}`].clone(),
    ...(["depan-kiri", "depan-kanan", "belakang-kiri", "belakang-kanan"] as const).map((n) => {
      const r = n.startsWith("depan") ? depan : belakang;
      const asal = g[`roda-${n}${ekor}`];
      return (rodaRingan ? ringkas(asal, SEL_RODA, PETAK_UV) : asal)
        .clone()
        .translate(n.endsWith("kiri") ? r.x : -r.x, r.y, r.z);
    }),
  ];
  const satu = mergeGeometries(semua);
  if (!satu) throw new Error(`Geometri ${nama} tidak dapat digabungkan`);
  for (const x of semua) x.dispose();
  satu.computeBoundingBox();
  return satu;
}

/** InstancedMesh kosong dengan cat dan lampu bagi setiap instans. */
export function instansKereta(
  geometri: THREE.BufferGeometry,
  nama: NamaModel,
  adegan: THREE.Object3D,
  s: SeragamKenderaan,
  muat: number,
) {
  const g = geometri.clone();
  const cat = new THREE.InstancedBufferAttribute(new Float32Array(muat * 3), 3);
  const isyarat = new THREE.InstancedBufferAttribute(new Float32Array(muat * 2), 2);
  g.setAttribute("warnaCat", cat);
  g.setAttribute("isyarat", isyarat);
  const bahan = bahanKenderaan(bahanAsal(adegan), "pejal", s, {
    catAsal: DATA[nama].cat,
    instans: true,
    ...khas(nama),
  });
  const mesh = new THREE.InstancedMesh(g, bahan, muat);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = `kereta-${nama}`;
  return { mesh, cat, isyarat };
}

const LAJUR = 4;
const NOMBOR = ["WXK 4182", "BQD 731", "VHL 9046", "JTR 2275", "PNA 618", "WD 3907", "BRM 5520", "VCE 84"];

/** Plat nombor semua kereta dalam satu panggilan lukis: atlas lapan nombor rekaan. */
export function instansPlat(kereta: number) {
  const kanvas = document.createElement("canvas");
  [kanvas.width, kanvas.height] = [1024, 512];
  const c = kanvas.getContext("2d");
  const baris = NOMBOR.length / 2;
  NOMBOR.forEach((n, i) => {
    const plat = teksturPlat(n, false).image as HTMLCanvasElement;
    c?.drawImage(plat, (i % 2) * 512, Math.floor(i / 2) * (512 / baris), 512, 512 / baris);
  });
  const t = new THREE.CanvasTexture(kanvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = LAJUR;
  const g = new THREE.PlaneGeometry(0.5, 0.11);
  const petak = new THREE.InstancedBufferAttribute(new Float32Array(kereta * 2 * 2), 2);
  g.setAttribute("petak", petak);
  const bahan = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 });
  bahan.onBeforeCompile = (p) => {
    p.vertexShader = `attribute vec2 petak;\n${p.vertexShader}`.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>\nvMapUv = (uv + petak) / vec2(2.0, ${baris.toFixed(1)});`,
    );
  };
  bahan.customProgramCacheKey = () => "plat-instans";
  const mesh = new THREE.InstancedMesh(g, bahan, kereta * 2);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.userData.noShadow = true;
  const m = new THREE.Matrix4();
  const balik = new THREE.Matrix4().makeRotationY(Math.PI);
  return {
    mesh,
    /** Tambah plat hadapan dan belakang bagi satu kereta. */
    tambah(nama: NamaModel, matriks: THREE.Matrix4, benih: number) {
      DATA[nama].plat.forEach((p, i) => {
        if (!p) return;
        m.makeTranslation(p.x ?? 0, p.y, p.z);
        if (i) m.multiply(balik);
        const n = benih % NOMBOR.length;
        petak.setXY(mesh.count, n % 2, baris - 1 - Math.floor(n / 2));
        mesh.setMatrixAt(mesh.count++, m.premultiply(matriks));
      });
    },
    kemas() {
      mesh.instanceMatrix.needsUpdate = petak.needsUpdate = true;
    },
    buang() {
      g.dispose();
      t.dispose();
      bahan.dispose();
    },
  };
}
