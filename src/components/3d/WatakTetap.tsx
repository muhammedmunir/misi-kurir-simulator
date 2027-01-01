import { ayunSepana, raju } from "@/bengkel/kerja-raju";
import { ReceiverClothes } from "@/delivery/ReceiverClothes";
import type { IdWatak } from "@/malam/watak";
import { useFrame } from "@react-three/fiber";
import { Suspense, lazy, useEffect, useMemo, useRef } from "react";
import { type Group, MathUtils, type Object3D } from "three";
import { orangBerbayang } from "./BayangSentuh";
import { CharacterGLB, type CharacterKey, type Clip } from "./CharacterGLB";
import { useCharacterSet } from "./character-style";
import { LUTUT_RINGAN, baikiRingan, cakapRingan, lambaiRingan } from "./isyarat-ringan";
import { RUPA_BAHARU } from "./rupa";
import { keadaanBaharu, kemasWatak } from "./watak-tetap";

const WatakTetapBaharu = lazy(() => import("./realistik/WatakTetap"));

const RINGAN: Record<IdWatak, { model: CharacterKey; pakaian?: "baju-kerja" }> = {
  din: { model: "courier" },
  penjual: { model: "receiverF" },
  raju: { model: "receiverM", pakaian: "baju-kerja" },
};
const SEMUA = Object.keys(RINGAN) as IdWatak[];

function Ringan({ id }: { id: IdWatak }) {
  const kumpulan = useRef<Group>(null);
  const k = useMemo(keadaanBaharu, []);
  const pulih = useRef<(() => void)[]>([]);
  const kuat = useRef({ lambai: 0, cakap: 0, masa: 0 });
  const { model, pakaian } = RINGAN[id];
  useEffect(() => {
    const o = kumpulan.current;
    if (!o) return;
    orangBerbayang.add(o);
    return () => void orangBerbayang.delete(o);
  }, []);
  useFrame(({ camera }, dt) => {
    const g = kumpulan.current;
    if (!g || !kemasWatak(id, k, g, camera, Math.min(dt, 0.1)) || id !== "raju") return;
    if (raju.tempat?.cangkung) g.position.y -= raju.turun * LUTUT_RINGAN;
  });
  const gaya = (akar: Object3D, dt: number) => {
    const s = kuat.current;
    s.masa += dt;
    s.lambai = MathUtils.damp(s.lambai, Number(k.isyarat === "lambai"), 7, dt);
    s.cakap = MathUtils.damp(s.cakap, Number(k.isyarat === "cakap"), 5, dt);
    const tulang = (nama: string) => {
      const b = akar.getObjectByName(nama);
      if (b) {
        const q = b.quaternion.clone();
        pulih.current.push(() => b.quaternion.copy(q));
      }
      return b;
    };
    if (id === "raju" && raju.tempat)
      baikiRingan(tulang, raju.turun, raju.tempat.cangkung, raju.putar ? ayunSepana(raju.putar) : 0);
    lambaiRingan(tulang, s.lambai, s.masa);
    cakapRingan(tulang, s.cakap, s.masa);
  };
  return (
    <group ref={kumpulan} name={`watak-${id}`} visible={false}>
      <CharacterGLB
        model={model}
        characterSet="realistik"
        dockWorker={model === "courier"}
        pickClip={(): { clip: Clip } => ({ clip: id === "raju" && raju.laju > 0 ? "walk" : "idle" })}
        tidur={() => !kumpulan.current?.visible}
        beforeAnimate={() => {
          for (const undur of pulih.current) undur();
          pulih.current.length = 0;
        }}
        afterAnimate={gaya}
      />
      {pakaian && <ReceiverClothes outfit={pakaian} name={`pakaian-${id}`} female={false} />}
    </group>
  );
}

/** Abang Din, Kak Lina dan Raju; solo sahaja. Set watak percubaan (`?watak=`) tidak mempunyai model mereka. */
export function WatakTetap() {
  const lalai = useCharacterSet((s) => s.id === "realistik");
  if (!lalai) return null;
  return (
    <Suspense fallback={null}>
      {SEMUA.map((id) => (RUPA_BAHARU ? <WatakTetapBaharu key={id} id={id} /> : <Ringan key={id} id={id} />))}
    </Suspense>
  );
}
