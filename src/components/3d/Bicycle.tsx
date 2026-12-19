import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type Group, type InstancedMesh, Matrix4, type Object3D } from "three";
import { buildBicycle } from "./bicycle-geometry";
import { bicyclePedal, bicycleSetFor } from "./bicycle-motion";
import { useVehicleLights } from "./vehicle-motion";
import { articulated } from "./vehicle-parts";

export function Bicycle({ mini = false }: { mini?: boolean }) {
  const set = bicycleSetFor(mini);
  const model = useMemo(() => {
    const g = buildBicycle(set);
    return { ...articulated([g.frame], [g.fork, g.pedals]), wheel: g.wheel, crate: "crate" in g ? g.crate : null };
  }, [set]);
  const rear = useRef<Object3D>(null);
  const front = useRef<Object3D>(null);
  const steering = useRef<Group>(null);
  const crank = useRef<Group>(null);
  const wheels = useRef<InstancedMesh>(null);
  const frontMatrix = useMemo(() => new Matrix4(), []);
  const compile = useVehicleLights();
  useFrame(() => {
    if (!rear.current || !front.current || !steering.current || !wheels.current || !crank.current) return;
    rear.current.updateMatrix();
    front.current.updateMatrix();
    steering.current.updateMatrix();
    crank.current.updateMatrix();
    model.pose(0, steering.current.matrix);
    model.pose(1, crank.current.matrix);
    wheels.current.setMatrixAt(0, rear.current.matrix);
    wheels.current.setMatrixAt(1, frontMatrix.multiplyMatrices(steering.current.matrix, front.current.matrix));
    wheels.current.instanceMatrix.needsUpdate = true;
  });
  useEffect(
    () => () => {
      model.geometry.dispose();
      model.wheel.dispose();
      model.crate?.dispose();
    },
    [model],
  );
  const left = bicyclePedal(1, 0, set);
  const right = bicyclePedal(-1, 0, set);
  return (
    <group name="bicycle">
      <mesh geometry={model.geometry} castShadow>
        <meshStandardMaterial vertexColors roughness={0.46} metalness={0.08} onBeforeCompile={compile} />
      </mesh>
      {model.crate && (
        <mesh name="bicycle-crate" geometry={model.crate}>
          <meshStandardMaterial vertexColors roughness={0.55} />
        </mesh>
      )}
      <instancedMesh ref={wheels} args={[model.wheel, undefined, 2]} frustumCulled={false} castShadow>
        <meshStandardMaterial vertexColors roughness={0.82} />
      </instancedMesh>
      <object3D ref={rear} name="bicycle-rear-wheel" position={[0, set.radius, set.rear]} />
      <group ref={steering} name="bicycle-steering" position={[0, 0, set.front]}>
        <object3D ref={front} name="bicycle-front-wheel" position={[0, set.radius, 0]} />
      </group>
      <group ref={crank} name="bicycle-crank" position={[0, set.crank.y, set.crank.z]}>
        <object3D name="bicycle-pedal-left" position={[left.x, 0, left.z - set.crank.z]} />
        <object3D name="bicycle-pedal-right" position={[right.x, 0, right.z - set.crank.z]} />
      </group>
    </group>
  );
}
