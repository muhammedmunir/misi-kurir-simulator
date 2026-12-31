/** Pemain lain yang dipilih pada peta penuh: papan arah dan peta mini menunjukkan jalan kepadanya. */
import { remoteView } from "@/lib/online-remotes";
import { create } from "zustand";

export const useIkut = create<{ id: string | null }>(() => ({ id: null }));

/** Sudah sampai; papan arah kembali kepada kerja sendiri. */
const SAMPAI = 10;

/** Kedudukan semasa pemain yang diikut. Tiada apabila dia keluar atau di luar jangkauan. */
export const pemainDiikut = () => {
  const { id } = useIkut.getState();
  return id ? remoteView.current.find((r) => r.id === id) : undefined;
};

export function semakSampai(p: { x: number; z: number }): void {
  const r = pemainDiikut();
  if (r && Math.hypot(r.x - p.x, r.z - p.z) < SAMPAI) useIkut.setState({ id: null });
}
