import { GARISAN } from "@/bersama/cabaran";
import { PinDestinasi } from "@/components/3d/pin-destinasi";
import { buangPelanggar, tambahPelanggar } from "@/components/3d/player/colliders";
import { playerState } from "@/components/3d/player/world-state";
import { useFrame } from "@react-three/fiber";
import { useEffect } from "react";
import { batalLumba, langkahLumba, sasaranLumba, useLumba } from "./lumba";

/** Gelang yang mesti dilalui, dengan pin yang sama seperti alamat parsel. */
export function Gelang({ x, z, utama }: { x: number; z: number; utama: boolean }) {
  return (
    <group position={[x, 0, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}>
        <ringGeometry args={[4.6, 5, 48]} />
        <meshBasicMaterial color="#ffc21a" transparent opacity={0.75} depthWrite={false} />
      </mesh>
      <PinDestinasi utama={utama} />
    </group>
  );
}

/** Peti surat merah di kaki lima. */
function Kotak({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0.15, z]}>
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.04, 0.05, 0.9, 10]} />
        <meshStandardMaterial color="#3a4046" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.08, 0]}>
        <boxGeometry args={[0.46, 0.4, 0.32]} />
        <meshStandardMaterial color="#c81e1e" roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.28, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.16, 0.16, 0.46, 20]} />
        <meshStandardMaterial color="#c81e1e" roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.18, 0]}>
        <boxGeometry args={[0.32, 0.035, 0.335]} />
        <meshStandardMaterial color="#20242a" roughness={0.8} />
      </mesh>
    </group>
  );
}

export function PetiLumba() {
  const { fasa, peti, siap } = useLumba();
  // Kembali ke menu atau memuat permainan lain menamatkan lumba.
  useEffect(() => batalLumba, []);
  useFrame(() => langkahLumba(playerState.getPosition(), performance.now()));
  const dilukis = fasa !== "tiada" && fasa !== "tamat";
  useEffect(() => {
    if (!dilukis) return;
    const pejal = peti.map(({ kotak: { x, z } }) => ({
      minX: x - 0.23,
      maxX: x + 0.23,
      minZ: z - 0.17,
      maxZ: z + 0.17,
    }));
    tambahPelanggar(pejal);
    return () => buangPelanggar(pejal);
  }, [dilukis, peti]);
  // Dipasang sejak "sedia" supaya bahan baharu disusun sebelum masa mula berjalan.
  if (!dilukis) return null;
  const baki = peti.filter((p) => !siap.includes(p.id));
  const nama = sasaranLumba(playerState.getPosition())?.name;
  return (
    <group userData={{ noCastShadow: true }}>
      {peti.map((p) => (
        <Kotak key={p.id} {...p.kotak} />
      ))}
      {baki.map((p) => (
        <Gelang key={p.id} {...p.titik} utama={p.nama === nama} />
      ))}
      {!baki.length && <Gelang {...GARISAN} utama />}
    </group>
  );
}
