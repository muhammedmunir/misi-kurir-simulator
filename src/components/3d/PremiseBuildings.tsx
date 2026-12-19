import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useOccludedInstances } from "./camera-occlusion";
import { bakeShade, grainNormals } from "./finishes";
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
  // Rangka beralun, sengkuap dan dok mengikut lebar pintu.
  const face = h.d / 2;
  for (let i = 0; i <= 32; i++) {
    const x = (i / 32 - 0.5) * (h.w - 0.1);
    add(0.062, h.h - 3.1, 0.074, x, (h.h + 2.76) / 2, face, "#a6b3ae");
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++)
      add(0.078, h.h - 0.3, 0.052, (side * h.w) / 2, h.h / 2, h.d * (i / 18 - 0.5), "#aab2a8");
    add(0.22, h.h, 0.24, side * (h.w / 2 - 0.12), h.h / 2, face, "#36454a");
  }
  for (const x of doors) {
    for (const side of [-1, 1]) add(0.142, 2.94, 0.15, x + side * (large ? 1.8 : 1.62), 1.47, face, "#344954");
    add(large ? 3.7 : 3.3, 0.13, 0.6, x, 2.94, face + 0.22, "#2c5356");
    add(large ? 3.51 : 3.1, 0.186, 0.64, x, 0.093, face + 0.25, "#919087");
    add(large ? 3.44 : 3, 0.046, 0.06, x, 0.15, face + 0.56, "#e9b55d");
    add(3, 0.55, 0.14, x, h.h - 0.93, face + 0.069, "#48677a");
    for (const dx of [-1, 0, 1]) add(0.055, 0.62, 0.091, x + dx, h.h - 0.93, face + 0.13, "#d4ddd4");
  }
  add(h.w + 0.44, 0.18, h.d + 0.52, 0, h.h, 0, "#485658");
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  bakeShade(geometry);
  geometry.computeBoundingBox();
  return {
    geometry,
    box: geometry.boundingBox ?? new THREE.Box3(),
    material: new THREE.MeshStandardMaterial({
      vertexColors: true,
      normalMap: grainNormals,
      roughness: 0.66,
      metalness: 0.19,
    }),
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
