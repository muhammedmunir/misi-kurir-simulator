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
import { DATA, MODEL, bahagian, bahanAsal, bahanKenderaan, failBadan, khas, seragamKenderaan } from "./kenderaan";
import { buangGeometri, buatEngkol, buatKotak, buatPlat } from "./kenderaan-bahagian";
import { ukuranTunggang } from "./kenderaan-ukuran";
import { lukisBadan } from "./lukis";
import type { Watak } from "./orang";
import { poseJauh } from "./pose-jauh";
import { buatRodaDua } from "./roda-dua";
import { buatBahanSatu } from "./satu-bahan";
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

export function binaKenderaan(id: string, adegan: THREE.Object3D) {
  const nama = MODEL[id];
  const d = DATA[nama];
  const g = bahagian(adegan, nama);
  const s = seragamKenderaan();
  const bahan = bahanKenderaan(bahanAsal(adegan), "pejal", s, { catAsal: d.cat, ...khas(nama) });
  const akar = new THREE.Group();
  const plat = buatPlat(d, "MKS 2057", !d.pintu);
  const kod = lukisBadan(nama, buatBahanSatu());
  akar.add(kod ? kod.tetap : new THREE.Mesh(g.badan, bahan), plat);
  const hendal = new THREE.Group();
  hendal.matrixAutoUpdate = false;
  if (kod) hendal.add(kod.hendal);
  else if (g.stereng) hendal.add(new THREE.Mesh(g.stereng, bahan));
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
  return {
    akar,
    kod,
    bahan: [bahan, ...(kod?.bahan ?? [])],
    s,
    hendal,
    roda,
    engkol,
    plat,
    kotak,
    ukur: ukuranTunggang(id),
  };
}

const paksi = new THREE.Vector3();
const m = new THREE.Matrix4();

/** Kenderaan pemain lain dalam talian, dengan penunggang sebenar di atas basikal dan motor. */
export default function KenderaanJauh({
  kind,
  look,
  topi,
  getOpacity,
  getSpeed,
}: {
  kind: Exclude<RemoteKind, "kaki">;
  look?: string;
  topi?: string;
  getOpacity: () => number;
  getSpeed: () => number;
}) {
  const model = useGLTF(assetUrl(failBadan(MODEL[ID[kind]]))).scene;
  const k = useMemo(() => binaKenderaan(ID[kind], model), [kind, model]);
  useSediaShader(k.akar);
  const motor = useRef<THREE.Group>(null);
  const gerak = useRef({ jarak: 0, engkol: 0, steer: 0, condong: 0, arah: Number.NaN });
  const kurier = useRef<THREE.Object3D | null>(null);
  const badan = useRef<THREE.Group>(null);
  const malam = useGameStateStore((s) => scooterLightingOn(s.settings.rainMode, s.worldMinutes));
  useEffect(
    () => () => {
      for (const b of k.bahan) b.dispose();
      buangGeometri(k.plat, k.engkol?.akar, k.kotak, k.kod?.tetap, k.kod?.hendal);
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
    if (motor.current && k.ukur.seat) {
      const sudut = THREE.MathUtils.clamp(-Math.atan((laju * pusing) / 9.81) * (k.engkol ? 0.45 : 0.72), -0.6, 0.6);
      g.condong = THREE.MathUtils.damp(g.condong, laju > 0.5 ? sudut : 0, 5, dt);
      motor.current.rotation.z = g.condong;
    }
    g.engkol = ((g.jarak / GEAR) * Math.PI * 2) % (Math.PI * 2);
    k.s.malam.value = Number(malam);
    // Watak disediakan berasingan daripada kenderaan; motor tanpa penunggang tidak ditunjukkan sementara menunggu.
    if (badan.current && k.ukur.seat) badan.current.visible = !!kurier.current?.children[0]?.visible;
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
    if (k.kod) k.kod.depan.emissiveIntensity = k.s.malam.value * 3;
    if (k.kod) k.kod.ekor.emissiveIntensity = k.s.malam.value * 0.7;
    for (const b of k.bahan) {
      b.opacity = legap;
      if (b.transparent === legap < 1) continue;
      b.transparent = legap < 1;
      b.needsUpdate = true;
    }
  });
  return (
    <group ref={motor}>
      <group ref={badan}>
        <primitive object={k.akar} />
      </group>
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
              poseJauh(root.userData.watak as Watak, root, motor.current, k.ukur, {
                laju: getSpeed(),
                steer,
                engkol,
                topi,
              });
          }}
        />
      )}
    </group>
  );
}
