/** Menghubungkan butang Bertolak dengan pekerja gudang. Solo sahaja. */
import { getWorldState } from "@/components/3d/player/world-state";
import { isBulk } from "@/delivery/bulk";
import { isPallet } from "@/delivery/pallet";
import { useOnlineWorld } from "@/lib/online-world";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { Packet } from "@/types/game";
import { modelOf, namaKenderaan, sebutKenderaan } from "@/vehicles/catalog";
import { sebut } from "@/vehicles/sebutan";
import { create } from "zustand";
import { nomborTahap } from "./naik-gudang";
import { type RancanganMuat, bilPekerja, diPetakMuat, paletBelumMasuk, rancangMuat, tamatMuat } from "./pekerja";

/** Masa berjalan dibaca setiap bingkai oleh gambar; hanya `memuat` dan bilangan `palet` yang belum masuk melukis semula. */
export const muat = { rancangan: null as RancanganMuat | null, t: 0 };
export const useMuat = create<{ memuat: boolean; palet: number }>(() => ({ memuat: false, palet: 0 }));

const kira = (cargo: readonly Packet[]) => {
  const palet = cargo.filter(isPallet).length;
  const pukal = cargo.filter(isBulk).length;
  return { palet, pukal, kotak: cargo.length - palet - pukal };
};

/** Siapa yang akan mengangkat muatan sekarang; null apabila gudang ini belum mempunyai pekerja untuk kenderaan itu. */
export function siapaMuat(): { orang: number; diPetak: boolean } | null {
  if (useOnlineWorld.getState().active) return null;
  const { player, activeVehicleId } = useGameStateStore.getState();
  const orang = bilPekerja(nomborTahap(player), modelOf(activeVehicleId)?.kind);
  return orang ? { orang, diPetak: diPetakMuat(getWorldState().motor) } : null;
}

export function bertolak(now: number): void {
  const store = useDeliveryStore;
  store.getState().dispatch(now);
  const { session } = store.getState();
  if (session.phase !== "delivering" || !siapaMuat()?.diPetak) return;
  const { player, activeVehicleId } = useGameStateStore.getState();
  const jenis = modelOf(activeVehicleId)?.kind;
  const rancangan = rancangMuat(nomborTahap(player), jenis, getWorldState().motor, kira(session.cargo));
  if (!rancangan) return;
  muat.rancangan = rancangan;
  muat.t = 0;
  useMuat.setState({ memuat: true, palet: paletBelumMasuk(rancangan, 0) });
  store.setState({ session: { ...session, carry: [] } });
  store.getState().notify(`Pekerja sedang memuat ${sebut(namaKenderaan(activeVehicleId))} anda`, now);
}

/** Pemain di belakang kenderaan membantu menyusun, jadi kerja lebih cepat. */
export const LAJU_BANTU = 1.5;
export function membantu(p: { x: number; z: number }): boolean {
  const l = muat.rancangan?.laluan[0];
  if (!l || !useMuat.getState().memuat) return false;
  const hujung = l[l.length - 1];
  return Math.hypot(p.x - hujung.x, p.z - hujung.z) < 2.4;
}

export function langkahMuat(dt: number, bantu: boolean): void {
  const r = muat.rancangan;
  if (!r) return;
  const { memuat, palet } = useMuat.getState();
  muat.t += dt * (memuat && bantu ? LAJU_BANTU : 1);
  const baki = paletBelumMasuk(r, muat.t);
  if (baki !== palet) useMuat.setState({ palet: baki });
  if (memuat && muat.t >= r.siap) {
    useMuat.setState({ memuat: false });
    const { activeVehicleId } = useGameStateStore.getState();
    useDeliveryStore
      .getState()
      .notify(sebutKenderaan("Muatan siap. Naik motor untuk bertolak", activeVehicleId), Date.now());
  }
  if (muat.t >= tamatMuat(r)) muat.rancangan = null;
}

export function batalMuat(): void {
  muat.rancangan = null;
  useMuat.setState({ memuat: false, palet: 0 });
}
