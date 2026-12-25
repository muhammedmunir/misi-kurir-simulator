import type { PremiseKind } from "@/world/premises";
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Pintu bangunan dilukis tertutup sebagai sebahagian daripada dinding. Apabila penerima lalu, daun pintu dan
 * ruang gelap dilukis di hadapannya, jadi penerima masuk melalui bukaan dan bukan menembusi dinding.
 * Semua ukuran (m) relatif kepada titik penerima berdiri; bangunan di −z.
 */
export interface Daun {
  jenis: "ayun" | "kembar" | "luncur" | "gulung";
  x: number;
  y: number;
  /** Satah sejurus di hadapan pintu yang tertutup. */
  z: number;
  lebar: number;
  tinggi: number;
  warna: string;
}
export interface LaluanPintu {
  /** Titik di hadapan bukaan: penerima ke sini dahulu supaya tiang dan dinding dielak. */
  mulut: readonly [x: number, z: number];
  dalam: readonly [x: number, z: number];
  /** Lantai yang lebih tinggi bermula di `tepi`. */
  tepi: number;
  naik: number;
  daun?: Daun;
}

const KACA: Omit<Daun, "warna"> = { jenis: "kembar", x: 0, y: 0.17, z: -1.86, lebar: 1.5, tinggi: 2.05 };
const KEDAI: LaluanPintu = {
  mulut: [0, -1],
  dalam: [0, -2.8],
  tepi: -0.55,
  naik: 0.165,
  daun: { ...KACA, warna: "#3d5a69" },
};
const gulung = (x: number, lebar: number): Daun => ({
  jenis: "gulung",
  x,
  y: 0.19,
  z: -0.47,
  lebar,
  tinggi: 2.55,
  warna: "#76868a",
});

/** Rupa ringan. Ukuran daripada `facade.ts` dan `PremiseBuildings.tsx`. */
export const PINTU_RINGAN: Readonly<Record<PremiseKind, LaluanPintu>> = {
  kedai: KEDAI,
  kafe: KEDAI,
  klinik: KEDAI,
  flat: KEDAI,
  rumah: {
    mulut: [0, -1],
    dalam: [0, -2.9],
    tepi: -0.55,
    naik: 0.18,
    daun: { jenis: "ayun", x: 0, y: 0.18, z: -1.92, lebar: 1.16, tinggi: 2.04, warna: "#9d6241" },
  },
  bengkel: { mulut: [-1.6, 0.1], dalam: [-1.9, -1.4], tepi: 0.1, naik: 0.186, daun: gulung(-2.2, 3.1) },
  industri: { mulut: [0, 0], dalam: [0, -1.4], tepi: 0.1, naik: 0.186, daun: gulung(0, 3.45) },
};

let bahan: MeshStandardMaterial | undefined;
function papan(
  w: number,
  h: number,
  warna: string,
  x = 0,
  bentuk: BufferGeometry = new BoxGeometry(w, h, 0.045),
): BufferGeometry {
  // Asal di bawah, supaya bidai naik dari lantai.
  const g = bentuk.translate(x, h / 2, 0);
  const c = new Color(warna);
  const n = g.attributes.position.count;
  g.setAttribute("color", new Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
}

export interface PintuBergerak {
  akar: Group;
  /** 0 tertutup (tidak dilukis), 1 terbuka penuh. */
  buka(f: number): void;
  buang(): void;
}

export function buatPintu(d: Daun): PintuBergerak {
  bahan ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const akar = new Group();
  akar.name = "pintu-masuk";
  akar.position.set(d.x, d.y, d.z);
  akar.visible = false;
  // Satu muka: dari dalam bangunan yang dilut untuk kamera, ruang gelap ini tidak boleh menutup skrin.
  const gelap = new Mesh(papan(d.lebar, d.tinggi, "#07080a", 0, new PlaneGeometry(d.lebar, d.tinggi)), bahan);
  gelap.position.z = -0.02;
  akar.add(gelap);
  const daun: { engsel: Group; sisi: number }[] = [];
  const sisi = d.jenis === "gulung" ? [] : d.jenis === "ayun" ? [-1] : [-1, 1];
  const w = d.lebar / Math.max(1, sisi.length);
  for (const s of sisi) {
    const engsel = new Group();
    engsel.position.set((s * d.lebar) / 2, 0, 0.03);
    const bahagian = [
      papan(w - 0.02, d.tinggi, d.warna, (-s * w) / 2),
      papan(0.05, 0.2, "#d8d2bd", -s * (w - 0.1)).translate(0, 0.9, 0.035),
    ];
    engsel.add(new Mesh(mergeGeometries(bahagian), bahan));
    for (const g of bahagian) g.dispose();
    akar.add(engsel);
    daun.push({ engsel, sisi: s });
  }
  return {
    akar,
    buka(f) {
      akar.visible = f > 0.01;
      const k = f * f * (3 - 2 * f);
      if (d.jenis === "gulung") gelap.scale.y = Math.max(0.01, k);
      for (const { engsel, sisi: s } of daun) {
        if (d.jenis === "luncur") engsel.position.x = s * (d.lebar / 2 + k * (w - 0.08));
        else engsel.rotation.y = s * k * 1.75;
      }
    },
    buang: () =>
      akar.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      }),
  };
}

type Titik = { x: number; z: number };

/** Titik seterusnya bagi penerima di `p`: terus ke tujuan, atau ke mulut pintu dahulu. */
export function sasaranPintu(p: Titik, spot: Titik, l: LaluanPintu, masuk: boolean, tujuan: Titik): Titik {
  const mulut = { x: spot.x + l.mulut[0], z: spot.z + l.mulut[1] };
  // Di bengkel tempat menunggu berada di belakang mulut pintu. Semasa keluar ia masih dikira luar; jika tidak,
  // penerima berulang-alik antara kedua-dua titik tanpa henti.
  const garis = masuk ? mulut.z : Math.min(mulut.z, spot.z, tujuan.z);
  const diDalam = p.z < garis - 0.05;
  if (!masuk) return diDalam ? mulut : tujuan;
  if (!diDalam && Math.hypot(p.x - mulut.x, p.z - mulut.z) > 0.15) return mulut;
  return { x: spot.x + l.dalam[0], z: spot.z + l.dalam[1] };
}

export const arasPintu = (z: number, spotZ: number, l: LaluanPintu) =>
  l.naik * Math.min(1, Math.max(0, (spotZ + l.tepi - z) / 0.12));

/** Pintu dibuka sebelum penerima sampai, dan ditutup sebaik dia melepasinya. */
export const pintuDekat = (p: Titik, spot: Titik, d: Daun, masuk: boolean) => {
  const kePintu = p.z - spot.z - d.z;
  return kePintu > (masuk ? -0.5 : -1.25) && kePintu < 1.25 && Math.abs(p.x - spot.x - d.x) < d.lebar / 2 + 0.6;
};
