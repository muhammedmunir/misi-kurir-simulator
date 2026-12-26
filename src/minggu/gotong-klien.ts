/** Hantar sumbangan Gotong-royong dan ambil kiraan bandar. Tanpa sambungan, sumbangan menunggu dalam simpanan. */
import { bacaGotong } from "@/bersama/gotong";
import { tamatHujungMinggu } from "@/bersama/hujung-minggu";
import { fullMode } from "@/dev/full-mode";
import { onlineEndpoint, onlineUrl } from "@/lib/online-client";
import { useGameStateStore } from "@/store/gamestate";
import { create } from "zustand";
import { type KemajuanMinggu, daripadaId, kemajuanMinggu, mingguAktif } from "./minggu";

const HAD_RANGKAIAN_MS = 6_000;
/** Selang antara dua bacaan apabila tiada sumbangan baharu. */
const SELANG_MS = 60_000;

export const useGotong = create<{
  keadaan: "belum" | "memuat" | "ada" | "luar";
  minggu: number;
  jumlah: number;
  kurier: number;
}>(() => ({ keadaan: "belum", minggu: 0, jumlah: 0, kurier: 0 }));

let bacaAkhir = Number.NEGATIVE_INFINITY;
let berjalan = false;

/** Gotong-royong minggu lepas yang hadiahnya belum dikira, kemudian minggu ini. */
function perlu(): { k: KemajuanMinggu; minggu: number; lepas: boolean } | null {
  const { career, player } = useGameStateStore.getState();
  if (!player) return null;
  const kini = mingguAktif();
  const lama = career.minggu;
  if (lama && !lama.tutup) {
    const { jenis, minggu } = daripadaId(lama.id);
    if (jenis === "gotong" && lama.siap > 0 && Date.now() >= tamatHujungMinggu(minggu))
      return { k: lama, minggu, lepas: kini?.jenis !== "gotong" || kini.minggu !== minggu };
  }
  return kini?.jenis === "gotong" ? { k: kemajuanMinggu(career, kini), minggu: kini.minggu, lepas: false } : null;
}

export async function selaraskanGotong(): Promise<void> {
  if (fullMode || berjalan) return;
  const p = perlu();
  if (!p) return;
  const { k, minggu, lepas } = p;
  const baharu = !!k.kod && k.siap > (k.dihantar ?? 0);
  if (!baharu && !lepas && performance.now() - bacaAkhir < SELANG_MS) return;
  if (!onlineUrl()) return useGotong.setState({ keadaan: "luar" });
  berjalan = true;
  if (useGotong.getState().keadaan !== "ada") useGotong.setState({ keadaan: "memuat" });
  try {
    const jawapan = await fetch(onlineEndpoint("/gotong"), {
      method: "POST",
      body: JSON.stringify({ minggu, ...(baharu && { id: k.kod, jumlah: k.siap }) }),
      signal: AbortSignal.timeout(HAD_RANGKAIAN_MS),
    });
    // Kiraan minggu itu sudah dibuang di pelayan: tutup tanpa hadiah supaya ia tidak ditanya lagi.
    if (lepas && jawapan.status === 400) return useGameStateStore.getState().kiraGotong(k.id, 0, { lepas });
    const kiraan = jawapan.ok ? bacaGotong(await jawapan.json()) : null;
    if (!kiraan || kiraan.minggu !== minggu) throw new Error("jawapan");
    bacaAkhir = performance.now();
    if (!lepas) useGotong.setState({ ...kiraan, keadaan: "ada" });
    useGameStateStore.getState().kiraGotong(k.id, kiraan.jumlah, { ...(baharu && { dihantar: k.siap }), lepas });
  } catch {
    if (!lepas) useGotong.setState({ keadaan: "luar" });
  } finally {
    berjalan = false;
  }
}
