import { isPallet } from "@/delivery/pallet";
import { assetUrl } from "@/lib/asset-url";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type InstancedMesh, type Mesh, type MeshStandardMaterial, Object3D } from "three";
import { buildCar } from "./car-geometry";
import { carFitModelUrl, playerCarFit } from "./player-car-fit";
import { playerState } from "./player/world-state";
import { useVehicleLights } from "./vehicle-motion";

// Muat atlas sebelum pemain menukar kenderaan. Cache GLB trafik menggunakan
// senarai URL, manakala kereta pemain menggunakan satu URL untuk setiap model.
for (const id of ["hatchback-13", "sedan-16", "van-kargo", "lori-kargo"]) {
  useGLTF.preload(assetUrl(carFitModelUrl(playerCarFit(id).model)));
}

export function PlayerCar() {
  const activeId = useGameStateStore((s) => s.activeVehicleId);
  const count = useDeliveryStore((s) => s.session.cargo.filter((p) => isPallet(p) && p.status !== "delivered").length);
  const { model } = useMemo(() => playerCarFit(activeId), [activeId]);
  const { scene } = useGLTF(assetUrl(carFitModelUrl(model)));
  // Atlas asal dikongsi dengan trafik. Panel baharu menggunakan saiz dunia dalam meter.
  const original = scene.getObjectByName("body") as Mesh;
  const atlas = (original.material as MeshStandardMaterial).map;
  const car = useMemo(() => buildCar(model, true, count), [model, count]);
  const wheels = useRef<InstancedMesh>(null);
  const pivot = useMemo(() => new Object3D(), []);
  const spin = useRef(0);
  const compile = useVehicleLights();
  useEffect(
    () => () => {
      car.body.dispose();
      car.windows.dispose();
      car.wheel.dispose();
    },
    [car],
  );
  useFrame((_, dt) => {
    const mesh = wheels.current;
    if (!mesh) return;
    const steer = playerState.isOnFoot() ? 0 : -playerState.getSteer();
    spin.current = (spin.current + (playerState.getSpeed() * Math.min(dt, 0.25)) / car.r) % (2 * Math.PI);
    car.steer(steer * 2.25);
    for (let i = 0; i < 4; i++) {
      const front = i < 2;
      pivot.position.set(i % 2 ? car.track : -car.track, car.r, car.axles[front ? 1 : 0]);
      pivot.rotation.set(spin.current, front ? steer * 0.45 : 0, 0, "YXZ");
      pivot.updateMatrix();
      mesh.setMatrixAt(i, pivot.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <group name="player-car">
      <mesh name="body" geometry={car.body} castShadow>
        <meshStandardMaterial map={atlas} vertexColors roughness={0.42} metalness={0.09} onBeforeCompile={compile} />
      </mesh>
      <mesh name="car-windows" geometry={car.windows} userData={{ noShadow: true }}>
        <meshStandardMaterial map={atlas} vertexColors transparent opacity={0.53} depthWrite={false} roughness={0.14} />
      </mesh>
      <instancedMesh name="car-wheels" ref={wheels} args={[car.wheel, undefined, 4]} castShadow>
        <meshStandardMaterial vertexColors roughness={0.84} />
      </instancedMesh>
    </group>
  );
}
