import { INDUSTRIAL_AREA, industrialGateWalls } from "@/world/industrial";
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
import { Factories } from "./Factories";
import { furnishLot, neighbourhoods } from "./neighbourhood";
import { ROAD_WIDTH, WORLD_RING } from "./road-tiles";
import { RUPA_BAHARU } from "./rupa";
import { useStaticVisibility } from "./static-visibility";
import { streetscape } from "./streetscape";

const edge = WORLD_RING + ROAD_WIDTH / 2;
const noShadow = { noShadow: true };
/** Alas rata padang dan petak parkir dalam perabot lot. */
const LOT_GROUND = new Set(["#73984f", "#727978", "#c89a67"]);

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
  if (!RUPA_BAHARU) land();
  /** Tanah, sungai dan bukit asal; rupa baharu melukisnya sendiri. */
  function land() {
    // Sambung tanah di luar pagar timur, termasuk kawasan selepas hujung rumput bandar.
    box(155, 0.04, 510, 327, -0.03, 0, "#778653");
    for (const z of [minZ, maxZ])
      for (let j = 0; j < 13; j++) {
        paint(
          new SphereGeometry(1, 10, 6)
            .scale(12, 3 + (j % 4), 9)
            .translate(180 + 10 * j, -1, z + (z === minZ ? -11 : 11)),
          j % 2 ? "#627447" : "#758156",
        );
      }
    box(25, 0.04, minZ + 250, 188.5, 0.015, (minZ - 250) / 2, "#386978");
    box(25, 0.04, 250 - maxZ, 188.5, 0.015, (maxZ + 250) / 2, "#386978");
    for (let i = 0; i < 240; i++) {
      const z = -246 + i * 2.05;
      if (z > minZ - 1 && z < maxZ + 1) continue;
      const x = 188 + 10.3 * Math.sin(i * 7.31);
      box(1.3 + 0.85 * Math.sin(i * 17), 0.01, 0.077, x, 0.042, z, "#58828c");
      box(0.74, 0.01, 0.055, x + 0.55, 0.042, z + 0.25, "#679497");
      if (i % 3 === 0)
        for (const bank of [176, 201])
          paint(
            new SphereGeometry(1, 7, 4).scale(1.2 + 0.52 * Math.cos(i), 0.68, 4.8).translate(bank, -0.26, z),
            i % 2 ? "#6a8047" : "#758d58",
          );
    }
    box(maxX - edge, 0.02, maxZ - minZ, (edge + maxX) / 2, -0.004, (minZ + maxZ) / 2, "#898a7e");
    for (let i = 0; i < 12; i++) {
      const z = -191 + i * 34;
      const x = -205 - Math.sin(i * 2) * 7;
      const hill = new SphereGeometry(1, 24, 10).scale(29, 8 + (i % 3) * 4, 31);
      const p = hill.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const a = p.getX(k);
        const b = p.getZ(k);
        p.setY(
          k,
          p.getY(k) *
            (0.88 + 0.16 * Math.sin(0.18 * a + i) + 0.11 * Math.cos(0.33 * b + i) + 0.04 * Math.sin(0.73 * (a + b))),
        );
      }
      hill.computeVertexNormals();
      paint(hill.translate(x, -1.3, z), i % 2 ? "#727c46" : "#667744");
    }
  }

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

  for (const [x, z, kind] of neighbourhoods) {
    furnishLot(kind, (g, c) => {
      if (RUPA_BAHARU && LOT_GROUND.has(c)) g.dispose();
      else paint(g.translate(x, 0, z), c);
    });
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
      <mesh geometry={terrain} userData={RUPA_BAHARU ? undefined : noShadow}>
        <meshStandardMaterial vertexColors roughness={0.87} />
      </mesh>
      <Factories />
      {!RUPA_BAHARU && <Palms />}
    </>
  );
}
