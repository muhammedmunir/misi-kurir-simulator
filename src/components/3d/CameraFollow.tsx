import { zoneById } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { isCarLike, modelOf } from "@/vehicles/catalog";
import { MOTOR_PHYS, speedFov } from "@/vehicles/motor-physics";
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import { playerState } from "./PlayerController";
import { cameraObstacles, containing, occluders } from "./camera-collision";
import { followFraming } from "./camera-framing";
import { setCameraOcclusion } from "./camera-occlusion";
import { getCameraOverride } from "./camera-override";

const CAMERA_HEIGHT_FOOT = 3;
const OBSTACLES = cameraObstacles();
const CAMERA_HEIGHT_MOTOR = 5;
const CAMERA_DISTANCE = 8;
const CAMERA_LERP = 6;
/** Jarak tambahan kamera di belakang motor pada laju maksimum. */
const CAMERA_SPEED_PULLBACK = 2;
/** Kamera dalam kereta lebih jauh dan tinggi (Pelan 041): jarak 10 m, tinggi 5.5 m. */
const CAR_CAMERA_HEIGHT = 5.5;
const CAR_CAMERA_DISTANCE = 10;
/** Van lebih tinggi (bumbung ~1.95 m): kamera naik 1 m supaya jalan di hadapan kekal nampak (Pelan 042 E.4). */
const VAN_CAMERA_HEIGHT = 6.5;
const LORI_CAMERA_HEIGHT = 8;
const LORI_CAMERA_DISTANCE = 13;
/**
 * Kamera menyasarkan titik ke hadapan kenderaan (look-ahead) supaya kamera
 * tidak tertinggal semasa laju (Pelan 041c): pada 28 m/s anjakan 9 m mengimbangi
 * lengahan susulan, jarak mendatar kekal ≤ 16 m seperti dikehendaki kontrak.
 */
const CAMERA_LOOKAHEAD = 0.32;
/**
 * Kadar susulan tambahan mengikut halaju (Pelan 041c). Pada mesin perlahan
 * (~4 FPS) kemas kini kamera hanya menerima delta ≤ 0.05 s sedangkan simulasi
 * bergerak sehingga 0.25 s per bingkai — tanpa tambahan ini kamera tertinggal
 * ~15-19 m pada 20 m/s. Tambahan berkadar halaju mengekalkan jarak malar tanpa
 * gegaran pada laju rendah (kadar asas CAMERA_LERP tidak berubah di situ).
 */
const CAMERA_SPEED_TRACK = 0.6;

/**
 * Sudut kamera serah terima di pintu `door` (rumah di −z). Kamera di sisi jalan,
 * sedikit ke sisi, memandang ke tengah antara kurier dan penerima. Titik pandang
 * direndahkan supaya watak berada di separuh atas skrin, di atas panel.
 */
export function handoverShot(door: { x: number; z: number }, aspect = 1) {
  // Skrin lebar: panel di kanan, jadi titik pandang dianjak ke kanan dan watak
  // muncul di separuh kiri skrin.
  if (aspect < 0.8) {
    // Potret: helaian panel menutup ~2/3 bawah skrin, jadi kamera lebih tinggi dan
    // memandang ke bawah titik watak; watak muncul ~20% dari atas skrin.
    return {
      cam: new Vector3(door.x + 5.5, 4.2, door.z + 7.5),
      look: new Vector3(door.x + 0.2, -3.7, door.z - 0.4),
    };
  }
  const shift = aspect > 1.3 ? 2.4 : 0;
  return {
    cam: new Vector3(door.x + 1.9 + shift, 2.7, door.z + 5.4),
    look: new Vector3(door.x - 0.3 + shift, 0.2, door.z - 1.0),
  };
}

