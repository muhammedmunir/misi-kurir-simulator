/** Pentas menu (Pakej UI): kurier dan kenderaan aktif berdiri di hadapan gudang sementara menu dibuka. */
import { type WorldState, getWorldState, restoreWorld } from "@/components/3d/player/world-state";
import { lapangkanSekitar } from "@/lib/npc-traffic";
import { setStaged } from "@/lib/profile-panel";
import { useGameStateStore } from "@/store/gamestate";
import { create } from "zustand";

/** `muka` mendekati kepala semasa pemain memilih rambut dan janggut. */
export type Sudut = "menu" | "watak" | "muka" | "sisi";

/** Kurier menghadap kamera di pelataran gudang; jalan utama dan trafik di belakangnya. */
export const TEMPAT_PENTAS = {
  pos: { x: 19, z: 10 },
  onFoot: true,
  motor: { x: 21, z: 10, heading: 0 },
} satisfies WorldState;

/** Menu sentiasa pada cahaya petang, sama dengan gambar pembuka. Jam permainan tidak disentuh. */
export const JAM_PENTAS = 1080;

interface Pentas {
  aktif: boolean;
  sudut: Sudut;
  /** Watak yang sedang dicuba dalam Permainan Baru. */
  look?: string;
}

/** Pusingan kurier (rad) semasa pemain menyeretnya pada skrin pilih watak. Dibaca setiap bingkai. */
export const pusingan = { sasar: 0 };

export const usePentas = create<Pentas>(() => ({ aktif: false, sudut: "menu" }));

/** Kedudukan sebenar pemain, dipulangkan apabila permainan disambung. */
let asal: WorldState | null = null;

/** Dunia untuk simpanan: pentas menu memindahkan pemain, jadi tempat asalnya dipakai semasa menu dibuka. */
export const duniaSebenar = (): WorldState => asal ?? getWorldState();

export function naikPentas(): void {
  if (usePentas.getState().aktif) return;
  asal = useGameStateStore.getState().player ? getWorldState() : null;
  restoreWorld(TEMPAT_PENTAS, true);
  setStaged(true);
  usePentas.setState({ aktif: true });
}

/** Permainan lain dimuat semasa menu dibuka: tempatnya menjadi tempat asal, dan kurier kembali ke pentas. */
export function pentasSemula(): void {
  if (!usePentas.getState().aktif) return;
  asal = getWorldState();
  restoreWorld(TEMPAT_PENTAS, true);
}

export function turunPentas(): void {
  if (!usePentas.getState().aktif) return;
  setStaged(false);
  pusingan.sasar = 0;
  usePentas.setState({ aktif: false, look: undefined });
  if (asal) restoreWorld(asal, true);
  asal = null;
  lapangkanSekitar(getWorldState().pos);
}

/** Permainan baharu bermula di pentas itu sendiri, jadi kedudukan lama tidak dipulangkan. */
export function lupakanAsal(): void {
  asal = null;
  pembukaan = true;
}

let pembukaan = false;
/** Benar sekali sahaja bagi setiap permainan baharu: kamera melayang turun dari atas bandar. */
export function ambilPembukaan(): boolean {
  const ya = pembukaan;
  pembukaan = false;
  return ya;
}
