/** Upah serahan yang baru dibayar, untuk dipaparkan di hadapan kurier semasa kamera merapat. */
import { create } from "zustand";

export type Ganjaran = { n: number; wang: number; xp: number };
export const TAHAN_MS = 3_200;
export const useGanjaran = create<{ kini: Ganjaran | null }>(() => ({ kini: null }));

let n = 0;
export function paparGanjaran(wang: number, xp: number): void {
  useGanjaran.setState({ kini: { n: ++n, wang, xp } });
}
