import { useLayoutEffect, useMemo, useRef } from "react";
import { Color, IcosahedronGeometry, type InstancedMesh, Matrix4 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useOccludedInstances } from "./camera-occlusion";
import type { Placement } from "./city-blocks";
import { type MergedModel, fitMatrix, useMergedModels, windowMaterial } from "./merged-model";
import { useStaticVisibility } from "./static-visibility";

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

// Dua gugus sampingan berkongsi jalur hijau atlas pokok dan kelompok asal.
function treeCrown(model: MergedModel) {
  const { geometry, box } = model;
  const top = box.max.y;
  const lobes = [-1, 1].map((side) => {
    const leaf = new IcosahedronGeometry(1, 0);
    const uv = leaf.getAttribute("uv");
    const p = leaf.getAttribute("position");
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.219, 0.87 - 0.085 * p.getY(i));
    // Normal jejari melicinkan sambungan muka tanpa segi tiga tambahan.
    leaf.setAttribute("normal", p.clone());
    return leaf
      .scale(0.103, side > 0 ? 0.17 : 0.13, 0.101)
      .translate(side * 0.092, top - (side > 0 ? 0.205 : 0.27), side * 0.052);
  });
  const crown = mergeGeometries([geometry, ...lobes]);
  crown.computeBoundingBox();
  return { ...model, geometry: crown, box: crown.boundingBox ?? box };
}

export function PlacementModels({ data }: { data: ReturnType<typeof batchPlacements> }) {
  const { batches, urls, obstacles } = data;
  const originals = useMergedModels(urls);
  const models = useMemo(
    () => originals.map((model, i) => (urls[i].includes("/tree-") ? treeCrown(model) : model)),
    [originals, urls],
  );
  useLayoutEffect(
    () => () =>
      models.forEach((model, i) => {
        if (model !== originals[i]) model.geometry.dispose();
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
