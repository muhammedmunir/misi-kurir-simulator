/**
 * Lampu depan kenderaan pemain, rupa ringan (Pelan 039).
 *
 * Lampu hanya menyala ketika ditunggang pada waktu gelap atau hujan.
 * Naik dan turun hanya menukar intensiti, jadi bilangan lampu adegan tetap dan shader tidak disusun semula.
 * Pada siang yang kering lampu ini disorokkan: lampu berintensiti 0 pun dikira bagi setiap piksel, dan peranti lemah merasainya.
 */
import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { AdditiveBlending, type Mesh, Object3D, type SpotLight } from "three";
import { playerMutable } from "./state";

/**
 * Punca cahaya diangkat melebihi kanta sebenar: dari aras kanta, cahaya mengiringi jalan dan hampir tidak menerangi aspal.
 * `depan` ialah jarak hidung kenderaan dari pusatnya.
 */
export function HeadLights({
  nyala,
  depan = 0.84,
  kereta = false,
}: { nyala: boolean; depan?: number; kereta?: boolean }) {
  const spot = useRef<SpotLight>(null);
  const cone = useRef<Mesh>(null);
  useFrame(() => {
    const on = nyala && !playerMutable.onFoot;
    if (spot.current) spot.current.intensity = on ? (kereta ? 420 : 260) : 0;
    if (cone.current) cone.current.visible = on;
  });
  const [target] = useState(() => {
    const aim = new Object3D();
    aim.position.set(0, 0, depan + 13);
    return aim;
  });

  return (
    <group name="scooter-lights">
      <primitive object={target} />
      <spotLight
        ref={spot}
        name="scooter-headlight"
        visible={nyala}
        position={[0, 1.7, depan]}
        target={target}
        color="#ffe3b5"
        intensity={0}
        distance={30}
        angle={kereta ? 0.52 : 0.4}
        penumbra={0.9}
        castShadow={false}
      />
      {!kereta && (
        <mesh
          ref={cone}
          visible={false}
          position={[0, 0.39, depan + 1.4]}
          rotation={[-1.42, 0, 0]}
          userData={{ noShadow: true }}
        >
          <coneGeometry args={[0.62, 2.85, 24, 1, true]} />
          <meshBasicMaterial
            color="#ffe3b5"
            transparent
            opacity={0.055}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}
