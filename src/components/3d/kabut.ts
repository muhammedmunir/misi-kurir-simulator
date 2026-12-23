import { useFrame } from "@react-three/fiber";
import { type RefObject, useRef } from "react";
import { type Camera, Fog, type Object3D, PerspectiveCamera, type Scene, Vector3 } from "three";

const hadapan = new Vector3();
const titik = new Vector3();

/**
 * Benar apabila sfera berpusat `pusat` terletak sepenuhnya di belakang kabut pekat, jadi setiap pikselnya hanya warna
 * kabut. Kabut Three.js mengikut kedalaman pandangan, bukan jarak lurus.
 */
export function dalamKabut(kamera: Camera, scene: Scene, pusat: Vector3, jejari: number): boolean {
  if (!(scene.fog instanceof Fog)) return false;
  kamera.getWorldDirection(hadapan);
  return titik.copy(pusat).sub(kamera.position).dot(hadapan) - jejari > scene.fog.far;
}

/** Tinggi benda `saiz` meter pada skrin, dalam piksel CSS. */
export function pikselDilihat(kamera: Camera, pusat: Vector3, saiz: number, tinggiSkrin: number): number {
  if (!(kamera instanceof PerspectiveCamera)) return Number.POSITIVE_INFINITY;
  const lebar = 2 * Math.tan((kamera.fov * Math.PI) / 360) * Math.max(0.1, kamera.position.distanceTo(pusat));
  return (saiz / lebar) * tinggiSkrin;
}

/** Tanda dan kaca stesen: muka papan terbesar ialah 2.6 m. */
const BUTIRAN = 2.6;
const PIKSEL_BUTIRAN = 5;

/**
 * Kumpulan yang tidak dilukis selagi kabut menyembunyikannya; `jejari` mesti meliputi seluruh kumpulan. Anak bertanda
 * `userData.butiran` turut ditinggalkan apabila ia hanya beberapa piksel, iaitu di hujung bandar pada skrin telefon.
 */
export function useLitupKabut<T extends Object3D>(jejari: number): RefObject<T | null> {
  const ref = useRef<T>(null);
  useFrame(({ camera, scene, size }) => {
    const kumpulan = ref.current;
    if (!kumpulan) return;
    kumpulan.visible = !dalamKabut(camera, scene, kumpulan.position, jejari);
    const dekat = pikselDilihat(camera, kumpulan.position, BUTIRAN, size.height) >= PIKSEL_BUTIRAN;
    for (const anak of kumpulan.children) if (anak.userData.butiran) anak.visible = dekat;
  });
  return ref;
}
