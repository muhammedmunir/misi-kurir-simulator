import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { type Box3, Color, Frustum, type InstancedMesh, Matrix4 } from "three";
import { SUN_OFFSET, sunlightView } from "./Atmosphere";
import type { MergedModel } from "./merged-model";

// Sfera satu kelompok boleh meliputi seluruh bandar walaupun setiap lot di luar
// pandangan. Simpan kotak asal sebelum useOccludedInstances menyusun semula lot.
export function useStaticVisibility(
  meshes: { current: (InstancedMesh | null)[] },
  models: readonly MergedModel[],
  enabled = true,
) {
  const bounds = useRef<Box3[][]>([]);
  // Simpan susunan asal bagi kelompok besar. Kamera boleh mengambil alih
  // susunan penimbal apabila sebahagian bangunan perlu dipudarkan.
  const packed = useRef<
    ({
      matrices: Matrix4[];
      colors: Color[];
      slots: number[];
      version: number;
      split: boolean;
      casters: number;
    } | null)[]
  >([]);
  const projection = useMemo(() => new Matrix4(), []);
  const view = useMemo(() => new Frustum(), []);
  useLayoutEffect(() => {
    if (!enabled) return;
    const matrix = new Matrix4();
    const cleanup: (() => void)[] = [];
    bounds.current = models.map(({ box }, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return [];
      mesh.updateWorldMatrix(true, false);
      const compact = mesh.count > 1;
      const matrices: Matrix4[] = [];
      const colors: Color[] = [];
      packed.current[i] = compact
        ? { matrices, colors, slots: [], version: mesh.instanceMatrix.version, split: false, casters: 0 }
        : null;
      const group = packed.current[i];
      if (group && !mesh.userData.noShadow) {
        // Lot yang memasuki peta bayang disusun di hadapan penimbal warna.
        const before = mesh.onBeforeShadow;
        const after = mesh.onAfterShadow;
        let total = 0;
        mesh.onBeforeShadow = () => {
          total = mesh.count;
          if (!group.split && group.version === mesh.instanceMatrix.version) mesh.count = group.casters;
        };
        mesh.onAfterShadow = () => {
          mesh.count = total;
        };
        cleanup.push(() => {
          mesh.onBeforeShadow = before;
          mesh.onAfterShadow = after;
        });
      }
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
    return () => {
      for (const reset of cleanup) reset();
    };
  }, [models, meshes, enabled]);
  useFrame(({ camera }) => {
    if (!enabled) return;
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    bounds.current.forEach((boxes, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      const group = packed.current[i];
      // useOccludedInstances menulis susunan penuh setiap kali senarai
      // penghalang berubah. Jangan tindih susunan separa legap itu.
      if (group && group.version !== mesh.instanceMatrix.version) {
        group.slots.length = 0;
        group.split = mesh.count !== boxes.length;
        group.version = mesh.instanceMatrix.version;
      }
      if (!group || group.split) {
        mesh.visible = boxes.some((box) => view.intersectsBox(box));
        return;
      }
      let count = 0;
      let changed = false;
      const shadows = mesh.castShadow && !mesh.userData.noShadow;
      for (let pass = shadows ? 0 : 1; pass < 2; pass++) {
        for (let j = 0; j < boxes.length; j++) {
          if (shadows && sunlightView.intersectsBox(boxes[j]) !== (pass === 0)) continue;
          if (!view.intersectsBox(boxes[j])) continue;
          if (group.slots[count] !== j) {
            group.slots[count] = j;
            mesh.setMatrixAt(count, group.matrices[j]);
            if (mesh.instanceColor) mesh.setColorAt(count, group.colors[j]);
            changed = true;
          }
          count++;
        }
        if (pass === 0) group.casters = count;
      }
      mesh.visible = count > 0;
      mesh.count = count;
      if (changed) {
        mesh.instanceMatrix.needsUpdate = true;
        group.version = mesh.instanceMatrix.version;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    });
  });
}
