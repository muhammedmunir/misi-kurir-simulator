/**
 * Model 3D kereta pemain (Pelan 041, bahagian E).
 *
 * Memuat GLB Kenney `car-kit` mengikut model katalog dan menggunakan semula
 * `merged-model` supaya badan menjadi satu geometri (satu draw call), sama
 * seperti bangunan dan trafik. Berbeza daripada kereta trafik: badan dicat
 * dengan satu warna aksen kurier dan sebuah kotak parsel prosedur ditampal pada
 * bumbung. Roda (nod `wheel-*` dalam GLB) diputar ikut halaju semasa.
 */
import { assetUrl } from "@/lib/asset-url";
import { useGameStateStore } from "@/store/gamestate";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { playerState } from "./player/world-state";

/** Laluan GLB mengikut id kenderaan katalog; lalai Hatchback. */
const CAR_GLB: Record<string, string> = {
  "hatchback-13": "/models/car-kit/hatchback-sports.glb",
  "sedan-16": "/models/car-kit/sedan.glb",
};
const DEFAULT_CAR_GLB = "/models/car-kit/hatchback-sports.glb";

/** Warna aksen kurier: kotak motor dan kotak gudang guna amber yang sama. */
const ACCENT = "#f59e0b";
const STRIPE = "#1d3a8a";

/** Paras bumbung anggaran (m) untuk meletakkan kotak parsel prosedur. */
const ROOF_Y = 1.42;

/** Nod roda dalam GLB Kenney car-kit. */
const WHEEL_NAMES = ["wheel-front-left", "wheel-front-right", "wheel-back-left", "wheel-back-right"];

/**
 * Gabungkan semua mesh `body` menjadi satu geometri dalam ruang model, buang
 * atribut selain position/normal/uv supaya boleh digabung dengan kotak prosedur.
 */
function mergeBody(scene: THREE.Object3D): THREE.BufferGeometry | null {
  const parts: THREE.BufferGeometry[] = [];
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    // Nod roda ialah anak berasingan; badan ialah mesh yang bukan roda.
    let ancestor: THREE.Object3D | null = o;
    let isWheel = false;
    while (ancestor) {
      if (WHEEL_NAMES.includes(ancestor.name)) {
        isWheel = true;
        break;
      }
      ancestor = ancestor.parent;
    }
    if (isWheel) return;
    const g = m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    for (const name of Object.keys(g.attributes)) {
      if (name !== "position" && name !== "normal" && name !== "uv") g.deleteAttribute(name);
    }
    parts.push(g.index ? g.toNonIndexed() : g);
  });
  if (parts.length === 0) return null;
  const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
  return merged ?? null;
}

export function PlayerCar() {
  const activeId = useGameStateStore((s) => s.activeVehicleId);
  const url = CAR_GLB[activeId] ?? DEFAULT_CAR_GLB;
  const { scene } = useGLTF(assetUrl(url));

  const bodyGeometry = useMemo(() => {
    scene.updateMatrixWorld(true);
    return mergeBody(scene);
  }, [scene]);

  useEffect(
    () => () => {
      bodyGeometry?.dispose();
    },
    [bodyGeometry],
  );

  // Putar roda ikut halaju semasa (m/s → rad/s = v / jejari ≈ 0.3 m).
  const wheelRefs = useRef<(THREE.Object3D | null)[]>([]);
  const spin = useRef(0);
  useFrame((_state, delta) => {
    const speed = playerState.getSpeed();
    spin.current += (speed / 0.3) * Math.min(delta, 0.05);
    for (const wheel of wheelRefs.current) {
      if (wheel) wheel.rotation.x = spin.current;
    }
  });

  return (
    <group name="player-car">
      {bodyGeometry && (
        <mesh geometry={bodyGeometry} castShadow>
          <meshStandardMaterial color={ACCENT} roughness={0.5} metalness={0.1} flatShading />
        </mesh>
      )}
      {/* Kotak parsel prosedur di atas bumbung — satu mesh dicantum, tanpa teks 3D. */}
      <group name="car-parcel-box" position={[0, ROOF_Y, -0.1]}>
        <mesh castShadow>
          <boxGeometry args={[1.1, 0.4, 1.3]} />
          <meshStandardMaterial color={ACCENT} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0, 0.651]}>
          <boxGeometry args={[0.9, 0.14, 0.01]} />
          <meshStandardMaterial color={STRIPE} />
        </mesh>
      </group>
      {/* Rujukan nod roda: cari mengikut nama dalam scene GLB. */}
      {WHEEL_NAMES.map((name, i) => (
        <WheelRef key={name} scene={scene} name={name} index={i} refs={wheelRefs} />
      ))}
    </group>
  );
}

/** Anak komponen yang mengikat rujukan nod roda mengikut nama tanpa mengulang traverse. */
function WheelRef({
  scene,
  name,
  index,
  refs,
}: {
  scene: THREE.Object3D;
  name: string;
  index: number;
  refs: React.MutableRefObject<(THREE.Object3D | null)[]>;
}) {
  const object = useMemo(() => scene.getObjectByName(name) ?? null, [scene, name]);
  useEffect(() => {
    refs.current[index] = object;
    return () => {
      refs.current[index] = null;
    };
  }, [object, index, refs]);
  return null;
}

useGLTF.preload(assetUrl("/models/car-kit/hatchback-sports.glb"));
useGLTF.preload(assetUrl("/models/car-kit/sedan.glb"));
