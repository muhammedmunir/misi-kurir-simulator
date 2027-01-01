import { assetUrl } from "@/lib/asset-url";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { aksi, pekerja } from "../player/aksi-stesen";
import { playerMutable } from "../player/state";
import { surfaceLift } from "../surface-lift";
import { failOrang } from "./WatakKurier";
import { capai } from "./capai";
import { Watak } from "./orang";
import { useSediaShader } from "./sedia-shader";

const { position: TAPAK } = FUEL_STATIONS[0];
const LUKIS = 65;
const KAIN = new THREE.BoxGeometry(0.13, 0.015, 0.11);
const tangan = new THREE.Vector3();
const pandang = new THREE.Vector3();

/** Pekerja stesen minyak dalam rupa realistik: mengelap pam, berehat dan menerima wang. */
export default function PekerjaStesenBaharu() {
  const orang = useGLTF(assetUrl(failOrang("kerja-p")));
  const gerak = useGLTF(assetUrl(failOrang("gerak-p")));
  const w = useMemo(() => new Watak(orang.scene, gerak), [orang, gerak]);
  const kain = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d8cfae", roughness: 0.95 }), []);
  useSediaShader(w.akar);
  const g = useRef<THREE.Group>(null);
  const lap = useRef<THREE.Mesh>(null);
  const arah = useRef(0);
  useEffect(() => {
    w.hidupkan();
    return () => {
      w.buang();
      kain.dispose();
    };
  }, [w, kain]);
  useFrame((_, delta) => {
    const o = g.current;
    if (!o || !lap.current) return;
    const p = pekerja.orang;
    const pemain = playerMutable.pos;
    const jarak = Math.hypot(pemain.x - TAPAK.x - p.x, pemain.z - TAPAK.z - p.z);
    o.visible = p.babak !== "tiada" && jarak < LUKIS;
    if (!o.visible) return;
    const dt = Math.min(delta, 0.1);
    const beza = Math.atan2(Math.sin(p.arah - arah.current), Math.cos(p.arah - arah.current));
    arah.current += beza * (1 - Math.exp(-dt * 8));
    const [x, z] = [TAPAK.x + p.x, TAPAK.z + p.z];
    o.position.set(x, surfaceLift(x, z), z);
    o.rotation.y = arah.current;
    o.updateMatrixWorld(true);
    const mengelap = p.babak === "lap" && p.t > 0.3;
    lap.current.visible = mengelap;
    w.tunduk = mengelap ? 0.14 + Math.sin(p.t * 0.7) * 0.1 : 0;
    w.kemas(delta, {
      mod: "kaki",
      aksi: null,
      senyum: p.babak === "terima" ? 0.7 : 0.2,
      bawa: false,
      pandang: !mengelap && jarak < 6 ? pandang.set(pemain.x, pemain.y + 1.6, pemain.z) : null,
      tanah: surfaceLift,
    });
    w.genggam.fill(null);
    if (mengelap) {
      // Bulatan kecil yang beransur turun pada badan pam.
      const a = p.t * 4.4;
      const turun = 0.5 + 0.5 * Math.cos(p.t * 0.7);
      tangan.set(-0.1 + Math.cos(a) * 0.13, 1.02 + turun * 0.38 + Math.sin(a) * 0.07, 0.48);
      lap.current.position.copy(tangan).setZ(0.585);
      capai(w, o, -1, o.localToWorld(tangan), -1.5, 0);
      w.genggam[1] = 0.15;
    } else if (p.babak === "terima" && aksi.alat?.jenis === "wang") {
      capai(
        w,
        o,
        -1,
        tangan
          .copy(aksi.alat.pos)
          .addScaledVector(pandang.set(0, 0, 1), 0.1)
          .setY(aksi.alat.pos.y - 0.02),
      );
      w.genggam[1] = pekerja.wang ? 0.6 : 0.15;
    }
    w.siapkanTangan(false, mengelap || pekerja.wang);
  });
  return (
    <group ref={g} name="pekerja-stesen" visible={false}>
      <primitive object={w.akar} />
      <mesh ref={lap} geometry={KAIN} material={kain} rotation-x={Math.PI / 2} visible={false} />
    </group>
  );
}
