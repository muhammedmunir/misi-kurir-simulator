import { useTunda } from "@/bengkel/tunda";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { usePentas } from "@/store/pentas";
import { STARTER_VEHICLE_ID, isCarLike, modelOf } from "@/vehicles/catalog";
import { scooterLightingOn } from "@/world/daytime";
import type { Musim } from "@/world/musim";
import { useFrame } from "@react-three/fiber";
import { Suspense, lazy, useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  type Group,
  type Object3D,
  SphereGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Bicycle } from "./Bicycle";
import { CerminKenderaan } from "./CerminKenderaan";
import { CharacterGLB } from "./CharacterGLB";
import { MeterKenderaan, PanelKokpit } from "./MeterKenderaan";
import { PlayerCar } from "./PlayerCar";
import { RadioKenderaan } from "./RadioKenderaan";
import { ScooterGLB } from "./ScooterGLB";
import { begMakananGeometry } from "./beg-makanan";
import { trafficCarSize } from "./car-models";
import { useCharacterSet } from "./character-style";
import { cabin } from "./driving";
import { kelengkapanRingan } from "./kelengkapan-ringan";
import { BULK_BOX_SIZE, LUBANG_PUKAL, TIMBUNAN } from "./parcel-pose";
import { playerCarFit } from "./player-car-fit";
import { aksi, poseAksi, pulihAksi } from "./player/aksi-stesen";
import { poseAngkat } from "./player/angkat-kenderaan";
import { pickCourierClip } from "./player/clip";
import { MOTOR_START, MOTOR_Y, PLAYER_FRAME_PRIORITY } from "./player/constants";
import { riderOffsetFor, stepPlayerFrame } from "./player/frame";
import { walkingGesture } from "./player/gesture";
import { bindKeyboard } from "./player/input";
import { performInteract, readActionButton } from "./player/interact";
import { poseJatuhRingan, pulihJatuhRingan } from "./player/jatuh-ringan";
import { HeadLights } from "./player/lights";
import { poseParcel, resetParcel } from "./player/parcel-pose";
import { pickRiderClip, poseRider, resetIK, setWalkingRoot } from "./player/rider-pose";
import { playerMutable } from "./player/state";
/**
 * Pemain: komponen React + satu `useFrame` (Pelan 039).
 *
 * Fizik, input, peralihan, interaksi, pose dan susunan bingkai tinggal dalam
 * `player/`. Fail ini hanya memiliki rujukan mesh, menghantar rujukan itu ke
 * `stepPlayerFrame`, dan mengeksport semula permukaan yang digunakan stor, HUD,
 * kamera dan simpanan.
 */
import { capaiBayar, kurierBerbayar, tanganBayar } from "./player/tangan-bayar";
import { poseTelefon, pulihTelefon } from "./player/telefon";
import { poseTolak, pulihTolak } from "./player/tolak";
import { poseCubaTopi } from "./player/topi-pemain";
import { finishMotorTransition } from "./player/transition";
import { flushVehicleDistance } from "./player/vehicle";
import { getWorldState, parkActiveAtWarehouse, playerState, restoreWorld } from "./player/world-state";
import { rideFit } from "./ride-fit";
import { RUPA_BAHARU } from "./rupa";
import { Segera } from "./segera";
import { surfaceLift } from "./surface-lift";

const KenderaanPemain = lazy(() => import("./realistik/KenderaanPemain"));

function warnakan(g: BufferGeometry, warna: Color | string) {
  const c = new Color(warna);
  const n = g.getAttribute("position").count;
  const isi = new Float32BufferAttribute(new Float32Array(n * 3), 3);
  for (let i = 0; i < n; i++) isi.setXYZ(i, c.r, c.g, c.b);
  return g.setAttribute("color", isi);
}

