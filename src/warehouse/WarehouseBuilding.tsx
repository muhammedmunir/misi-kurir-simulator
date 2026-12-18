import { PlacementModels, batchPlacements } from "@/components/3d/PlacementModels";
import { playerState } from "@/components/3d/PlayerController";
import { containing, occluders } from "@/components/3d/camera-collision";
import { useNearVisibility } from "@/components/3d/near-visibility";
import { WAREHOUSE_WALL_T } from "@/components/3d/world-collision";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  CanvasTexture,
  type Group,
  type InstancedMesh,
  Matrix4,
  type Mesh,
  type MeshStandardMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WAREHOUSE } from "./warehouse-logic";

const WALL_H = 4.5;
const WALL_T = WAREHOUSE_WALL_T;
const WALL_COLOR = "#d0d7d3";
const ACCENT = "#f59e0b";
const yard = batchPlacements([
  { model: "city-kit-roads/construction-cone", x: -5, z: -10.8, w: 0.45, h: 0.7, d: 0.45, rotY: 0, solid: false },
  { model: "city-kit-roads/construction-cone", x: 5, z: -10.8, w: 0.45, h: 0.7, d: 0.45, rotY: 0, solid: false },
  { model: "car-kit/box", x: -7, z: -10, w: 1, h: 0.85, d: 0.9, rotY: 0, solid: false },
  { model: "car-kit/delivery", x: 8.4, z: -11.4, w: 2.3, h: 2.45, d: 4.8, rotY: Math.PI / 2, solid: false },
]);

