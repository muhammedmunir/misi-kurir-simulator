import { surfaceLift } from "@/components/3d/surface-lift";
import { liveTraffic } from "@/lib/npc-traffic";
import { remoteView } from "@/lib/online-remotes";
import { useGameStateStore } from "@/store/gamestate";
import { carBody } from "@/vehicles/car-body";
import { modelOf } from "@/vehicles/catalog";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { arasAsas } from "./aras-asas";
import { playerMutable } from "./player/state";
import { RUPA_BAHARU } from "./rupa";

const MAKS = 40;

/** Kumpulan watak lain yang berdiri di atas tanah, seperti penerima di pintu. */
export const orangBerbayang = new Set<THREE.Object3D>();
/** Di atas cat jalan, di bawah tayar. */
const ANGKAT = 0.014;
const SISI = 64;

/** Gelap di tengah dan pudar ke tepi, mengikut bentuk badan kenderaan. */
function peta(): THREE.DataTexture {
  const px = new Uint8Array(SISI * SISI * 4);
  for (let i = 0; i < SISI * SISI; i++) {
    const u = Math.abs(((i % SISI) + 0.5) / (SISI / 2) - 1);
    const v = Math.abs((Math.floor(i / SISI) + 0.5) / (SISI / 2) - 1);
    const pudar = (d: number) => 1 - THREE.MathUtils.smoothstep(d, 0.35, 1);
    px[i * 4 + 3] = Math.round(255 * pudar(u) * pudar(v));
  }
  const t = new THREE.DataTexture(px, SISI, SISI);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * Bayang lembut di bawah pemain, kenderaannya dan trafik. Tayar dan kasut terlalu nipis untuk peta bayang, dan telefon
 * dalam rupa ringan tidak memakainya langsung; tanpa ini semuanya nampak terapung. Satu panggilan lukis.
 */
export function BayangSentuh() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const aset = useMemo(() => {
    const geometri = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const bahan = new THREE.MeshBasicMaterial({
      map: peta(),
      color: "#05070a",
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });
    return { geometri, bahan, objek: new THREE.Object3D() };
  }, []);
  useEffect(
    () => () => {
      aset.geometri.dispose();
      aset.bahan.map?.dispose();
      aset.bahan.dispose();
    },
    [aset],
  );

  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    let n = 0;
    const letak = (x: number, z: number, lebar: number, panjang: number, arah: number) => {
      if (n >= MAKS) return;
      const { objek } = aset;
      objek.position.set(x, (RUPA_BAHARU ? surfaceLift(x, z) : arasAsas(x, z)) + ANGKAT, z);
      objek.rotation.y = arah;
      objek.scale.set(lebar, 1, panjang);
      objek.updateMatrix();
      mesh.setMatrixAt(n++, objek.matrix);
    };
    const letakKenderaan = (jenis: string | undefined, x: number, z: number, arah: number) => {
      if (jenis === "kereta" || jenis === "van" || jenis === "lori") {
        const { width, length } = carBody(jenis);
        letak(x, z, width * 1.5, length * 1.25, arah);
      } else letak(x, z, 0.78, 2.35, arah);
    };
    const s = playerMutable;
    const jenis = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
    letakKenderaan(jenis, s.motor.x, s.motor.z, s.motor.heading);
    const kaki = s.transition ? s.transitionPosition : s.pos;
    if (s.onFoot || s.transition) letak(kaki.x, kaki.z, 0.78, 0.78, 0);
    for (const o of orangBerbayang) if (o.visible) letak(o.position.x, o.position.z, 0.78, 0.78, 0);
    for (const r of remoteView.current) {
      if (r.lod !== "penuh" || r.opacity < 0.5) continue;
      if (r.vk === "kaki") letak(r.x, r.z, 0.78, 0.78, 0);
      else letakKenderaan(r.vk, r.x, r.z, r.h);
    }
    const { width, length } = carBody();
    for (const t of liveTraffic()) letak(t.position.x, t.position.z, width * 1.5, length * 1.25, t.heading);
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={ref}
      name="bayang-sentuh"
      args={[aset.geometri, aset.bahan, MAKS]}
      frustumCulled={false}
      userData={{ noShadow: true }}
    />
  );
}