// Satu geometri berkongsi warna bucu untuk kadbod dan pita setiap parsel.
export function parcelGeometry() {
  const box = new BoxGeometry(0.42, 0.26, 0.32);
  const tape = new BoxGeometry(0.43, 0.005, 0.07).translate(0, 0.131, 0);
  const label = new BoxGeometry(0.152, 0.006, 0.081).translate(0.079, 0.131, 0.093);
  const bars = Array.from({ length: 7 }, (_, i) =>
    new BoxGeometry(0.003 + 0.003 * (i % 3), 0.002, 0.04).translate(0.035 + i * 0.012, 0.135, 0.094),
  );
  const parts = [box, tape, label, ...bars];
  for (const part of parts) {
    const color = new Color(
      part === box ? "#c49a5e" : part === tape ? "#d8c8a0" : part === label ? "#efeee3" : "#443932",
    );
    warnakan(part, color);
  }
  return mergeGeometries(parts);
}

/** Barang setiap acara; saiznya sama dengan parsel biasa supaya tangan dan muatan kenderaan sepadan. */
const BARANG_ACARA: Readonly<Record<Musim, () => BufferGeometry>> = {
  krismas: hadiahGeometry,
  tengkujuh: () => {
    // Kotak kalis air dengan pemegang tali dan tanda bantuan.
    const biru = "#2f6fa8";
    return mergeGeometries([
      warnakan(new BoxGeometry(0.42, 0.22, 0.32).translate(0, -0.02, 0), biru),
      warnakan(new BoxGeometry(0.435, 0.045, 0.335).translate(0, 0.108, 0), "#245682"),
      warnakan(new BoxGeometry(0.424, 0.07, 0.324).translate(0, -0.02, 0), "#f2ede0"),
      warnakan(new BoxGeometry(0.11, 0.004, 0.034).translate(0, 0.132, 0), "#f2ede0"),
      warnakan(new BoxGeometry(0.034, 0.004, 0.11).translate(0, 0.132, 0), "#f2ede0"),
    ]);
  },
  ramadan: () =>
    mergeGeometries([
      warnakan(new CylinderGeometry(0.2, 0.17, 0.22, 20).translate(0, -0.02, 0), "#f3eee2"),
      warnakan(new CylinderGeometry(0.19, 0.184, 0.05, 20).scale(1.02, 1, 1.02).translate(0, -0.01, 0), "#d9a24a"),
      warnakan(new CylinderGeometry(0.21, 0.21, 0.045, 20).translate(0, 0.108, 0), "#2c8a72"),
      warnakan(new CylinderGeometry(0.15, 0.15, 0.006, 20).translate(0, 0.133, 0), "#3ba488"),
    ]),
  raya: () =>
    mergeGeometries([
      warnakan(new CylinderGeometry(0.19, 0.19, 0.15, 20).translate(0, -0.055, 0), "#d9a24a"),
      warnakan(new CylinderGeometry(0.192, 0.192, 0.05, 20).translate(0, 0.045, 0), "#f1ece0"),
      warnakan(new CylinderGeometry(0.2, 0.2, 0.055, 20).translate(0, 0.1, 0), "#c22a34"),
      ...[-1, 0, 1].map((k) =>
        warnakan(new CylinderGeometry(0.1935, 0.1935, 0.012, 20).translate(0, -0.055 + k * 0.045, 0), "#b57a2c"),
      ),
    ]),
  merdeka: () =>
    mergeGeometries([
      warnakan(new BoxGeometry(0.42, 0.26, 0.32), "#f4f1ea"),
      ...[-0.095, -0.02, 0.055].map((y) =>
        warnakan(new BoxGeometry(0.424, 0.037, 0.324).translate(0, y, 0), "#c8102e"),
      ),
      warnakan(new BoxGeometry(0.426, 0.03, 0.326).translate(0, 0.117, 0), "#0c1c6e"),
      warnakan(new BoxGeometry(0.16, 0.004, 0.16).rotateY(Math.PI / 4).translate(0, 0.134, 0), "#ffc91f"),
    ]),
  cina: () =>
    mergeGeometries([
      warnakan(new BoxGeometry(0.42, 0.2, 0.32).translate(0, -0.03, 0), "#b3202a"),
      warnakan(new BoxGeometry(0.424, 0.045, 0.324).translate(0, -0.03, 0), "#e0b04a"),
      warnakan(new BoxGeometry(0.38, 0.01, 0.28).translate(0, 0.07, 0), "#7a1620"),
      ...Array.from({ length: 12 }, (_, i) =>
        warnakan(
          // Polihedron three tiada indeks dan tidak boleh digabungkan dengan kotak.
          new SphereGeometry(0.047, 10, 7).translate(
            -0.141 + (i % 4) * 0.094,
            0.09,
            -0.092 + Math.floor(i / 4) * 0.092,
          ),
          i % 5 === 2 ? "#f59a2e" : "#ee8420",
        ),
      ),
    ]),
  gawai: () =>
    mergeGeometries([
      warnakan(new SphereGeometry(0.21, 18, 12).scale(1, 0.6, 0.76).translate(0, -0.005, 0), "#d3bd8c"),
      warnakan(new CylinderGeometry(0.212, 0.212, 0.03, 18).scale(1, 1, 0.765).translate(0, -0.005, 0), "#a8321c"),
      ...[-1, 1].map((s) =>
        warnakan(new CylinderGeometry(0.028, 0.045, 0.07, 8).rotateZ(-s * 1.25).translate(s * 0.2, 0.05, 0), "#c2aa76"),
      ),
      warnakan(new CylinderGeometry(0.07, 0.07, 0.008, 16).translate(0, 0.121, 0), "#a8321c"),
    ]),
  deepavali: () =>
    mergeGeometries([
      warnakan(new CylinderGeometry(0.19, 0.19, 0.2, 22).translate(0, -0.03, 0), "#7a3fa0"),
      warnakan(new CylinderGeometry(0.193, 0.193, 0.05, 22).translate(0, -0.03, 0), "#e0a02a"),
      warnakan(new CylinderGeometry(0.197, 0.197, 0.05, 22).translate(0, 0.095, 0), "#d6336c"),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return warnakan(
          new CylinderGeometry(0.03, 0.03, 0.006, 10).translate(Math.cos(a) * 0.12, 0.122, Math.sin(a) * 0.12),
          i % 2 ? "#f4f1ea" : "#f2b51d",
        );
      }),
      warnakan(new CylinderGeometry(0.05, 0.05, 0.006, 12).translate(0, 0.122, 0), "#f2b51d"),
    ]),
};
export const barangAcaraGeometry = (musim: Musim): BufferGeometry => BARANG_ACARA[musim]();

