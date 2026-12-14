import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useOccludedInstances } from "./camera-occlusion";
import type { destinationHouses } from "./kenney-building-model";
import type { MergedModel } from "./merged-model";

type Address = ReturnType<typeof destinationHouses>[number];
type Procedural = Address & { obstacle: number };

function workshop(h: Address): MergedModel {
  const large = h.kind === "industri";
  const parts: THREE.BufferGeometry[] = [];
  const add = (w: number, height: number, d: number, x: number, y: number, z: number, tint: string) => {
    const box = new THREE.BoxGeometry(w, height, d).toNonIndexed();
    box.translate(x, y, z);
    const color = new THREE.Color(tint);
    const rgb = new Float32Array(box.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) rgb.set([color.r, color.g, color.b], i);
    box.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
    parts.push(box);
  };
  add(h.w, h.h, h.d, 0, h.h / 2, 0, large ? "#87918a" : "#b58b71");
  add(h.w, 0.26, h.d, 0, h.h - 0.13, 0, "#36454a");
  const doors = large ? [-4.6, 0, 4.6] : [-2.2, 2.2];
  for (const x of doors) {
    for (let row = 0; row < 13; row++) {
      add(large ? 3.5 : 3.15, 0.206, 0.025, x, 0.11 + row * 0.22, h.d / 2, row % 2 ? "#65767b" : "#76868a");
    }
  }
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  geometry.computeBoundingBox();
  return {
    geometry,
    box: geometry.boundingBox ?? new THREE.Box3(),
    material: new THREE.MeshStandardMaterial({ vertexColors: true }),
  };
}

export function PremiseBuildings({ addresses }: { addresses: readonly Procedural[] }) {
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const models = useMemo(() => addresses.map(workshop), [addresses]);
  const indices = useMemo(() => addresses.map(({ obstacle }) => [obstacle]), [addresses]);
  useLayoutEffect(() => {
    addresses.forEach(({ x, z }, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(x, 0, z));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [addresses]);
  useOccludedInstances(meshes, indices, models);
  return addresses.map((h, i) => (
    <instancedMesh
      key={h.model}
      ref={(mesh) => {
        meshes.current[i] = mesh;
      }}
      args={[models[i].geometry, models[i].material, 1]}
    />
  ));
}
