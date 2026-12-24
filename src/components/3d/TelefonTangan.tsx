/** Telefon di tangan kurier semasa meja isihan dibuka; skrinnya dilukis oleh panel gudang di hadapannya. */
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { telefon } from "./player/telefon";

export function TelefonTangan() {
  const kumpulan = useRef<Group>(null);
  useFrame(() => {
    const g = kumpulan.current;
    if (!g) return;
    g.visible = telefon.t > 0;
    if (!g.visible) return;
    g.position.copy(telefon.pos);
    g.quaternion.copy(telefon.putar);
    // Sedikit lebih kecil daripada panel supaya bucunya tidak terkeluar di sudut bulat.
    g.scale.set(telefon.lebar * 0.955, telefon.tinggi * 0.965, 1);
  });
  return (
    <group ref={kumpulan} visible={false}>
      <mesh position={[0, 0, -0.005]}>
        <boxGeometry args={[1, 1, 0.009]} />
        <meshStandardMaterial color="#15171a" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, 0.0002]}>
        <planeGeometry args={[0.94, 0.96]} />
        <meshStandardMaterial color="#0d1f1a" emissive="#17463a" emissiveIntensity={0.9} roughness={0.2} />
      </mesh>
    </group>
  );
}
