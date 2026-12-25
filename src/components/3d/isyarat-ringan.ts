/** Isyarat tangan bagi orang rupa ringan, ditambah di atas klip berdiri. */
import type { Object3D } from "three";

type Tulang = (nama: string) => Object3D | undefined;

export function lambaiRingan(tulang: Tulang, kuat: number, masa: number) {
  if (kuat < 0.02) return;
  const bahu = tulang("shoulder1");
  const siku = tulang("elbow1");
  if (!bahu || !siku) return;
  bahu.rotation.z += kuat * 1.65;
  siku.rotation.x -= kuat * 1.25;
  siku.rotation.z += kuat * (1.06 + 0.36 * Math.sin(masa * 12));
}

/** Kepala mengangguk dan sebelah tangan bergerak dari siku, dengan rentak yang tidak berulang serta-merta. */
export function cakapRingan(tulang: Tulang, kuat: number, masa: number) {
  if (kuat < 0.02) return;
  const kepala = tulang("head");
  if (kepala) kepala.rotation.x += kuat * 0.05 * Math.sin(masa * 9);
  const rentak = 0.5 + 0.5 * Math.sin(masa * 2.3) * Math.sin(masa * 0.9 + 1);
  const bahu = tulang("shoulder-1");
  const siku = tulang("elbow-1");
  if (!bahu || !siku) return;
  bahu.rotation.x -= kuat * (0.22 + 0.12 * rentak);
  siku.rotation.x -= kuat * (0.95 + 0.4 * rentak + 0.08 * Math.sin(masa * 7));
}
