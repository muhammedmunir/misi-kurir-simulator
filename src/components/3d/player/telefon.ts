/**
 * Telefon kurier. Meja isihan dan setiap aplikasi dibaca pada telefon yang sama: kurier memegangnya dengan sebelah
 * tangan di paras dada, kamera beralih ke hadapannya, dan panel duduk di sebelah kanan sebagai skrin yang dibesarkan.
 */
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { telefonBuka } from "@/store/telefon-buka";
import { MathUtils, Matrix4, type Object3D, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { cameraObstacles, dindingGudang, occluders } from "../camera-collision";
import { solveTwoBoneIK } from "../rider-ik";
import { playerMutable as s } from "./state";

const NAIK = 0.6;
const TURUN = 0.4;
const FOV = 32;
const JARAK = 2;
/** Lebar dunia (m) yang mesti muat di sebelah panel: bahu, siku dan telefon di tangan. */
const LEBAR = 1.12;
const SEPARUH = Math.tan(MathUtils.degToRad(FOV) / 2);
/** Dada dan muka kurier, dengan telefon di antara keduanya. */
const ARAS = 1.38;
/** Sudut kamera dari arah hadapan kurier (rad), yang pertama tidak terhalang dipilih. */
const SUDUT = [0.34, -0.5, 0.95, -1.1] as const;
export const PANEL_TELEFON = ".wh-app";

export const telefon = {
  /** 0 = di dalam poket, 1 = di tangan. */
  t: 0,
  /** Arah hadapan kurier (rad), ditulis setiap bingkai oleh `frame.ts`. */
  arah: 0,
  /** Telefon rupa ringan; kurier realistik memegang telefonnya sendiri. */
  ringan: false,
  pos: new Vector3(),
  putar: new Quaternion(),
};

const ATAS = new Vector3(0, 1, 0);
const mata = new Vector3();
const pusat = new Vector3();
const kanan = new Vector3();
const matriks = new Matrix4();
const putarKamera = new Quaternion();
let fovAsal: number | null = null;
let masaKamera = 0;
/** Anjakan mendatar terakhir, supaya kamera tidak melompat semasa panel ditutup. */
let ruang = 0;
let jarak = JARAK;
/** Sudut dunia kamera semasa telefon di tangan; null apabila setiap sisi hadapan terhalang. */
let sudut: number | null = null;
let halangan: ReturnType<typeof cameraObstacles> | null = null;

const meja = DELIVERY_ZONES[0].position;
/** Arah dari kurier ke meja; berdiri tepat di atas titik meja bermakna menghadap ke dalam gudang. */
export const arahMeja = () =>
  Math.hypot(meja.x - s.pos.x, meja.z + 1.2 - s.pos.z) < 0.2 ? 0 : Math.atan2(meja.x - s.pos.x, meja.z + 1.2 - s.pos.z);

const diMeja = () => {
  const { session } = useDeliveryStore.getState();
  return session.panelOpen && !session.carry?.length;
};
const aktif = () =>
  s.onFoot &&
  !s.transition &&
  (diMeja() || (telefonBuka.bil > 0 && !useDeliveryStore.getState().session.carry?.length));

const senyap = () =>
  useGameStateStore.getState().settings.reducedMotion ||
  (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

/** Benar selagi telefon berada di tangan. */
export const pegangTelefon = () => telefon.t > 0;
/** Benar selagi kurier membaca telefonnya; klip kurier realistik mengikutnya. */
export const bacaTelefon = () => telefon.t > 0 && aktif();

const sasar = new Vector3();
const siku = new Vector3();
const songsang = new Quaternion();
const dx = new Vector3();
const dy = new Vector3();
const dz = new Vector3();
let asal: { tulang: Object3D; putar: Quaternion }[] = [];

export function pulihTelefon() {
  for (const { tulang, putar } of asal) tulang.quaternion.copy(putar);
  asal = [];
}

/** Rupa ringan tiada klip menaip: lengan kanan dilipat ke dada dan kepala menunduk ke skrin. */
function lipatLengan(akar: Object3D, k: number) {
  const tulang = ["shoulder", "elbow", "wrist"].map((n) => akar.getObjectByName(`${n}-1`));
  const [bahu, lengan, tangan] = tulang;
  if (!bahu || !lengan || !tangan) return;
  const kepala = akar.getObjectByName("head");
  for (const t of kepala ? [...tulang, kepala] : tulang) if (t) asal.push({ tulang: t, putar: t.quaternion.clone() });
  akar.updateWorldMatrix(true, true);
  const rehat = tangan.getWorldPosition(dx).clone();
  akar.localToWorld(sasar.set(-0.07, 1.17, 0.3)).lerp(rehat, 1 - k);
  akar.localToWorld(siku.set(-0.5, 0.85, -0.05));
  solveTwoBoneIK(bahu, lengan, tangan, sasar, siku);
  // Tapak tangan menghadap muka, jari ke atas.
  akar.getWorldQuaternion(songsang);
  dz.set(0, 0.45, -0.9).normalize().applyQuaternion(songsang);
  dy.set(0.15, -0.88, -0.45).normalize().applyQuaternion(songsang);
  dx.crossVectors(dy, dz).normalize();
  dy.crossVectors(dz, dx);
  telefon.putar.setFromRotationMatrix(matriks.makeBasis(dx, dy, dz));
  tangan.getWorldPosition(telefon.pos).addScaledVector(dy, -0.1).addScaledVector(dz, 0.03);
  if (kepala) kepala.rotateX(0.3 * k);
}

export function poseTelefon(akar: Object3D, dt: number) {
  const naik = aktif();
  telefon.ringan = false;
  if (!naik && telefon.t === 0) return;
  telefon.t = senyap() ? Number(naik) : MathUtils.clamp(telefon.t + (naik ? dt / NAIK : -dt / TURUN), 0, 1);
  if (telefon.t === 0 || akar.userData.watak) return;
  telefon.ringan = telefon.t > 0.35;
  lipatLengan(akar, MathUtils.smootherstep(telefon.t, 0, 1));
}

/** FOV susulan dipulangkan sebelum `CameraFollow` mengiranya semula. */
export function pulihKameraTelefon(kamera: PerspectiveCamera) {
  if (fovAsal === null) return;
  kamera.fov = fovAsal;
  kamera.updateProjectionMatrix();
  fovAsal = null;
}

const letakMata = (a: number, hasil: Vector3) =>
  hasil.set(s.pos.x + Math.sin(a) * jarak, s.pos.y + ARAS + 0.14, s.pos.z + Math.cos(a) * jarak);

/** Sisi hadapan kurier yang tidak terhalang oleh dinding. */
function pilihSudut(arah: number): number | null {
  halangan ??= [...cameraObstacles(), ...cameraObstacles("lots"), ...dindingGudang()];
  const dada = { x: s.pos.x, y: s.pos.y + ARAS, z: s.pos.z };
  for (const d of SUDUT) if (occluders(dada, letakMata(arah + d, mata), halangan).length === 0) return arah + d;
  return null;
}

/** Selepas `CameraFollow`: kurier dan telefonnya duduk di tengah ruang yang tidak diliputi panel. */
export function kameraTelefon(kamera: PerspectiveCamera, dt: number) {
  const buka = aktif();
  if (!buka && masaKamera === 0) return;
  if (masaKamera === 0) sudut = pilihSudut(diMeja() ? arahMeja() : telefon.arah);
  masaKamera = senyap() ? Number(buka) : MathUtils.clamp(masaKamera + (buka ? dt / 0.75 : -dt / 0.5), 0, 1);
  if (masaKamera === 0) return;
  const k = MathUtils.smootherstep(masaKamera, 0, 1);
  pusat.set(s.pos.x, s.pos.y + ARAS, s.pos.z);
  const { innerWidth: W, innerHeight: H } = window;
  // `offset*` mengabaikan animasi masuk panel.
  const panel = document.querySelector<HTMLElement>(PANEL_TELEFON);
  const kiri = panel?.offsetWidth ? panel.offsetLeft / W : 1;
  if (kiri > 0.2 && kiri < 1) {
    ruang = kiri - 1;
    jarak = Math.max(JARAK, (LEBAR * H) / (2 * SEPARUH * kiri * W));
  }
  if (sudut === null) {
    // Dinding di semua sisi: kamera kekal di belakang dan hanya berpaling, supaya kurier tidak ditutup panel.
    const lebar = Math.tan(MathUtils.degToRad(kamera.fov) / 2) * kamera.aspect;
    kamera.rotateOnWorldAxis(ATAS, Math.atan(ruang * lebar) * k);
    return;
  }
  letakMata(sudut, mata);
  const separuh = jarak * SEPARUH;
  kanan.set(mata.z - pusat.z, 0, pusat.x - mata.x).normalize();
  pusat.addScaledVector(kanan, (-ruang * separuh * W) / H);
  putarKamera.setFromRotationMatrix(matriks.lookAt(mata, pusat, ATAS));
  kamera.position.lerp(mata, k);
  kamera.quaternion.slerp(putarKamera, k);
  fovAsal = kamera.fov;
  kamera.fov = MathUtils.lerp(kamera.fov, FOV, k);
  kamera.updateProjectionMatrix();
}
