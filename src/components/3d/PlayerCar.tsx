import { isPallet } from "@/delivery/pallet";
import { assetUrl } from "@/lib/asset-url";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { useMuat } from "@/warehouse/muat-gudang";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type InstancedMesh, type Mesh, type MeshStandardMaterial, Object3D } from "three";
import { buildCar } from "./car-geometry";
import { cabin, steeringAngle } from "./driving";
import { vehicleFinish } from "./finishes";
import { boarding } from "./motor-transition";
import { carFitModelUrl, playerCarFit } from "./player-car-fit";
import { playerMutable } from "./player/state";
import { playerState } from "./player/world-state";
import { RUPA_BAHARU } from "./rupa";
import { useVehicleLights } from "./vehicle-motion";

// Muat atlas sebelum pemain menukar kenderaan. Cache GLB trafik menggunakan
// senarai URL, manakala kereta pemain menggunakan satu URL untuk setiap model.
for (const id of RUPA_BAHARU ? [] : ["hatchback-13", "sedan-16", "van-kargo", "lori-kargo"]) {
  useGLTF.preload(assetUrl(carFitModelUrl(playerCarFit(id).model)));
}

export function PlayerCar() {
  const activeId = useGameStateStore((s) => s.activeVehicleId);
  const count = useDeliveryStore((s) => s.session.cargo.filter((p) => isPallet(p) && p.status !== "delivered").length);
  // Palet yang masih dibawa pekerja gudang belum berada di atas lori.
  const belumMasuk = useMuat((s) => s.palet);
  const palet = Math.max(0, count - belumMasuk);
  const { model } = useMemo(() => playerCarFit(activeId), [activeId]);
  const { scene } = useGLTF(assetUrl(carFitModelUrl(model)));
  // Atlas asal dikongsi dengan trafik. Panel baharu menggunakan saiz dunia dalam meter.
  const original = scene.getObjectByName("body") as Mesh;
  const atlas = (original.material as MeshStandardMaterial).map;
  const car = useMemo(() => buildCar(model, true, palet), [model, palet]);
  const wheels = useRef<InstancedMesh>(null);
  const pivot = useMemo(() => new Object3D(), []);
  const spin = useRef(0);
  const lights = useVehicleLights();
  // Buka laluan di sisi yang dipilih semasa masuk atau keluar sahaja.
  const door = useMemo(() => ({ side: { value: 0 }, z: { value: cabin(model).seatZ } }), [model]);
  function openDoor(shader: Parameters<MeshStandardMaterial["onBeforeCompile"]>[0], body = false) {
    shader.uniforms.doorSide = door.side;
    shader.uniforms.seatZ = door.z;
    shader.uniforms.doorTop = { value: car.roofY - 0.016 };
    shader.vertexShader = `${body ? "attribute float doorPanel;" : ""} varying vec3 panelPoint;\n${shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\npanelPoint=position;${body ? "if(doorPanel>.5)panelPoint=vec3(0.);" : ""}`)}`;
    shader.fragmentShader = `varying vec3 panelPoint; uniform float doorSide,seatZ,doorTop;\n${shader.fragmentShader.replace(
      "#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>
   if(panelPoint.x*doorSide>.62 && panelPoint.y>.26 && panelPoint.y<doorTop && abs(panelPoint.z-seatZ-.09)<.61)discard;`,
    )}`;
  }
  function compile(shader: Parameters<MeshStandardMaterial["onBeforeCompile"]>[0]) {
    lights(shader);
    vehicleFinish(shader);
    openDoor(shader, true);
  }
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
    const t = playerMutable.transition;
    const motor = playerMutable.motor;
    const point = t?.kind === "mounting" ? t.side : t?.end;
    const angle = t ? boarding(t, true).angle : 0;
    door.side.value =
      point && angle > 0
        ? Math.sign((point.x - motor.x) * Math.cos(motor.heading) - (point.z - motor.z) * Math.sin(motor.heading))
        : 0;
    car.swing(door.side.value, angle);
    const steer = playerState.isOnFoot() ? 0 : -playerState.getSteer();
    spin.current = (spin.current + (playerState.getSpeed() * Math.min(dt, 0.25)) / car.r) % (2 * Math.PI);
    car.steer(steeringAngle(-steer));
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
        <meshStandardMaterial
          map={atlas}
          vertexColors
          onBeforeCompile={(shader) => openDoor(shader)}
          transparent
          opacity={0.39}
          depthWrite={false}
          roughness={0.14}
        />
      </mesh>
      <instancedMesh name="car-wheels" ref={wheels} args={[car.wheel, undefined, 4]} castShadow>
        <meshStandardMaterial vertexColors roughness={0.9} onBeforeCompile={vehicleFinish} />
      </instancedMesh>
    </group>
  );
}
