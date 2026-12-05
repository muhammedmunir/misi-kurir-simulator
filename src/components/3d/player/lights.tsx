/**
 * Lampu skuter (Pelan 039).
 *
 * Lampu hanya menyala ketika ditunggang: motor diparkir = lampu padam.
 * Intensiti 0 (bukan unmount/`visible`) supaya bilangan lampu adegan tetap —
 * elak kompil semula shader setiap kali pemain naik atau turun.
 */
import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { AdditiveBlending, type Mesh, Object3D, type SpotLight } from "three";
import { playerMutable } from "./state";

const HEADLIGHT_INTENSITY = 70;

export function ScooterLights() {
  const spot = useRef<SpotLight>(null);
  const cone = useRef<Mesh>(null);
  useFrame(() => {
    const on = !playerMutable.onFoot;
    if (spot.current) spot.current.intensity = on ? HEADLIGHT_INTENSITY : 0;
    if (cone.current) cone.current.visible = on;
  });
  const [target] = useState(() => {
    const aim = new Object3D();
    aim.position.set(0, -0.25, 6.8);
    return aim;
  });

  return (
    <group name="scooter-lights">
      <primitive object={target} />
      <spotLight
        ref={spot}
        name="scooter-headlight"
        position={[0, 0.61, 0.84]}
        target={target}
        color="#ffe3b5"
        intensity={0}
        distance={24}
        angle={0.29}
        penumbra={0.78}
        castShadow={false}
      />
      <mesh
        ref={cone}
        visible={false}
        position={[0, 0.39, 2.24]}
        rotation={[-1.42, 0, 0]}
        userData={{ noShadow: true }}
      >
        <coneGeometry args={[0.62, 2.85, 24, 1, true]} />
        <meshBasicMaterial color="#ffe3b5" transparent opacity={0.055} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}
