import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { type Box3, Color, Frustum, type InstancedMesh, Matrix4 } from "three";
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
  // Hanya kelompok hiasan tanpa penyusunan semula oleh kamera.
  const decor = useRef<({ matrices: Matrix4[]; colors: Color[]; slots: number[] } | null)[]>([]);
  const projection = useMemo(() => new Matrix4(), []);
  const view = useMemo(() => new Frustum(), []);
  useLayoutEffect(() => {
    if (!enabled) return;
    const matrix = new Matrix4();
    bounds.current = models.map(({ box }, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return [];
      mesh.updateWorldMatrix(true, false);
      const compact = mesh.userData.noShadow && mesh.count > 8;
      const matrices: Matrix4[] = [];
      const colors: Color[] = [];
      decor.current[i] = compact ? { matrices, colors, slots: [] } : null;
      const boxes: Box3[] = [];
      for (let j = 0; j < mesh.count; j++) {
        mesh.getMatrixAt(j, matrix);
        if (compact) {
          matrices.push(matrix.clone());
          if (mesh.instanceColor) {
            const c = new Color();
            mesh.getColorAt(j, c);
            colors.push(c);
          }
        }
        const lot = box.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld));
        // Kekalkan pembuang bayang di luar skrin hingga unjuran di atas tanah.
        if (!mesh.userData.noShadow) {
          const tip = lot.max.clone().addScaledVector(SUN_OFFSET, -lot.max.y / SUN_OFFSET.y);
          lot.expandByPoint(tip);
        }
        boxes.push(compact ? lot.expandByScalar(0.24) : lot);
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
      if (!mesh) return;
      const group = decor.current[i];
      if (!group) {
        mesh.visible = boxes.some((box) => view.intersectsBox(box));
        return;
      }
      let count = 0;
      let changed = false;
      for (let j = 0; j < boxes.length; j++) {
        if (!view.intersectsBox(boxes[j])) continue;
        if (group.slots[count] !== j) {
          group.slots[count] = j;
          mesh.setMatrixAt(count, group.matrices[j]);
          if (mesh.instanceColor) mesh.setColorAt(count, group.colors[j]);
          changed = true;
        }
        count++;
      }
      mesh.visible = count > 0;
      mesh.count = count;
      if (changed) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    });
  });
}