/** Third-person follow. Moves R3F's default (rendering) camera. */
export function CameraFollow() {
  const camPos = useRef(new Vector3(0, CAMERA_HEIGHT_FOOT, -CAMERA_DISTANCE));
  const lookAt = useRef(new Vector3());
  useLayoutEffect(() => () => setCameraOcclusion(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);

    // Override dev (tangkapan): kamera ditulis ke kedudukan tetap dan logik
    // susulan dilangkau. Override kosong = laluan produksi biasa.
    const override = getCameraOverride();
    if (override) {
      state.camera.position.set(override.position.x, override.position.y, override.position.z);
      state.camera.lookAt(override.lookAt.x, override.lookAt.y, override.lookAt.z);
      return;
    }

    const target = playerState.getCameraPosition();
    const heading = playerState.getHeading();
    const isOnFoot = playerState.isOnFoot();

    // Behind the player/motor
    const speed = isOnFoot ? 0 : Math.abs(playerState.getSpeed());
    // Dalam kereta/van: kamera lebih jauh dan tinggi (Pelan 041/042).
    const activeKind = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
    const inCar = !isOnFoot && isCarLike(activeKind);
    const baseDistance = inCar ? (activeKind === "lori" ? LORI_CAMERA_DISTANCE : CAR_CAMERA_DISTANCE) : CAMERA_DISTANCE;
    const baseHeight = inCar
      ? activeKind === "lori"
        ? LORI_CAMERA_HEIGHT
        : activeKind === "van"
          ? VAN_CAMERA_HEIGHT
          : CAR_CAMERA_HEIGHT
      : CAMERA_HEIGHT_MOTOR;
    const dist = baseDistance + CAMERA_SPEED_PULLBACK * Math.min(speed / MOTOR_PHYS.maxSpeed, 1);
    // Sasaran dianjak ke hadapan ikut halaju (look-ahead): kamera menyusul ke
    // titik yang menuju ke kedudukan akan datang, bukan ke kedudukan semasa.
    const ahead = CAMERA_LOOKAHEAD * speed;
    const seat = playerState.getCameraSeatBlend();
    const targetHeight = CAMERA_HEIGHT_FOOT + (baseHeight - CAMERA_HEIGHT_FOOT) * seat;
    const eye = { x: target.x, y: target.y + 1, z: target.z };
    const aspect = state.camera instanceof PerspectiveCamera ? state.camera.aspect : 1;
    const framing = followFraming(aspect, dist - ahead, targetHeight - eye.y, speedFov(speed));
    const camTargetX = target.x - Math.sin(heading) * framing.distance;
    const camTargetZ = target.z - Math.cos(heading) * framing.distance;

    // Redaman eksponen: hasil sama tanpa mengira FPS (30 atau 120).
    const lerpFactor = 1 - Math.exp(-CAMERA_LERP * dt);
    // Susulan: kadar bertambah mengikut halaju supaya kamera tidak tertinggal
    // pada laju tinggi (Pelan 041c); pada laju rendah kadar = CAMERA_LERP.
    const framingDt = aspect < 1 ? Math.min(delta, 0.15) : dt;
    const trackFactor = 1 - Math.exp(-(CAMERA_LERP + CAMERA_SPEED_TRACK * speed) * framingDt);

    // Serah terima: kamera sinematik dari sisi jalan membingkai kurier dan
    // penerima (rumah di belakang penerima tidak pernah menghalang).
    const { session, handoverPreview } = useDeliveryStore.getState();
    const h = handoverPreview?.handover ?? session.handover;
    const door = h ? zoneById(h.zoneId)?.position : undefined;
    if (door) {
      setCameraOcclusion();
      const shot = handoverShot(door, aspect);
      camPos.current.lerp(shot.cam, lerpFactor);
      lookAt.current.lerp(shot.look, lerpFactor);
      state.camera.position.copy(camPos.current);
      state.camera.lookAt(lookAt.current);
      // Komposisi serah terima menggunakan FOV pegun, bukan FOV susulan potret.
      const shotFov = speedFov(0);
      if (state.camera instanceof PerspectiveCamera && state.camera.fov !== shotFov) {
        state.camera.fov = shotFov;
        state.camera.updateProjectionMatrix();
      }
      return;
    }

    // Kedudukan: susulan ikut halaju; tinggi kekal kadar CAMERA_LERP (tiada
    // lonjakan menegak semasa memecut).
    camPos.current.x += (camTargetX - camPos.current.x) * trackFactor;
    camPos.current.y += (targetHeight - camPos.current.y) * (1 - Math.exp(-CAMERA_LERP * 0.5 * dt));
    camPos.current.z += (camTargetZ - camPos.current.z) * trackFactor;

    const cam = camPos.current;
    setCameraOcclusion(occluders(eye, cam, OBSTACLES), containing(cam, OBSTACLES));
    lookAt.current.set(eye.x, eye.y - 0.5 * seat, eye.z);
    state.camera.position.copy(cam);
    state.camera.lookAt(lookAt.current);

    // FOV melebar bila laju: rasa kelajuan.
    if (state.camera instanceof PerspectiveCamera) {
      const fov = state.camera.fov + (framing.fov - state.camera.fov) * (1 - Math.exp(-3 * framingDt));
      if (Math.abs(fov - state.camera.fov) > 0.01) {
        state.camera.fov = fov;
        state.camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}
