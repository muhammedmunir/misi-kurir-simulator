/** 21:00: parsel yang belum pulang dikira sekali, dan hari kerja solo diringkaskan. */
import { playerState } from "@/components/3d/player/world-state";
import { dendaLewat, parselHarian, serahKurierLain, simpanUntukEsok, tutupKerja } from "@/delivery/tamat-hari";
import { acknowledgeSummary } from "@/lib/delivery-system";
import { sendOnlineAct } from "@/lib/online-client";
import { useOnlineWorld } from "@/lib/online-world";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { DeliverySession } from "@/types/delivery";
import { modelOf } from "@/vehicles/catalog";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { syif } from "@/world/waktu-kerja";
import { create } from "zustand";

export interface Ringkasan {
  disimpan: number;
  hilang: number;
  denda: number;
  /** Lewat pada hari pertama: diterangkan sahaja, tanpa tolakan. */
  amaran: boolean;
}
const KOSONG: Ringkasan = { disimpan: 0, hilang: 0, denda: 0, amaran: false };

export const useTamat = create<{ ringkasan: Ringkasan | null; pagi: boolean }>(() => ({
  ringkasan: null,
  /** Tirai "Hari N" selepas tidur. */
  pagi: false,
}));

/** Bangunan gudang dan pelatarannya: pemain yang sudah masuk halaman dikira sempat pulang. */
export function diGudang({ x, z }: { x: number; z: number }): boolean {
  const { center, width, depth } = WAREHOUSE;
  return Math.abs(x - center.x) <= width / 2 + 4 && z >= center.z - depth / 2 - 9 && z <= center.z + depth / 2 + 1;
}

function kiraParsel(): Ringkasan {
  const now = Date.now();
  const online = useOnlineWorld.getState().active;
  const { session } = useDeliveryStore.getState();
  const { activeVehicleId, career, player, recordDeliveryOutcome } = useGameStateStore.getState();
  const parsel = parselHarian(session, modelOf(activeVehicleId)?.kind);
  if (parsel.length === 0) return KOSONG;
  const sempat = diGudang(playerState.getPosition());
  const amaran = !online && !sempat && career.day === 0;
  const simpan = !online && (sempat || amaran);
  const selesai = (s: DeliverySession) => acknowledgeSummary(tutupKerja(s, now));
  const lepas = selesai(simpan ? simpanUntukEsok(session, parsel) : serahKurierLain(session, parsel));
  useDeliveryStore.setState({ session: lepas });
  if (simpan) return { ...KOSONG, disimpan: parsel.length, amaran };
  if (online) {
    if (lepas.phase === "idle") sendOnlineAct({ t: "act", a: "drop" });
    useDeliveryStore
      .getState()
      .notify(`Pukul 9 malam. ${parsel.length} parsel kembali ke rak gudang untuk kurier lain`, now);
    return { ...KOSONG, hilang: parsel.length };
  }
  const denda = Math.min(dendaLewat(parsel.length), player?.reputation ?? 0);
  for (const i of parsel.keys()) recordDeliveryOutcome({ success: false, reputation: i ? 0 : -denda });
  useGameStateStore.setState((s) => ({ career: { ...s.career, late: (s.career.late ?? 0) + parsel.length } }));
  return { ...KOSONG, hilang: parsel.length, denda };
}

/** Dipanggil selagi dunia dimainkan. Serah terima yang sedang berjalan disiapkan dahulu. */
export function pantauTamat(): () => void {
  let lama = syif(useGameStateStore.getState().worldMinutes);
  let perlu = false;
  const semak = () => {
    const kini = syif(useGameStateStore.getState().worldMinutes);
    if (kini !== lama) {
      perlu = kini === "malam";
      lama = kini;
    }
    if (kini !== "malam" || useDeliveryStore.getState().session.handover) return;
    // Simpanan yang dimuat selepas 21:00 juga boleh membawa parsel siang.
    const hasil = kiraParsel();
    if ((perlu || hasil !== KOSONG) && !useOnlineWorld.getState().active) useTamat.setState({ ringkasan: hasil });
    perlu = false;
  };
  semak();
  const henti = useGameStateStore.subscribe((s, dulu) => {
    if (s.worldMinutes !== dulu.worldMinutes) semak();
  });
  return () => {
    henti();
    useTamat.setState({ ringkasan: null, pagi: false });
  };
}
