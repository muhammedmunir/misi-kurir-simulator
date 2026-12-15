import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type Group, type InstancedMesh, Matrix4, type Object3D } from "three";
import { buildBicycle } from "./bicycle-geometry";
import { bicyclePedal, bicycleSetFor } from "./bicycle-motion";

/** Basikal untuk set watak semasa: Mini → geometri Mini sendiri (041d), selain itu → skala penuh. */
export function Bicycle({ mini = false }: { mini?: boolean }) {
  const set = useMemo(() => bicycleSetFor(mini), [mini]);
  const geometry = useMemo(() => buildBicycle(set), [set]);
  const rear = useRef<Object3D>(null);
  const front = useRef<Object3D>(null);
  const steering = useRef<Group>(null);
  const wheels = useRef<InstancedMesh>(null);
  const frontMatrix = useMemo(() => new Matrix4(), []);
  useFrame(() => {
    if (!rear.current || !front.current || !steering.current || !wheels.current) return;
    rear.current.updateMatrix();
    front.current.updateMatrix();
    steering.current.updateMatrix();
    wheels.current.setMatrixAt(0, rear.current.matrix);
    wheels.current.setMatrixAt(1, frontMatrix.multiplyMatrices(steering.current.matrix, front.current.matrix));
    wheels.current.instanceMatrix.needsUpdate = true;
  });
  useEffect(
    () => () => {
      for (const part of Object.values(geometry)) part.dispose();
    },
    [geometry],
  );
  // Titik pedal (ruang engkol, crank = 0): sasaran ukur `pedalGap()` e2e 041d.
  const pedalLeft = bicyclePedal(1, 0, set);
  const pedalRight = bicyclePedal(-1, 0, set);
  return (
    <group name="bicycle">
      <mesh geometry={geometry.frame}>
        <meshStandardMaterial vertexColors roughness={0.85} flatShading />
      </mesh>
      {"crate" in geometry && (
        <mesh name="bicycle-crate" geometry={geometry.crate}>
          <meshStandardMaterial vertexColors roughness={0.85} flatShading />
        </mesh>
      )}
      <instancedMesh ref={wheels} args={[geometry.wheel, undefined, 2]} frustumCulled={false}>
        <meshStandardMaterial vertexColors roughness={0.8} />
      </instancedMesh>
      <object3D ref={rear} name="bicycle-rear-wheel" position={[0, set.radius, set.rear]} />
      <group ref={steering} name="bicycle-steering" position={[0, 0, set.front]}>
        <mesh geometry={geometry.fork}>
          <meshStandardMaterial vertexColors roughness={0.85} flatShading />
        </mesh>
        <object3D ref={front} name="bicycle-front-wheel" position={[0, set.radius, 0]} />
      </group>
      <group name="bicycle-crank" position={[0, set.crank.y, set.crank.z]}>
        <mesh geometry={geometry.pedals}>
          <meshStandardMaterial vertexColors roughness={0.65} />
        </mesh>
        <object3D name="bicycle-pedal-left" position={[pedalLeft.x, 0, pedalLeft.z]} />
        <object3D name="bicycle-pedal-right" position={[pedalRight.x, 0, pedalRight.z]} />
      </group>
    </group>
  );
}
