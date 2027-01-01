/** Penutup belakang yang terbuka semasa memuat: dipotong daripada badan kereta sendiri, jadi lampu dan catnya turut serta. */
import * as THREE from "three";
import { butSahaja, tanpaBut } from "./kenderaan";

interface Bukaan {
  /** Engsel pada ruang kereta; van berengsel pada kedua-dua sisi (x). */
  engsel: [x: number, y: number, z: number];
  /** Sudut terbuka (rad). */
  sudut: number;
  /** Ruang barang: separuh lebar, lantai, atas, belakang dan depan. */
  ruang: [lebar: number, lantai: number, atas: number, belakang: number, depan: number];
  lapik: string;
  lantai: string;
}

const BUKAAN: Record<string, Bukaan> = {
  van: {
    engsel: [0.765, 0, -2.32],
    sudut: 1.75,
    ruang: [0.8, 0.655, 1.8, -2.335, 0.3],
    lapik: "#8f9294",
    lantai: "#7a6248",
  },
  hatchback: {
    engsel: [0, 1.33, -1.72],
    sudut: 1.3,
    ruang: [0.53, 0.615, 0.98, -1.965, -1.12],
    lapik: "#3a3b3c",
    lantai: "#2b2c2d",
  },
  sedan: {
    engsel: [0, 0.985, -1.6],
    sudut: 1.15,
    ruang: [0.5, 0.56, 0.95, -2.14, -1.2],
    lapik: "#333333",
    lantai: "#262728",
  },
};

/** Lantai, dua dinding dan dinding depan ruang barang, menghadap ke dalam. */
function ruangBarang({ ruang: [w, y0, y1, z0, z1], lapik, lantai }: Bukaan) {
  const g = new THREE.Group();
  const dinding = new THREE.MeshStandardMaterial({ color: lapik, roughness: 0.9 });
  const alas = new THREE.MeshStandardMaterial({ color: lantai, roughness: 0.95 });
  const [tinggi, dalam, yt, zt] = [y1 - y0, z1 - z0, (y0 + y1) / 2, (z0 + z1) / 2];
  const satah = (a: number, b: number, bahan: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(a, b), bahan);
    g.add(m);
    return m;
  };
  const bawah = satah(w * 2, dalam, alas);
  bawah.rotation.x = -Math.PI / 2;
  bawah.position.set(0, y0, zt);
  const depan = satah(w * 2, tinggi, dinding);
  depan.rotation.y = Math.PI;
  depan.position.set(0, yt, z1);
  for (const s of [-1, 1]) {
    const sisi = satah(dalam, tinggi, dinding);
    sisi.rotation.y = -s * (Math.PI / 2);
    sisi.position.set(s * w, yt, zt);
  }
  return g;
}

/** Jaring yang dilukis oleh kereta pemain dan plat nombor belakangnya. */
export interface LapisanKereta {
  asal: THREE.BufferGeometry;
  badan: THREE.Mesh;
  kaca: THREE.Mesh;
  plat?: THREE.Object3D;
}

/** Buka penutup belakang; pulangkan fungsi yang menutupnya semula. Kereta tanpa penutup lukisan tidak berubah. */
export function bukaBelakang(nama: string, akar: THREE.Object3D, k: LapisanKereta): (() => void) | null {
  const b = BUKAAN[nama];
  if (!b) return null;
  const tutup = [k.badan.geometry, k.kaca.geometry];
  const buang: THREE.BufferGeometry[] = [tanpaBut(k.asal, false), tanpaBut(k.asal, true)];
  [k.badan.geometry, k.kaca.geometry] = buang;
  const kumpulan = new THREE.Group();
  kumpulan.name = "pintu-belakang";
  kumpulan.add(ruangBarang(b));
  const [x, y, z] = b.engsel;
  for (const s of x ? [-1, 1] : [0]) {
    const engsel = new THREE.Group();
    engsel.position.set(s * x, y, z);
    if (s) engsel.rotation.y = -s * b.sudut;
    else engsel.rotation.x = b.sudut;
    const daun = new THREE.Group();
    daun.position.set(-s * x, -y, -z);
    for (const kaca of [false, true]) {
      const g = butSahaja(k.asal, kaca, s);
      buang.push(g);
      const m = new THREE.Mesh(g, (kaca ? k.kaca : k.badan).material);
      m.castShadow = m.receiveShadow = !kaca;
      daun.add(m);
    }
    // Plat van berada pada daun kiri.
    if (k.plat && s >= 0) daun.add(k.plat.clone());
    engsel.add(daun);
    kumpulan.add(engsel);
  }
  const platAda = k.plat?.visible;
  if (k.plat) k.plat.visible = false;
  akar.add(kumpulan);
  return () => {
    akar.remove(kumpulan);
    [k.badan.geometry, k.kaca.geometry] = tutup;
    if (k.plat) k.plat.visible = platAda ?? true;
    for (const g of buang) g.dispose();
    for (const m of kumpulan.children[0].children as THREE.Mesh[]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  };
}
