import { worldAudio } from "@/audio/sound";
import { tempatLori, useTunda } from "@/bengkel/tunda";
import { type KenderaanBerhenti, denganSisi, langkahElak } from "@/lib/elak-parkir";
import {
  type NPCTrafficVehicle,
  applyLaneClear,
  drainTrafficMoves,
  generateNPCTraffic,
  kelipKecemasan,
  kemasLanggar,
  parkedTrafficIds,
  setLiveTraffic,
  updateNPCTraffic,
} from "@/lib/npc-traffic";
import { saatBersama } from "@/lib/online-jam";
import { trafikBersama } from "@/lib/trafik-bersama";
import { useGameStateStore } from "@/store/gamestate";
import { carBody } from "@/vehicles/car";
import { modelOf } from "@/vehicles/catalog";
import { useFrame } from "@react-three/fiber";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box3, Frustum, type InstancedMesh, Matrix4, type MeshStandardMaterial, Sphere, Vector3 } from "three";
import { livePeds } from "./Pedestrians";
import { playerState } from "./PlayerController";
import { trafficModel } from "./car-geometry";
import { CAR_MODELS, carModelFor, carModelPath, trafficCarSize } from "./car-models";
import { pikselDilihat } from "./kabut";
import { fitMatrix, useMergedModels } from "./merged-model";
import { kotakDalamCermin } from "./pandangan-belakang";
import { playerMutable } from "./player/state";
import { daftarPramuat } from "./pramuat";
import { RUPA_BAHARU } from "./rupa";
import { VEHICLE_ROOT_Y } from "./scooter-layout";
import { Segera } from "./segera";

const TrafikBaharu = lazy(() => import("./realistik/TrafikBaharu"));
const NPC_COUNT = 8;
/** Kereta (tinggi 1.5 m) yang lebih kecil daripada ini pada skrin hanya titik dalam kabut. */
const PIKSEL_KERETA = 4;
const pusat = new Vector3();
daftarPramuat(CAR_MODELS);
const sizes = CAR_MODELS.map((url) => trafficCarSize(carModelPath(url)));

/** Kenderaan pemain, supaya trafik mengelilinginya semasa kurier menghantar. */
function kenderaanPemain(): KenderaanBerhenti {
  const { jalur } = useTunda.getState();
  // Lori Raju sedang menunda: trafik mengikut di belakangnya.
  if (jalur) return { ...tempatLori(jalur), heading: jalur.heading, ...carBody("lori"), dinaiki: true, bergerak: true };
  const { motor, onFoot } = playerMutable;
  const kind = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
  const badan = kind === "kereta" || kind === "van" || kind === "lori" ? carBody(kind) : { length: 2, width: 0.9 };
  const bergerak = !onFoot && Math.abs(motor.speed) > 1;
  return { x: motor.x, z: motor.z, heading: motor.heading, ...badan, dinaiki: !onFoot, bergerak };
}

/** Simulasi trafik satu bingkai, sama bagi kedua-dua rupa. Paparan hanya membaca hasilnya. */
export function useTrafficStep(count: number) {
  const [initial] = useState(() => generateNPCTraffic(count));
  const dataRef = useRef(initial);
  const paparRef = useRef(initial);
  const nextHorn = useRef(0);
  const bersama = useRef<ReturnType<typeof trafikBersama> | null>(null);
  const step = useCallback(
    (elapsed: number, delta: number) => {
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
              sisi: 0,
              serong: 0,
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
      // Dalam bilik online semua pemain melihat kereta yang sama; jalan yang dikosongkan ujian kekal tempatan.
      const saat = saatBersama();
      const parked = parkedTrafficIds();
      const kenderaan = kenderaanPemain();
      const adegan = useTunda.getState().jalur ? { player: kenderaan } : undefined;
      let updated: NPCTrafficVehicle[];
      if (saat !== null && !parked.size && list.length === count) {
        bersama.current ??= trafikBersama(count);
        updated = bersama.current(saat, {
          player: playerState.getPosition(),
          ...adegan,
          pedestrians: livePeds.current,
          kenderaan,
        });
      } else {
        // Kereta berjadual tidak membawa laju jelajah; selepas keluar bilik, trafik solo bermula semula.
        if (bersama.current && !parked.size) list = initial;
        bersama.current = null;
        updated = updateNPCTraffic(list, Math.min(delta, 0.05), {
          player: playerState.getPosition(),
          ...adegan,
          parked,
          pedestrians: livePeds.current,
          signalTime: saat ?? elapsed,
          kenderaan,
        });
      }
      updated.forEach((v, i) => {
        const lalu = list[i]?.position;
        const gerak = lalu ? Math.hypot(v.position.x - lalu.x, v.position.z - lalu.z) : 0;
        if (gerak < 3) langkahElak(v, gerak, kenderaan);
        else v.sisi = v.serong = 0;
      });
      // Pemandu yang dilanggar menekan hon. Dalam bilik online jadual kereta dikongsi, jadi ia tidak berhenti.
      for (const _ of kemasLanggar(updated, Math.min(delta, 0.05))) {
        worldAudio()?.note(392, 0.55, 0.06, 0.35);
        worldAudio()?.note(493, 0.53, 0.05, 0.37);
      }
      dataRef.current = updated;
      const papar = updated.map(denganSisi);
      const before = moves.length || paparRef.current.length !== papar.length ? papar : paparRef.current;
      paparRef.current = papar;
      setLiveTraffic(papar);
      // Jam kanvas bermula semula daripada sifar selepas menu rupa ringan.
      if (nextHorn.current - elapsed > 22) nextHorn.current = 0;
      for (const npc of updated) {
        if ((npc.blocked ?? 0) > 2.2 && elapsed > nextHorn.current) {
          nextHorn.current = elapsed + 12 + Math.random() * 10;
          worldAudio()?.note(392, 0.21, 0.056);
          worldAudio()?.note(493, 0.19, 0.045, 0.018);
        }
      }
      return { before, now: papar };
    },
    [count, initial],
  );
  return { initial, step };
}

