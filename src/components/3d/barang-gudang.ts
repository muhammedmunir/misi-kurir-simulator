/** Barang yang dibawa pekerja gudang: timbunan kotak, kotak pukal, dan troli palet. Geometri dikongsi. */
import type { Angkut } from "@/warehouse/pekerja";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BULK_BOX_SIZE, TIMBUNAN } from "./parcel-pose";

const kotak = (w: number, h: number, d: number, x = 0, y = 0, z = 0) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z);

export function gabung(senarai: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const satu = mergeGeometries(senarai);
  for (const g of senarai) g.dispose();
  return satu;
}

const BAHAN = {
  kadbod: new THREE.MeshStandardMaterial({ color: "#b98b55", roughness: 0.86 }),
  pita: new THREE.MeshStandardMaterial({ color: "#e4d3a6", roughness: 0.6 }),
  kayu: new THREE.MeshStandardMaterial({ color: "#a47a4a", roughness: 0.88 }),
  besi: new THREE.MeshStandardMaterial({ color: "#c2541c", roughness: 0.5, metalness: 0.2 }),
  gelap: new THREE.MeshStandardMaterial({ color: "#23282a", roughness: 0.7 }),
};
type Bahan = keyof typeof BAHAN;

function buat(isi: Partial<Record<Bahan, THREE.BufferGeometry[]>>): THREE.Group {
  const g = new THREE.Group();
  for (const [nama, senarai] of Object.entries(isi) as [Bahan, THREE.BufferGeometry[]][]) {
    const m = new THREE.Mesh(gabung(senarai), BAHAN[nama]);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

const parsel = (w: number, h: number, d: number, x: number, y: number, z: number) => ({
  kadbod: kotak(w, h, d, x, y, z),
  pita: kotak(0.05, h + 0.004, d + 0.004, x, y, z),
});

/** Kotak pertama berpusat pada asalan, seperti pegangan bungkusan kurier. */
export function buatTimbunan(bil: number): THREE.Group {
  const kotakBadan = TIMBUNAN.slice(0, Math.min(3, bil)).map((t) => {
    const p = parsel(0.42 * t.skala[0], 0.26 * t.skala[1], 0.34 * t.skala[2], 0, 0, 0);
    for (const g of [p.kadbod, p.pita]) g.rotateY(t.putar).translate(0, t.y, 0);
    return p;
  });
  return buat({ kadbod: kotakBadan.map((p) => p.kadbod), pita: kotakBadan.map((p) => p.pita) });
}

export function buatPukal(): THREE.Group {
  const p = parsel(...BULK_BOX_SIZE, 0, 0, 0);
  return buat({ kadbod: [p.kadbod], pita: [p.pita] });
}

/** Troli angkat palet: hendal di belakang, tiang, kemudian garpu yang naik (`angkat`). Asalan di lantai. */
const TINGGI_ANGKAT = 1.4;
export const HENDAL = { x: 0.17, y: 1.04, z: 0.42 };
export function buatTroli(berisi: boolean): THREE.Group {
  const roda = (x: number, z: number) =>
    new THREE.CylinderGeometry(0.08, 0.08, 0.07, 14).rotateZ(Math.PI / 2).translate(x, 0.08, z);
  const tetap = buat({
    besi: [
      ...[-0.27, 0.27].map((x) => kotak(0.07, 1.86, 0.07, x, 0.98, 0.84)),
      kotak(0.62, 0.07, 0.07, 0, 1.9, 0.84),
      kotak(0.62, 0.44, 0.24, 0, 0.32, 0.7),
      ...[-0.36, 0.36].map((x) => kotak(0.07, 0.07, 0.9, x, 0.09, 1.2)),
    ],
    gelap: [
      kotak(0.05, 0.62, 0.05, 0, 0, 0).rotateX(-0.3).translate(0, 0.77, 0.52),
      kotak(HENDAL.x * 2 + 0.12, 0.04, 0.04, 0, HENDAL.y, HENDAL.z),
      ...[-0.36, 0.36].flatMap((x) => [roda(x, 0.7), roda(x, 1.62)]),
    ],
  });
  const garpu = [-0.2, 0.2].map((x) => kotak(0.13, 0.05, 1.1, x, 0.14, 1.42));
  garpu.push(kotak(0.52, 0.34, 0.05, 0, 0.3, 0.9));
  const isi = [0, 1].flatMap((t) =>
    [-1, 1].flatMap((a) =>
      [-1, 1].map((b) => parsel(0.44, 0.33, 0.48, a * 0.224, 0.412 + t * 0.334, 1.45 + b * 0.244)),
    ),
  );
  const kayu = [-0.42, 0, 0.42].map((x) => kotak(0.1, 0.09, 1.02, x, 0.18, 1.45));
  for (const dz of [-0.45, -0.22, 0, 0.22, 0.45]) kayu.push(kotak(0.94, 0.022, 0.12, 0, 0.235, 1.45 + dz));
  const angkat = buat({ besi: garpu });
  const palet = buat({ kayu, kadbod: isi.map((p) => p.kadbod), pita: isi.map((p) => p.pita) });
  palet.name = "palet";
  palet.visible = berisi;
  angkat.add(palet);
  angkat.name = "angkat";
  tetap.add(angkat);
  return tetap;
}

export function buangBarang(g: THREE.Object3D) {
  g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
}

/** Semua barang seorang pekerja, dibina sekali; hanya satu kelihatan pada satu masa. */
export function setBarang() {
  const kumpulan = new THREE.Group();
  const isi: Record<Angkut, THREE.Group> = { kotak: buatTimbunan(3), pukal: buatPukal(), palet: buatTroli(true) };
  for (const g of Object.values(isi)) {
    g.visible = false;
    kumpulan.add(g);
  }
  const naik = isi.palet.getObjectByName("angkat") as THREE.Object3D;
  const palet = isi.palet.getObjectByName("palet") as THREE.Object3D;
  return {
    kumpulan,
    isi,
    /** `angkat`: 0 di lantai, 1 setinggi lantai lori. Troli kosong kekal bersama pekerja semasa balik. */
    tunjuk(jenis: Angkut | null, troli = false, angkat = 0) {
      for (const [nama, g] of Object.entries(isi)) g.visible = nama === jenis;
      isi.palet.visible = troli;
      palet.visible = jenis === "palet";
      naik.position.y = angkat * TINGGI_ANGKAT;
    },
    buang: () => buangBarang(kumpulan),
  };
}
