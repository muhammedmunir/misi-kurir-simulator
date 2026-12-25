import { zoneById } from "@/lib/delivery-system";
import { liveTraffic } from "@/lib/npc-traffic";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { carBody } from "@/vehicles/car";
import { modelOf } from "@/vehicles/catalog";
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
import { langgar } from "./player/langgar";
import { playerMutable } from "./player/state";

/** Senarai hidup yang dipaparkan; dibaca oleh trafik NPC dan `__mks.pedestrians()`. */
export const livePeds: { current: Pedestrian[] } = { current: [] };

export const MAX_FRAME_DT = 0.1;
const AVOID_RADIUS = 8;
const benches = streetProps().filter((p) => p.model.endsWith("/road-sign-street"));

/** Kotak kenderaan yang sedang dipandu, untuk mengira sentuhan. */
function badanPemain() {
  const { motor, onFoot, transition } = playerMutable;
  if (onFoot || transition) return undefined;
  const kind = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
  const badan = kind === "kereta" || kind === "van" || kind === "lori" ? carBody(kind) : { length: 1.9, width: 0.6 };
  return { ...badan, heading: motor.heading };
}

/** Badan kenderaan yang diparkir sebagai deretan bulatan, supaya pejalan kaki mengelilingi hujungnya juga. */
export function bulatanBadan({ x, z, heading }: { x: number; z: number; heading: number }) {
  const kind = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
  if (kind !== "kereta" && kind !== "van" && kind !== "lori") return [{ x, z, r: 1 }];
  const { length, width } = carBody(kind);
  const r = width / 2;
  const hujung = length / 2 - r;
  const bil = Math.ceil(hujung / r) + 1;
  return Array.from({ length: bil }, (_, i) => {
    const d = -hujung + (2 * hujung * i) / (bil - 1);
    return { x: x + Math.sin(heading) * d, z: z + Math.cos(heading) * d, r };
  });
}

/** Kenderaan yang melanggar orang hilang sebahagian lajunya; akibat lain dikira oleh `langgar`. */
function laporLanggar(p: Pedestrian) {
  if (!p.jatuh || p.jatuh.t > 0) return;
  const { motor } = playerMutable;
  const sisi = (p.x - motor.x) * Math.cos(motor.heading) - (p.z - motor.z) * Math.sin(motor.heading);
  if (langgar("orang", p.jatuh.kmj, -sisi) !== "jatuh") motor.speed *= 0.25;
}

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
    // Beza kedudukan mengecilkan laju kenderaan apabila bingkai tersekat; laju sebenarnya diketahui.
    if (!playerState.isOnFoot()) {
      const { heading, speed } = playerMutable.motor;
      vx = Math.sin(heading) * speed;
      vz = Math.cos(heading) * speed;
    }
    lastPlayer = { x: position.x, z: position.z };

    const delivery = useDeliveryStore.getState();
    const handover = delivery.handoverPreview?.handover ?? delivery.session.handover;
    const zone = handover ? zoneById(handover.zoneId) : undefined;
    // Serah terima ialah babak paling berat: kosongkan jalan supaya 3 draw call ini dilepaskan.
    const target = handover ? 0 : count;
    const avoid = zone ? { x: zone.position.x, z: zone.position.z, r: AVOID_RADIUS } : null;
    const world = getWorldState();
    const parked = world.onFoot ? bulatanBadan(world.motor) : undefined;

    const next = stepPedestrians(list, dt, {
      player: { x: position.x, z: position.z, vx, vz, onFoot: playerState.isOnFoot(), badan: badanPemain() },
      parked,
      cars: liveTraffic(),
      avoid,
      count: target,
      rng: Math.random,
    });
    for (const p of next) laporLanggar(p);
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
