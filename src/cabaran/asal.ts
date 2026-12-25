/** Kenderaan yang ditinggalkan di petak gudang sementara basikal lumba dipakai. Modul berasingan supaya simpanan dan fizik boleh membacanya. */
import { petakGudang } from "@/components/3d/player/petak-gudang";

let asal: string | null = null;

export const kenderaanAsal = (): string | null => asal;

export function tetapkanAsal(id: string | null): void {
  asal = id;
}

/** Kurier berdiri di sebelah kenderaan itu di hadapan gudang. */
export function duniaDiPetak(id: string) {
  const { x, z, heading } = petakGudang(id);
  return { pos: { x: x + 1.4, z }, onFoot: true, motor: { x, z, heading } };
}
