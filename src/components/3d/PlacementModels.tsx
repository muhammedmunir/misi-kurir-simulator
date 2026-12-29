import { redSignal } from "@/lib/npc-traffic";
import { saatBersama } from "@/lib/online-jam";
import { useFrame } from "@react-three/fiber";
import { lazy, useLayoutEffect, useMemo, useRef } from "react";
import { Color, type InstancedMesh, Matrix4 } from "three";
import { useOccludedInstances } from "./camera-occlusion";
import { trafficModel } from "./car-geometry";
import type { Placement } from "./city-blocks";
import { vehicleFinish } from "./finishes";
import { fitMatrix, useMergedModels, windowMaterial } from "./merged-model";
import { MODEL_MOTOR } from "./motor-parkir";
import { RUPA_BAHARU } from "./rupa";
import { Segera } from "./segera";
import { useStaticVisibility } from "./static-visibility";
import { breeze, redEast, streetscape } from "./streetscape";

export function batchPlacements(placements: readonly Placement[], firstObstacle?: number) {
  const byModel = new Map<string, { placements: Placement[]; obstacles: number[] }>();
  let obstacle = firstObstacle ?? -1;
  for (const p of placements) {
    let batch = byModel.get(p.model);
    if (!batch) {
      batch = { placements: [], obstacles: [] };
      byModel.set(p.model, batch);
    }
    batch.placements.push(p);
    if (firstObstacle !== undefined && p.solid && p.h >= 2) batch.obstacles.push(obstacle++);
  }
  const batches = [...byModel];
  return {
    batches,
    urls: batches.map(([model]) => `/models/${model}.glb`),
    obstacles: batches.map(([, batch]) => batch.obstacles),
  };
}

type Batches = ReturnType<typeof batchPlacements>;
const KeretaParkir = lazy(() => import("./realistik/KeretaParkir"));
const MotorParkir = lazy(() => import("./realistik/MotorParkir"));

/** Rupa baharu melukis kereta dan motosikal parkir dengan armadanya sendiri; pelanggar dan indeks lain tidak berubah. */
function withoutCars({ batches, urls, obstacles }: Batches) {
  const car = batches.map(([model]) => /^(car-kit\/(?!box$)|scooter\/)/.test(model));
  return {
    rest: {
      batches: batches.filter((_, i) => !car[i]),
      urls: urls.filter((_, i) => !car[i]),
      obstacles: obstacles.filter((_, i) => !car[i]),
    },
    cars: batches.flatMap(([model, batch], i) => (car[i] && model !== MODEL_MOTOR ? batch.placements : [])),
    motors: batches.flatMap(([model, batch]) => (model === MODEL_MOTOR ? batch.placements : [])),
  };
}

export function PlacementModels({ data }: { data: Batches }) {
  const { rest, cars, motors } = useMemo(
    () => (RUPA_BAHARU ? withoutCars(data) : { rest: data, cars: [], motors: [] }),
    [data],
  );
  return (
    <>
      <StaticModels data={rest} />
      {cars.length > 0 && (
        <Segera>
          <KeretaParkir cars={cars} />
        </Segera>
      )}
      {motors.length > 0 && (
        <Segera>
          <MotorParkir motor={motors} />
        </Segera>
      )}
    </>
  );
}

function StaticModels({ data }: { data: Batches }) {
  const { batches, urls, obstacles } = data;
  const originals = useMergedModels(urls);
  useFrame(({ clock }) => {
    breeze.value = clock.elapsedTime * 1.64;
    redEast.value = Number(redSignal("x", saatBersama() ?? clock.elapsedTime));
  });
  const models = useMemo(
    () =>
      originals.map((model, i) => {
        const kind = urls[i].split("/").pop()?.replace(".glb", "") ?? "";
        if (urls[i].includes("/car-kit/") && kind !== "box") {
          const parked = trafficModel(`car-kit/${kind}`, 1);
          parked.geometry.deleteAttribute("motion");
          // Model trafik menggunakan atribut gerakan per instans, kereta parkir tidak.
          parked.geometry.deleteAttribute("axle");
          parked.material.onBeforeCompile = vehicleFinish;
          return parked;
        }
        return [
          "box",
          "construction-cone",
          "detail-parasol-a",
          "fence-low",
          "tree-large",
          "tree-small",
          "traffic-light",
          "electricity-pole",
          "road-sign-street",
          "dumpster",
          "delivery-scooter",
        ].includes(kind)
          ? streetscape(kind)
          : model;
      }),
    [originals, urls],
  );
  useLayoutEffect(
    () => () =>
      models.forEach((model, i) => {
        if (model !== originals[i]) {
          model.geometry.dispose();
          model.material.dispose();
        }
      }),
    [models, originals],
  );
  const meshes = useRef<(InstancedMesh | null)[]>([]);
  const occluders = useRef<(InstancedMesh | null)[]>([]);

  useLayoutEffect(() => {
    const matrix = new Matrix4();
    batches.forEach(([, batch], i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      // Bingkai terdahulu mungkin hanya memuat sebahagian instans yang kelihatan.
      mesh.count = batch.placements.length;
      const tree = batch.placements[0].model.includes("/tree-");
      batch.placements.forEach((p, j) => {
        // Variasi tetap mengikut lot. Tapak pokok kekal pada kedudukan asal.
        const slot = Math.abs(Math.round(p.x * 31 + p.z * 17)) % 7;
        const target = tree
          ? {
              ...p,
              w: p.w * (1.04 + 0.045 * slot),
              d: p.d * (1.26 - 0.045 * slot),
              h: p.h * (0.86 + 0.045 * slot),
              rotY: p.rotY + slot * 0.76,
            }
          : p;
        fitMatrix(models[i].box, target, matrix);
        if (p.model.endsWith("road-sign-street") || p.model.endsWith("electricity-pole"))
          matrix.makeRotationY(p.rotY).setPosition(p.x, 0, p.z);
        mesh.setMatrixAt(j, matrix);
        if (tree) mesh.setColorAt(j, new Color(["#d5dbaf", "#f2e0a2", "#b7c9aa", "#bfdbcc"][slot % 4]));
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [batches, models]);

  useStaticVisibility(meshes, models);
  useOccludedInstances(occluders, obstacles, models);

  return batches.map(([model, batch], i) => (
    <instancedMesh
      key={model}
      name={model}
      ref={(mesh) => {
        meshes.current[i] = mesh;
        if (obstacles[i].length) occluders.current[i] = mesh;
      }}
      args={[
        models[i].geometry,
        model.startsWith("city-kit-suburban/building-type-")
          ? windowMaterial(models[i].material, model === "city-kit-suburban/building-type-m")
          : models[i].material,
        batch.placements.length,
      ]}
      userData={obstacles[i].length ? undefined : { noShadow: true }}
      castShadow={obstacles[i].length > 0}
      receiveShadow={obstacles[i].length > 0}
    />
  ));
}
