/** Model rupa ringan dimuat semasa pemain berada di menu, supaya bandar sudah lengkap apabila permainan bermula. */
import { assetUrl } from "@/lib/asset-url";
import { maju } from "@/store/muat";
import { useGLTF, useProgress } from "@react-three/drei";

const senarai: (readonly string[])[] = [];

/** Didaftarkan oleh setiap modul dengan susunan yang sama seperti panggilan `useGLTF`, supaya cache dikongsi. */
export function daftarPramuat(urls: readonly string[]): void {
  senarai.push(urls);
}

/** Baki 10% bar ialah bingkai pertama yang dilukis. */
export const jejakMuat = () => useProgress.subscribe(({ progress }) => maju((0.9 * progress) / 100, "Memuat bandar"));

let bermula = false;
export function mulaPramuat(): void {
  if (bermula) return;
  bermula = true;
  jejakMuat();
  for (const urls of senarai) useGLTF.preload(urls.map(assetUrl));
}
