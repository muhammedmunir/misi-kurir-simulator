import { fullMode } from "@/dev/full-mode";
import { useGameStateStore } from "@/store/gamestate";
import { useEffect, useState } from "react";
import { grades, nextStep, rank } from "./ranks";
export function Promotion() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    let timer: number;
    const off = useGameStateStore.subscribe(({ player }, prev) => {
      if (!player || fullMode || player.id !== prev.player?.id || rank(player) <= rank(prev.player)) return;
      const grade = grades[rank(player)];
      setMessage(`Naik pangkat · ${grade.name}\nBayaran asas +${grade.bonus}%\n${nextStep(player)}`);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setMessage(""), 6200);
    });
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, []);
  return message ? <output className="promotion">{message}</output> : null;
}
