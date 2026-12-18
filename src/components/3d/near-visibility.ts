import { useFrame } from "@react-three/fiber";
import { type RefObject, useRef } from "react";
import type { Object3D } from "three";

/** Jarak kamera (mendatar) untuk menyembunyi dan menunjuk semula paparan kecil (histeresis 5 m). */
const HIDE_DISTANCE = 65;
const SHOW_DISTANCE = 60;

/** Histeresis jarak: kekal kelihatan sehingga > 65 m; tersembunyi sehingga < 60 m. */
export function nearVisible(distance: number, wasVisible: boolean): boolean {
  return wasVisible ? distance <= HIDE_DISTANCE : distance < SHOW_DISTANCE;
}

export type NearPoint = { readonly x: number; readonly z: number };

/**
 * Sembunyikan kumpulan (`visible = false`) apabila kamera lebih 65 m mendatar
 * dari titik terdekat. Bacaan kamera dibuat dalam `useFrame`, tanpa render semula React.
 */
export function useNearVisibility(ref: RefObject<Object3D | null>, points: readonly NearPoint[]): void {
  const shown = useRef(true);
  useFrame(({ camera }) => {
    const group = ref.current;
    if (!group) return;
    let nearest = Number.POSITIVE_INFINITY;
    for (const p of points) {
      const d = Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
      if (d < nearest) nearest = d;
    }
    const next = nearVisible(nearest, shown.current);
    if (next !== shown.current) {
      shown.current = next;
      group.visible = next;
    }
  });
}
