/**
 * Model 3D kereta pemain (Pelan 041 bahagian E, dikemas kini 041c dan 041d).
 *
 * Memuat GLB Kenney `car-kit` mengikut model katalog. Badan mengekalkan bahan
 * dan tekstur atlas asal (nod `body` apa pun warnanya dalam atlas — tingkap,
 * lampu dan bampar kekal seperti kereta trafik); identiti kurier datang daripada
 * kotak parsel prosedur di atas bumbung. Roda (nod `wheel-*`) dipaparkan sebagai
 * empat mesh yang berputar ikut halaju; roda depan belok ikut stereng.
 *
 * Saiz: keseluruhan scene GLB diskalakan oleh `playerCarFit()` supaya GLB ×
 * skala tepat memenuhi `trafficCarSize(model)` — kereta pemain tidak lagi ~30%
 * lebih kecil daripada kereta trafik model yang sama (Pelan 041d). Putaran roda
 * dan kotak parsel ikut skala itu: jejari roda = 0.3 × skala-y, bumbung =
 * paras tertinggi GLB × skala-y.
 *
 * Bajet draw call: badan 1 mesh (1 bahan atlas), roda 4 mesh berkongsi bahan
 * roda yang sama, kotak parsel 1 bahan amber + 1 jalur.
 */
import { isPallet } from "@/delivery/pallet";
import { assetUrl } from "@/lib/asset-url";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { type InstancedMesh, type Mesh, type MeshStandardMaterial, Object3D } from "three";
import { carFitModelUrl, playerCarFit } from "./player-car-fit";
import { playerState } from "./player/world-state";

/** Warna aksen kurier: kotak motor dan kotak gudang guna amber yang sama. */
const ACCENT = "#f59e0b";
const STRIPE = "#1d3a8a";

/** Nod roda dalam GLB Kenney car-kit; dua pertama ialah roda depan (menerima stereng). */
const WHEEL_NAMES = ["wheel-front-left", "wheel-front-right", "wheel-back-left", "wheel-back-right"];

/** Sudut stereng maksimum roda (rad) pada stereng penuh. */
const WHEEL_STEER_ANGLE = 0.45;

/** Jejari roda dalam ruang model GLB (m); putaran = halaju / (jejari × skala-y). */
const WHEEL_RADIUS_NATIVE = 0.3;

type CarParts = {
  body: Mesh | null;
  door: Object3D | null;
  wheels: (Object3D | null)[];
  /** Bahan roda GLB (atlas yang sama) — dikongsi oleh keempat-empat roda. */
  wheelMaterial: MeshStandardMaterial | null;
};

/** Cari nod badan dan roda dalam scene GLB tanpa mengubah scene. */
function findCarParts(scene: Object3D): CarParts {
  let body: Mesh | null = null;
  const wheels: (Object3D | null)[] = WHEEL_NAMES.map(() => null);
  scene.traverse((o) => {
    if (WHEEL_NAMES.includes(o.name)) {
      const slot = WHEEL_NAMES.indexOf(o.name);
      if (slot >= 0) wheels[slot] = o;
      return;
    }
    if (!body && (o as Mesh).isMesh && o.name === "body") body = o as Mesh;
  });
  if (!body) {
    // Nama nod berbeza antara versi Car Kit: mesh yang bukan di bawah nod roda ialah badan.
    scene.traverse((o) => {
      if (body || !(o as Mesh).isMesh) return;
      let ancestor: Object3D | null = o;
      while (ancestor) {
        if (WHEEL_NAMES.includes(ancestor.name)) return;
        ancestor = ancestor.parent;
      }
      body = o as Mesh;
    });
  }
  const firstWheel = wheels.find((w) => w) as Mesh | undefined;
  const wheelMaterial =
    firstWheel && !Array.isArray(firstWheel.material) ? (firstWheel.material as MeshStandardMaterial) : null;
  return { body, door: scene.getObjectByName("door") ?? null, wheels, wheelMaterial };
}

function TruckPallets({ deckY }: { deckY: number }) {
  const count = useDeliveryStore((s) => s.session.cargo.filter((p) => isPallet(p) && p.status !== "delivered").length);
  const bases = useRef<InstancedMesh>(null);
  const wraps = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const base = bases.current;
    const wrap = wraps.current;
    if (!base || !wrap) return;
    const transform = new Object3D();
    for (let i = 0; i < count; i++) {
      const x = i % 2 === 0 ? -0.52 : 0.52;
      const z = -2.72 + (Math.floor(i / 2) % 2) * 1.22;
      const y = deckY + Math.floor(i / 4) * 0.67;
      transform.position.set(x, y + 0.07, z);
      transform.updateMatrix();
      base.setMatrixAt(i, transform.matrix);
      transform.position.y = y + 0.405;
      transform.updateMatrix();
      wrap.setMatrixAt(i, transform.matrix);
    }
    for (const mesh of [base, wrap]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [count, deckY]);
  if (!count) return null;
  return (
    <group name="truck-pallets" userData={{ noShadow: true }}>
      <instancedMesh
        ref={bases}
        name="truck-pallet-wood"
        args={[undefined, undefined, count]}
        userData={{ noShadow: true }}
      >
        <boxGeometry args={[0.96, 0.14, 1.05]} />
        <meshStandardMaterial color="#956537" roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={wraps}
        name="truck-pallet-wrap"
        args={[undefined, undefined, count]}
        userData={{ noShadow: true }}
      >
        <boxGeometry args={[0.89, 0.53, 0.98]} />
        <meshStandardMaterial color="#c7c9bc" roughness={0.38} />
      </instancedMesh>
    </group>
  );
}

