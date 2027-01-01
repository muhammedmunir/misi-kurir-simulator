/** 21:00: parsel yang belum pulang dikira sekali, dan hari kerja solo diringkaskan. */
import { diketepikan } from "@/cabaran/asal";
import type { HasilKurier } from "@/career/pasukan";
import { kiraPasukan } from "@/career/urus-pasukan";
import { playerState } from "@/components/3d/player/world-state";
import { dendaLewat, parselHarian, serahKurierLain, simpanUntukEsok, tutupKerja } from "@/delivery/tamat-hari";
import { acknowledgeSummary } from "@/lib/delivery-system";
import { sendOnlineAct } from "@/lib/online-client";
import { useOnlineWorld } from "@/lib/online-world";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { DeliverySession } from "@/types/delivery";
import { modelOf } from "@/vehicles/catalog";
import { pulangan } from "@/warehouse/pulangan";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { kerjaMalam, syif } from "@/world/waktu-kerja";
import { create } from "zustand";

export interface Ringkasan {
  disimpan: number;
  hilang: number;
  denda: number;
  /** Lewat pada hari pertama: diterangkan sahaja, tanpa tolakan. */
  amaran: boolean;
  /** Hasil kurier upahan hari itu. */
  pasukan?: HasilKurier[];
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

function kembaliKeRak({ phase }: DeliverySession, bilangan: number, now: number): Ringkasan {
  if (phase === "idle") sendOnlineAct({ t: "act", a: "drop" });
  useDeliveryStore.getState().notify(`Pukul 9 malam. ${bilangan} parsel kembali ke rak gudang untuk kurier lain`, now);
  return { ...KOSONG, hilang: bilangan };
}

/** Pelayan mengambil balik parsel siang walaupun pemain belum bertolak. Manifest kekal jika ada muatan kilang. */
function lepasMuatan(session: DeliverySession, jenis: string | undefined, now: number): Ringkasan {
  const parsel = session.cargo.filter((p) => !kerjaMalam(session.targets[p.id], jenis));
  if (parsel.length === 0) return KOSONG;
  const baki = serahKurierLain(session, parsel);
  const lepas: DeliverySession = baki.cargo.length ? baki : { ...baki, phase: "idle", manifest: null };
  useDeliveryStore.setState({ session: lepas });
  return kembaliKeRak(lepas, parsel.length, now);
}

function kiraParsel(): Ringkasan {
  const now = Date.now();
  const online = useOnlineWorld.getState().active;
  const { session } = useDeliveryStore.getState();
  const { activeVehicleId, career, player, recordDeliveryOutcome } = useGameStateStore.getState();
  const jenis = modelOf(activeVehicleId)?.kind;
  if (online && session.phase === "loading") return lepasMuatan(session, jenis, now);
  const parsel = parselHarian(session, jenis);
  if (parsel.length === 0) return KOSONG;
  // Parsel yang sudah dipunggah pekerja selamat walaupun kurier sudah keluar dari halaman.
  const sempat = diGudang(playerState.getPosition()) || parsel.every((p) => pulangan.dipunggah.has(p.id));
  const amaran = !online && !sempat && career.day === 0;
  const simpan = !online && (sempat || amaran);
  const selesai = (s: DeliverySession) => acknowledgeSummary(tutupKerja(s, now));
  const lepas = selesai(simpan ? simpanUntukEsok(session, parsel) : serahKurierLain(session, parsel));
  useDeliveryStore.setState({ session: lepas });
  if (simpan) return { ...KOSONG, disimpan: parsel.length, amaran };
  if (online) return kembaliKeRak(lepas, parsel.length, now);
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
    // Jam cabaran pendek bukan jam hari kerja.
    if (diketepikan()) return;
    const kini = syif(useGameStateStore.getState().worldMinutes);
    if (kini !== lama) {
      perlu = kini === "malam";
      lama = kini;
    }
    if (kini !== "malam" || useDeliveryStore.getState().session.handover) return;
    // Simpanan yang dimuat selepas 21:00 juga boleh membawa parsel siang.
    const hasil = kiraParsel();
    const pasukan = useOnlineWorld.getState().active ? null : kiraPasukan();
    if ((perlu || pasukan || hasil !== KOSONG) && !useOnlineWorld.getState().active)
      useTamat.setState({ ringkasan: pasukan ? { ...hasil, pasukan } : hasil });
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
