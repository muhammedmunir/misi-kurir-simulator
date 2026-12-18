import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useRef } from "react";
import type { Group } from "three";
import { CharacterGLB } from "./3d/CharacterGLB";
import { useCharacterSet } from "./3d/character-style";

function AimCamera() {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    // Pandang tengah badan (y ≈ 0.7), bukan asal: kepala tidak terpotong dan kasut masih dalam bingkai.
    camera.lookAt(0, 0.7, 0);
    invalidate();
  }, [camera, invalidate]);
  return null;
}

function Turntable({ look, still }: { look?: string; still: boolean }) {
  const realistic = useCharacterSet((s) => s.id === "realistik");
  const figure = useRef<Group>(null);
  const elapsed = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    elapsed.current = 0;
    if (figure.current) figure.current.rotation.y = 0.32;
    invalidate();
  }, [invalidate]);
  useFrame((_state, dt) => {
    // Masa terhad: tunjuk sisi seragam tanpa gerakan berulang dalam menu.
    if (still || !figure.current || elapsed.current >= 4.5) return;
    elapsed.current += dt;
    figure.current.rotation.y = 0.32 + 0.45 * Math.sin(elapsed.current * 1.25);
    invalidate();
  });
  return (
    <group scale={realistic ? 1.45 / 1.75 : 1} ref={figure} rotation-y={0.32}>
      <CharacterGLB model="courier" look={look} timeScale={still ? 0 : 1} noShadow />
    </group>
  );
}

export default function CourierPreview({ look, still }: { look?: string; still: boolean }) {
  return (
    <Canvas
      style={{ width: "100%", height: "100%", position: "absolute", inset: 0 }}
      dpr={[1, 1.5]}
      frameloop="demand"
      camera={{ position: [0, 0.83, 3.5], fov: 34 }}
      fallback={<p className="courier-preview__status">Pratonton tidak tersedia.</p>}
      onCreated={({ gl }) => gl.domElement.removeAttribute("data-engine")}
    >
      <AimCamera />
      <ambientLight intensity={1.8} />
      <directionalLight position={[2, 4, 3]} intensity={2} />
      <Suspense fallback={null}>
        <Turntable key={`${look ?? "default"}:${still}`} look={look} still={still} />
      </Suspense>
    </Canvas>
  );
}
