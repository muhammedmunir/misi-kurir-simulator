import { assetUrl } from "@/lib/asset-url";
import type { IdWatak } from "@/malam/watak";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { playerMutable } from "../player/state";
import { surfaceLift } from "../surface-lift";
import { keadaanBaharu, kemasWatak } from "../watak-tetap";
import { failOrang } from "./WatakKurier";
import { Watak } from "./orang";
import { useSediaShader } from "./sedia-shader";
import { terangGudang } from "./terang-gudang";

/** Raju ialah orang yang sama yang menerima parsel di bengkelnya (`Penerima.tsx`). */
const RUPA: Record<IdWatak, { orang: string; gerak: "gerak-l" | "gerak-p" }> = {
  din: { orang: "kerja-l", gerak: "gerak-l" },
  penjual: { orang: "awam-p2", gerak: "gerak-p" },
  raju: { orang: "awam-l4", gerak: "gerak-l" },
};
const muka = new THREE.Vector3();

export default function WatakTetap({ id }: { id: IdWatak }) {
  const orang = useGLTF(assetUrl(failOrang(RUPA[id].orang)));
  const gerak = useGLTF(assetUrl(failOrang(RUPA[id].gerak)));
  const w = useMemo(() => new Watak(orang.scene, gerak, { dalaman: id === "din" }), [orang, gerak, id]);
  useSediaShader(w.akar);
  const kumpulan = useRef<THREE.Group>(null);
  const k = useMemo(keadaanBaharu, []);
  const tadi = useRef(false);
  useEffect(() => {
    w.hidupkan();
    return () => w.buang();
  }, [w]);
  useFrame(({ camera }, delta) => {
    const g = kumpulan.current;
    if (!g) return;
    if (!kemasWatak(id, k, g, camera, Math.min(delta, 0.1))) {
      tadi.current = false;
      return;
    }
    g.updateMatrixWorld(true);
    if (!tadi.current) w.letak();
    tadi.current = true;
    if (id === "din") terangGudang(w.cahayaDalam, g);
    const p = playerMutable.pos;
    w.kemas(delta, {
      mod: "kaki",
      aksi: k.isyarat,
      bercakap: k.isyarat === "cakap",
      senyum: k.dekat ? 0.7 : 0.25,
      pandang: k.dekat ? muka.set(p.x, p.y + 1.6, p.z) : null,
      tanah: surfaceLift,
    });
    w.genggam.fill(null);
    w.siapkanTangan(false, false);
  });
  return (
    <group ref={kumpulan} name={`watak-${id}`} visible={false}>
      <primitive object={w.akar} />
    </group>
  );
}
