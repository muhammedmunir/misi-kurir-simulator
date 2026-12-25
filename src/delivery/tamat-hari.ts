/** Parsel yang belum dihantar apabila waktu kerja tamat: disimpan untuk esok, atau diambil kurier lain. */
import type { DeliverySession } from "@/types/delivery";
import type { Packet } from "@/types/game";
import { kerjaMalam, syif } from "@/world/waktu-kerja";
import { returnFailedPackets } from "./handover";

export const DENDA_LEWAT = 2;
export const DENDA_SEHARI = 10;

const belumSampai = (s: DeliverySession) => s.cargo.filter((p) => p.status === "out_for_delivery");

/** Parsel yang mesti dibawa balik sebelum 21:00. Muatan kilang di dalam van atau lori tidak termasuk. */
export function parselHarian(s: DeliverySession, jenis?: string): Packet[] {
  return s.phase === "delivering"
    ? belumSampai(s).filter((p) => !p.makanan && !kerjaMalam(s.targets[p.id], jenis))
    : [];
}

/** Meja gudang menerima balik parsel sebaik rumah dan kedai tutup. */
export function bolehPulang(s: DeliverySession, minit?: number, jenis?: string): boolean {
  return minit !== undefined && syif(minit) !== "siang" && parselHarian(s, jenis).length > 0;
}

function keluarkan(s: DeliverySession, ids: ReadonlySet<string>): DeliverySession {
  const cargo = s.cargo.filter((p) => !ids.has(p.id));
  const jumlah = (f: (p: Packet) => number) => cargo.reduce((n, p) => n + f(p), 0);
  return {
    ...s,
    cargo,
    carry: (s.carry ?? []).filter((id) => !ids.has(id)),
    handover: null,
    manifest: s.manifest && {
      ...s.manifest,
      packets: s.manifest.packets.filter((id) => !ids.has(id)),
      totalPackets: cargo.length,
      totalWeight: jumlah((p) => p.weight),
      totalVolume: jumlah((p) => p.volume),
      codTotal: jumlah((p) => p.codAmount),
    },
  };
}

/** Parsel yang sama menunggu di rak, sudah diimbas. Masa ekspres bermula semula apabila ia keluar esok. */
export function simpanUntukEsok(s: DeliverySession, parsel: readonly Packet[]): DeliverySession {
  const rak = parsel.map((p) => ({
    ...p,
    status: "ready_to_dispatch" as const,
    history: p.history.slice(0, 1),
    semalam: true,
  }));
  return { ...keluarkan(s, new Set(parsel.map((p) => p.id))), inbound: [...rak, ...s.inbound] };
}

export function serahKurierLain(s: DeliverySession, parsel: readonly Packet[]): DeliverySession {
  const ids = new Set(parsel.map((p) => p.id));
  const targets = Object.fromEntries(Object.entries(s.targets).filter(([id]) => !ids.has(id)));
  return { ...keluarkan(s, ids), targets };
}

/** Manifest ditutup sendiri apabila tiada lagi muatan; parsel yang ditolak pelanggan masih perlu dipulangkan ke meja. */
export function tutupKerja(s: DeliverySession, now: number): DeliverySession {
  if (belumSampai(s).length > 0) return s;
  if (s.cargo.some((p) => p.status === "failed")) return { ...s, phase: "returning", completedAt: now };
  return returnFailedPackets(s, now);
}

export const dendaLewat = (bilangan: number): number => Math.min(DENDA_SEHARI, bilangan * DENDA_LEWAT);
