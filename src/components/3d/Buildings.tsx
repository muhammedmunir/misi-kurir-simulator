import { useFrame } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useOccludedInstances } from "./camera-occlusion";
import { type BuildingLot, buildingLayout } from "./city-layout";
import { commercialBuildingModel } from "./kenney-building-model";
import { fitMatrix, useMergedModels, windowMaterial } from "./merged-model";
import { useStaticVisibility } from "./static-visibility";

const lotsByModel = new Map<string, (BuildingLot & { obstacle: number })[]>();
buildingLayout().forEach((lot, i) => {
  const name = commercialBuildingModel(lot.height, i);
  const lots = lotsByModel.get(name);
  const instance = { ...lot, obstacle: i };
  if (lots) lots.push(instance);
  else lotsByModel.set(name, [instance]);
});
const batches = Array.from(lotsByModel);
const obstacles = batches.map(([, lots]) => lots.map(({ obstacle }) => obstacle));
const urls = batches.map(([name]) => `/models/city-kit-commercial/${name}.glb`);
const skylineUrls = ["/models/city-kit-commercial/low-detail-building-j.glb"];

// Tukar seluruh kelompok supaya indeks halangan bagi model dekat tidak berubah.
function Skyline({ meshes }: { meshes: { current: (THREE.InstancedMesh | null)[] } }) {
  const [model] = useMergedModels(skylineUrls);
  const far = useRef<THREE.InstancedMesh>(null);
  const transforms = useMemo(
    () =>
      batches.map(([, lots]) =>
        lots.map(({ x, z, width: w, height: h, depth: d }) => fitMatrix(model.box, { x, z, w, h, d })),
      ),
    [model],
  );
  const dirty = useRef(true);
  useFrame(({ camera }) => {
    const skyline = far.current;
    if (!skyline) return;
    const { x, z } = camera.position;
    for (let i = 0; i < batches.length; i++) {
      const mesh = meshes.current[i];
      if (!mesh) continue;
      const range = mesh.visible ? 85 : 78;
      const near = batches[i][1].some((lot) => (lot.x - x) ** 2 + (lot.z - z) ** 2 < range * range);
      if (mesh.visible !== near) {
        mesh.visible = near;
        dirty.current = true;
      }
    }
    if (!dirty.current) return;
    dirty.current = false;
    let count = 0;
    transforms.forEach((group, i) => {
      if (!meshes.current[i]?.visible) {
        for (const matrix of group) skyline.setMatrixAt(count++, matrix);
      }
    });
    skyline.count = count;
    skyline.visible = count > 0;
    skyline.instanceMatrix.needsUpdate = true;
    skyline.computeBoundingSphere();
  });
  return <instancedMesh ref={far} args={[model.geometry, windowMaterial(model.material), transforms.flat().length]} />;
}

function CommercialBuildings() {
  const models = useMergedModels(urls);
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);

  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4();
    batches.forEach(([, lots], i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      lots.forEach(({ x, z, width: w, height: h, depth: d }, j) => {
        mesh.setMatrixAt(j, fitMatrix(models[i].box, { x, z, w, h, d }, matrix));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [models]);
  useStaticVisibility(meshes, models, !window.matchMedia("(pointer: coarse)").matches);
  useOccludedInstances(meshes, obstacles, models);

  return (
    <>
      {window.matchMedia("(pointer: coarse)").matches && <Skyline meshes={meshes} />}
      {batches.map(([name, lots], i) => (
        <instancedMesh
          key={name}
          ref={(mesh) => {
            meshes.current[i] = mesh;
          }}
          args={[models[i].geometry, windowMaterial(models[i].material), lots.length]}
        />
      ))}
    </>
  );
}

export function Buildings() {
  return (
    <Suspense fallback={null}>
      <CommercialBuildings />
    </Suspense>
  );
}
