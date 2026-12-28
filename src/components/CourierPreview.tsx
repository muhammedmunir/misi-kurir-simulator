import { assetUrl } from "@/lib/asset-url";
import { pusingan } from "@/store/pentas";
import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useDeferredValue, useEffect, useRef } from "react";
import { type Group, MathUtils, Vector3 } from "three";
import { CharacterGLB } from "./3d/CharacterGLB";
import { useCharacterSet } from "./3d/character-style";
import { failGaya } from "./3d/gaya-ringan";

// Badan penuh memandang y ≈ 0.7, bukan asal: kepala tidak terpotong dan kasut masih dalam bingkai.
const BADAN = { kamera: new Vector3(0, 0.83, 3.05), pandang: new Vector3(0, 0.7, 0) };
const MUKA = { kamera: new Vector3(0, 1.36, 1), pandang: new Vector3(0, 1.29, 0) };

function AimCamera({ dekat, still }: { dekat: boolean; still: boolean }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const t = useRef(0);
  const pandang = useRef(new Vector3());
  // biome-ignore lint/correctness/useExhaustiveDependencies: kanvas `demand` dibangunkan apabila bingkainya bertukar.
  useEffect(() => invalidate(), [camera, dekat, invalidate]);
  useFrame((_s, dt) => {
    const sasar = dekat ? 1 : 0;
    t.current = still ? sasar : MathUtils.damp(t.current, sasar, 7, Math.min(dt, 0.05));
    if (Math.abs(t.current - sasar) < 0.002) t.current = sasar;
    else invalidate();
    camera.position.lerpVectors(BADAN.kamera, MUKA.kamera, t.current);
    camera.lookAt(pandang.current.lerpVectors(BADAN.pandang, MUKA.pandang, t.current));
  });
  return null;
}

function Turntable({ look, still }: { look?: string; still: boolean }) {
  const realistic = useCharacterSet((s) => s.id === "realistik");
  const figure = useRef<Group>(null);
  const elapsed = useRef(0);
  const pusing = useRef(pusingan.sasar);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const bangun = () => invalidate();
    invalidate();
    // Seretan dan butang "Pusing" menukar `pusingan` di luar React.
    for (const n of ["pointermove", "click"] as const) window.addEventListener(n, bangun);
    return () => {
      for (const n of ["pointermove", "click"] as const) window.removeEventListener(n, bangun);
    };
  }, [invalidate]);
  useFrame((_state, dt) => {
    if (!figure.current) return;
    pusing.current = still ? pusingan.sasar : MathUtils.damp(pusing.current, pusingan.sasar, 12, Math.min(dt, 0.05));
    // Masa terhad: tunjuk sisi seragam tanpa gerakan berulang dalam menu.
    const ayun = !still && !pusingan.sasar && elapsed.current < 4.5;
    if (ayun) elapsed.current += dt;
    figure.current.rotation.y = 0.32 + 0.45 * Math.sin(elapsed.current * 1.25) + pusing.current;
    if (ayun || Math.abs(pusing.current - pusingan.sasar) > 0.002) invalidate();
  });
  return (
    <group scale={realistic ? 1.45 / 1.75 : 1} ref={figure} rotation-y={0.32}>
      <CharacterGLB model="courier" look={look} timeScale={still ? 0 : 1} noShadow />
    </group>
  );
}

export default function CourierPreview({
  look,
  still,
  dekat = false,
}: { look?: string; still: boolean; dekat?: boolean }) {
  // Model lama kekal kelihatan sehingga gantinya dimuat.
  const kini = useDeferredValue(look);
  const realistic = useCharacterSet((s) => s.id === "realistik");
  useEffect(() => {
    if (realistic) for (const m of ["lelaki", "perempuan"] as const) useGLTF.preload(assetUrl(failGaya(m)));
  }, [realistic]);
  return (
    <Canvas
      style={{ width: "100%", height: "100%", position: "absolute", inset: 0 }}
      dpr={[1, 1.5]}
      frameloop="demand"
      camera={{ position: [0, 0.83, 3.05], fov: 34 }}
      fallback={<p className="courier-preview__status">Pratonton tidak tersedia.</p>}
      onCreated={({ gl }) => gl.domElement.removeAttribute("data-engine")}
    >
      <AimCamera dekat={dekat} still={still} />
      <ambientLight intensity={1.8} />
      <directionalLight position={[2, 4, 3]} intensity={2} />
      <Suspense fallback={null}>
        <Turntable look={kini} still={still} />
      </Suspense>
    </Canvas>
  );
}