/** Hadiah berbalut dengan reben bersilang dan simpul di atasnya. */
function hadiahGeometry() {
  const [balut, reben] = ["#b3202a", "#f1d9a0"];
  const simpul = [-1, 1].flatMap((s) => [
    warnakan(new BoxGeometry(0.1, 0.012, 0.055).rotateZ(s * 0.55).translate(s * 0.052, 0.165, 0), reben),
    warnakan(new BoxGeometry(0.1, 0.012, 0.055).rotateZ(-s * 0.35).translate(s * 0.058, 0.15, 0), reben),
    warnakan(new BoxGeometry(0.03, 0.006, 0.12).rotateY(s * 0.5).translate(s * 0.04, 0.136, 0.08), reben),
  ]);
  return mergeGeometries([
    warnakan(new BoxGeometry(0.42, 0.26, 0.32), balut),
    warnakan(new BoxGeometry(0.426, 0.266, 0.055), reben),
    warnakan(new BoxGeometry(0.055, 0.266, 0.326), reben),
    ...simpul,
  ]);
}

/** Bakul kurier berpemegang yang penuh dengan parsel; diskalakan oleh `sackSize`. */
function bakulGeometry() {
  const kotak = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, putar = 0) =>
    warnakan(new BoxGeometry(w, h, d).rotateY(putar).translate(x, y, z), hex);
  const [biru, gelap] = ["#2c5f8a", "#1f4566"];
  const bahagian = [kotak(0.8, 0.03, 0.66, 0, -0.395, 0, gelap)];
  for (const s of [-1, 1]) {
    bahagian.push(
      kotak(0.84, 0.44, 0.025, 0, -0.18, s * 0.335, biru),
      kotak(0.9, 0.045, 0.05, 0, 0.04, s * 0.35, gelap),
      // Sisi dengan lubang pemegang di bawah bibir.
      kotak(0.025, 0.3, 0.66, s * 0.41, -0.25, 0, biru),
      kotak(0.025, 0.12, 0.18, s * 0.41, -0.04, 0.24, biru),
      kotak(0.025, 0.12, 0.18, s * 0.41, -0.04, -0.24, biru),
      kotak(0.05, 0.045, 0.74, s * 0.425, 0.04, 0, gelap),
    );
    for (const x of [-0.27, 0, 0.27]) bahagian.push(kotak(0.03, 0.4, 0.02, x, -0.2, s * 0.352, gelap));
  }
  bahagian.push(
    kotak(0.4, 0.44, 0.3, -0.19, -0.02, 0.15, "#c49a5e", 0.06),
    kotak(0.405, 0.006, 0.06, -0.19, 0.202, 0.15, "#d8c8a0", 0.06),
    kotak(0.34, 0.5, 0.27, 0.21, 0.02, 0.14, "#b98d53", -0.09),
    kotak(0.05, 0.006, 0.275, 0.21, 0.272, 0.14, "#d8c8a0", -0.09),
    kotak(0.34, 0.54, 0.25, -0.2, 0.03, -0.16, "#e6e2d8", 0.04),
    kotak(0.12, 0.006, 0.09, -0.2, 0.302, -0.16, "#3d4a52", 0.04),
    kotak(0.36, 0.46, 0.25, 0.19, -0.02, -0.17, "#a77b46", 0.1),
    kotak(0.13, 0.006, 0.08, 0.2, 0.212, -0.17, "#efeee3", 0.1),
  );
  return mergeGeometries(bahagian);
}

