import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { type Box3, Color, Fog, Frustum, type InstancedMesh, Matrix4 } from "three";
import { SUN_OFFSET, sunlightView } from "./Atmosphere";
import type { MergedModel } from "./merged-model";
import { kotakDalamCermin } from "./pandangan-belakang";
import { RUPA_BAHARU } from "./rupa";
import { behindWall } from "./wall-visibility";

/** Tulis semula semua lot dalam susunan asal. */
export function restoreInstances(mesh: InstancedMesh, matrices: readonly Matrix4[], colors: readonly Color[]) {
  mesh.count = matrices.length;
  for (const [j, matrix] of matrices.entries()) mesh.setMatrixAt(j, matrix);
  for (const [j, color] of colors.entries()) mesh.setColorAt(j, color);
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

// Sfera satu kelompok boleh meliputi seluruh bandar walaupun setiap lot di luar
// pandangan. Simpan kotak asal sebelum useOccludedInstances menyusun semula lot.
export function useStaticVisibility(
  meshes: { current: (InstancedMesh | null)[] },
  models: readonly MergedModel[],
  enabled = true,
) {
  const walls = useRef<{ batch: number; box: Box3 }[]>([]);
  const surfaces = useRef<Box3[][]>([]);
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
    walls.current = [];
    bounds.current = models.map(({ box, solidCore }, i) => {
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
      const visible: Box3[] = [];
      surfaces.current[i] = visible;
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
        matrix.premultiply(mesh.matrixWorld);
        const lot = box.clone().applyMatrix4(matrix);
        visible.push(lot.clone().expandByScalar(0.24));
        // Kotak sejajar paksi hanya mewakili dinding pada putaran suku bulatan.
        const e = matrix.elements;
        if (solidCore && compact && (Math.abs(e[0]) + Math.abs(e[10]) < 1e-5 || Math.abs(e[2]) + Math.abs(e[8]) < 1e-5))
          walls.current.push({ batch: i, box: solidCore.clone().applyMatrix4(matrix).expandByScalar(-0.02) });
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
      // Suspense dan StrictMode memasang semula kesan ini. Pulangkan senarai penuh dahulu,
      // jika tidak lot yang sedang di luar pandangan tidak dibaca lagi dan hilang selamanya.
      for (const [i, group] of packed.current.entries()) {
        const mesh = meshes.current[i];
        if (group && mesh) restoreInstances(mesh, group.matrices, group.colors);
      }
    };
  }, [models, meshes, enabled]);
  useFrame(({ camera, scene }) => {
    if (!enabled) return;
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const eye = camera.position;
    // Four side planes, then far and near. Beyond linear fog the surface is
    // entirely horizon colour. Leave the actual camera and sky dome alone.
    if (scene.fog instanceof Fog) {
      const far = view.planes[4];
      far.constant -= Math.max(0, far.distanceToPoint(eye) - scene.fog.far);
    }
    const nearby = walls.current.filter(({ batch, box }) => {
      const group = packed.current[batch];
      const mesh = meshes.current[batch];
      return (
        group &&
        mesh &&
        !group.split &&
        group.version === mesh.instanceMatrix.version &&
        box.distanceToPoint(eye) < 65 &&
        view.intersectsBox(box)
      );
    });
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
        mesh.visible = boxes.some(
          (box) => view.intersectsBox(box) || kotakDalamCermin(box) || (RUPA_BAHARU && sunlightView.intersectsBox(box)),
        );
        return;
      }
      let count = 0;
      let changed = false;
      const shadows = mesh.castShadow && !mesh.userData.noShadow;
      for (let pass = shadows ? 0 : 1; pass < 2; pass++) {
        for (let j = 0; j < boxes.length; j++) {
          if (shadows && sunlightView.intersectsBox(boxes[j]) !== (pass === 0)) continue;
          const target = pass === 0 ? boxes[j] : surfaces.current[i][j];
          // Matahari rupa baharu bergerak: bayang boleh datang dari lot di luar pandangan.
          const dalamCermin = kotakDalamCermin(target);
          if (!(RUPA_BAHARU && pass === 0) && !dalamCermin && !view.intersectsBox(target)) continue;
          if (pass === 1 && !dalamCermin && nearby.some(({ box }) => behindWall(eye, target, box))) continue;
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
