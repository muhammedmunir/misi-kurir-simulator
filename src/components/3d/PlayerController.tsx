/**
 * Pemain: komponen React + satu `useFrame` (Pelan 039).
 *
 * Fizik, input, peralihan, interaksi, pose dan susunan bingkai tinggal dalam
 * `player/`. Fail ini hanya memiliki rujukan mesh, menghantar rujukan itu ke
 * `stepPlayerFrame`, dan mengeksport semula permukaan yang digunakan stor, HUD,
 * kamera dan simpanan.
 */
import { useGameStateStore } from "@/store/gamestate";
import { STARTER_VEHICLE_ID, isCarLike, modelOf } from "@/vehicles/catalog";
import { scooterLightingOn } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useRef } from "react";
import type { Group, Object3D } from "three";
import { Bicycle } from "./Bicycle";
import { CharacterGLB } from "./CharacterGLB";
import { PlayerCar } from "./PlayerCar";
import { ScooterGLB } from "./ScooterGLB";
import { useCharacterSet } from "./character-style";
import { BULK_BOX_SIZE } from "./parcel-pose";
import { pickCourierClip } from "./player/clip";
import { BOX_Y, BOX_Z, MOTOR_START, MOTOR_Y, PLAYER_FRAME_PRIORITY } from "./player/constants";
import { riderOffsetFor, stepPlayerFrame } from "./player/frame";
import { bindInteractKey, bindKeyboard } from "./player/input";
import { performInteract, readActionButton } from "./player/interact";
import { ScooterLights } from "./player/lights";
import { poseParcel, resetParcel } from "./player/parcel-pose";
import { pickRiderClip, poseRider, resetIK, setWalkingRoot } from "./player/rider-pose";
import { playerMutable } from "./player/state";
import { finishMotorTransition } from "./player/transition";
import { flushVehicleDistance } from "./player/vehicle";
import { getWorldState, parkActiveAtWarehouse, playerState, restoreWorld } from "./player/world-state";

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
  const look = useGameStateStore((s) => s.player?.look);
  const activeId = useGameStateStore((s) => s.activeVehicleId);
  const bicycle = activeId === STARTER_VEHICLE_ID;
  const car = isCarLike(modelOf(activeId)?.kind);
  const riderOffset = riderOffsetFor(quaternius, bicycle, characterSet === "mini");
  const boxRefs = useRef<(Group | null)[]>([]);
  const sackRef = useRef<Group>(null);
  const bulkRef = useRef<Group>(null);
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
  const resetParcelFor = () => {
    if (walkingRoot.current) resetParcel(walkingRoot.current);
  };
  const poseParcelFor = (root: Object3D) => {
    noteWalkingRoot(root);
    poseParcel(parcelRef.current, Boolean(groupRef.current?.visible));
  };
  const poseRiderFor = (root: Object3D) => {
    poseRider(root, {
      motor: motorRef.current as Group,
      rider: riderRef.current as Group,
      riderOffset,
      quaternius,
      mini: characterSet === "mini",
      bicycle,
      crank: playerMutable.bicycleCrank,
    });
  };

  // Pasang listener sebelum bingkai pertama pemain menandakan dunia sedia.
  useLayoutEffect(() => bindKeyboard(), []);
  useLayoutEffect(() => bindInteractKey(performInteract), []);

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
                <mesh>
                  <boxGeometry args={[0.42, 0.26, 0.32]} />
                  <meshStandardMaterial color="#c49a5e" roughness={0.9} />
                </mesh>
                <mesh position={[0, 0.131, 0]}>
                  <boxGeometry args={[0.43, 0.005, 0.07]} />
                  <meshStandardMaterial color="#d8c8a0" roughness={0.6} />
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
              <mesh scale={[1.052, 0.88, 1]}>
                <sphereGeometry args={[0.5, 10, 8]} />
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
          {car ? (
            <Suspense fallback={null}>
              <PlayerCar />
            </Suspense>
          ) : bicycle ? (
            <Bicycle mini={characterSet === "mini"} />
          ) : (
            <>
              <Suspense fallback={null}>
                <ScooterGLB />
              </Suspense>
              {scooterLightsOn && <ScooterLights />}
              {/* Kotak penghantaran di rak belakang */}
              <mesh position={[0, BOX_Y, BOX_Z]} castShadow>
                <boxGeometry args={[0.5, 0.44, 0.46]} />
                <meshStandardMaterial color="#f59e0b" roughness={0.55} />
              </mesh>
              <mesh position={[0, BOX_Y, BOX_Z - 0.235]}>
                <boxGeometry args={[0.38, 0.13, 0.01]} />
                <meshStandardMaterial color="#1d3a8a" />
              </mesh>
            </>
          )}
          {/* Penunggang (postur duduk), disorok bila berjalan kaki. Kereta Kenney
              tiada bahagian dalam, jadi kurier disorok dan tiada penunggang dilukis. */}
          {!car && (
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
          )}
        </group>
      </group>
    </>
  );
}
