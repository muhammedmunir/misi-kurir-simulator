/**
 * Pemain: komponen React + satu `useFrame` (Pelan 039).
 *
 * Fizik, input, peralihan, interaksi, pose dan susunan bingkai tinggal dalam
 * `player/`. Fail ini hanya memiliki rujukan mesh, menghantar rujukan itu ke
 * `stepPlayerFrame`, dan mengeksport semula permukaan yang digunakan stor, HUD,
 * kamera dan simpanan.
 */
import { useGameStateStore } from "@/store/gamestate";
import { usePentas } from "@/store/pentas";
import { STARTER_VEHICLE_ID, isCarLike, modelOf } from "@/vehicles/catalog";
import { scooterLightingOn } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { Suspense, lazy, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, Color, Float32BufferAttribute, type Group, type Object3D, SphereGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Bicycle } from "./Bicycle";
import { CharacterGLB } from "./CharacterGLB";
import { PlayerCar } from "./PlayerCar";
import { ScooterGLB } from "./ScooterGLB";
import { useCharacterSet } from "./character-style";
import { cabin } from "./driving";
import { BULK_BOX_SIZE } from "./parcel-pose";
import { playerCarFit } from "./player-car-fit";
import { pickCourierClip } from "./player/clip";
import { MOTOR_START, MOTOR_Y, PLAYER_FRAME_PRIORITY } from "./player/constants";
import { riderOffsetFor, stepPlayerFrame } from "./player/frame";
import { walkingGesture } from "./player/gesture";
import { bindKeyboard } from "./player/input";
import { performInteract, readActionButton } from "./player/interact";
import { ScooterLights } from "./player/lights";
import { poseParcel, resetParcel } from "./player/parcel-pose";
import { pickRiderClip, poseRider, resetIK, setWalkingRoot } from "./player/rider-pose";
import { playerMutable } from "./player/state";
import { finishMotorTransition } from "./player/transition";
import { flushVehicleDistance } from "./player/vehicle";
import { getWorldState, parkActiveAtWarehouse, playerState, restoreWorld } from "./player/world-state";
import { rideFit } from "./ride-fit";
import { RUPA_BAHARU } from "./rupa";
import { surfaceLift } from "./surface-lift";

const KenderaanPemain = lazy(() => import("./realistik/KenderaanPemain"));

// Satu geometri berkongsi warna bucu untuk kadbod dan pita setiap parsel.
function parcelGeometry() {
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
    const count = part.getAttribute("position").count;
    const colors = new Float32BufferAttribute(new Float32Array(count * 3), 3);
    for (let i = 0; i < count; i++) colors.setXYZ(i, color.r, color.g, color.b);
    part.setAttribute("color", colors);
  }
  return mergeGeometries(parts);
}

function sackGeometry() {
  const sack = new SphereGeometry(0.5, 22, 12);
  const pos = sack.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const fold = 1 + (0.04 + 0.13 * Math.max(y, 0)) * Math.sin(9 * Math.atan2(x, z) + 2 * y) - 0.55 * y;
    pos.setXYZ(i, x * fold + 0.09 * y, Math.max(-0.41, y), z * fold);
  }
  sack.computeVertexNormals();
  return sack;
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
  const driver = useMemo(() => (car ? cabin(playerCarFit(activeId).model) : null), [activeId, car]);
  const riderOffset = riderOffsetFor(quaternius, bicycle, characterSet === "mini");
  const boxRefs = useRef<(Group | null)[]>([]);
  const sackRef = useRef<Group>(null);
  const bulkRef = useRef<Group>(null);
  const sack = useMemo(sackGeometry, []);
  const parcel = useMemo(parcelGeometry, []);
  useLayoutEffect(() => () => parcel.dispose(), [parcel]);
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
    if (walkingRoot.current) resetParcel(walkingRoot.current);
    gesture.reset();
  };
  const poseParcelFor = (root: Object3D, dt: number) => {
    noteWalkingRoot(root);
    if (characterSet === "realistik" && groupRef.current?.visible) gesture.pose(root, groupRef.current.rotation.y, dt);
    poseParcel(parcelRef.current, Boolean(groupRef.current?.visible), dt);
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
      },
      bicycle,
      mini: characterSet === "mini",
      riderOffset,
    });
    // Kaki dan tayar berpijak pada permukaan yang dilukis; fizik kekal pada satah rata.
    const s = playerMutable;
    const walker = s.transition ? s.transitionPosition : s.pos;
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
          <Suspense fallback={null}>
            <CharacterGLB
              model="courier"
              look={look}
              pickClip={pickCourierClip}
              beforeAnimate={resetParcelFor}
              afterAnimate={poseParcelFor}
            />
          </Suspense>
          <group name="parcel-grip" ref={parcelRef} matrixAutoUpdate={false} visible={false}>
            {[0, 1, 2].map((i) => (
              <group
                key={i}
                position={[0, i * 0.27, 0]}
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
            </group>
            <group ref={sackRef} name="parcel-sack" visible={false}>
              <mesh scale={[1.052, 0.88, 1]} geometry={sack}>
                <meshStandardMaterial color="#c9b98a" roughness={1} />
              </mesh>
              <mesh position={[0, 0.43, 0]}>
                <cylinderGeometry args={[0.075, 0.13, 0.14, 8]} />
                <meshStandardMaterial color="#b3a272" roughness={1} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* ── Kenderaan ── */}
      <group ref={motorRef} position={[MOTOR_START.x, MOTOR_Y, MOTOR_START.z]}>
        <group name="motor">
          {RUPA_BAHARU && characterSet === "realistik" ? (
            <Suspense fallback={null}>
              <KenderaanPemain key={activeId} id={activeId ?? STARTER_VEHICLE_ID} />
            </Suspense>
          ) : car ? (
            <Suspense fallback={null}>
              {/* Bina semula bahan agar shader pintu merujuk engsel dan tempat duduk model aktif. */}
              <PlayerCar key={activeId} />
            </Suspense>
          ) : bicycle ? (
            <Bicycle mini={characterSet === "mini"} />
          ) : (
            <>
              <Suspense fallback={null}>
                <ScooterGLB />
              </Suspense>
              {scooterLightsOn && <ScooterLights />}
            </>
          )}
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
