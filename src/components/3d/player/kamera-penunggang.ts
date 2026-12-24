/** Pandangan mata penunggang (Pelan 017): kamera di hadapan muka kurier, bergerak bersama kenderaan. */
import { useGameStateStore } from "@/store/gamestate";
import { isCarLike, modelOf } from "@/vehicles/catalog";
import { MathUtils, type Object3D, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { create } from "zustand";
import { cameraOrbit } from "../camera-orbit";
import { rideFit } from "../ride-fit";
import { playerMutable as s } from "./state";

const KUNCI = "mks.pandangan.v1";
/** Muka ke hadapan paksi leher, supaya topi keledar dan muka sentiasa di belakang kamera. */
const HADAPAN_MUKA = 0.17;
const PANDANG_MAKS = MathUtils.degToRad(100);
/** Pandangan rehat dalam kabin: jalan di tengah, papan pemuka dan stereng di bawah. */
const KABIN = { tunduk: MathUtils.degToRad(8), fov: 64 };
const FOV_HENDAL = 76;
/** Hendal duduk pada bahagian ini di bawah tengah skrin (1 = tepi bawah). */
const ARAS_HENDAL = 0.88;
const TUNDUK_MAKS = MathUtils.degToRad(26);
/** Penunggang tegak (basikal) memandang hampir tepat ke bawah pada hendal: mata diturunkan paling banyak sejauh ini. */
const TURUN_MAKS = 0.34;
/** Mata sekurang-kurangnya sejauh ini di belakang hendal; penunggang yang berhenti condong ke atasnya. */
const JARAK_HENDAL = 0.24;
const UNDUR_MAKS = 0.16;
const NEAR = 0.06;
/** Aras mata lebih tinggi daripada pangkal tengkorak. */
const NAIK_MATA = 0.09;

const baca = () => {
  try {
    return localStorage.getItem(KUNCI) === "penunggang";
  } catch {
    return false;
  }
};

export const usePandanganPenunggang = create<{ pilih: boolean }>(() => ({ pilih: baca() }));

export function tukarPandangan(): void {
  const pilih = !usePandanganPenunggang.getState().pilih;
  usePandanganPenunggang.setState({ pilih });
  try {
    localStorage.setItem(KUNCI, pilih ? "penunggang" : "susulan");
  } catch {
    // Storan disekat: pilihan kekal untuk sesi ini.
  }
}

export const bolehTukarPandangan = () => !s.onFoot && !s.transition;

/** Dibaca oleh meter kenderaan setiap bingkai. */
export const penunggang = { aktif: false };

const mata = new Vector3();
const arah = new Vector3();
const putar = new Quaternion();
const kepala = new Vector3();
/** Kedudukan kepala dalam ruang kenderaan, dilicinkan supaya kayuhan dan hentakan tidak menggegarkan kamera. */
const tempat = new Vector3();
let tulang: Object3D | null = null;
let motor: Object3D | null = null;
let nearAsal = 0;
let tundukRehat = 0;
let turunRehat = 0;
let undurRehat = 0;

function cariTulang(adegan: Object3D): boolean {
  let akar = tulang;
  while (akar?.parent) akar = akar.parent;
  if (tulang && akar === adegan) return true;
  tulang = null;
  motor = adegan.getObjectByName("motor") ?? null;
  motor?.getObjectByName("rider")?.traverse((o) => {
    if (!tulang && /head$/i.test(o.name) && (o as { isBone?: boolean }).isBone) tulang = o;
  });
  return !!tulang;
}

/** Visor topi keledar masuk ke dalam gambar apabila motor condong. Lapisan dipakai kerana `visible` ditulis oleh watak. */
function sorokTopi(sorok: boolean) {
  tulang?.getObjectByName("topi")?.traverse((o) => (sorok ? o.layers.disable(0) : o.layers.enable(0)));
}

function henti(kamera: PerspectiveCamera): false {
  if (penunggang.aktif) {
    sorokTopi(false);
    penunggang.aktif = false;
    kamera.near = nearAsal;
    kamera.updateProjectionMatrix();
  }
  return false;
}

/** Dipanggil oleh `CameraFollow`. `true` apabila kamera sudah ditulis. */
export function kameraPenunggang(kamera: PerspectiveCamera, adegan: Object3D, laju: number, dt: number): boolean {
  if (s.onFoot || s.transition || !usePandanganPenunggang.getState().pilih || !cariTulang(adegan)) return henti(kamera);
  const m = motor as Object3D;
  const baharu = !penunggang.aktif;
  // Tulang dan kenderaan dibaca bersama sebelum kenderaan bergerak, jadi bezanya tepat pada sebarang laju.
  m.worldToLocal((tulang as Object3D).getWorldPosition(kepala));
  if (baharu) {
    penunggang.aktif = true;
    nearAsal = kamera.near;
    tempat.copy(kepala);
  } else tempat.lerp(kepala, 1 - Math.exp(-5 * dt));

  cameraOrbit.yaw = MathUtils.clamp(cameraOrbit.yaw, -PANDANG_MAKS, PANDANG_MAKS);
  const yaw = cameraOrbit.yaw;
  sorokTopi(true);
  const genggam = rideFit.current?.grip;
  const kereta = isCarLike(modelOf(useGameStateStore.getState().activeVehicleId)?.kind);
  // Skrin lebar pada telefon: sudut mendatar dihadkan supaya tepi gambar tidak terherot.
  const tegak = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(54)) / kamera.aspect));
  const fovRehat = Math.min(kereta ? KABIN.fov : FOV_HENDAL, tegak);
  let rehat = KABIN.tunduk;
  let turun = 0;
  let undur = 0;
  if (!kereta) {
    // Setiap motor mempunyai hendal dan badan penunggang yang berbeza, jadi sudutnya dikira daripada kedudukan sebenar.
    const [y, z] = genggam ? [genggam.y, genggam.z] : [1, 0.45];
    const bawah = tempat.y + NAIK_MATA - y;
    const jarak = z - tempat.z - HADAPAN_MUKA;
    undur = MathUtils.clamp(JARAK_HENDAL - jarak, 0, UNDUR_MAKS);
    const depan = Math.max(0.15, jarak + undur);
    const tepi = Math.atan(ARAS_HENDAL * Math.tan(MathUtils.degToRad(fovRehat) / 2));
    turun = MathUtils.clamp(bawah - depan * Math.tan(TUNDUK_MAKS + tepi), 0, TURUN_MAKS);
    rehat = MathUtils.clamp(Math.atan2(bawah - turun, depan) - tepi, MathUtils.degToRad(10), TUNDUK_MAKS);
  }
  const lembut = baharu ? 1 : 1 - Math.exp(-3 * dt);
  tundukRehat += (rehat - tundukRehat) * lembut;
  turunRehat += (turun - turunRehat) * lembut;
  undurRehat += (undur - undurRehat) * lembut;
  const tunduk = MathUtils.clamp(tundukRehat + cameraOrbit.pitch, -0.45, 1);
  arah.set(Math.sin(yaw) * Math.cos(tunduk), -Math.sin(tunduk), Math.cos(yaw) * Math.cos(tunduk));

  m.updateWorldMatrix(true, false);
  mata.copy(tempat);
  mata.x += Math.sin(yaw) * HADAPAN_MUKA;
  mata.z += Math.cos(yaw) * HADAPAN_MUKA - undurRehat;
  mata.y += NAIK_MATA - turunRehat;
  m.localToWorld(mata);
  const tenang = useGameStateStore.getState().settings.reducedMotion;
  if (!tenang) mata.y += Math.min(0.006, Math.max(0, laju - 6) * 0.0006) * Math.sin(performance.now() * 0.023);
  // Ufuk kekal rata: hanya haluan kenderaan diikut, bukan condong atau angguknya.
  arah.applyQuaternion(putar.setFromAxisAngle(kamera.up, s.motor.heading));
  kamera.position.copy(mata);
  kamera.lookAt(mata.add(arah));

  const fov = fovRehat + (tenang ? 0 : Math.min(5, laju * 0.2));
  if (baharu || Math.abs(kamera.fov - fov) > 0.01 || kamera.near !== NEAR) {
    kamera.fov = baharu ? fov : kamera.fov + (fov - kamera.fov) * (1 - Math.exp(-4 * dt));
    kamera.near = NEAR;
    kamera.updateProjectionMatrix();
  }
  return true;
}