function TrafficModels() {
  const originals = useMergedModels(CAR_MODELS);
  const angles = useRef<number[]>([]);
  const { initial, step } = useTrafficStep(NPC_COUNT);
  const meshRefs = useRef<(InstancedMesh | null)[]>([]);
  const matrix = useMemo(() => new Matrix4(), []);
  const bounds = useMemo(() => CAR_MODELS.map(() => new Box3()), []);
  const carBounds = useMemo(() => new Box3(), []);
  // Kapasiti instans: setiap model boleh memuat 2 kereta (8 NPC + 1 kereta ujian
  // `npc-ujian-*` yang dipindah/spawn melalui dev API). Tanpa ruang lebih, kereta
  // ke-9 melimpah slot dan tidak dirender (punca tangkapan sebelah-trafik 041c).
  const counts = useMemo(() => {
    const counts = Array.from(CAR_MODELS, () => 0);
    initial.forEach((_, i) => counts[carModelFor(i)]++);
    return counts.map((n) => n + 2);
  }, [initial]);

  const models = useMemo(
    () =>
      originals.map((source, i) =>
        trafficModel(carModelPath(CAR_MODELS[i]), counts[i], (source.material as MeshStandardMaterial).map),
      ),
    [originals, counts],
  );
  useEffect(
    () => () => {
      for (const m of models) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
    [models],
  );

  const view = useMemo(() => new Frustum(), []);
  useFrame(({ camera, clock, size }, delta) => {
    const { before: list, now: updated } = step(clock.elapsedTime, delta);

    // Kereta trafik tidak membuang bayang. Muat hanya instans yang terlihat,
    // supaya slot simpanan tidak melukis kereta tambahan di asalan.
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const box of bounds) box.makeEmpty();
    for (const mesh of meshRefs.current) if (mesh) mesh.count = 0;
    updated.forEach((npc, i) => {
      const modelIndex = carModelFor(i);
      const mesh = meshRefs.current[modelIndex];
      if (!mesh) return;
      const { x, z } = npc.position;
      const jauh = pikselDilihat(camera, pusat.set(x, 0.75, z), 1.5, size.height) < PIKSEL_KERETA;
      const model = models[modelIndex];
      const previous = list[i];
      const travelled = Math.hypot(x - previous.position.x, z - previous.position.z);
      angles.current[i] = ((angles.current[i] ?? 0) + travelled / model.r) % (2 * Math.PI);
      if (jauh) return;
      fitMatrix(model.box, { x, z, ...sizes[modelIndex], rotY: npc.heading }, matrix);
      matrix.elements[13] += VEHICLE_ROOT_Y;
      carBounds.copy(model.box).applyMatrix4(matrix);
      if (!view.intersectsBox(carBounds) && !kotakDalamCermin(carBounds)) return;
      model.motion.setXYZ(
        mesh.count,
        angles.current[i],
        // Lampu kecemasan: lampu belakang berkelip.
        npc.langgar ? Number(kelipKecemasan(npc)) : Number(npc.speed < previous.speed || npc.speed < 0.08),
        npc.turn !== undefined ? -0.52 : 0,
      );
      mesh.setMatrixAt(mesh.count++, matrix);
      bounds[modelIndex].union(carBounds);
    });
    // Julat instans bergerak setiap frame; sempadan yang lapuk boleh memotong trafik yang kelihatan.
    meshRefs.current.forEach((mesh, i) => {
      if (!mesh || bounds[i].isEmpty()) return;
      mesh.instanceMatrix.needsUpdate = true;
      models[i].motion.needsUpdate = true;
      mesh.boundingSphere ??= new Sphere();
      bounds[i].getBoundingSphere(mesh.boundingSphere);
    });
  });

  return (
    <group userData={{ noCastShadow: true }}>
      {models.map((m, i) => (
        <instancedMesh
          key={CAR_MODELS[i]}
          name={CAR_MODELS[i]}
          ref={(mesh) => {
            meshRefs.current[i] = mesh;
          }}
          args={[m.geometry, m.material, counts[i]]}
        />
      ))}
    </group>
  );
}

export function NPCTraffic() {
  if (RUPA_BAHARU)
    return (
      <Segera>
        <TrafikBaharu count={NPC_COUNT} />
      </Segera>
    );
  return (
    <Suspense fallback={null}>
      <TrafficModels />
    </Suspense>
  );
}
