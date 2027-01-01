/** Pelana kenderaan pemain yang boleh diangkat, dengan ruang tangki atau bateri di bawahnya. */
import * as THREE from "three";
import { type Kemasan, cantumKemasan } from "./satu-bahan";

export interface PelanaAngkat {
  /** Berpusing pada engsel di hujung hadapan pelana. */
  engsel: THREE.Group;
  /** Hanya dilukis semasa pelana terbuka. */
  ruang: THREE.Group;
}
const SUDUT = 1.12;
const hitam = (g: THREE.BufferGeometry, warna = "#151819", kasar = 0.8, logam = 0): Kemasan => ({
  g,
  warna,
  kasar,
  logam,
});
const kotak = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** `mulut` ialah pusat mulut tangki atau bateri dalam ruang kenderaan. */
export function buatPelana(
  asal: THREE.BufferGeometry,
  warna: THREE.Color,
  kasar: number,
  mulut: { y: number; z: number },
  elektrik: boolean,
): PelanaAngkat {
  asal.computeBoundingBox();
  const { min, max } = asal.boundingBox as THREE.Box3;
  const p = asal.attributes.position;
  // Engsel pada titik terendah di hujung hadapan.
  let y = Number.POSITIVE_INFINITY;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) > max.z - 0.05) y = Math.min(y, p.getY(i));
  const z = max.z - 0.01;
  const engsel = new THREE.Group();
  engsel.position.set(0, y, z);
  const panjang = z - min.z;
  const tapak = kotak(0.15, 0.014, panjang * 0.72, 0, min.y + 0.012 - y, -panjang * 0.5);
  engsel.add(
    cantumKemasan([
      { g: asal.translate(0, -y, -z), warna: `#${warna.getHexString()}`, kasar, logam: 0 },
      hitam(tapak),
      hitam(kotak(0.09, 0.02, 0.03, 0, min.y + 0.01 - y, -0.03), "#8d9698", 0.4, 0.8),
    ]),
  );

  const { z: mz } = mulut;
  const atas = Math.min(mulut.y, min.y + 0.03);
  const isi: Kemasan[] = [
    hitam(kotak(0.19, 0.012, 0.36, 0, atas - 0.13, mz - 0.03)),
    ...[-1, 1].map((s) => hitam(kotak(0.012, 0.14, 0.36, s * 0.095, atas - 0.06, mz - 0.03))),
    ...[-1, 1].map((s) => hitam(kotak(0.19, 0.14, 0.012, 0, atas - 0.06, mz - 0.03 + s * 0.18))),
  ];
  if (elektrik)
    isi.push(
      ...[-1, 1].map((s) => hitam(kotak(0.01, 0.1, 0.02, s * 0.084, atas - 0.07, mz), "#8d9698", 0.4, 0.8)),
      hitam(kotak(0.06, 0.014, 0.03, 0, atas - 0.118, mz), "#c9973f", 0.35, 0.9),
    );
  else
    isi.push(
      hitam(kotak(0.172, 0.07, 0.33, 0, atas - 0.075, mz - 0.03), "#2b3032", 0.45, 0.5),
      hitam(new THREE.CylinderGeometry(0.046, 0.05, 0.03, 22).translate(0, atas - 0.03, mz), "#8d9698", 0.35, 0.9),
    );
  const ruang = new THREE.Group();
  ruang.add(cantumKemasan(isi));
  ruang.visible = false;
  return { engsel, ruang };
}

export function gerakPelana({ engsel, ruang }: PelanaAngkat, buka: number): void {
  engsel.rotation.x = SUDUT * THREE.MathUtils.smoothstep(buka, 0, 1);
  ruang.visible = buka > 0.01;
}
