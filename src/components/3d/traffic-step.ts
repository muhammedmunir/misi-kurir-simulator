import { worldAudio } from "@/audio/sound";
import {
  applyLaneClear,
  drainTrafficMoves,
  generateNPCTraffic,
  parkedTrafficIds,
  setLiveTraffic,
  updateNPCTraffic,
} from "@/lib/npc-traffic";
import { useCallback, useRef, useState } from "react";
import { livePeds } from "./Pedestrians";
import { playerState } from "./PlayerController";

/** Simulasi trafik satu bingkai, sama bagi kedua-dua rupa. Paparan hanya membaca hasilnya. */
export function useTrafficStep(count: number) {
  const [initial] = useState(() => generateNPCTraffic(count));
  const dataRef = useRef(initial);
  const nextHorn = useRef(0);
  const step = useCallback((elapsed: number, delta: number) => {
    let list = applyLaneClear(dataRef.current);
    // Arahan pindah dari dev API (clearLane / spawnTraffic, Pelan 041c):
    // senarai kenderaan dimiliki komponen ini, jadi arahan dibaca di sini.
    const moves = drainTrafficMoves();
    if (moves.length) {
      const byId = new Map(list.map((v) => [v.id, v]));
      for (const m of moves) {
        const existing = byId.get(m.id);
        if (existing) {
          // Kereta sedia ada: pindah kedudukan dan reset halaju/jalan.
          byId.set(m.id, {
            ...existing,
            position: { ...m.position },
            heading: m.heading,
            roadAxis: m.roadAxis,
            roadValue: m.roadValue,
            speed: m.speed,
            cruise: m.speed,
            waitLeft: 0,
            lastStop: null,
            turn: undefined,
            direction: m.direction,
          });
        } else if (m.spawn) {
          // Kereta ujian baharu (dev `spawnTraffic`): id mesti unik `npc-ujian-`.
          byId.set(m.id, {
            id: m.id,
            position: { ...m.position },
            heading: m.heading,
            speed: m.speed,
            color: "#c0392b",
            roadAxis: m.roadAxis,
            roadValue: m.roadValue,
            direction: m.direction,
          });
        }
      }
      list = [...byId.values()];
      dataRef.current = list;
    }
    // Kereta parkir (dev `clearLane()`, Pelan 041c) tidak bergerak dan tidak
    // menghalang; senarai hidup tetap mengandungi semuanya supaya paparan kekal.
    const updated = updateNPCTraffic(list, Math.min(delta, 0.05), {
      player: playerState.getPosition(),
      parked: parkedTrafficIds(),
      pedestrians: livePeds.current,
      signalTime: elapsed,
    });
    dataRef.current = updated;
    setLiveTraffic(updated);
    for (const npc of updated) {
      if ((npc.blocked ?? 0) > 2.2 && elapsed > nextHorn.current) {
        nextHorn.current = elapsed + 12 + Math.random() * 10;
        worldAudio()?.note(392, 0.21, 0.056);
        worldAudio()?.note(493, 0.19, 0.045, 0.018);
      }
    }
    return { before: list, now: updated };
  }, []);
  return { initial, step };
}
