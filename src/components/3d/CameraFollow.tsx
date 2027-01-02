import { zoneById } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { useModFoto } from "@/store/mod-foto";
import type { DeliveryHandover } from "@/types/delivery";
import { isCarLike, modelOf } from "@/vehicles/catalog";
import { MOTOR_PHYS, speedFov } from "@/vehicles/motor-physics";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import { playerState } from "./PlayerController";
import {
  cameraObstacles,
  containing,
  dindingGudang,
  lotCamera,
  occluders,
  vehicleCamera,
  viewBlockers,
} from "./camera-collision";
import { followFraming, handoverAim, vehicleFollow } from "./camera-framing";
import { setCameraOcclusion } from "./camera-occlusion";
import { bindCameraOrbit, cameraOrbit, orbitCamera, stepCameraOrbit } from "./camera-orbit";
import { getCameraOverride } from "./camera-override";
import { trafficCarSize } from "./car-models";
import { useCharacterSet } from "./character-style";
import { campurPentas, kameraPentas, tamatCampur } from "./kamera-pentas";
import { fokusPada, kaburLatar } from "./latar-kabur";
import { tetapkanPandangan } from "./pandangan";
import { playerCarFit } from "./player-car-fit";
import { dalamGudang } from "./player/colliders";
import { hentiFoto, kameraFoto } from "./player/foto-bukti";
import { kameraBengkel } from "./player/kamera-bengkel";
import { kameraPenunggang } from "./player/kamera-penunggang";
import { kameraStesen } from "./player/kamera-stesen";
import { kameraTunda } from "./player/kamera-tunda";
import { hentiWang, kameraWang } from "./player/kamera-wang";
import { kameraWatak } from "./player/kamera-watak";
import { playerMutable } from "./player/state";
import { kameraTelefon, pulihKameraTelefon } from "./player/telefon";
import { RUPA_BAHARU } from "./rupa";
import { kabinetTukar } from "./station-colliders";

/** Berjalan kaki: rendah dan dekat supaya watak dan jalan memenuhi skrin, bukan rumput (Pelan R2). */
const CAMERA_HEIGHT_FOOT = 2.3;
const CAMERA_DISTANCE_FOOT = 4.7;
const OBSTACLES = cameraObstacles();
const LOTS = cameraObstacles("lots");
/** Kurier di luar gudang: dindingnya juga menghalang. Di dalam, kamera bebas supaya pintu tidak menahannya. */
const LOTS_LUAR = [...LOTS, ...dindingGudang()];
const KABINET = kabinetTukar().map((b) => ({
  at: { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2, heading: 0 },
  size: { w: b.maxX - b.minX, h: b.maxY, d: b.maxZ - b.minZ },
}));
const CAMERA_HEIGHT_MOTOR = 2.55;
const CAMERA_DISTANCE = 4.1;
const CAMERA_LERP = 6;
/** Kamera dalam kereta lebih jauh dan tinggi (Pelan 041), direndahkan supaya ufuk kelihatan (Pelan R2). */
const CAR_CAMERA_HEIGHT = 4.2;
const CAR_CAMERA_DISTANCE = 10;
/** Van lebih tinggi (bumbung ~1.95 m): kamera naik 1 m supaya jalan di hadapan kekal nampak (Pelan 042 E.4). */
const VAN_CAMERA_HEIGHT = 5.2;
const LORI_CAMERA_HEIGHT = 6.6;
const LORI_CAMERA_DISTANCE = 13;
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

/** Lebih jauh daripada mana-mana bingkai susulan (maksimum 16 m): pemain sudah berpindah, bukan bergerak. */
const LOMPAT = 25;

const saizAktif = () => trafficCarSize(playerCarFit(useGameStateStore.getState().activeVehicleId).model);
const MOTOR_SAIZ = { h: 1.15, d: 1.9 };

