import { fullMode } from "@/dev/full-mode";
import { useGameStateStore } from "@/store/gamestate";
import { useEffect, useState } from "react";
import { grades, nextStep, rank } from "./ranks";

/** Notis naik pangkat. `tunggu`: panel atau notis lain sedang dibaca, jadi masanya belum bermula. */
export function Promotion({ tunggu }: { tunggu: boolean }) {
  const [pangkat, setPangkat] = useState<{ nama: string; bonus: number; seterusnya: string } | null>(null);
  useEffect(
    () =>
      useGameStateStore.subscribe(({ player }, prev) => {
        if (player?.id !== prev.player?.id) setPangkat(null);
        if (!player || fullMode || player.id !== prev.player?.id || rank(player) <= rank(prev.player)) return;
        const { name, bonus } = grades[rank(player)];
        setPangkat({ nama: name, bonus, seterusnya: nextStep(player) });
      }),
    [],
  );
  useEffect(() => {
    if (!pangkat || tunggu) return;
    const id = window.setTimeout(() => setPangkat(null), 6200);
    return () => window.clearTimeout(id);
  }, [pangkat, tunggu]);
  if (!pangkat || tunggu) return null;
  return (
    <output className="notis" data-jenis="pangkat">
      <strong>Naik pangkat · {pangkat.nama}</strong>
      <span>Bayaran asas +{pangkat.bonus}%</span>
      <span>{pangkat.seterusnya}</span>
    </output>
  );
}
