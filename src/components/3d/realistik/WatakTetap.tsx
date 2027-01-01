import { ayunSepana, raju } from "@/bengkel/kerja-raju";
import { assetUrl } from "@/lib/asset-url";
import type { IdWatak } from "@/malam/watak";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { playerMutable } from "../player/state";
import { geometriSepana } from "../sepana";
import { surfaceLift } from "../surface-lift";
import { keadaanBaharu, kemasWatak } from "../watak-tetap";
import { failOrang } from "./WatakKurier";
import { capai } from "./capai";
import { Watak } from "./orang";
import { useSediaShader } from "./sedia-shader";
import { terangGudang } from "./terang-gudang";

/** Raju ialah orang yang sama yang menerima parsel di bengkelnya (`Penerima.tsx`). */
const RUPA: Record<IdWatak, { orang: string; gerak: "gerak-l" | "gerak-p" }> = {
  din: { orang: "kerja-l", gerak: "gerak-l" },
  penjual: { orang: "awam-p1", gerak: "gerak-p" },
  raju: { orang: "awam-l4", gerak: "gerak-l" },
};
const muka = new THREE.Vector3();
const titik = new THREE.Vector3();
const atas = new THREE.Vector3(0, 1, 0);
const belakang = new THREE.Vector3();
const matriks = new THREE.Matrix4();

/** Tangan kanan memutar sepana pada nat, tangan kiri memegang badan kenderaan. */
function baiki(w: Watak, g: THREE.Group, sepana: THREE.Mesh) {
  const { tempat, turun, putar } = raju;
  sepana.visible = !!tempat && turun > 0.3;
  if (!tempat || turun < 0.05) return;
  const { x, y, z } = tempat.tangan;
  const sudut = 0.35 - 1.5 * (putar ? ayunSepana(putar) : 0);
  const kanan = { x: -Math.cos(g.rotation.y), z: Math.sin(g.rotation.y) };
  const r = 0.17;
  belakang.set(tempat.x - x, 0, tempat.z - z).normalize();
  const dasar = g.position.y;
  titik
    .set(x, dasar + y + Math.sin(sudut) * r, z)
    .add(muka.set(kanan.x, 0, kanan.z).multiplyScalar(Math.cos(sudut) * r))
    .addScaledVector(belakang, 0.05);
  sepana.position.set(x, dasar + y, z).addScaledVector(belakang, 0.05);
  // Sepana memanjang sepanjang +y setempat, dari nat ke tangan.
  const panjang = titik.clone().sub(sepana.position).normalize();
  sepana.quaternion.setFromRotationMatrix(
    matriks.makeBasis(belakang.clone().cross(panjang).negate(), panjang, belakang),
  );
  g.worldToLocal(sepana.position);
  sepana.quaternion.premultiply(g.getWorldQuaternion(new THREE.Quaternion()).invert());
  const k = THREE.MathUtils.smoothstep(turun, 0.05, 0.9);
  const dari = (s: 1 | -1, ke: THREE.Vector3) =>
    w.tulang[`wrist${s}`].getWorldPosition(new THREE.Vector3()).lerp(ke, k);
  capai(w, g, -1, dari(-1, titik.addScaledVector(belakang, 0.07)), -1.2, 0.2);
  titik
    .set(x - kanan.x * 0.24, dasar + y + 0.16, z - kanan.z * 0.24)
    .addScaledVector(belakang, 0.08)
    .addScaledVector(atas, 0.02);
  capai(w, g, 1, dari(1, titik), -1.3, 0.1);
  w.genggam[0] = 0.25 * k;
  w.genggam[1] = k;
}

export default function WatakTetap({ id }: { id: IdWatak }) {
  const orang = useGLTF(assetUrl(failOrang(RUPA[id].orang)));
  const gerak = useGLTF(assetUrl(failOrang(RUPA[id].gerak)));
  const w = useMemo(() => new Watak(orang.scene, gerak, { dalaman: id === "din" }), [orang, gerak, id]);
  useSediaShader(w.akar);
  const kumpulan = useRef<THREE.Group>(null);
  const sepana = useRef<THREE.Mesh>(null);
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
    w.cangkung = 0;
    if (id === "raju" && raju.bertugas) {
      if (raju.tempat?.cangkung) w.cangkung = raju.turun;
      else w.tunduk = raju.turun * 0.8;
    }
    w.kemas(delta, {
      mod: "kaki",
      aksi: k.isyarat,
      bercakap: k.isyarat === "cakap",
      senyum: k.dekat ? 0.7 : 0.25,
      pandang: id === "raju" && raju.turun > 0 ? null : k.dekat ? muka.set(p.x, p.y + 1.6, p.z) : null,
      tanah: surfaceLift,
    });
    w.genggam.fill(null);
    if (id === "raju" && sepana.current) baiki(w, g, sepana.current);
    w.siapkanTangan(false, id === "raju" && raju.turun > 0.05);
  });
  return (
    <group ref={kumpulan} name={`watak-${id}`} visible={false}>
      <primitive object={w.akar} />
      {id === "raju" && (
        <mesh ref={sepana} geometry={geometriSepana()} visible={false}>
          <meshStandardMaterial color="#b9bec2" metalness={0.85} roughness={0.32} />
        </mesh>
      )}
    </group>
  );
}
