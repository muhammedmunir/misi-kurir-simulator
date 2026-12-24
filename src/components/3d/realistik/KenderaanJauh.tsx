import { assetUrl } from "@/lib/asset-url";
import type { RemoteKind } from "@/online/presence";
import { useGameStateStore } from "@/store/gamestate";
import { scooterLightingOn } from "@/world/daytime";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RIDER_STEER_ANGLE } from "../rider-ik";
import WatakKurier from "./WatakKurier";
import { DATA, MODEL, bahagian, bahanAsal, bahanKenderaan, failJalan, seragamKenderaan } from "./kenderaan";
import { buangGeometri, buatEngkol, buatKotak, buatPlat } from "./kenderaan-bahagian";
import { ukuranTunggang } from "./kenderaan-ukuran";
import type { Watak } from "./orang";
import { poseJauh } from "./pose-jauh";
import { buatRodaDua } from "./roda-dua";
import { useSediaShader } from "./sedia-shader";

const ID: Record<Exclude<RemoteKind, "kaki">, string> = {
  basikal: "basikal",
  motor: "gen-2-matic",
  kereta: "sedan-16",
  van: "van-kargo",
  lori: "lori-kargo",
};
/** Satu pusingan engkol basikal menggerakkan roda sebanyak ini. */
const GEAR = 2.3;

function bina(id: string, adegan: THREE.Object3D) {
  const nama = MODEL[id];
  const d = DATA[nama];
  const g = bahagian(adegan);
  const s = seragamKenderaan();
  const bahan = bahanKenderaan(bahanAsal(adegan), "pejal", s, { catAsal: d.cat });
  const akar = new THREE.Group();
  const plat = buatPlat(d, "MKS 2057", !d.pintu);
  akar.add(new THREE.Mesh(g.badan, bahan), plat);
  const hendal = new THREE.Group();
  hendal.matrixAutoUpdate = false;
  if (g.stereng) hendal.add(new THREE.Mesh(g.stereng, bahan));
  akar.add(hendal);
  const roda = (d.pintu ? ["depan-kiri", "depan-kanan", "belakang-kiri", "belakang-kanan"] : ["depan", "belakang"]).map(
    (n) => {
      const depan = n.includes("depan");
      const w = d.roda[depan ? 0 : 1];
      const k = new THREE.Group();
      k.add(d.pintu ? new THREE.Mesh(g[`roda-${n}`], bahan) : buatRodaDua(nama, w, depan));
      k.rotation.order = "YXZ";
      k.position.set(n.endsWith("kiri") ? w.x : n.endsWith("kanan") ? -w.x : 0, w.y, w.z);
      (depan && d.paksi ? hendal : akar).add(k);
      return { k, depan, r: w.r };
    },
  );
  const engkol = d.engkol ? buatEngkol(d.engkol) : null;
  if (engkol) akar.add(engkol.akar);
  const kotak = buatKotak(nama);
  if (kotak) akar.add(kotak);
  return { akar, bahan, s, hendal, roda, engkol, plat, kotak, ukur: ukuranTunggang(id) };
}

const paksi = new THREE.Vector3();
const m = new THREE.Matrix4();

/** Kenderaan pemain lain dalam talian, dengan penunggang sebenar di atas basikal dan motor. */
export default function KenderaanJauh({
  kind,
  look,
  getOpacity,
  getSpeed,
}: {
  kind: Exclude<RemoteKind, "kaki">;
  look?: string;
  getOpacity: () => number;
  getSpeed: () => number;
}) {
  const model = useGLTF(assetUrl(failJalan(MODEL[ID[kind]]))).scene;
  const k = useMemo(() => bina(ID[kind], model), [kind, model]);
  useSediaShader(k.akar);
  const motor = useRef<THREE.Group>(null);
  const gerak = useRef({ jarak: 0, engkol: 0, steer: 0, arah: Number.NaN });
  const kurier = useRef<THREE.Object3D | null>(null);
  const malam = useGameStateStore((s) => scooterLightingOn(s.settings.rainMode, s.worldMinutes));
  useEffect(
    () => () => {
      k.bahan.dispose();
      buangGeometri(k.plat, k.engkol?.akar, k.kotak);
    },
    [k],
  );
  useFrame((_, delta) => {
    const g = gerak.current;
    const dt = THREE.MathUtils.clamp(delta, 1e-3, 0.1);
    const laju = getSpeed();
    const arah = motor.current?.parent?.rotation.y ?? 0;
    const pusing = Number.isNaN(g.arah) ? 0 : Math.atan2(Math.sin(arah - g.arah), Math.cos(arah - g.arah)) / dt;
    g.arah = arah;
    const steer = laju > 0.4 ? THREE.MathUtils.clamp((-pusing / laju) * 4, -1, 1) : 0;
    g.steer = THREE.MathUtils.damp(g.steer, steer, 6, dt);
    g.jarak += laju * dt;
    g.engkol = ((g.jarak / GEAR) * Math.PI * 2) % (Math.PI * 2);
    k.s.malam.value = Number(malam);
    const a = k.ukur.axis;
    if (a) {
      paksi.set(0, a.ya - a.y, a.za - a.z).normalize();
      k.hendal.matrix
        .makeTranslation(0, a.y, a.z)
        .multiply(m.makeRotationAxis(paksi, -g.steer * RIDER_STEER_ANGLE))
        .multiply(m.makeTranslation(0, -a.y, -a.z));
    }
    for (const r of k.roda) r.k.rotation.set((g.jarak / r.r) % (Math.PI * 2), r.depan && !a ? -g.steer * 0.45 : 0, 0);
    k.engkol?.putar(g.engkol);
    const legap = getOpacity();
    k.bahan.opacity = legap;
    if (k.bahan.transparent !== legap < 1) {
      k.bahan.transparent = legap < 1;
      k.bahan.needsUpdate = true;
    }
  });
  return (
    <group ref={motor}>
      <primitive object={k.akar} />
      {k.ukur.seat && (
        <WatakKurier
          model="courier"
          look={look}
          clip="drive"
          noShadow
          getOpacity={getOpacity}
          beforeAnimate={() => kurier.current?.position.set(0, 0, 0)}
          afterAnimate={(root) => {
            kurier.current = root;
            const { steer, engkol } = gerak.current;
            if (motor.current)
              poseJauh(root.userData.watak as Watak, root, motor.current, k.ukur, { laju: getSpeed(), steer, engkol });
          }}
        />
      )}
    </group>
  );
}
