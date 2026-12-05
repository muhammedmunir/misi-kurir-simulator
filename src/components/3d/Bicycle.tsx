import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  type Group,
  type InstancedMesh,
  Matrix4,
  type Object3D,
  Quaternion,
  TorusGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  BICYCLE_CRANK,
  BICYCLE_FRONT,
  BICYCLE_GRIP,
  BICYCLE_RADIUS,
  BICYCLE_REAR,
  BICYCLE_SEAT,
  bicyclePedal,
} from "./bicycle-motion";

type Point = [number, number, number];
const steel = "#969fa0";
const rubber = "#252729";
const paint = "#17816d";

function colored(geometry: BufferGeometry, hex: string) {
  const color = new Color(hex);
  const count = geometry.getAttribute("position").count;
  const rgb = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(rgb, i * 3);
  geometry.setAttribute("color", new Float32BufferAttribute(rgb, 3));
  return geometry;
}

function tube(from: Point, to: Point, radius: number, color: string) {
  const a = new Vector3(...from);
  const b = new Vector3(...to);
  const direction = b.clone().sub(a);
  const geometry = new CylinderGeometry(radius, radius, direction.length(), 6);
  const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize());
  geometry.applyQuaternion(rotation);
  return colored(geometry.translate(...a.lerp(b, 0.5).toArray()), color);
}

function block(p: Point, size: Point, color: string) {
  return colored(new BoxGeometry(...size).translate(...p), color);
}

function merge(parts: BufferGeometry[]) {
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

function buildBicycle() {
  const crank: Point = [0, BICYCLE_CRANK.y, BICYCLE_CRANK.z];
  const seat: Point = [0, BICYCLE_SEAT.y - 0.045, BICYCLE_SEAT.z];
  const rear: Point = [0, BICYCLE_RADIUS, BICYCLE_REAR];
  const head: Point = [0, 0.79, 0.38];
  const grip: Point = [0, BICYCLE_GRIP.y, BICYCLE_GRIP.z];
  const frame = [
    tube(crank, seat, 0.024, paint),
    tube(head, crank, 0.026, paint),
    tube(seat, head, 0.019, paint),
    block([0, BICYCLE_SEAT.y - 0.022, BICYCLE_SEAT.z], [0.16, 0.044, 0.25], rubber),
    block([0, 0.69, -0.57], [0.32, 0.026, 0.38], steel),
  ];
  const fork = [tube(head, grip, 0.019, steel)];
  for (const side of [-1, 1]) {
    frame.push(tube(rear, seat, 0.012, paint), tube(rear, crank, 0.013, paint));
    frame.push(tube([side * 0.13, 0.68, -0.69], rear, 0.012, steel));
    fork.push(tube(head, [side * 0.046, BICYCLE_RADIUS, BICYCLE_FRONT], 0.018, paint));
    fork.push(tube(grip, [side * BICYCLE_GRIP.x, grip[1], grip[2]], 0.014, steel));
    fork.push(tube([side * 0.19, grip[1], grip[2]], [side * 0.29, grip[1], grip[2]], 0.022, rubber));
  }
  const wheel = [
    colored(new TorusGeometry(BICYCLE_RADIUS - 0.026, 0.026, 6, 24).rotateY(Math.PI / 2), rubber),
    colored(new TorusGeometry(BICYCLE_RADIUS - 0.051, 0.009, 5, 24).rotateY(Math.PI / 2), steel),
    tube([-0.046, 0, 0], [0.046, 0, 0], 0.026, steel),
  ];
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    const r = BICYCLE_RADIUS - 0.051;
    wheel.push(tube([i % 2 ? 0.021 : -0.021, 0, 0], [0, r * Math.sin(angle), r * Math.cos(angle)], 0.003, steel));
  }
  const pedals = [-1, 1].flatMap((side) => {
    const { x, y, z } = bicyclePedal(side, 0);
    const end: Point = [x, y - crank[1], z - crank[2]];
    return [tube([side * 0.09, 0, 0], end, 0.012, steel), block(end, [0.11, 0.022, 0.065], rubber)];
  });
  return {
    frame: merge(frame),
    fork: merge(fork.map((p) => p.translate(0, 0, -BICYCLE_FRONT))),
    wheel: merge(wheel),
    pedals: merge(pedals),
  };
}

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
        <meshStandardMaterial vertexColors roughness={0.6} />
      </mesh>
      <instancedMesh ref={wheels} args={[geometry.wheel, undefined, 2]} frustumCulled={false}>
        <meshStandardMaterial vertexColors roughness={0.8} />
      </instancedMesh>
      <object3D ref={rear} name="bicycle-rear-wheel" position={[0, BICYCLE_RADIUS, BICYCLE_REAR]} />
      <group ref={steering} name="bicycle-steering" position={[0, 0, BICYCLE_FRONT]}>
        <mesh geometry={geometry.fork}>
          <meshStandardMaterial vertexColors roughness={0.6} />
        </mesh>
        <object3D ref={front} name="bicycle-front-wheel" position={[0, BICYCLE_RADIUS, 0]} />
      </group>
      <mesh name="bicycle-crank" geometry={geometry.pedals} position={[0, BICYCLE_CRANK.y, BICYCLE_CRANK.z]}>
        <meshStandardMaterial vertexColors roughness={0.65} />
      </mesh>
    </group>
  );
}
