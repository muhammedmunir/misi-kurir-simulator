import { useGameStateStore } from "@/store/gamestate";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as T from "three";
import { neighbourhoods } from "./neighbourhood";
import { RUPA_BAHARU } from "./rupa";
import { breeze, gust } from "./streetscape";

const stalls = neighbourhoods.filter((l) => l[2] === "gerai");
const wings = [
  0, 0, 0.22, -0.29, 0.06, 0.04, 0, 0, -0.23, -0.29, 0.06, 0.04, -0.53, 0, -0.12, 0, 0, -0.07, 0, 0, 0.22, 0.29, 0.06,
  0.04, 0, 0, -0.23, 0.29, 0.06, 0.04, 0.53, 0, -0.12, 0, 0, -0.07,
];
function fabric() {
  const points: number[] = [];
  const colors: number[] = [];
  const weights: number[] = [];
  function vertex(x: number, y: number, z: number, c: T.Color, w: number) {
    points.push(x, y, z);
    colors.push(c.r, c.g, c.b);
    weights.push(w);
  }
  for (const [x, z, kind] of neighbourhoods) {
    if (kind === "gerai" || kind === "kedai") {
      const post = x + (kind === "gerai" ? 2.36 : 4.86);
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 3; j++) {
          const c = new T.Color(["#174e43", "#ede7d6", "#b45739"][j]);
          for (const [a, b] of [
            [0, 0],
            [0, 1],
            [1, 1],
            [1, 1],
            [1, 0],
            [0, 0],
          ]) {
            const u = (a + i) / 12;
            vertex(post + 1.26 * u, 2.33 - (j + b) * 0.23 - 0.12 * u, z + 3.06, c, u);
          }
        }
    }
    for (let i = 0; i < (RUPA_BAHARU ? 0 : 110); i++) {
      const tx = x + Math.sin(i * 77) * 11;
      const tz = z + 10 + Math.cos(i * 31) * 1.3;
      const c = new T.Color(i % 2 ? "#728b46" : "#576f37");
      vertex(tx, 0.01, tz, c, 0);
      vertex(tx + 0.05, 0.01, tz + 0.02, c, 0);
      vertex(tx + 0.09, 0.17 + 0.06 * Math.sin(i), tz, c, 0.36);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setAttribute("flex", new T.Float32BufferAttribute(weights, 1));
  g.computeVertexNormals();
  return g;
}
/** Asap lembut: pinggir setiap kepul pudar, dan warnanya malap bersama hari. */
function soften(s: Parameters<T.Material["onBeforeCompile"]>[0]) {
  s.vertexShader = `varying float facing;\n${s.vertexShader}`.replace(
    "#include <project_vertex>",
    `#include <project_vertex>
 facing=abs(dot(normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*position),normalize(mvPosition.xyz)));`,
  );
  s.fragmentShader = `varying float facing;\n${s.fragmentShader}`.replace(
    "#include <color_fragment>",
    "#include <color_fragment>\n diffuseColor.a*=facing*facing*facing;",
  );
}
const PUFF = new T.Color("#d5d3c9");
function wind(s: Parameters<T.Material["onBeforeCompile"]>[0]) {
  s.uniforms.breeze = breeze;
  s.uniforms.gust = gust;
  s.vertexShader = `uniform float breeze,gust;attribute float flex;\n${s.vertexShader}`.replace(
    "#include <begin_vertex>",
    `#include <begin_vertex>
 float wave=flex*gust*sin(2.4*breeze-position.x*6.+position.y);
 transformed.z+=wave*.125;transformed.x+=.05*wave;`,
  );
}
export function OutdoorMotion() {
  const birds = useRef<T.InstancedMesh>(null);
  const smoke = useRef<T.InstancedMesh>(null);
  const flags = useMemo(fabric, []);
  const dummy = useMemo(() => new T.Object3D(), []);
  const vertices = useMemo(() => new T.Float32BufferAttribute(wings, 3), []);
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime;
    const m = useGameStateStore.getState().worldMinutes;
    if (birds.current) {
      const flock = birds.current;
      flock.visible = m >= 420 && m < 1140;
      const a = t * 0.14;
      for (let i = 0; i < 7; i++) {
        const r = 46 + (i % 3) * 1.22;
        const yaw = a - i * 0.036;
        dummy.position.set(Math.sin(yaw) * r, 16 + Math.sin(t + i) * 0.65, Math.cos(yaw) * r);
        dummy.rotation.set(0, yaw + Math.PI / 2, -0.14);
        dummy.scale.setScalar(0.85 + i * 0.025);
        dummy.updateMatrix();
        flock.setMatrixAt(i, dummy.matrix);
      }
      flock.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < vertices.count; i++)
        vertices.setY(i, wings[i * 3 + 1] + Math.abs(wings[i * 3]) * 0.53 * Math.sin(t * 15));
      vertices.needsUpdate = true;
    }
    if (smoke.current) {
      const plume = smoke.current;
      plume.count = 0;
      for (const [x, z] of stalls) {
        if (Math.hypot(camera.position.x - x, camera.position.z - z) > 55) continue;
        for (let j = 0; j < 8; j++) {
          const f = (t * 0.43 + j / 8) % 1;
          dummy.position.set(x + 1.43 + f * f * 0.75 * gust.value, 3.12 + f * 2.45, z + 0.14 * Math.sin(j + t));
          dummy.rotation.set(f, t + j, f * 3);
          dummy.scale.setScalar((0.15 + f * 0.21) * Math.sin(Math.PI * f) ** 0.45);
          dummy.updateMatrix();
          plume.setMatrixAt(plume.count++, dummy.matrix);
        }
      }
      if (RUPA_BAHARU) {
        const day = T.MathUtils.smoothstep(m, 390, 480) * (1 - T.MathUtils.smoothstep(m, 1110, 1170));
        (plume.material as T.MeshBasicMaterial).color.copy(PUFF).multiplyScalar(0.12 + 0.88 * day);
      }
      plume.visible = plume.count > 0;
      plume.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <group userData={{ noCastShadow: true }}>
      <mesh geometry={flags} userData={{ noShadow: true }}>
        <meshStandardMaterial side={T.DoubleSide} vertexColors roughness={0.88} onBeforeCompile={wind} />
      </mesh>
      <instancedMesh ref={birds} args={[undefined, undefined, 7]} frustumCulled={false} userData={{ noShadow: true }}>
        <bufferGeometry>
          <primitive object={vertices} attach="attributes-position" />
        </bufferGeometry>
        <meshBasicMaterial side={T.DoubleSide} color="#293332" />
      </instancedMesh>
      <instancedMesh
        ref={smoke}
        args={[undefined, undefined, 8 * stalls.length]}
        frustumCulled={false}
        userData={{ noShadow: true }}
      >
        <icosahedronGeometry args={[1, RUPA_BAHARU ? 3 : 0]} />
        <meshBasicMaterial
          transparent
          opacity={RUPA_BAHARU ? 0.16 : 0.105}
          color="#d5d3c9"
          depthWrite={false}
          {...(RUPA_BAHARU ? { onBeforeCompile: soften } : {})}
        />
      </instancedMesh>
    </group>
  );
}
