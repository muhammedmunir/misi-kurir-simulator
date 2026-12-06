import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type Group, type InstancedMesh, Matrix4, type Object3D } from "three";
import { buildBicycle } from "./bicycle-geometry";
import { BICYCLE_CRANK, BICYCLE_FRONT, BICYCLE_RADIUS, BICYCLE_REAR } from "./bicycle-motion";

export function Bicycle() {
  const geometry = useMemo(buildBicycle, []);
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
  return (
    <group name="bicycle">
      <mesh geometry={geometry.frame}>
        <meshStandardMaterial vertexColors roughness={0.85} flatShading />
      </mesh>
      <instancedMesh ref={wheels} args={[geometry.wheel, undefined, 2]} frustumCulled={false}>
        <meshStandardMaterial vertexColors roughness={0.8} />
      </instancedMesh>
      <object3D ref={rear} name="bicycle-rear-wheel" position={[0, BICYCLE_RADIUS, BICYCLE_REAR]} />
      <group ref={steering} name="bicycle-steering" position={[0, 0, BICYCLE_FRONT]}>
        <mesh geometry={geometry.fork}>
          <meshStandardMaterial vertexColors roughness={0.85} flatShading />
        </mesh>
        <object3D ref={front} name="bicycle-front-wheel" position={[0, BICYCLE_RADIUS, 0]} />
      </group>
      <mesh name="bicycle-crank" geometry={geometry.pedals} position={[0, BICYCLE_CRANK.y, BICYCLE_CRANK.z]}>
        <meshStandardMaterial vertexColors roughness={0.65} />
      </mesh>
    </group>
  );
}
