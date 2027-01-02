/** Telefon di tangan kurier rupa ringan. Kurier realistik memegang telefonnya sendiri (`realistik/barang-watak.ts`). */
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { telefon } from "./player/telefon";

export function TelefonTangan() {
  const kumpulan = useRef<Group>(null);
  useFrame(() => {
    const g = kumpulan.current;
    if (!g) return;
    g.visible = telefon.ringan;
    if (!g.visible) return;
    g.position.copy(telefon.pos);
    g.quaternion.copy(telefon.putar);
  });
  return (
    <group ref={kumpulan} visible={false}>
      <mesh>
        <boxGeometry args={[0.078, 0.155, 0.01]} />
        <meshStandardMaterial color="#15171a" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, 0.0055]}>
        <planeGeometry args={[0.07, 0.145]} />
        <meshStandardMaterial color="#20262a" emissive="#dfe9ee" emissiveIntensity={0.7} roughness={0.2} />
      </mesh>
    </group>
  );
}
