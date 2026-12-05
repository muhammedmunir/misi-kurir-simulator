import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  Float32BufferAttribute,
  type InstancedMesh,
  Object3D,
  SphereGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PlacementModels, batchPlacements } from "./PlacementModels";
import type { Placement } from "./city-blocks";
import { ROAD_LINES, ROAD_WIDTH, WORLD_RING } from "./road-tiles";

const edge = WORLD_RING + ROAD_WIDTH / 2;
const noShadow = { noShadow: true };

function edgePlacements() {
  const placements: Placement[] = [];
  function add(model: string, x: number, z: number, w: number, h: number, d: number, rotY = 0) {
    placements.push({ model, x, z, w, h, d, rotY, solid: false });
  }
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 39; col++) {
      const large = (col + 2 * row) % 3 !== 0;
      const x = -168 + col * 9 + (row % 2) * 4 + Math.sin(col * 7 + row) * 2;
      const z = -edge - 10 - row * 10 + Math.cos(col * 3 + row) * 2;
      add(`city-kit-suburban/tree-${large ? "large" : "small"}`, x, z, large ? 9 : 5, large ? 10 : 6, large ? 9 : 5);
    }
  }
  for (const line of ROAD_LINES) {
    for (let side = 0; side < 4; side++) {
      const turn = side * (Math.PI / 2);
      const place = (model: string, offset: number, w: number, h: number, d: number) => {
        const a = line + offset;
        const b = edge + 1.6;
        const positions = [
          [a, b],
          [b, -a],
          [-a, -b],
          [-b, a],
        ];
        const [x, z] = positions[side];
        add(`city-kit-roads/${model}`, x, z, w, h, d, turn);
      };
      place("construction-cone", -3, 0.65, 0.85, 0.65);
      place("construction-cone", 0, 0.65, 0.85, 0.65);
      place("road-sign-street", 3, 1.1, 2.1, 0.45);
    }
  }
  return batchPlacements(placements);
}

function paintGeometry(geometry: BufferGeometry, hex: string) {
  const color = new Color(hex);
  const colors = new Float32Array(geometry.getAttribute("position").count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geometry;
}

function mergeParts(parts: BufferGeometry[]) {
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

function terrainGeometry() {
  const parts: BufferGeometry[] = [];
  const paint = (geometry: BufferGeometry, hex: string) => parts.push(paintGeometry(geometry, hex));
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string) =>
    paint(new BoxGeometry(w, h, d).translate(x, y, z), color);

  box(25, 0.04, 500, 188.5, 0.015, 0, "#386978");
  for (let z = -168; z <= 168; z += 6) box(0.18, 0.9, 0.18, 170.5, 0.45, z, "#657172");
  for (const y of [0.42, 0.8]) box(0.11, 0.15, 338, 170.5, y, 0, "#aab1a7");
  for (let i = 0; i < 12; i++) {
    const z = -191 + i * 34;
    const x = -205 - Math.sin(i * 2) * 7;
    paint(
      new SphereGeometry(1, 10, 5).scale(27, 6 + (i % 3) * 4, 29).translate(x, -0.7, z),
      i % 2 ? "#727c46" : "#667744",
    );
  }
  return mergeParts(parts);
}

const palmRows = 5;
const palmColumns = 32;

function palmCrownGeometry() {
  return mergeParts(
    Array.from({ length: 6 }, (_, leaf) =>
      paintGeometry(
        new BoxGeometry(2.6, 0.1, 0.64)
          .rotateZ(-0.24)
          .translate(1.05, 0, 0)
          .rotateY((leaf * Math.PI) / 3),
        leaf % 2 ? "#57762f" : "#3f622d",
      ),
    ),
  );
}

function Palms() {
  const trunks = useRef<InstancedMesh>(null);
  const crowns = useRef<InstancedMesh>(null);
  const crown = useMemo(palmCrownGeometry, []);
  useEffect(() => () => crown.dispose(), [crown]);
  useLayoutEffect(() => {
    const trunkMesh = trunks.current;
    const crownMesh = crowns.current;
    if (!trunkMesh || !crownMesh) return;
    const transform = new Object3D();
    for (let row = 0; row < palmRows; row++) {
      for (let col = 0; col < palmColumns; col++) {
        const index = row * palmColumns + col;
        const x = -160 + col * 10;
        const z = edge + 11 + row * 11;
        const height = 3.8 + ((col + row) % 4) * 0.4;
        transform.position.set(x, height / 2, z);
        transform.scale.set(1, height, 1);
        transform.rotation.y = 0;
        transform.updateMatrix();
        trunkMesh.setMatrixAt(index, transform.matrix);
        transform.position.y = height;
        transform.scale.y = 1;
        transform.rotation.y = col * 0.3;
        transform.updateMatrix();
        crownMesh.setMatrixAt(index, transform.matrix);
      }
    }
    for (const mesh of [trunkMesh, crownMesh]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, []);
  return (
    <>
      <instancedMesh ref={trunks} args={[undefined, undefined, palmRows * palmColumns]} userData={noShadow}>
        <cylinderGeometry args={[0.14, 0.24, 1, 5]} />
        <meshStandardMaterial color="#716043" roughness={0.87} />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[crown, undefined, palmRows * palmColumns]} userData={noShadow}>
        <meshStandardMaterial vertexColors roughness={0.87} />
      </instancedMesh>
    </>
  );
}

const placements = edgePlacements();

export function WorldEdges() {
  const terrain = useMemo(terrainGeometry, []);
  useEffect(() => () => terrain.dispose(), [terrain]);
  return (
    <>
      <mesh geometry={terrain} userData={noShadow}>
        <meshStandardMaterial vertexColors roughness={0.87} />
      </mesh>
      <Palms />
      <PlacementModels data={placements} />
    </>
  );
}
