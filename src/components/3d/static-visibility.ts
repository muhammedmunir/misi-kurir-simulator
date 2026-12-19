import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { type Box3, Frustum, type InstancedMesh, Matrix4 } from "three";
import { SUN_OFFSET } from "./Atmosphere";
import type { MergedModel } from "./merged-model";

// Sfera satu kelompok boleh meliputi seluruh bandar walaupun setiap lot di luar
// pandangan. Simpan kotak asal sebelum useOccludedInstances menyusun semula lot.
export function useStaticVisibility(
  meshes: { current: (InstancedMesh | null)[] },
  models: readonly MergedModel[],
  enabled = true,
) {
  const bounds = useRef<Box3[][]>([]);
  const projection = useMemo(() => new Matrix4(), []);
  const view = useMemo(() => new Frustum(), []);
  useLayoutEffect(() => {
    if (!enabled) return;
    const matrix = new Matrix4();
    bounds.current = models.map(({ box }, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return [];
      mesh.updateWorldMatrix(true, false);
      const boxes: Box3[] = [];
      for (let j = 0; j < mesh.count; j++) {
        mesh.getMatrixAt(j, matrix);
        const lot = box.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld));
        // Kekalkan pembuang bayang di luar skrin hingga unjuran di atas tanah.
        if (!mesh.userData.noShadow) {
          const tip = lot.max.clone().addScaledVector(SUN_OFFSET, -lot.max.y / SUN_OFFSET.y);
          lot.expandByPoint(tip);
        }
        boxes.push(lot);
      }
      return boxes;
    });
  }, [models, meshes, enabled]);
  useFrame(({ camera }) => {
    if (!enabled) return;
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    bounds.current.forEach((boxes, i) => {
      const mesh = meshes.current[i];
      if (mesh) mesh.visible = boxes.some((box) => view.intersectsBox(box));
    });
  });
}
