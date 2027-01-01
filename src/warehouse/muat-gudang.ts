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
import {
  type GayaPekerja,
  type RancanganMuat,
  bilPekerja,
  diPetakMuat,
  gayaPekerja,
  gayaPunggah,
  paletBelumMasuk,
  rancangMuat,
  siapPunggah,
  tamatMuat,
} from "./pekerja";
import { pulangan, pulanganKini } from "./pulangan";

/** Masa berjalan dibaca setiap bingkai oleh gambar; hanya `memuat`, `punggah` dan bilangan `palet` yang tiada di atas lori melukis semula. */
export const muat = { rancangan: null as RancanganMuat | null, t: 0 };
export const useMuat = create<{ memuat: boolean; punggah: boolean; palet: number }>(() => ({
  /** Kenderaan menunggu pekerja, sama ada memuat atau memunggah. */
  memuat: false,
  punggah: false,
  palet: 0,
}));

export const gayaKini = (i: number): GayaPekerja =>
  (useMuat.getState().punggah ? gayaPunggah : gayaPekerja)(muat.rancangan, i, muat.t);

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
  useMuat.setState({ memuat: true, punggah: false, palet: paletBelumMasuk(rancangan, 0) });
  store.setState({ session: { ...session, carry: [] } });
  store.getState().notify(`Pekerja sedang memuat ${sebut(namaKenderaan(activeVehicleId))} anda`, now);
}

/** Kurier turun di petak muat dengan parsel pulangan: pekerja keluar dan memunggahnya tanpa disuruh. */
export function mulaPunggah(now: number): boolean {
  if (muat.rancangan || !getWorldState().onFoot || !siapaMuat()?.diPetak) return false;
  const { dalam, tawar } = pulanganKini();
  if (!tawar || dalam.length === 0) return false;
  const { player, activeVehicleId } = useGameStateStore.getState();
  const jenis = modelOf(activeVehicleId)?.kind;
  const rancangan = rancangMuat(nomborTahap(player), jenis, getWorldState().motor, kira(dalam));
  if (!rancangan) return false;
  muat.rancangan = { ...rancangan, isyarat: 0 };
  muat.t = 0;
  for (const p of dalam) pulangan.dipunggah.add(p.id);
  useMuat.setState({ memuat: true, punggah: true, palet: 0 });
  useDeliveryStore
    .getState()
    .notify(`Pekerja memunggah ${sebut(namaKenderaan(activeVehicleId))} anda. Sahkan di meja isihan`, now);
  return true;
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
  const { memuat, palet, punggah } = useMuat.getState();
  if (!r) {
    // Palet yang dipunggah kekal tiada di atas lori sehingga meja menerimanya.
    if (palet > 0 && pulangan.dipunggah.size === 0) useMuat.setState({ palet: 0 });
    return;
  }
  muat.t += dt * (memuat && bantu ? LAJU_BANTU : 1);
  if (punggah) {
    const turun = paletBelumMasuk(r, tamatMuat(r) - muat.t);
    if (turun !== palet) useMuat.setState({ palet: turun });
    if (memuat && muat.t >= siapPunggah(r)) useMuat.setState({ memuat: false });
    if (muat.t >= tamatMuat(r)) muat.rancangan = null;
    return;
  }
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
  pulangan.dipunggah.clear();
  useMuat.setState({ memuat: false, punggah: false, palet: 0 });
}