export function PlayerCar() {
  const activeId = useGameStateStore((s) => s.activeVehicleId);
  const kind = modelOf(activeId)?.kind;
  const isVan = kind === "van";
  const isLori = kind === "lori";
  const fit = useMemo(() => playerCarFit(activeId), [activeId]);
  const url = carFitModelUrl(fit.model);
  const { scene } = useGLTF(assetUrl(url));
  // Trafik turut membaca GLB dalam cache; jangan pindahkan nod sumber ke van pemain.
  const parts = useMemo(() => {
    const parts = findCarParts(scene.clone());
    if (isLori) {
      const [x, y, z] = fit.scale;
      for (const wheel of parts.wheels) {
        if (!wheel) continue;
        wheel.position.set(wheel.position.x * x, wheel.position.y * y, wheel.position.z * z);
        wheel.scale.set(x, y, y);
      }
    }
    return parts;
  }, [fit, isLori, scene]);
  const wheelMeshes = parts.wheels.map((wheel, i) =>
    wheel && parts.wheelMaterial ? (
      <primitive key={WHEEL_NAMES[i]} object={wheel} material={parts.wheelMaterial} />
    ) : null,
  );

  // Geometri berskala: satu kumpulan induk menskala keseluruhan scene GLB.
  const wheelRadius = WHEEL_RADIUS_NATIVE * fit.scale[1];
  // Kotak parsel duduk di atas bumbung: paras tertinggi GLB (nod `body` mencapai
  // y 1.10 hatchback / 1.30 sedan) didarab skala-y, lebih separuh kotak kotak.
  const roofY = 1.1 * fit.scale[1] + 0.2;

  // Putaran roda dan stereng ditulis terus pada nod GLB (objek sama merentas
  // render); useFrame hanya mengubah rotation, jadi tiada state React diperlukan.
  useFrame((_state, delta) => {
    const speed = playerState.getSpeed();
    const steer = playerState.isOnFoot() ? 0 : -playerState.getSteer() * WHEEL_STEER_ANGLE;
    parts.wheels.forEach((wheel, i) => {
      if (!wheel) return;
      // Urutan YXZ: stereng (Y) dahulu, kemudian putaran roda (X) pada paksi
      // tempatan yang sudah berpusing — urutan default XYZ memutar paksi stereng
      // bersama roda (roda depan "terbalik" semasa membelok, isu 041c).
      wheel.rotation.order = "YXZ";
      // Roda berputar pada paksi-X (aci roda GLB pada paksi X); langkau seperti fizik.
      wheel.rotation.x += (speed / wheelRadius) * Math.min(delta, FRAME_DT_MAX);
      if (i < 2) wheel.rotation.y = steer;
    });
  });

  return (
    <group name="player-car">
      <group name="player-car-model" scale={[fit.scale[0], fit.scale[1], fit.scale[2]]}>
        {/* Badan: nod GLB asal dengan bahan atlas Car Kit (tekstur, tingkap, lampu). */}
        {parts.body && <primitive object={parts.body} castShadow />}
        {isVan && parts.door && <primitive object={parts.door} castShadow />}
        {/* Roda: nod GLB asal dipaparkan (position kekal dari GLB). */}
        {!isLori && wheelMeshes}
      </group>
      {isLori && wheelMeshes}
      {isLori ? (
        <TruckPallets deckY={0.5 * fit.scale[1]} />
      ) : isVan ? (
        /* Pelan 042 E.3: identiti van = jalur amber di sisi badan, bukan kotak bumbung. */
        <group name="van-side-stripes">
          {[-1, 1].map((side) => (
            <mesh key={side} name="van-stripe" position={[side * (fit.scale[0] * 0.75), 0.95, -0.1]}>
              <boxGeometry args={[0.02, 0.22, 2.6]} />
              <meshStandardMaterial color={ACCENT} roughness={0.5} />
            </mesh>
          ))}
        </group>
      ) : (
        /* Kotak parsel prosedur di atas bumbung — identiti kurier, tanpa teks 3D. */
        <group name="car-parcel-box" position={[0, roofY, -0.1]}>
          <mesh castShadow>
            <boxGeometry args={[1.1, 0.4, 1.3]} />
            <meshStandardMaterial color={ACCENT} roughness={0.55} />
          </mesh>
          <mesh position={[0, 0, 0.651]}>
            <boxGeometry args={[0.9, 0.14, 0.01]} />
            <meshStandardMaterial color={STRIPE} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/** Langkau maksimum putaran roda per bingkai (s) — sama seperti redaman fizik. */
const FRAME_DT_MAX = 0.05;

useGLTF.preload(assetUrl("/models/car-kit/hatchback-sports.glb"));
useGLTF.preload(assetUrl("/models/car-kit/sedan.glb"));
useGLTF.preload(assetUrl("/models/car-kit/delivery.glb"));
useGLTF.preload(assetUrl("/models/car-kit/delivery-flat.glb"));
