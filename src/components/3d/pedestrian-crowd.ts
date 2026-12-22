import { zoneById } from "@/lib/delivery-system";
import { liveTraffic } from "@/lib/npc-traffic";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { isRaining } from "@/world/daytime";
import {
  MAX_PEDESTRIANS,
  type Pedestrian,
  createPedestrians,
  pedestrianCount,
  stepPedestrians,
} from "@/world/pedestrians";
import { useLayoutEffect, useMemo } from "react";
import { getWorldState, playerState } from "./PlayerController";
import { streetProps } from "./city-blocks";

/** Senarai hidup yang dipaparkan; dibaca oleh trafik NPC dan `__mks.pedestrians()`. */
export const livePeds: { current: Pedestrian[] } = { current: [] };

export const MAX_FRAME_DT = 0.1;
const AVOID_RADIUS = 8;
const benches = streetProps().filter((p) => p.model.endsWith("/road-sign-street"));

/** Simulasi pejalan kaki yang dikongsi kedua-dua rupa; pemanggil hanya melukis senarainya. */
function createCrowd() {
  let list: Pedestrian[] | null = null;
  let lastPlayer = { x: 0, z: 0 };
  let started = false;
  function step(delta: number, seating: boolean, laju = 1): Pedestrian[] {
    const dt = Math.min(delta * laju, MAX_FRAME_DT);
    const position = playerState.getPosition();
    const game = useGameStateStore.getState();
    const count = pedestrianCount(game.worldMinutes, isRaining(game.settings.rainMode, game.worldMinutes));
    if (!list) {
      lastPlayer = { x: position.x, z: position.z };
      list = createPedestrians(MAX_PEDESTRIANS, position, Math.random);
    }
    const step = Math.max(delta, 1e-3);
    let vx = (position.x - lastPlayer.x) / step;
    let vz = (position.z - lastPlayer.z) / step;
    if (Math.abs(vx) > 40) vx = 0;
    if (Math.abs(vz) > 40) vz = 0;
    lastPlayer = { x: position.x, z: position.z };

    const delivery = useDeliveryStore.getState();
    const handover = delivery.handoverPreview?.handover ?? delivery.session.handover;
    const zone = handover ? zoneById(handover.zoneId) : undefined;
    // Serah terima ialah babak paling berat: kosongkan jalan supaya 3 draw call ini dilepaskan.
    const target = handover ? 0 : count;
    const avoid = zone ? { x: zone.position.x, z: zone.position.z, r: AVOID_RADIUS } : null;
    const world = getWorldState();
    const parked = world.onFoot ? [{ x: world.motor.x, z: world.motor.z, r: 1 }] : undefined;

    const next = stepPedestrians(list, dt, {
      player: { x: position.x, z: position.z, vx, vz, onFoot: playerState.isOnFoot() },
      parked,
      cars: liveTraffic(),
      avoid,
      count: target,
      rng: Math.random,
    });
    if (seating) {
      // Isi bangku semasa kemunculan sahaja. Tiada orang berjalan dipindahkan di depan kamera.
      for (const p of next.slice(-2)) {
        if (p.seated || p.leaving || (p.fade > 0 && started)) continue;
        const bench = benches.find((b) => {
          const r = Math.hypot(position.x - b.x, position.z - b.z);
          return r > 7 && r < 56 && !next.some((q) => q !== p && Math.hypot(q.x - b.x, q.z - b.z) < 1.6);
        });
        if (bench)
          Object.assign(p, {
            x: bench.x + 0.47 * Math.cos(bench.rotY),
            z: bench.z - 0.47 * Math.sin(bench.rotY),
            seated: true,
            heading: bench.rotY,
            speed: 0,
            state: "berdiri",
          });
      }
    }
    started = true;
    list = next;
    livePeds.current = next;
    return next;
  }
  return { step, current: () => list };
}

/** Hayat senarai ikut komponen; StrictMode boleh memasang semula kesan tanpa menjalankan useFrame dahulu. */
export function useCrowd() {
  const crowd = useMemo(createCrowd, []);
  useLayoutEffect(() => {
    const list = crowd.current();
    if (list) livePeds.current = list;
    return () => {
      if (livePeds.current === crowd.current()) livePeds.current = [];
    };
  }, [crowd]);
  return crowd;
}
