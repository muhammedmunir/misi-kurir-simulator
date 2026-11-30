import { generateNPCTraffic, setLiveTraffic, updateNPCTraffic } from "@/lib/npc-traffic";
import { useFrame } from "@react-three/fiber";
import { Suspense, useMemo, useRef, useState } from "react";
import { Box3, type InstancedMesh, Matrix4, Sphere } from "three";
import { playerState } from "./PlayerController";
import { CAR_MODELS, carModelFor, carModelPath, trafficCarSize } from "./car-models";
import { fitMatrix, useMergedModels } from "./merged-model";

const NPC_COUNT = 8;
const sizes = CAR_MODELS.map((url) => trafficCarSize(carModelPath(url)));

function TrafficModels() {
  const models = useMergedModels(CAR_MODELS);
  const [initial] = useState(() => generateNPCTraffic(NPC_COUNT));
  const dataRef = useRef(initial);
  const meshRefs = useRef<(InstancedMesh | null)[]>([]);
  const matrix = useMemo(() => new Matrix4(), []);
  const bounds = useMemo(() => CAR_MODELS.map(() => new Box3()), []);
  const carBounds = useMemo(() => new Box3(), []);
  const counts = useMemo(() => {
    const counts = Array.from(CAR_MODELS, () => 0);
    initial.forEach((_, i) => counts[carModelFor(i)]++);
    return counts;
  }, [initial]);

  useFrame((_state, delta) => {
    const updated = updateNPCTraffic(dataRef.current, Math.min(delta, 0.05), { player: playerState.getPosition() });
    dataRef.current = updated;
    setLiveTraffic(updated);

    for (const box of bounds) box.makeEmpty();
    updated.forEach((npc, i) => {
      const modelIndex = carModelFor(i);
      const mesh = meshRefs.current[modelIndex];
      if (!mesh) return;
      const { x, z } = npc.position;
      const slot = Math.floor(i / CAR_MODELS.length);
      fitMatrix(models[modelIndex].box, { x, z, ...sizes[modelIndex], rotY: npc.heading }, matrix);
      mesh.setMatrixAt(slot, matrix);
      bounds[modelIndex].union(carBounds.copy(models[modelIndex].box).applyMatrix4(matrix));
    });
    // Julat instans bergerak setiap frame; sempadan yang lapuk boleh memotong trafik yang kelihatan.
    meshRefs.current.forEach((mesh, i) => {
      if (!mesh || bounds[i].isEmpty()) return;
      mesh.instanceMatrix.needsUpdate = true;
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
  return (
    <Suspense fallback={null}>
      <TrafficModels />
    </Suspense>
  );
}
