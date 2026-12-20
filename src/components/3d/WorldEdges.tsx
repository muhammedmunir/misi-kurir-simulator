import { FACTORY_BODY, INDUSTRIAL_AREA, INDUSTRIAL_ZONES, industrialGateWalls } from "@/world/industrial";
import { useFrame } from "@react-three/fiber";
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
import type { Placement } from "./city-blocks";
import { furnishLot, neighbourhoods } from "./neighbourhood";
import { ROAD_LINES, ROAD_WIDTH, WORLD_RING } from "./road-tiles";
import { useStaticVisibility } from "./static-visibility";
import { streetscape } from "./streetscape";

const edge = WORLD_RING + ROAD_WIDTH / 2;
const noShadow = { noShadow: true };

export function edgePlacements() {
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
        if (side === 1 && !industrialGateWalls().some(([min, max]) => z >= min + d / 2 && z <= max - d / 2)) return;
        add(`city-kit-roads/${model}`, x, z, w, h, d, turn);
      };
      place("construction-cone", -3, 0.65, 0.85, 0.65);
      place("construction-cone", 0, 0.65, 0.85, 0.65);
      place("road-sign-street", 3, 1.1, 2.1, 0.45);
    }
  }
  for (const [x, z, kind] of neighbourhoods) {
    for (const side of [-1, 1]) add("city-kit-suburban/tree-large", x + side * 9, z - 9, 5, 5.8, 5, side);
    if (kind === "parkir")
      for (const offset of [-6.25, 1.25, 3.75]) add("car-kit/sedan", x + offset, z - 4.55, 1.8, 1.45, 4.5);
    if (kind === "kedai" || kind === "gerai") add("city-kit-suburban/tree-small", x + 8, z + 6, 3, 4, 3);
  }
  return placements;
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

  const { maxX, minZ, maxZ } = INDUSTRIAL_AREA;
  box(25, 0.04, minZ + 250, 188.5, 0.015, (minZ - 250) / 2, "#386978");
  box(25, 0.04, 250 - maxZ, 188.5, 0.015, (maxZ + 250) / 2, "#386978");
  box(maxX - edge, 0.02, maxZ - minZ, (edge + maxX) / 2, -0.004, (minZ + maxZ) / 2, "#898a7e");

  function fence(x0: number, z0: number, x1: number, z1: number) {
    const alongX = z0 === z1;
    const length = Math.abs(alongX ? x1 - x0 : z1 - z0);
    const sections = Math.ceil(length / 6);
    for (let i = 0; i <= sections; i++) {
      const t = i / sections;
      box(0.18, 1.05, 0.18, x0 + (x1 - x0) * t, 0.525, z0 + (z1 - z0) * t, "#657172");
    }
    for (const y of [0.42, 0.8]) {
      box(alongX ? length : 0.11, 0.15, alongX ? 0.11 : length, (x0 + x1) / 2, y, (z0 + z1) / 2, "#aab1a7");
    }
  }
  for (const [a, b] of industrialGateWalls()) fence(170.5, a, 170.5, b);
  for (const z of [minZ, maxZ]) fence(170.5, z, maxX, z);
  fence(maxX, minZ, maxX, maxZ);

  const { width, height, depth } = FACTORY_BODY;
  const finishes = ["#9f866a", "#a8b5af", "#ad8d76"];
  INDUSTRIAL_ZONES.forEach(({ lot, parking }, i) => {
    if (!lot || !parking) return;
    const { x, z } = lot;
    const front = z - depth / 2;
    box(width, height, depth, x, height / 2, z, finishes[i]);
    box(width + 0.5, 0.38, depth + 0.5, x, height - 0.19, z, "#3c4947");
    box(5.6, 4.35, 0.18, x, 2.175, front - 0.09, "#303935");
    for (let row = 0; row < 9; row++) {
      box(5.1, 0.42, 0.08, x, 0.32 + row * 0.45, front - 0.19, "#68736e");
    }
    box(7.2, 0.22, 1.4, x, 4.45, front - 0.6, "#c6924a");
    for (const side of [-1, 1]) {
      box(0.11, 0.01, parking.halfZ * 2, x + side * parking.halfX, 0.018, parking.z, "#ebc77a");
      box(0.24, 0.85, 0.24, x + side * 3.2, 0.425, front - 0.42, "#c6924a");
    }
    for (const offset of [0, 0.68]) {
      box(0.51, 0.74, 0.51, x + 7 + offset, 0.37, front - 1.1, "#786848");
    }
  });
  for (let i = 0; i < 12; i++) {
    const z = -191 + i * 34;
    const x = -205 - Math.sin(i * 2) * 7;
    paint(
      new SphereGeometry(1, 10, 5).scale(27, 6 + (i % 3) * 4, 29).translate(x, -0.7, z),
      i % 2 ? "#727c46" : "#667744",
    );
  }
  for (const [x, z, kind] of neighbourhoods) {
    furnishLot(kind, (g, c) => paint(g.translate(x, 0, z), c));
  }
  return mergeParts(parts);
}

const palmRows = 5;
const palmColumns = 32;

function Palms() {
  const crowns = useRef<(InstancedMesh | null)[]>([]);
  const palm = useMemo(() => streetscape("tree-coconut"), []);
  const far = useMemo(() => streetscape("tree-coconut", true), []);
  // Seluruh kebun di selatan berkongsi satu kelompok dan satu bahan.
  useFrame(({ camera }) => {
    const mesh = crowns.current[0];
    if (!mesh) return;
    const distance = edge + 11 - camera.position.z;
    if (distance > 125) mesh.geometry = far.geometry;
    else if (distance < 115) mesh.geometry = palm.geometry;
  });
  useEffect(
    () => () => {
      far.geometry.dispose();
      far.material.dispose();
      palm.geometry.dispose();
      palm.material.dispose();
    },
    [palm, far],
  );
  useLayoutEffect(() => {
    const crownMesh = crowns.current[0];
    if (!crownMesh) return;
    const transform = new Object3D();
    for (let row = 0; row < palmRows; row++) {
      for (let col = 0; col < palmColumns; col++) {
        const index = row * palmColumns + col;
        const x = -160 + col * 10;
        const z = edge + 11 + row * 11;
        const height = 3.8 + ((col + row) % 4) * 0.4;
        transform.position.set(x, 0, z);
        transform.scale.set(1, height / 4.18, 1);
        transform.rotation.y = col * 0.3;
        transform.updateMatrix();
        crownMesh.setMatrixAt(index, transform.matrix);
      }
    }
    crownMesh.count = palmRows * palmColumns;
    crownMesh.instanceMatrix.needsUpdate = true;
    crownMesh.computeBoundingSphere();
  }, []);
  const models = useMemo(() => [palm], [palm]);
  useStaticVisibility(crowns, models);
  return (
    <instancedMesh
      ref={(mesh) => {
        crowns.current[0] = mesh;
      }}
      args={[palm.geometry, palm.material, palmRows * palmColumns]}
      userData={noShadow}
    />
  );
}

export function WorldEdges() {
  const terrain = useMemo(terrainGeometry, []);
  useEffect(() => () => terrain.dispose(), [terrain]);
  return (
    <>
      <mesh geometry={terrain} userData={noShadow}>
        <meshStandardMaterial vertexColors roughness={0.87} />
      </mesh>
      <Palms />
    </>
  );
}
