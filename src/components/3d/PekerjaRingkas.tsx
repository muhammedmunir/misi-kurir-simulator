import { muat } from "@/warehouse/muat-gudang";
import { type GayaPekerja, TEMPAT, gayaPekerja, naikPalet } from "@/warehouse/pekerja";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import { CharacterGLB, type Clip } from "./CharacterGLB";
import { setBarang } from "./barang-gudang";
import { surfaceLift } from "./surface-lift";
import { angleDelta } from "./world-collision";

const klip = (g: GayaPekerja): Clip => {
  const jalan = g.babak === "angkut" || g.babak === "balik";
  if (g.bawa || g.troli) return jalan ? "carryWalk" : "carry";
  return jalan ? "walk" : "idle";
};

/** Pekerja gudang dalam rupa ringan. */
function Seorang({ nombor }: { nombor: number }) {
  const kumpulan = useRef<Group>(null);
  const barang = useMemo(setBarang, []);
  useEffect(() => barang.buang, [barang]);
  useFrame((_, dt) => {
    const o = kumpulan.current;
    if (!o) return;
    const g = gayaPekerja(muat.rancangan, nombor, muat.t);
    o.position.set(g.x, surfaceLift(g.x, g.z), g.z);
    o.rotation.y += angleDelta(g.arah, o.rotation.y) * (1 - Math.exp(-dt * 9));
    barang.tunjuk(g.bawa?.jenis ?? null, g.troli, naikPalet(g));
  });
  return (
    <group
      ref={kumpulan}
      name={`pekerja-${nombor}`}
      position={[TEMPAT[nombor].x, 0, TEMPAT[nombor].z]}
      rotation-y={Math.PI}
    >
      <CharacterGLB
        model="courier"
        characterSet="realistik"
        dockWorker
        pickClip={() => ({ clip: klip(gayaPekerja(muat.rancangan, nombor, muat.t)) })}
      />
      <group position={[0, 1.02, 0.36]}>
        <primitive object={barang.isi.kotak} />
        <primitive object={barang.isi.pukal} />
      </group>
      <primitive object={barang.isi.palet} />
    </group>
  );
}

export function PekerjaRingkas({ orang }: { orang: number }) {
  return Array.from({ length: orang }, (_, i) => <Seorang key={i === 0 ? "ketua" : "kedua"} nombor={i} />);
}
