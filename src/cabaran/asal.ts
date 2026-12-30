/** Permainan sebenar yang diketepikan sementara kenderaan pinjaman dipakai. Modul berasingan supaya simpanan dan fizik boleh membacanya. */
import { petakGudang } from "@/components/3d/player/petak-gudang";
import type { WorldState } from "@/components/3d/player/world-state";
import type { GameSettings, Vehicle } from "@/types/game";

/** Cabaran pendek meminjam motor, jam dan cuaca; semuanya dipulangkan tepat seperti sebelumnya. */
export interface Ketepi {
  dunia: WorldState;
  vehicles: Vehicle[];
  worldMinutes: number;
  settings: GameSettings;
}

let asal: string | null = null;
let ketepi: Ketepi | null = null;

export const kenderaanAsal = (): string | null => asal;
/** Ada hanya semasa cabaran pendek; Lumba Risalah memakai basikal pemain sendiri. */
export const diketepikan = (): Ketepi | null => ketepi;

export function tetapkanAsal(id: string | null, simpan: Ketepi | null = null): void {
  asal = id;
  ketepi = simpan;
}

/** Kurier berdiri di sebelah kenderaan itu di hadapan gudang. */
export function duniaDiPetak(id: string): WorldState {
  const { x, z, heading } = petakGudang(id);
  return { pos: { x: x + 1.4, z }, onFoot: true, motor: { x, z, heading } };
}
