/** Bahagian Dataran acara dikumpul menjadi satu jejaring; atribut bucu memberitahu shader apa yang perlu bergerak atau menyala. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rawakTetap } from "../rawak-tetap";

/** Satu tingkat bagi setiap alamat. */
export const TINGKAT = 9;
/** Tingkat bagi bahagian yang menunggu pemain menutup acara. */
export const PENUTUP = TINGKAT;
/** Tingkat bagi cahaya yang sentiasa hidup. */
export const SENTIASA = -1;

export const JENIS = {
  biasa: 0,
  /** Mentol, fanus atau api. */
  lampu: 1,
  /** Permukaan yang diterangi lampu tingkat itu. */
  dahan: 2,
  /** Lambang di puncak. */
  bintang: 3,
  percik: 4,
  lantai: 5,
  /** Kembang dari titik `gerak`. */
  payung: 6,
  /** Naik sejauh `gerak.y` di tiang (`gerak.x`, `gerak.z`), kemudian berkibar. */
  bendera: 7,
} as const;

/** Percikan disimpan sekecil ini di puncak, jadi ia tidak kelihatan dan tidak berbayang sehingga acara ditutup. */
export const KECIL = 0.002;

export type Tambah = (
  g: THREE.BufferGeometry,
  warna: string,
  jenis?: number,
  tingkat?: number,
  hujung?: string,
  gerak?: THREE.Vector3,
) => void;

export interface RupaDataran {
  /** Tinggi lambang di puncak, tempat percikan bermula (m). */
  puncak: number;
  bina: (tambah: Tambah, r: () => number) => void;
}

export function binaDataran({ puncak, bina }: RupaDataran): THREE.BufferGeometry {
  const r = rawakTetap(2026);
  const bahagian: THREE.BufferGeometry[] = [];
  const tambah: Tambah = (asal, warna, jenis, tingkat, hujung, gerak) => {
    const g = asal.index ? asal.toNonIndexed() : asal;
    const n = g.attributes.position.count;
    const uv = g.attributes.uv;
    const [a, b, c] = [new THREE.Color(warna), new THREE.Color(hujung ?? warna), new THREE.Color()];
    const cat = new Float32Array(n * 3);
    const tanda = new Float32Array(n * 2);
    const arah = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      c.copy(a)
        .lerp(b, hujung && uv ? uv.getY(i) : 0)
        .toArray(cat, i * 3);
      tanda.set([jenis ?? JENIS.biasa, tingkat ?? 0], i * 2);
      gerak?.toArray(arah, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(cat, 3));
    g.setAttribute("tanda", new THREE.BufferAttribute(tanda, 2));
    g.setAttribute("gerak", new THREE.BufferAttribute(arah, 3));
    g.deleteAttribute("uv");
    bahagian.push(g);
  };

  // Dataran berturap dan tapak batu tempat barang disusun.
  tambah(new THREE.CylinderGeometry(4.2, 4.25, 0.05, 40).translate(0, 0.025, 0), "#8f877b", JENIS.lantai);
  tambah(new THREE.CylinderGeometry(3.1, 3.1, 0.02, 36).translate(0, 0.06, 0), "#a39a8c", JENIS.lantai);
  tambah(new THREE.CylinderGeometry(2.0, 2.08, 0.34, 28).translate(0, 0.2, 0), "#7d766c");
  tambah(new THREE.CylinderGeometry(2.1, 2.1, 0.08, 28).translate(0, 0.4, 0), "#a8a094");
  bina(tambah, r);

  for (let k = 0; k < 150; k++) {
    const a = r() * Math.PI * 2;
    const naik = 0.15 + r() * 0.95;
    const laju = 2.2 + r() * 2.6;
    tambah(
      new THREE.OctahedronGeometry(KECIL).translate(0, puncak, 0),
      ["#ffd27a", "#fff3d0", "#ff9a6a"][k % 3],
      JENIS.percik,
      k % 3,
      undefined,
      new THREE.Vector3(Math.cos(a) * laju, naik * laju, Math.sin(a) * laju),
    );
  }
  const g = mergeGeometries(bahagian);
  for (const b of bahagian) b.dispose();
  return g;
}

/** Aras permukaan tapak batu. */
export const LANTAI = 0.44;

/** Batang bulat di antara dua titik. */
export function batang(dari: THREE.Vector3, ke: THREE.Vector3, r1: number, r2 = r1, sisi = 7): THREE.BufferGeometry {
  const arah = ke.clone().sub(dari);
  const g = new THREE.CylinderGeometry(r2, r1, arah.length(), sisi);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arah.normalize()));
  return g.translate((dari.x + ke.x) / 2, (dari.y + ke.y) / 2, (dari.z + ke.z) / 2);
}

/** Bintang berbucu `n` pada satah XY. */
export const bentukBintang = (n: number, luar: number, dalam: number, x = 0, y = 0): THREE.Shape =>
  new THREE.Shape(
    Array.from({ length: n * 2 }, (_, i) => {
      const [s, j] = [(i * Math.PI) / n + Math.PI / 2, i % 2 ? dalam : luar];
      return new THREE.Vector2(x + Math.cos(s) * j, y + Math.sin(s) * j);
    }),
  );

/** Bulan sabit yang terbuka ke kanan pada satah XY, berjejari `r`. */
export function bentukSabit(r: number, x = 0, y = 0): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(x, y, r, 0.65, Math.PI * 2 - 0.65, false);
  s.absarc(x + r * 0.417, y, r * 0.733, Math.PI * 2 - 0.97, 0.97, true);
  return s;
}

/** Sabit dan bintang timbul untuk puncak; berpusat di (0, y). */
export const lambangSabit = (r: number, y: number): THREE.BufferGeometry =>
  new THREE.ExtrudeGeometry([bentukSabit(r), bentukBintang(5, r * 0.42, r * 0.18, r * 0.62)], {
    depth: 0.1,
    bevelEnabled: false,
    curveSegments: 16,
  }).translate(0, y, -0.05);