/** Third-person follow. Moves R3F's default (rendering) camera. */
export function CameraFollow() {
  const orbit = useRef(0);
  const camPos = useRef(new Vector3(0, CAMERA_HEIGHT_FOOT, -CAMERA_DISTANCE_FOOT));
  const lookAt = useRef(new Vector3());
  // Sudut kamera serah terima dikunci bila serah terima bermula supaya kamera
  // tidak berpusing jika kurier bergerak (Pelan 054a C).
  const handoverLock = useRef<{ key: string; angle: number; midX: number; midZ: number } | null>(null);
  const lastHandover = useRef<{ handover: DeliveryHandover; at: number } | null>(null);
  const penerima = useRef(new Vector3());
  /** 0 semasa panel terbuka, 1 apabila kamera sudah merapat selepas serahan. */
  const rapat = useRef(0);
  const canvas = useThree((s) => s.gl.domElement);
  useLayoutEffect(() => () => setCameraOcclusion(), []);
  useEffect(() => bindCameraOrbit(canvas), [canvas]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    tetapkanPandangan();
    kaburLatar.mahu = false;

    // Override dev (tangkapan): kamera ditulis ke kedudukan tetap dan logik
    // susulan dilangkau. Override kosong = laluan produksi biasa.
    const override = getCameraOverride();
    if (override) {
      state.camera.position.set(override.position.x, override.position.y, override.position.z);
      state.camera.lookAt(override.lookAt.x, override.lookAt.y, override.lookAt.z);
      setCameraOcclusion();
      return;
    }

    const lens = state.camera as PerspectiveCamera;
    pulihKameraTelefon(lens);
    if (kameraTunda(lens) || kameraPentas(lens, state.clock.elapsedTime, dt)) {
      setCameraOcclusion();
      return;
    }

    const handingOver = useDeliveryStore.getState();
    const locked = !!playerMutable.transition || !!handingOver.session.handover || !!handingOver.handoverPreview;
    const pan = stepCameraOrbit(
      dt,
      locked ? "kunci" : playerState.isOnFoot() ? "kaki" : "pandu",
      playerState.getSpeed(),
    );
    const target = playerState.getCameraPosition();
    if (pan) {
      // Arah berjalan dan kamera berpusing bersama supaya seretan terasa serta-merta.
      playerMutable.viewYaw += pan;
      const { x, z } = camPos.current.sub(target);
      camPos.current.x = target.x + x * Math.cos(pan) + z * Math.sin(pan);
      camPos.current.y += target.y;
      camPos.current.z = target.z + z * Math.cos(pan) - x * Math.sin(pan);
    }
    const transition = playerMutable.transition;
    const blend = playerState.getCameraSeatBlend();
    const side = transition?.kind === "mounting" ? transition.side : transition?.end;
    const m = playerMutable.motor;
    // Lihat melalui bahu di sisi pintu semasa kaki melintasi ambang.
    const turn = side
      ? -Math.sign((side.x - m.x) * Math.cos(m.heading) - (side.z - m.z) * Math.sin(m.heading)) *
        Math.sin(Math.PI * blend)
      : 0;
    const heading = transition ? m.heading + turn * 0.82 : playerState.getHeading();
    const isOnFoot = playerState.isOnFoot();

    // Behind the player/motor
    const speed = isOnFoot ? 0 : Math.abs(playerState.getSpeed());
    // Dalam kereta/van: kamera lebih jauh dan tinggi (Pelan 041/042).
    const activeKind = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
    const inCar = (!isOnFoot || !!transition) && isCarLike(activeKind);
    const baseDistance = inCar ? (activeKind === "lori" ? LORI_CAMERA_DISTANCE : CAR_CAMERA_DISTANCE) : CAMERA_DISTANCE;
    const baseHeight = inCar
      ? activeKind === "lori"
        ? LORI_CAMERA_HEIGHT
        : activeKind === "van"
          ? VAN_CAMERA_HEIGHT
          : CAR_CAMERA_HEIGHT
      : CAMERA_HEIGHT_MOTOR;
    const trackRate = CAMERA_LERP + CAMERA_SPEED_TRACK * speed;
    const { distance, lead } = vehicleFollow(
      CAMERA_DISTANCE_FOOT + (baseDistance - CAMERA_DISTANCE_FOOT) * blend - 1.4 * Math.abs(turn),
      speed,
      MOTOR_PHYS.maxSpeed,
      trackRate,
    );
    const seat = playerState.getCameraSeatBlend();
    const targetHeight = CAMERA_HEIGHT_FOOT + (baseHeight - CAMERA_HEIGHT_FOOT) * seat;
    const eye = { x: target.x, y: target.y + 1, z: target.z };
    const aspect = state.camera instanceof PerspectiveCamera ? state.camera.aspect : 1;
    const framing = followFraming(aspect, distance, targetHeight - eye.y, speedFov(speed));
    // Pampasan kelewatan susulan, bukan sebahagian daripada jarak bingkai.
    const offset = framing.distance - Math.sign(playerState.getSpeed()) * lead;
    const camTargetX = target.x - Math.sin(heading) * offset;
    const camTargetZ = target.z - Math.cos(heading) * offset;

    // Susulan: kadar bertambah mengikut halaju supaya kamera tidak tertinggal
    // pada laju tinggi (Pelan 041c); pada laju rendah kadar = CAMERA_LERP.
    // Had 0.25 s: pada kadar bingkai rendah kamera tetap menetap dalam masa sebenar yang sama.
    const framingDt = Math.min(delta, 0.25);
    const trackFactor = 1 - Math.exp(-trackRate * framingDt);

    // Serah terima: kamera sinematik dari sisi jalan membingkai kurier dan
    // penerima (rumah di belakang penerima tidak pernah menghalang).
    const { session, handoverPreview } = useDeliveryStore.getState();
    // Rupa baharu: tunggu penerima mengambil kotak dan kurier melambai, melainkan pemain sudah bergerak.
    const ended = lastHandover.current;
    if (session.handover) lastHandover.current = { handover: session.handover, at: performance.now() };
    else if (ended && (playerMutable.footSpeed > 0.1 || performance.now() - ended.at > 3200))
      lastHandover.current = null;
    const h =
      handoverPreview?.handover ?? session.handover ?? (RUPA_BAHARU ? lastHandover.current?.handover : undefined);
    const door = h ? zoneById(h.zoneId)?.position : undefined;
    if (door) {
      setCameraOcclusion();
      const shot = handoverShot(door, aspect);
      const receiver = state.scene.getObjectByName(`penerima-${h?.zoneId}`);
      if (receiver) receiver.getWorldPosition(shot.look);
      else shot.look.set(door.x, 0, door.z - 1.5);
      shot.look.y += 0.85;

      // Titik pandang = tengah antara kurier dan penerima; kamera 7.4 m dari situ,
      // 3.6 m tinggi, diputar 0.6 rad dari garis penerima→kurier ke arah +x kecuali
      // garis itu sudah melebihi 0.35 rad ke +x (Pelan 054a C: kurier tidak lagi
      // menutup penerima).
      const player = playerState.getPosition();
      const receiverX = shot.look.x;
      const shotLantai = shot.look.y - 0.85;
      const receiverZ = shot.look.z;
      const lockKey = `${h?.zoneId}:${h?.packetId}`;
      const lineAngle = Math.atan2(player.x - receiverX, player.z - receiverZ);
      if (handoverLock.current?.key !== lockKey) {
        handoverLock.current = {
          key: lockKey,
          angle: lineAngle,
          midX: (receiverX + player.x) / 2,
          midZ: (receiverZ + player.z) / 2,
        };
      }
      // Panel sudah ditutup: kamera merapat pada parsel yang bertukar tangan.
      const selesai = !session.handover && !handoverPreview;
      if (selesai) {
        // Penerima sudah keluar dari pintu, jadi tengahnya bukan lagi tempat yang dikunci pada mulanya.
        const k = 1 - Math.exp(-3 * dt);
        handoverLock.current.midX += ((receiverX + player.x) / 2 - handoverLock.current.midX) * k;
        handoverLock.current.midZ += ((receiverZ + player.z) / 2 - handoverLock.current.midZ) * k;
      }
      const { angle: base, midX, midZ } = handoverLock.current;
      const turn = base > 0.35 ? -0.6 : 0.6;
      shot.look.x = midX;
      shot.look.z = midZ;
      const merapat = selesai && !useGameStateStore.getState().settings.reducedMotion;
      rapat.current = merapat ? rapat.current + (1 - rapat.current) * (1 - Math.exp(-3.2 * dt)) : 0;
      const jauh = 7.4 - 3.4 * rapat.current;
      shot.look.y += 0.2 * rapat.current;
      shot.cam.set(
        shot.look.x + Math.sin(base + turn) * jauh,
        3.6 - 1.35 * rapat.current,
        shot.look.z + Math.cos(base + turn) * jauh,
      );
      const panel = document.querySelector('dialog[data-panel="serah"]');
      const aim = handoverAim(state.size.width, state.size.height, panel?.getBoundingClientRect() ?? null);
      if (aim.y > 0 && useCharacterSet.getState().id === "realistik") shot.look.y += 0.16;
      const back = new Vector3().subVectors(shot.cam, shot.look);
      const halfHeight = back.length() * Math.tan((speedFov(0) * Math.PI) / 360);
      const right = new Vector3(back.z, 0, -back.x).normalize();
      const up = new Vector3().crossVectors(back.normalize(), right);
      const shift = right.multiplyScalar(-aim.x * halfHeight * aspect).addScaledVector(up, -aim.y * halfHeight);
      // Putar pandangan, bukan kedudukan: anjakan menegak potret menurunkan
      // kamera ke aras perabot jalan jika digunakan pada kedua-duanya.
      shot.look.add(shift);
      // Selepas teleport, potong ke alamat baharu; jarak dekat kekal lancar.
      if (camPos.current.distanceTo(shot.cam) > 20) camPos.current.copy(shot.cam);
      else camPos.current.lerp(shot.cam, 1 - Math.exp(-CAMERA_LERP * dt));
      lookAt.current.copy(shot.look).add(camPos.current).sub(shot.cam);
      state.camera.position.copy(camPos.current);
      state.camera.lookAt(lookAt.current);
      // Komposisi serah terima menggunakan FOV pegun, bukan FOV susulan potret.
      const shotFov = speedFov(0);
      if (state.camera instanceof PerspectiveCamera && state.camera.fov !== shotFov) {
        state.camera.fov = shotFov;
        state.camera.updateProjectionMatrix();
      }
      const pandangWang = !!session.handover && kameraWang(lens, dt);
      kameraFoto(lens, state.gl.domElement, penerima.current.set(receiverX, shotLantai, receiverZ), dt);
      if (!pandangWang) {
        // Kurier dan penerima sama-sama tajam, walau dari sisi mana kamera memandang.
        const [a, b] = [player, penerima.current].map(({ x, z }) =>
          Math.hypot(lens.position.x - x, lens.position.z - z),
        );
        const tengah = (a + b) / 2;
        fokusPada(tengah, 0.1 + (Math.abs(a - b) / 2 + 0.35) / tengah);
      }
      return;
    }
    handoverLock.current = null;
    hentiFoto();
    hentiWang();

    if (kameraPenunggang(lens, state.scene, speed, dt)) {
      setCameraOcclusion();
      tamatCampur();
      // Kamera susulan menunggu di belakang kenderaan, jadi pertukaran pandangan tidak terbang merentas jalan.
      camPos.current.set(camTargetX, targetHeight, camTargetZ);
      return;
    }

    // Selepas tidur, muat simpanan atau masuk bilik: potong terus ke belakang pemain, bukan terbang merentas bandar.
    if (Math.hypot(camPos.current.x - target.x, camPos.current.z - target.z) > LOMPAT)
      camPos.current.set(camTargetX, targetHeight, camTargetZ);
    // Kedudukan: susulan ikut halaju; tinggi kekal kadar CAMERA_LERP (tiada
    // lonjakan menegak semasa memecut).
    camPos.current.x += (camTargetX - camPos.current.x) * trackFactor;
    camPos.current.y += (targetHeight - camPos.current.y) * (1 - Math.exp(-CAMERA_LERP * 0.5 * framingDt));
    camPos.current.z += (camTargetZ - camPos.current.z) * trackFactor;

    const desired = orbitCamera(eye, camPos.current);
    const dx = desired.x - eye.x;
    const dz = desired.z - eye.z;
    const angle = orbit.current * Math.exp(-dt * 7);
    let cam = lotCamera(
      eye,
      {
        x: eye.x + dx * Math.cos(angle) - dz * Math.sin(angle),
        z: eye.z + dx * Math.sin(angle) + dz * Math.cos(angle),
        y: desired.y,
      },
      dalamGudang(eye) ? LOTS : LOTS_LUAR,
    );
    if (isOnFoot) for (const k of KABINET) cam = vehicleCamera(eye, cam, k.at, k.size, 1.2);
    if (isOnFoot && !transition && isCarLike(activeKind)) cam = vehicleCamera(eye, cam, m, saizAktif());
    orbit.current = Math.atan2(
      dx * (cam.z - eye.z) - dz * (cam.x - eye.x),
      dx * (cam.x - eye.x) + dz * (cam.z - eye.z),
    );
    const amplitude = isOnFoot ? Math.max(0, playerMutable.footSpeed - 2.6) * 0.011 : Math.max(0, speed - 10) * 0.0017;
    cam.y += amplitude * Math.sin(state.clock.elapsedTime * (isOnFoot ? 17 : 24));
    const terus = occluders(eye, cam, OBSTACLES);
    setCameraOcclusion(viewBlockers(eye, cam, OBSTACLES, terus), containing(cam, OBSTACLES));
    tetapkanPandangan(eye);
    lookAt.current.set(eye.x, eye.y + 0.35 - 0.45 * seat, eye.z);
    const horizontal = Math.hypot(cam.x - eye.x, cam.z - eye.z);
    lookAt.current.y = Math.max(
      lookAt.current.y,
      cam.y - horizontal * Math.tan((32 * Math.PI) / 180 + Math.max(0, cameraOrbit.pitch)),
    );
    state.camera.position.set(cam.x, cam.y, cam.z);
    state.camera.lookAt(lookAt.current);

    // FOV melebar bila laju: rasa kelajuan.
    if (state.camera instanceof PerspectiveCamera) {
      const fov = state.camera.fov + (framing.fov - state.camera.fov) * (1 - Math.exp(-3 * framingDt));
      if (Math.abs(fov - state.camera.fov) > 0.01) {
        state.camera.fov = fov;
        state.camera.updateProjectionMatrix();
      }
    }
    campurPentas(lens, eye, lookAt.current, delta, framing.fov);
    kameraTelefon(lens, dt);
    const saiz = isCarLike(activeKind) ? saizAktif() : MOTOR_SAIZ;
    kameraBengkel(lens, saiz, dt);
    kameraWatak(lens, dt);
    kameraStesen(lens, saiz, dt);
    const foto = useModFoto.getState();
    if (foto.aktif && foto.kabur) fokusPada(lens.position.distanceTo(lookAt.current), isOnFoot ? 0.14 : 0.24);
  });

  return null;
}