function paintedTexture(kind: "wall" | "shutter" | "sign") {
  const canvas = document.createElement("canvas");
  canvas.width = kind === "sign" ? 1024 : 256;
  canvas.height = kind === "sign" ? 128 : 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    if (kind === "sign") {
      ctx.fillStyle = "#fffdf4";
      ctx.fillRect(0, 0, 1024, 128);
      ctx.fillStyle = ACCENT;
      ctx.fillRect(0, 0, 26, 128);
      ctx.fillRect(998, 0, 26, 128);
      ctx.fillStyle = "#232c30";
      ctx.font = "bold 88px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PUSAT POS KURIER", 512, 68, 930);
    } else {
      ctx.fillStyle = kind === "wall" ? "#9baeb1" : "#56616a";
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 256; i += 8) {
        ctx.fillStyle = "#263940";
        if (kind === "wall") ctx.fillRect(i, 0, 2, 256);
        else ctx.fillRect(0, i, 256, 2);
        ctx.fillStyle = "#d0d6d3";
        if (kind === "wall") ctx.fillRect(i + 2, 0, 1, 256);
        else ctx.fillRect(0, i + 2, 256, 1);
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

type BoxInstance = readonly [x: number, y: number, z: number, w: number, h: number, d: number];

function useWarehouseOcclusion(boxes: readonly BoxInstance[], enabled: boolean) {
  const ref = useRef<InstancedMesh>(null);
  const glass = useRef<InstancedMesh>(null);
  const previous = useRef<{ matrices: Matrix4[]; key: string } | null>(null);
  const matrices = useMemo(
    () => boxes.map(([x, y, z, w, h, d]) => new Matrix4().makeScale(w, h, d).setPosition(x, y, z)),
    [boxes],
  );
  const aabbs = useMemo(
    () =>
      boxes.map(([x, y, z, w, h, d]) => ({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      })),
    [boxes],
  );
  useFrame(({ camera }) => {
    const solid = ref.current;
    const translucent = glass.current;
    if (!enabled || !solid || !translucent) return;
    const { center } = WAREHOUSE;
    const target = playerState.getCameraPosition();
    const eye = { x: target.x - center.x, y: target.y + 1, z: target.z - center.z };
    const cam = { x: camera.position.x - center.x, y: camera.position.y, z: camera.position.z - center.z };
    const hits = occluders(eye, cam, aabbs);
    const hidden = containing(cam, aabbs);
    const key = `${hits}|${hidden}`;
    if (key === previous.current?.key && matrices === previous.current.matrices) return;
    previous.current = { matrices, key };
    let opaqueCount = 0;
    let glassCount = 0;
    matrices.forEach((matrix, i) => {
      if (hidden.includes(i)) return;
      if (hits.includes(i)) translucent.setMatrixAt(glassCount++, matrix);
      else solid.setMatrixAt(opaqueCount++, matrix);
    });
    solid.count = opaqueCount;
    solid.instanceMatrix.needsUpdate = true;
    translucent.count = glassCount;
    translucent.visible = glassCount > 0;
    translucent.instanceMatrix.needsUpdate = true;
  });
  return { ref, glass, matrices };
}

function WarehouseBoxes({
  name,
  boxes,
  color,
  roughness,
  map,
  occlude = false,
}: {
  name: string;
  boxes: readonly BoxInstance[];
  color: string;
  roughness: number;
  map?: CanvasTexture;
  occlude?: boolean;
}) {
  const { ref, glass, matrices } = useWarehouseOcclusion(boxes, occlude);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.count = matrices.length;
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    if (glass.current) glass.current.boundingSphere = mesh.boundingSphere?.clone() ?? null;
  }, [ref, glass, matrices]);

  return (
    <>
      <instancedMesh ref={ref} name={name} args={[undefined, undefined, boxes.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={color} map={map} roughness={roughness} />
      </instancedMesh>
      {occlude && (
        <instancedMesh
          ref={glass}
          name={`${name}-lutsinar`}
          args={[undefined, undefined, boxes.length]}
          visible={false}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            color={color}
            map={map}
            roughness={roughness}
            transparent
            opacity={0.22}
            depthWrite={false}
          />
        </instancedMesh>
      )}
    </>
  );
}

const ROOF_PITCH = 0.18;
/** Dua panel bumbung sebagai satu mesh: satu geometri, satu draw call. Kelegapan pudar bergantung pada kamera. */
function WarehouseRoof({ map }: { map: CanvasTexture }) {
  const roof = useRef<Mesh>(null);
  const { center, width, depth } = WAREHOUSE;
  const span = width / 2 + 0.32;
  const pitch = ROOF_PITCH;
  const localCam = useMemo(() => new Vector3(), []);
  const localEye = useMemo(() => new Vector3(), []);
  const panelBounds = useMemo(
    () => [
      {
        minX: -span / (2 * Math.cos(pitch)),
        maxX: span / (2 * Math.cos(pitch)),
        minY: -0.075,
        maxY: 0.075,
        minZ: -(depth + 0.64) / 2,
        maxZ: (depth + 0.64) / 2,
      },
    ],
    [span, depth, pitch],
  );
  const geometry = useMemo(() => {
    const panel = new BoxGeometry(span / Math.cos(pitch), 0.15, depth + 0.64);
    const y = WALL_H + (Math.tan(pitch) * span) / 2;
    const left = panel.clone().applyMatrix4(new Matrix4().makeRotationZ(pitch).setPosition(-span / 2, y, 0));
    const right = panel.clone().applyMatrix4(new Matrix4().makeRotationZ(-pitch).setPosition(span / 2, y, 0));
    panel.dispose();
    const merged = mergeGeometries([left, right], false) ?? left.clone();
    left.dispose();
    right.dispose();
    return merged;
  }, [span, depth, pitch]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ camera }) => {
    const mesh = roof.current;
    if (!mesh) return;
    const target = playerState.getCameraPosition();
    const cameraInside =
      Math.abs(camera.position.x - center.x) <= width / 2 &&
      Math.abs(camera.position.z - center.z) <= depth / 2 &&
      camera.position.y < WALL_H;
    mesh.worldToLocal(localCam.copy(camera.position));
    mesh.worldToLocal(localEye.set(target.x, target.y + 1, target.z));
    mesh.visible = !cameraInside && containing(localCam, panelBounds).length === 0;
    const fade = occluders(localEye, localCam, panelBounds).length > 0;
    const material = mesh.material as MeshStandardMaterial;
    if (material.transparent !== fade) {
      material.transparent = fade;
      material.opacity = fade ? 0.22 : 1;
      material.depthWrite = !fade;
      material.needsUpdate = true;
    }
  });
  return (
    <mesh ref={roof} name="bumbung-zink-gudang" geometry={geometry}>
      <meshStandardMaterial map={map} color="#91a3a7" metalness={0.25} roughness={0.66} />
    </mesh>
  );
}

