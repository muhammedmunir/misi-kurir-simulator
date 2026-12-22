import { useFrame } from "@react-three/fiber";
import { Suspense, lazy, useEffect, useMemo, useRef } from "react";
import { Box3, Frustum, type InstancedMesh, Matrix4, type MeshStandardMaterial, Sphere } from "three";
import { trafficModel } from "./car-geometry";
import { CAR_MODELS, carModelFor, carModelPath, trafficCarSize } from "./car-models";
import { fitMatrix, useMergedModels } from "./merged-model";
import { RUPA_BAHARU } from "./rupa";
import { VEHICLE_ROOT_Y } from "./scooter-layout";
import { useTrafficStep } from "./traffic-step";

const TrafikBaharu = lazy(() => import("./realistik/TrafikBaharu"));
const NPC_COUNT = 8;
const sizes = CAR_MODELS.map((url) => trafficCarSize(carModelPath(url)));

function TrafficModels() {
  const originals = useMergedModels(CAR_MODELS);
  const angles = useRef<number[]>([]);
  const { initial, step } = useTrafficStep(NPC_COUNT);
  const meshRefs = useRef<(InstancedMesh | null)[]>([]);
  const matrix = useMemo(() => new Matrix4(), []);
  const bounds = useMemo(() => CAR_MODELS.map(() => new Box3()), []);
  const carBounds = useMemo(() => new Box3(), []);
  // Kapasiti instans: setiap model boleh memuat 2 kereta (8 NPC + 1 kereta ujian
  // `npc-ujian-*` yang dipindah/spawn melalui dev API). Tanpa ruang lebih, kereta
  // ke-9 melimpah slot dan tidak dirender (punca tangkapan sebelah-trafik 041c).
  const counts = useMemo(() => {
    const counts = Array.from(CAR_MODELS, () => 0);
    initial.forEach((_, i) => counts[carModelFor(i)]++);
    return counts.map((n) => n + 2);
  }, [initial]);

  const models = useMemo(
    () =>
      originals.map((source, i) =>
        trafficModel(carModelPath(CAR_MODELS[i]), counts[i], (source.material as MeshStandardMaterial).map),
      ),
    [originals, counts],
  );
  useEffect(
    () => () => {
      for (const m of models) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
    [models],
  );

  const view = useMemo(() => new Frustum(), []);
  useFrame(({ camera, clock }, delta) => {
    const { before: list, now: updated } = step(clock.elapsedTime, delta);

    // Kereta trafik tidak membuang bayang. Muat hanya instans yang terlihat,
    // supaya slot simpanan tidak melukis kereta tambahan di asalan.
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const box of bounds) box.makeEmpty();
    for (const mesh of meshRefs.current) if (mesh) mesh.count = 0;
    updated.forEach((npc, i) => {
      const modelIndex = carModelFor(i);
      const mesh = meshRefs.current[modelIndex];
      if (!mesh) return;
      const { x, z } = npc.position;
      const model = models[modelIndex];
      const previous = list[i];
      const travelled = Math.hypot(x - previous.position.x, z - previous.position.z);
      angles.current[i] = ((angles.current[i] ?? 0) + travelled / model.r) % (2 * Math.PI);
      fitMatrix(model.box, { x, z, ...sizes[modelIndex], rotY: npc.heading }, matrix);
      matrix.elements[13] += VEHICLE_ROOT_Y;
      carBounds.copy(model.box).applyMatrix4(matrix);
      if (!view.intersectsBox(carBounds)) return;
      model.motion.setXYZ(
        mesh.count,
        angles.current[i],
        Number(npc.speed < previous.speed || npc.speed < 0.08),
        npc.turn !== undefined ? -0.52 : 0,
      );
      mesh.setMatrixAt(mesh.count++, matrix);
      bounds[modelIndex].union(carBounds);
    });
    // Julat instans bergerak setiap frame; sempadan yang lapuk boleh memotong trafik yang kelihatan.
    meshRefs.current.forEach((mesh, i) => {
      if (!mesh || bounds[i].isEmpty()) return;
      mesh.instanceMatrix.needsUpdate = true;
      models[i].motion.needsUpdate = true;
      mesh.boundingSphere ??= new Sphere();
      bounds[i].getBoundingSphere(mesh.boundingSphere);
    });
  });

  return (
    <group userData={{ noCastShadow: true }}>
      {models.map((m, i) => (
        <instancedMesh
          key={CAR_MODELS[i]}
          name={CAR_MODELS[i]}
          ref={(mesh) => {
            meshRefs.current[i] = mesh;
          }}
          args={[m.geometry, m.material, counts[i]]}
        />
      ))}
    </group>
  );
}

export function NPCTraffic() {
  return <Suspense fallback={null}>{RUPA_BAHARU ? <TrafikBaharu count={NPC_COUNT} /> : <TrafficModels />}</Suspense>;
}