// Permukaan yang digunakan stor, HUD, kamera, simpanan dan kawalan sentuh.
export { PLAYER_FRAME_PRIORITY, flushVehicleDistance, finishMotorTransition };
export { parkActiveAtWarehouse, getWorldState, restoreWorld, playerState };
export { performInteract, readActionButton };
export type { WorldState } from "./player/world-state";

export function PlayerController() {
  const groupRef = useRef<Group>(null);
  const scooterLightsOn = useGameStateStore((s) => scooterLightingOn(s.settings.rainMode, s.worldMinutes));
  const motorRef = useRef<Group>(null);
  const riderRef = useRef<Group>(null);
  const characterSet = useCharacterSet((s) => s.id);
  const quaternius = characterSet === "quaternius";
  const saved = useGameStateStore((s) => s.player?.look);
  const look = usePentas((s) => s.look) ?? saved;
  const activeId = useGameStateStore((s) => s.activeVehicleId);
  const bicycle = activeId === STARTER_VEHICLE_ID;
  const car = isCarLike(modelOf(activeId)?.kind);
  const kenderaanBaharu = RUPA_BAHARU && characterSet === "realistik";
  const ringan = useMemo(
    () =>
      kenderaanBaharu || characterSet === "mini" ? undefined : kelengkapanRingan(activeId ?? STARTER_VEHICLE_ID, car),
    [kenderaanBaharu, characterSet, activeId, car],
  );
  const driver = useMemo(() => (car ? cabin(playerCarFit(activeId).model) : null), [activeId, car]);
  const riderOffset = riderOffsetFor(quaternius, bicycle, characterSet === "mini");
  const boxRefs = useRef<(Group | null)[]>([]);
  const sackRef = useRef<Group>(null);
  const bulkRef = useRef<Group>(null);
  const begRef = useRef<Group>(null);
  const begMakanan = useMemo(begMakananGeometry, []);
  const bakul = useMemo(bakulGeometry, []);
  const acara = useDeliveryStore((s) => s.session.cargo.find((p) => p.acara)?.acara);
  const parcel = useMemo(() => (acara ? barangAcaraGeometry(acara) : parcelGeometry()), [acara]);
  useLayoutEffect(
    () => () => {
      parcel.dispose();
      bakul.dispose();
      begMakanan.dispose();
    },
    [parcel, bakul, begMakanan],
  );
  const parcelRef = useRef<Group>(null);
  const walkingRoot = useRef<Object3D | null>(null);

  // Pose parsel dan pose penunggang dimiliki modul `player/`; di sini hanya rujukan mesh.
  // Akar kurier berjalan dicatat pada bingkai pertama, kerana rig parsel dan campur
  // pose penunggang kedua-duanya memerlukannya.
  const noteWalkingRoot = (root: Object3D) => {
    if (walkingRoot.current !== root) {
      walkingRoot.current = root;
      setWalkingRoot(root);
    }
  };
  const gesture = useMemo(walkingGesture, []);
  const resetParcelFor = () => {
    pulihJatuhRingan();
    if (walkingRoot.current) {
      pulihTelefon(walkingRoot.current);
      pulihAksi(walkingRoot.current);
      pulihTolak(walkingRoot.current);
      resetParcel(walkingRoot.current);
    }
    gesture.reset();
  };
  const poseParcelFor = (root: Object3D, dt: number) => {
    noteWalkingRoot(root);
    if (characterSet === "realistik" && groupRef.current?.visible) gesture.pose(root, groupRef.current.rotation.y, dt);
    poseParcel(parcelRef.current, Boolean(groupRef.current?.visible), dt);
    poseAksi(root);
    poseTolak(root, motorRef.current);
    poseTelefon(root, dt);
    poseCubaTopi(root);
    poseAngkat(root, motorRef.current, dt);
    poseJatuhRingan(root);
    if (!root.userData.watak && kurierBerbayar()) capaiBayar(root, tanganBayar.kurier);
  };
  const poseRiderFor = (root: Object3D) => {
    poseRider(root, {
      motor: motorRef.current as Group,
      rider: riderRef.current as Group,
      riderOffset,
      quaternius,
      mini: characterSet === "mini",
      bicycle,
      driver,
      crank: playerMutable.bicycleCrank,
    });
  };

  // Pasang listener sebelum bingkai pertama pemain menandakan dunia sedia.
  useLayoutEffect(() => bindKeyboard(), []);

  useFrame((_state, delta) => {
    stepPlayerFrame(delta, {
      refs: {
        player: groupRef.current,
        motor: motorRef.current,
        rider: riderRef.current,
        parcel: parcelRef.current,
        boxes: boxRefs.current,
        bulk: bulkRef.current,
        sack: sackRef.current,
        beg: begRef.current,
      },
      bicycle,
      mini: characterSet === "mini",
      riderOffset,
    });
    // Di atas lori Raju ketinggiannya milik adegan itu.
    if (useTunda.getState().jalur) return;
    // Kaki dan tayar berpijak pada permukaan yang dilukis; fizik kekal pada satah rata.
    const s = playerMutable;
    const walker = s.transition ? s.transitionPosition : aksi.hidup ? aksi.pos : s.pos;
    if (groupRef.current) groupRef.current.position.y = walker.y + surfaceLift(walker.x, walker.z);
    if (motorRef.current) motorRef.current.position.y = MOTOR_Y + surfaceLift(s.motor.x, s.motor.z, MOTOR_Y);
    const fit = rideFit.current;
    if (motorRef.current && fit) {
      const { position, rotation } = motorRef.current;
      position.y += fit.heave;
      rotation.set(fit.pitch, rotation.y, rotation.z + fit.roll, "YXZ");
    }
  }, PLAYER_FRAME_PRIORITY);

  return (
    <>
      <group ref={groupRef}>
        {/* ── Kurier berjalan kaki ── */}
        <group name="player">
          <Segera>
            <CharacterGLB
              model="courier"
              look={look}
              pickClip={pickCourierClip}
              beforeAnimate={resetParcelFor}
              afterAnimate={poseParcelFor}
            />
          </Segera>
          <group name="parcel-grip" ref={parcelRef} matrixAutoUpdate={false} visible={false}>
            {TIMBUNAN.map(({ y, putar, skala }, i) => (
              <group
                key={y}
                position={[0, y, 0]}
                rotation-y={putar}
                scale={skala}
                visible={false}
                ref={(g) => {
                  boxRefs.current[i] = g;
                }}
              >
                <mesh geometry={parcel}>
                  <meshStandardMaterial vertexColors roughness={0.9} />
                </mesh>
              </group>
            ))}
            <group ref={bulkRef} name="bulk-carry" visible={false}>
              <mesh name="bulk-box">
                <boxGeometry args={[...BULK_BOX_SIZE]} />
                <meshStandardMaterial color="#a77746" roughness={0.9} />
              </mesh>
              <mesh position={[0, BULK_BOX_SIZE[1] / 2, 0]}>
                <boxGeometry args={[0.075, 0.006, BULK_BOX_SIZE[2] + 0.002]} />
                <meshStandardMaterial color="#d8c8a0" roughness={0.6} />
              </mesh>
              <mesh position={[0, LUBANG_PUKAL, 0]}>
                <boxGeometry args={[BULK_BOX_SIZE[0] + 0.003, 0.034, 0.11]} />
                <meshStandardMaterial color="#3a2817" roughness={1} />
              </mesh>
            </group>
            <group ref={begRef} name="beg-makanan" visible={false}>
              <mesh geometry={begMakanan}>
                <meshStandardMaterial vertexColors roughness={0.45} />
              </mesh>
            </group>
            <group ref={sackRef} name="parcel-sack" visible={false}>
              <mesh geometry={bakul}>
                <meshStandardMaterial vertexColors roughness={0.8} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* ── Kenderaan ── */}
      <group ref={motorRef} position={[MOTOR_START.x, MOTOR_Y, MOTOR_START.z]}>
        <group name="motor">
          {kenderaanBaharu ? (
            <Segera>
              <KenderaanPemain key={activeId} id={activeId ?? STARTER_VEHICLE_ID} />
            </Segera>
          ) : car ? (
            <Suspense fallback={null}>
              {/* Bina semula bahan agar shader pintu merujuk engsel dan tempat duduk model aktif. */}
              <PlayerCar key={activeId} />
            </Suspense>
          ) : bicycle ? (
            <Bicycle mini={characterSet === "mini"} />
          ) : (
            <Suspense fallback={null}>
              <ScooterGLB />
            </Suspense>
          )}
          {/* Di luar Suspense: model yang masih dimuat tidak menukar bilangan lampu dan menyusun semula setiap shader. */}
          {!kenderaanBaharu && (
            <HeadLights
              key={activeId}
              nyala={scooterLightsOn}
              kereta={car}
              depan={car ? trafficCarSize(playerCarFit(activeId).model).d / 2 : undefined}
            />
          )}
          <MeterKenderaan ringan={ringan} />
          {(kenderaanBaharu || ringan?.panel || ringan?.papan) && <PanelKokpit ringan={ringan} />}
          {ringan && <CerminKenderaan alat={ringan} />}
          <RadioKenderaan realistik={kenderaanBaharu} />
          {/* Penunggang (postur duduk), disorok bila berjalan kaki. */}

          <group ref={riderRef} name="rider" position={riderOffset} visible={false}>
            <Suspense fallback={null}>
              <CharacterGLB
                model="courier"
                look={look}
                pickClip={pickRiderClip}
                beforeAnimate={resetIK}
                afterAnimate={poseRiderFor}
              />
            </Suspense>
          </group>
        </group>
      </group>
    </>
  );
}
