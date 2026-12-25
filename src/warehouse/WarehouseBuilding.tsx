import { PlacementModels, batchPlacements } from "@/components/3d/PlacementModels";
import { playerState } from "@/components/3d/PlayerController";
import { containing, occluders } from "@/components/3d/camera-collision";
import { useNearVisibility } from "@/components/3d/near-visibility";
import { PETAK_BESAR, PETAK_KECIL } from "@/components/3d/player/petak-gudang";
import { daftarPramuat } from "@/components/3d/pramuat";
import { RUPA_BAHARU } from "@/components/3d/rupa";
import { tandaSalji } from "@/components/3d/salji";
import { Segera } from "@/components/3d/segera";
import { WAREHOUSE_WALL_T } from "@/components/3d/world-collision";
import { useFrame } from "@react-three/fiber";
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  type Group,
  type InstancedMesh,
  Matrix4,
  type Mesh,
  type MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TIANG_JEJARI, TIANG_PINTU, WAREHOUSE } from "./warehouse-logic";

const WALL_H = 4.5;
const WALL_T = WAREHOUSE_WALL_T;
const WALL_COLOR = "#d0d7d3";
const ACCENT = "#f59e0b";
const LAMPU_DALAM = { emissive: "#d8cbb0", emissiveIntensity: 0.3 } as const;
const yard = batchPlacements([
  { model: "city-kit-roads/construction-cone", x: -4.2, z: -12, w: 0.45, h: 0.7, d: 0.45, rotY: 0, solid: false },
  { model: "city-kit-roads/construction-cone", x: 5, z: -10.8, w: 0.45, h: 0.7, d: 0.45, rotY: 0, solid: false },
  { model: "car-kit/box", x: 8.4, z: -8.9, w: 1, h: 0.85, d: 0.9, rotY: 0, solid: false },
  { model: "car-kit/delivery", x: 8.4, z: -11.4, w: 2.3, h: 2.45, d: 4.8, rotY: Math.PI / 2, solid: false },
]);
daftarPramuat(yard.urls);

/** Garisan putih petak kenderaan di halaman, sebagai satu mesh. */
function PetakHalaman() {
  const garisan = useMemo(() => {
    const satah = [PETAK_BESAR, PETAK_KECIL].flatMap(({ x, z, halfX, halfZ }) =>
      [-1, 1].flatMap((s) => [
        new PlaneGeometry(halfX * 2 + 0.12, 0.12).rotateX(-Math.PI / 2).translate(x, 0.09, z + s * halfZ),
        new PlaneGeometry(0.12, halfZ * 2).rotateX(-Math.PI / 2).translate(x + s * halfX, 0.09, z),
      ]),
    );
    const satu = mergeGeometries(satah);
    for (const g of satah) g.dispose();
    return satu;
  }, []);
  useEffect(() => () => garisan.dispose(), [garisan]);
  return (
    <mesh name="gudang-petak" geometry={garisan} receiveShadow>
      <meshStandardMaterial color="#e8e8f0" roughness={0.9} />
    </mesh>
  );
}

