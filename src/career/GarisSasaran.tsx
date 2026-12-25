import { useGameStateStore } from "@/store/gamestate";
import { useTutorial } from "@/tutorial/simpanan";
import { bakiSasaran, sasaranKini } from "./sasaran";

export function useSasaran() {
  const player = useGameStateStore((s) => s.player);
  const vehicles = useGameStateStore((s) => s.vehicles);
  const cawangan = useGameStateStore((s) => s.career.pasukan?.cawangan ?? 0);
  if (!player) return null;
  const sasaran = sasaranKini({ player, vehicles, cawangan });
  return sasaran && { sasaran, baki: bakiSasaran(sasaran, player) };
}

/** Baris ketiga dalam kad atas. Semasa tutorial, kad itu dibiarkan kosong supaya Abang Din sahaja yang bercakap. */
export function GarisSasaran() {
  const belajar = useTutorial((s) => !!s.mula && !s.selesai);
  const kini = useSasaran();
  if (!kini || belajar) return null;
  const { sasaran, baki } = kini;
  return (
    <p className="hud-top__sasaran" data-sedia={!baki.length || undefined}>
      <span className="hanya-pembaca">Sasaran: </span>
      <strong>{sasaran.nama}</strong> {baki.length ? baki.join(" · ") : "sedia dibeli"}
    </p>
  );
}
