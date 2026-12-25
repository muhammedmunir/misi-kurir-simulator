import { assetUrl } from "@/lib/asset-url";
import { type Pemandu, arahTunjuk } from "@/tutorial/pemandu";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { playerMutable } from "../player/state";
import { surfaceLift } from "../surface-lift";
import { failOrang } from "./WatakKurier";
import { capai } from "./capai";
import { Watak } from "./orang";
import { useSediaShader } from "./sedia-shader";
import { terangGudang } from "./terang-gudang";

const titik = new THREE.Vector3();
const pandang = new THREE.Vector3();

/** Ketua gudang dalam rupa realistik; `din` digerakkan oleh `PemanduTutorial`. */
export default function AbangDin({
  din,
  sasaran,
  cakap,
}: { din: RefObject<Pemandu>; sasaran: () => { x: number; z: number } | null; cakap: () => boolean }) {
  const orang = useGLTF(assetUrl(failOrang("kerja-l")));
  const gerak = useGLTF(assetUrl(failOrang("gerak-l")));
  const w = useMemo(() => new Watak(orang.scene, gerak, { dalaman: true }), [orang, gerak]);
  useSediaShader(w.akar);
  const kumpulan = useRef<THREE.Group>(null);
  const tadi = useRef(false);
  useEffect(() => {
    w.hidupkan();
    return () => w.buang();
  }, [w]);
  useFrame((_, delta) => {
    const g = kumpulan.current;
    const d = din.current;
    if (!g) return;
    g.visible = d.tampak;
    if (!d.tampak) {
      tadi.current = false;
      return;
    }
    g.position.set(d.x, surfaceLift(d.x, d.z), d.z);
    g.rotation.y = d.arah;
    g.updateMatrixWorld(true);
    if (!tadi.current) w.letak();
    tadi.current = true;
    terangGudang(w.cahayaDalam, g);
    const p = playerMutable.pos;
    const s = d.isyarat === "tunjuk" ? sasaran() : null;
    w.kemas(delta, {
      mod: "kaki",
      aksi: d.isyarat === "lambai" ? "lambai" : cakap() && d.laju < 0.3 && !s ? "cakap" : null,
      bercakap: cakap(),
      senyum: 0.6,
      pandang: d.laju < 0.3 ? pandang.set(p.x, p.y + 1.6, p.z) : null,
      tanah: surfaceLift,
    });
    w.genggam.fill(null);
    let sisi: 1 | -1 | 0 = 0;
    if (s) {
      // Tangan yang lebih dekat dengan sasaran menunjuk ke arahnya; `siapkanTangan` melembutkan peralihannya.
      const arah = arahTunjuk(g, s);
      sisi = arah.sisi;
      w.genggam[sisi === 1 ? 0 : 1] = 0.35;
      capai(w, g, sisi, g.localToWorld(titik.set(arah.x, arah.y, arah.z)), -1.35, 0);
    }
    w.siapkanTangan(sisi === 1, sisi === -1);
  });
  return (
    <group ref={kumpulan} name="abang-din" visible={false}>
      <primitive object={w.akar} />
    </group>
  );
}