function paintedTexture(kind: "wall" | "shutter" | "sign" | "floor" | "parcel") {
  const canvas = document.createElement("canvas");
  canvas.width = kind === "sign" ? 1024 : 256;
  canvas.height = kind === "sign" ? 128 : 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    if (kind === "floor") {
      ctx.fillStyle = "#878988";
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = "#6d7273";
      for (let i = 1; i < 5; i++) ctx.fillRect(i * 51, 0, 1, 256);
      for (let i = 1; i < 4; i++) ctx.fillRect(0, i * 64, 256, 1);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      for (let i = 0; i < 1800; i++) ctx.fillRect((i * 71) % 256, (i * i * 19 + Math.floor(i / 256) * 31) % 256, 1, 1);
    } else if (kind === "parcel") {
      ctx.fillStyle = "#c89b63";
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = "#a07042";
      ctx.fillRect(113, 0, 30, 256);
      ctx.fillStyle = "#eee8db";
      ctx.fillRect(22, 52, 80, 100);
      ctx.fillStyle = "#45443e";
      for (let x = 30; x < 92; x += 5) ctx.fillRect(x, 65, 1 + (x % 3), 28);
      for (let i = 0; i < 3; i++) ctx.fillRect(30, 106 + 11 * i, 53 - 7 * i, 4);
    } else if (kind === "sign") {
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

type BoxInstance = readonly [
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  tint?: string,
  rotation?: number,
];

function useWarehouseOcclusion(boxes: readonly BoxInstance[], enabled: boolean) {
  const ref = useRef<InstancedMesh>(null);
  const glass = useRef<InstancedMesh>(null);
  const previous = useRef<{ matrices: Matrix4[]; key: string } | null>(null);
  const matrices = useMemo(
    () =>
      boxes.map(([x, y, z, w, h, d, , rotation = 0]) =>
        new Matrix4()
          .makeRotationZ(rotation)
          .scale(new Vector3(w, h, d))
          .setPosition(x, y, z),
      ),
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
  dalam = false,
}: {
  name: string;
  boxes: readonly BoxInstance[];
  color: string;
  roughness: number;
  map?: CanvasTexture;
  occlude?: boolean;
  /** Di bawah bumbung: diterangi lampu gudang walaupun langit mendung atau malam. */
  dalam?: boolean;
}) {
  const { ref, glass, matrices } = useWarehouseOcclusion(boxes, occlude);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.count = matrices.length;
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    if (boxes.some((box) => box[6])) {
      const tint = new Color();
      boxes.forEach((box, i) => mesh.setColorAt(i, tint.set(box[6] ?? "#ffffff")));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    if (glass.current) glass.current.boundingSphere = mesh.boundingSphere?.clone() ?? null;
  }, [ref, glass, matrices, boxes]);

  return (
    <>
      <instancedMesh ref={ref} name={name} args={[undefined, undefined, boxes.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          ref={dalam ? undefined : tandaSalji}
          color={color}
          map={map}
          roughness={roughness}
          {...(dalam && { emissive: "#8a7f6a", emissiveIntensity: 0.16 })}
        />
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
  const { width, depth } = WAREHOUSE;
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
    // Tarik bahagian atas panel hujung ke rabung supaya siluet mengikut cerun.
    // Kedua-dua muka kekal bertekstur dan pudar bersama bumbung.
    const rise = Math.tan(pitch) * span;
    const ends = [-1, 1].map((side) => {
      const end = new BoxGeometry(width, rise, WALL_T);
      const p = end.getAttribute("position");
      const uv = end.getAttribute("uv");
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) > 0) {
          p.setX(i, 0);
          uv.setX(i, 0.5);
        }
      }
      end.computeVertexNormals();
      return end.translate(0, WALL_H + rise / 2, (side * depth) / 2);
    });
    const merged = mergeGeometries([left, right, ...ends], false) ?? left.clone();
    for (const end of ends) end.dispose();
    left.dispose();
    right.dispose();
    return merged;
  }, [span, depth, pitch, width]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ camera }) => {
    const mesh = roof.current;
    if (!mesh) return;
    const target = playerState.getCameraPosition();
    mesh.worldToLocal(localCam.copy(camera.position));
    mesh.worldToLocal(localEye.set(target.x, target.y + 1, target.z));
    mesh.visible = containing(localCam, panelBounds).length === 0;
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
      <meshStandardMaterial ref={tandaSalji} map={map} color="#91a3a7" metalness={0.1} roughness={0.66} />
    </mesh>
  );
}

const GudangBaharu = lazy(() => import("@/components/3d/realistik/GudangBaharu"));

export function WarehouseBuilding() {
  if (!RUPA_BAHARU)
    return (
      <>
        <PetakHalaman />
        <WarehouseAsas />
      </>
    );
  return (
    <>
      <PetakHalaman />
      <Segera>
        <GudangBaharu />
      </Segera>
      <group position={[WAREHOUSE.center.x, 0, WAREHOUSE.center.z]}>
        <Suspense fallback={null}>
          <PlacementModels data={yard} />
        </Suspense>
      </group>
    </>
  );
}

