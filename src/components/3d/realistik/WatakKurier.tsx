import { courierLookOf } from "@/data/courier-look";
import { assetUrl } from "@/lib/asset-url";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import type { CharacterGLB } from "../CharacterGLB";
import type { Clip } from "../character-style";
import { playerMutable } from "../player/state";
import { surfaceLift } from "../surface-lift";
import type { NamaKlip } from "./gerak";
import { Watak } from "./orang";

export const failOrang = (nama: string) => assetUrl(`/aset/orang/${nama}.glb`);

type Prop = Parameters<typeof CharacterGLB>[0];

const AKSI: Partial<Record<Clip, NamaKlip>> = {};
const permukaan = (x: number, z: number) => surfaceLift(x, z);

/** Model kurier mengikut pilihan pemain; simpanan lama membawa nilai yang sama. */
function pilihModel({ model, look, dockWorker }: Prop) {
  if (dockWorker) return { nama: "dok", jantina: "l" as const, warna: undefined };
  if (model === "receiverF") return { nama: "terima-p1", jantina: "p" as const, warna: undefined };
  if (model === "receiverM") return { nama: "terima-l1", jantina: "l" as const, warna: undefined };
  const { model: jenis, color: warna } = courierLookOf(look);
  const jantina = jenis === "perempuan" ? ("p" as const) : ("l" as const);
  return { nama: `kurier-${jantina}`, jantina, warna };
}

/** Pengganti `CharacterGLB` dalam rupa baharu, dengan prop dan urutan bingkai yang sama. */
export default function WatakKurier(p: Prop) {
  const { nama, jantina, warna } = pilihModel(p);
  const [orang, gerak] = useGLTF([failOrang(nama), failOrang(`gerak-${jantina}`)]);
  const { noShadow, getOpacity } = p;
  const root = useRef<THREE.Group>(null);
  const lutsinar = !!getOpacity;
  const w = useMemo(
    () => new Watak(orang.scene, gerak, { warna, lutsinar, tanpaBayang: noShadow }),
    [orang, gerak, warna, lutsinar, noShadow],
  );
  const klip = useRef<Clip>("idle");
  useEffect(() => {
    w.hidupkan();
    // Alat ukur gerakan (dev) membaca tulang sebenar.
    if (import.meta.env.DEV) Object.assign(window, { [`__watak_${p.pickClip?.name ?? p.model}`]: w });
    return () => w.buang();
  }, [w, p.pickClip, p.model]);
  useFrame((_, dt) => {
    p.beforeAnimate?.();
    const { clip } = p.pickClip?.() ?? { clip: p.clip ?? "idle" };
    if (clip === "pickup" && klip.current !== "pickup") w.angkatBarang();
    klip.current = clip;
    const pandu = clip === "drive";
    const bawa = clip === "carry" || clip === "carryWalk" || clip === "pickup" || clip === "take";
    w.kemas(p.timeScale === 0 ? 0 : dt, {
      mod: pandu ? "duduk" : "kaki",
      aksi: AKSI[clip] ?? null,
      bawa,
      bercakap: clip === "take" && !!p.look,
      tanah: permukaan,
    });
    if (getOpacity) w.kelegapan(getOpacity());
    if (root.current) p.afterAnimate?.(root.current, dt);
    w.siapkanTangan(pandu || bawa || !!playerMutable.transition);
  });
  return (
    <group ref={root} name={`character-${p.model}`} userData={{ characterModel: p.model, watak: w }}>
      <primitive object={w.akar} />
    </group>
  );
}

for (const n of ["kurier-l", "gerak-l"]) useGLTF.preload(failOrang(n));