export function WarehouseBuilding() {
  const { center, width, depth, doorWidth } = WAREHOUSE;
  const halfW = width / 2;
  const halfD = depth / 2;
  const [walls, shelves, parcels] = useMemo(() => {
    const sideOfDoor = (width - doorWidth) / 2;
    const walls: BoxInstance[] = [
      [0, WALL_H / 2, halfD, width, WALL_H, WALL_T],
      [-halfW, WALL_H / 2, 0, WALL_T, WALL_H, depth],
      [halfW, WALL_H / 2, 0, WALL_T, WALL_H, depth],
      ...[-1, 1].map(
        (side): BoxInstance => [
          side * (doorWidth / 2 + sideOfDoor / 2),
          WALL_H / 2,
          -halfD,
          sideOfDoor,
          WALL_H,
          WALL_T,
        ],
      ),
    ];
    const shelfX = [-6, -3, 3, 6];
    const shelves = shelfX.map((x): BoxInstance => [x, 1.5, halfD - 1, 2.4, 3, 1]);
    const parcels = shelfX.flatMap((x) =>
      [0.6, 1.6, 2.6].map((y): BoxInstance => [x, y, halfD - 1 - 0.55, 1.8, 0.6, 0.15]),
    );
    return [walls, shelves, parcels];
  }, [width, depth, doorWidth, halfW, halfD]);
  const interior = useRef<Group>(null);
  const yardGroup = useRef<Group>(null);
  const near = useMemo(() => [center], [center]);
  useNearVisibility(interior, near);
  useNearVisibility(yardGroup, near);
  const [wall, shutter, sign] = useMemo(
    () => [paintedTexture("wall"), paintedTexture("shutter"), paintedTexture("sign")],
    [],
  );
  useEffect(
    () => () => {
      wall.dispose();
      shutter.dispose();
      sign.dispose();
    },
    [wall, shutter, sign],
  );

  return (
    <group position={[center.x, 0, center.z]}>
      {/* Bahagian dalam gudang (lantai, meja isihan, rak, parsel): disembunyikan apabila kamera jauh. */}
      <group ref={interior}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]} receiveShadow>
          <planeGeometry args={[width, depth]} />
          <meshStandardMaterial color="#5b5f66" roughness={0.9} />
        </mesh>

        <WarehouseBoxes name="gudang-rak" boxes={shelves} color="#3d4451" roughness={0.8} />
        <WarehouseBoxes name="gudang-parsel" boxes={parcels} color="#b08850" roughness={0.9} />

        {/* Sorting desk (pickup zone sits in front of it) */}
        <group position={[0, 0, 2.5]}>
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[4, 1, 1.2]} />
            <meshStandardMaterial color="#6b4f2a" roughness={0.7} />
          </mesh>
          <mesh position={[1.2, 1.15, 0]}>
            <boxGeometry args={[0.5, 0.3, 0.4]} />
            <meshStandardMaterial color={ACCENT} />
          </mesh>
        </group>
      </group>

      <WarehouseBoxes name="gudang-dinding" boxes={walls} color={WALL_COLOR} map={wall} roughness={0.8} occlude />

      <WarehouseRoof map={wall} />

      {/* Pintu gulung dibuka; ruang di bawahnya kekal boleh dilalui. */}
      <mesh position={[0, 3.75, -halfD]}>
        <boxGeometry args={[doorWidth, 1.5, WALL_T]} />
        <meshStandardMaterial map={shutter} roughness={0.7} />
      </mesh>
      <mesh position={[0, WALL_H + 0.48, -halfD - 0.22]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[doorWidth + 2, 0.96]} />
        <meshBasicMaterial map={sign} />
      </mesh>
      {/* Halaman (kon, kotak, van): tidak kelihatan dari jauh. */}
      <group ref={yardGroup}>
        <Suspense fallback={null}>
          <PlacementModels data={yard} />
        </Suspense>
      </group>
    </group>
  );
}