function WarehouseAsas() {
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
    // Pelantar sisi dan rel bidai kekal di luar laluan tengah.
    for (const side of [-1, 1]) {
      const x = side * (doorWidth / 2 + sideOfDoor / 2);
      walls.push(
        [x, 0.12, -halfD - 0.74, sideOfDoor - 0.38, 0.24, 1.5, "#afbbc4"],
        [x, 0.194, -halfD - 1.5, sideOfDoor - 0.38, 0.09, 0.07, ACCENT],
        [side * (doorWidth / 2 + 0.12), 2.24, -halfD - 0.146, 0.22, 4.48, 0.22, "#47525c"],
        [x, 3.32, -halfD - 0.15, sideOfDoor - 0.9, 0.82, 0.12, "#486c84"],
        [x, 3.86, -halfD - 0.27, sideOfDoor - 0.43, 0.11, 0.64, "#405765"],
      );
      for (const dx of [-1, 0, 1]) walls.push([x + dx, 3.32, -halfD - 0.23, 0.07, 0.87, 0.08, "#fff8df"]);
    }
    for (const x of TIANG_PINTU) {
      const t = TIANG_JEJARI * 1.8;
      walls.push([x, 0.48, -halfD, t, 0.96, t, "#ffc21a"]);
      for (const y of [0.27, 0.57, 0.85]) walls.push([x, y, -halfD, t + 0.01, 0.1, t + 0.01, "#1f2223"]);
    }
    const shelfX = [-6, -3, 3, 6];
    const shelves: BoxInstance[] = [];
    const parcels: BoxInstance[] = [];
    const z = halfD - 1;
    for (const x of shelfX) {
      for (const side of [-1, 1])
        for (const end of [-1, 1]) shelves.push([x + side * 1.16, 1.55, z + end * 0.45, 0.075, 3.1, 0.075, "#45525a"]);
      for (let i = 0; i < 4; i++) {
        const y = 0.22 + i * 0.87;
        shelves.push(
          [x - 0.84, y, z - 0.511, 0.41, 0.084, 0.026, "#f2f1ec"],
          [x - 0.84, y, z - 0.528, 0.24, 0.036, 0.012, "#324642"],
        );
        shelves.push([x, y, z, 2.4, 0.09, 1, "#d08a39"]);
        for (let j = -1; j <= 1; j++) {
          const k = Math.abs(x + 3 * i + j);
          if (k % 7 === 0) continue;
          const h = 0.32 + (k % 4) * 0.105;
          parcels.push([
            x + j * 0.72,
            y + 0.045 + h / 2,
            z - 0.08,
            0.48 + (k % 3) * 0.078,
            h,
            0.72,
            k % 2 ? "#ffffff" : "#dbd5c8",
          ]);
        }
      }
    }
    // Rangka keluli dan permukaan kerja berkongsi kelompok rak.
    for (const side of [-1, 1])
      for (const end of [-1, 1]) shelves.push([side * 1.87, 0.49, 2.5 + end * 0.49, 0.095, 0.94, 0.095, "#475457"]);
    shelves.push(
      [0, 0.97, 2.5, 4, 0.075, 1.2, "#b89263"],
      [0, 0.62, 2.14, 3.74, 0.6, 0.06, "#23534b"],
      [0, 0.86, 2.1, 3.74, 0.045, 0.03, ACCENT],
      [0, 0.22, 2.5, 3.8, 0.06, 0.86, "#586064"],
      [-1.28, 1.04, 2.5, 0.55, 0.065, 0.43, "#343e44"],
      [-1.28, 1.085, 2.5, 0.44, 0.03, 0.36, "#a2aba6"],
    );
    parcels.push([1.2, 1.16, 2.5, 0.5, 0.3, 0.4]);
    // Troli di sebelah meja, dengan pelantar, roda berkembar dan pemegang.
    shelves.push([3, 0.27, 2.52, 1.24, 0.085, 0.77, "#3b6256"], [2.45, 1.09, 2.52, 0.072, 0.075, 0.81, "#283635"]);
    for (const side of [-1, 1]) {
      shelves.push([2.45, 0.68, 2.52 + side * 0.34, 0.052, 0.81, 0.052, "#728683"]);
      for (const x of [2.55, 3.45]) {
        for (let j = 0; j < 6; j++)
          shelves.push([x, 0.155, 2.52 + side * 0.29, 0.184, 0.054, 0.082, "#252c2e", (j * Math.PI) / 6]);
        shelves.push([x, 0.186, 2.52 + side * 0.34, 0.074, 0.116, 0.021, "#96a29e"]);
      }
    }
    parcels.push([3.16, 0.51, 2.54, 0.58, 0.4, 0.53], [3.11, 0.82, 2.51, 0.49, 0.22, 0.4]);
    // Tiga petak isihan dan bibir meja.
    shelves.push([0, 0.935, 1.89, 4, 0.102, 0.04, "#805935"], [0, 1.13, 2.92, 1.53, 0.24, 0.042, "#536562"]);
    for (const x of [-0.75, -0.25, 0.25, 0.75]) shelves.push([x, 1.13, 2.68, 0.032, 0.24, 0.49, "#536562"]);
    return [walls, shelves, parcels];
  }, [width, depth, doorWidth, halfW, halfD]);
  const interior = useRef<Group>(null);
  const entrance = useRef<Group>(null);
  const contents = useRef<Group>(null);
  useFrame(({ camera }) => {
    if (!contents.current) return;
    // Pintu menghadap −z: dari mana-mana titik di belakang garis dinding belakang, lantai dan rak terlindung sepenuhnya.
    // Kekalkan apabila pemain di dalam (dinding boleh pudar) atau kamera tinggi.
    const back = center.z + halfD + WALL_T;
    const p = camera.position;
    contents.current.visible = !(p.z > back && playerState.getCameraPosition().z > back && p.y < WALL_H);
    if (entrance.current) entrance.current.visible = contents.current.visible;
  });
  const yardGroup = useRef<Group>(null);
  const near = useMemo(() => [center], [center]);
  useNearVisibility(interior, near);
  useNearVisibility(yardGroup, near);
  const [wall, shutter, sign, floor, paper] = useMemo(
    () => [
      paintedTexture("wall"),
      paintedTexture("shutter"),
      paintedTexture("sign"),
      paintedTexture("floor"),
      paintedTexture("parcel"),
    ],
    [],
  );
  useEffect(
    () => () => {
      wall.dispose();
      shutter.dispose();
      sign.dispose();
      floor.dispose();
      paper.dispose();
    },
    [wall, shutter, sign, floor, paper],
  );

  return (
    <group position={[center.x, 0, center.z]}>
      {/* Bahagian dalam gudang (lantai, meja isihan, rak, parsel): disembunyikan apabila kamera jauh. */}
      <group ref={interior}>
        <group ref={contents}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]} receiveShadow>
            <planeGeometry args={[width, depth]} />
            <meshStandardMaterial map={floor} roughness={0.9} {...LAMPU_DALAM} emissiveMap={floor} />
          </mesh>

          <WarehouseBoxes name="gudang-rak" boxes={shelves} color="#ffffff" roughness={0.65} dalam />
          <WarehouseBoxes name="gudang-parsel" boxes={parcels} color="#ffffff" map={paper} roughness={0.9} dalam />
        </group>
      </group>

      {/* Halaman bersimen di antara kaki lima dan dinding depan. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -halfD - 3.25]} receiveShadow>
        <planeGeometry args={[width + 5.4, 6.5]} />
        <meshStandardMaterial map={floor} roughness={0.95} />
      </mesh>

      <WarehouseBoxes name="gudang-dinding" boxes={walls} color={WALL_COLOR} map={wall} roughness={0.8} occlude />

      <WarehouseRoof map={wall} />

      {/* Pintu gulung dibuka; ruang di bawahnya kekal boleh dilalui. */}
      <group ref={entrance}>
        <mesh position={[0, 3.75, -halfD]}>
          <boxGeometry args={[doorWidth, 1.5, WALL_T]} />
          <meshStandardMaterial map={shutter} roughness={0.7} />
        </mesh>
        <mesh position={[0, WALL_H + 0.48, -halfD - 0.22]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[doorWidth + 2, 0.96]} />
          <meshBasicMaterial map={sign} />
        </mesh>
      </group>
      {/* Halaman (kon, kotak, van): tidak kelihatan dari jauh. */}
      <group ref={yardGroup}>
        <Suspense fallback={null}>
          <PlacementModels data={yard} />
        </Suspense>
      </group>
    </group>
  );
}
