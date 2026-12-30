import { PinDestinasi } from "@/components/3d/pin-destinasi";
import { playerMutable } from "@/components/3d/player/state";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Gelang } from "./PetiLumba";
import { rakamPemandangan } from "./kad-pendek";
import { HENTI, KON, PAGAR } from "./laluan-pendek";
import { langkahPendek, sedangPendek, sediaPendek, tamatPendek, usePendek } from "./pendek";

const berwarna = (g: THREE.BufferGeometry, warna: string) => {
  const c = new THREE.Color(warna);
  const n = g.attributes.position.count;
  const data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(data, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(data, 3));
  return g;
};

/** Kon lebuh raya 1 m dengan dua jalur pemantul, seperti di tapak kerja jalan. */
function bentukKon(): THREE.BufferGeometry {
  const jejari = (y: number) => 0.15 - (0.12 * (y - 0.04)) / 0.68;
  const cincin = (y0: number, y1: number, warna: string) =>
    berwarna(
      new THREE.CylinderGeometry(jejari(y1), jejari(y0), y1 - y0, 14, 1, true).translate(0, (y0 + y1) / 2, 0),
      warna,
    );
  return (mergeGeometries as (g: THREE.BufferGeometry[]) => THREE.BufferGeometry)([
    berwarna(new THREE.BoxGeometry(0.42, 0.04, 0.42).translate(0, 0.02, 0), "#20242a"),
    cincin(0.04, 0.24, "#ef4a12"),
    cincin(0.24, 0.36, "#f4f4ee"),
    cincin(0.36, 0.46, "#ef4a12"),
    cincin(0.46, 0.55, "#f4f4ee"),
    cincin(0.55, 0.72, "#ef4a12"),
    berwarna(new THREE.CircleGeometry(0.03, 14).rotateX(-Math.PI / 2).translate(0, 0.72, 0), "#ef4a12"),
  ]).scale(1.15, 1.4, 1.15);
}

const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const paksi = new THREE.Vector3();
const letak = new THREE.Vector3();
const SATU = new THREE.Vector3(1, 1, 1);

function letakKon(jala: THREE.InstancedMesh, i: number, t: number) {
  const k = KON[i];
  const p = PAGAR[i >> 1];
  const sisi = i % 2 ? 1 : -1;
  // Tercampak ke luar pagar dan rebah.
  paksi.set(p.hx * sisi, 0, p.hz * sisi);
  q.setFromAxisAngle(paksi, t * 1.42);
  letak.set(k.x - p.hz * sisi * t * 0.9, 0.02 + Math.sin(Math.PI * t) * 0.35 + t * 0.12, k.z + p.hx * sisi * t * 0.9);
  jala.setMatrixAt(i, m.compose(letak, q, SATU));
}

function Kon() {
  const jala = useRef<THREE.InstancedMesh>(null);
  const masa = useRef(new Map<number, number>());
  const geometri = useMemo(bentukKon, []);
  useEffect(() => () => geometri.dispose(), [geometri]);
  useLayoutEffect(() => {
    const j = jala.current;
    if (!j) return;
    for (let i = 0; i < KON.length; i++) letakKon(j, i, 0);
    j.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame((_, dt) => {
    const j = jala.current;
    const { jatuh } = usePendek.getState();
    if (!j || !jatuh.length) return;
    for (const i of jatuh) {
      const lama = masa.current.get(i) ?? 0;
      if (lama >= 1) continue;
      const t = Math.min(1, lama + dt / 0.45);
      masa.current.set(i, t);
      letakKon(j, i, t);
      j.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <instancedMesh ref={jala} args={[geometri, undefined, KON.length]} frustumCulled={false}>
      <meshStandardMaterial vertexColors roughness={0.55} />
    </instancedMesh>
  );
}

/** Garis kuning di antara dua kon yang mesti dilalui seterusnya. */
function GarisPagar({ i, terang }: { i: number; terang: boolean }) {
  const p = PAGAR[i];
  if (!p) return null;
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, Math.atan2(p.hx, p.hz)]}>
        <planeGeometry args={[p.separuh * 2 - 0.4, 1.1]} />
        <meshBasicMaterial color="#ffc21a" transparent opacity={terang ? 0.9 : 0.4} depthWrite={false} />
      </mesh>
      {terang && <PinDestinasi utama />}
    </group>
  );
}

export function DuniaPendek() {
  const fasa = usePendek((s) => s.fasa);
  const id = usePendek((s) => s.id);
  const siap = usePendek((s) => s.siap);
  const kanvas = useThree((s) => s.gl.domElement);
  const bingkai = useRef(0);
  // Kembali ke menu atau memuat permainan lain menamatkan cabaran. Senarai yang dibuka dari menu dibiarkan: kesan ini
  // boleh dipasang semula sebaik dunia bermula.
  useEffect(
    () => () => {
      if (sedangPendek()) tamatPendek();
    },
    [],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: dikira semula bagi setiap cabaran
  useEffect(() => {
    bingkai.current = 0;
    if (fasa === "tamat") rakamPemandangan(kanvas);
  }, [fasa, id]);
  useFrame(() => {
    const { motor } = playerMutable;
    // Bahan baharu disusun dan motor pinjaman dilukis sebelum kiraan bermula.
    if (fasa === "sedia" && ++bingkai.current > 20) sediaPendek(performance.now());
    langkahPendek(motor, performance.now());
  });
  if (!id) return null;
  return (
    <group userData={{ noCastShadow: true }}>
      {id === "hujan" && fasa !== "tamat" && HENTI[siap] && <Gelang {...HENTI[siap]} utama />}
      {id === "lorong" && (
        <>
          <Kon />
          {fasa !== "tamat" && <GarisPagar key={siap} i={siap} terang />}
          {fasa !== "tamat" && <GarisPagar key={siap + 1} i={siap + 1} terang={false} />}
        </>
      )}
    </group>
  );
}
