/** Getaran telefon semasa melanggar, menyerah parsel dan mengutip COD. iPhone tidak menyediakan API ini kepada laman web. */
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";

const POLA = {
  sentuh: 40,
  jatuh: [90, 50, 140],
  serah: [25, 60, 25],
  wang: 30,
  panggil: [60, 60, 60],
} as const;

/** Komputer riba kadang-kadang mempunyai API ini tanpa motor getar, jadi pilihan hanya ditunjukkan pada skrin sentuh. */
export const bolehGetar = (): boolean =>
  typeof navigator.vibrate === "function" && !!window.matchMedia?.("(pointer: coarse)").matches;

export function getar(jenis: keyof typeof POLA): void {
  if (useGameStateStore.getState().settings.getaran === false || !bolehGetar()) return;
  const pola = POLA[jenis];
  navigator.vibrate(typeof pola === "number" ? pola : [...pola]);
}

export function dengarGetaran(): () => void {
  return useDeliveryStore.subscribe(({ session: s }, { session: p }) => {
    if (s.handover?.codCollected && p.handover?.packetId === s.handover.packetId && !p.handover.codCollected)
      getar("wang");
    if (s.cargo === p.cargo) return;
    const lama = new Map(p.cargo.map((q) => [q.id, q.status]));
    if (s.cargo.some((q) => q.status === "delivered" && lama.has(q.id) && lama.get(q.id) !== "delivered"))
      getar("serah");
  });
}
