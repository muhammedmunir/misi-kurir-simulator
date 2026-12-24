/**
 * Telefon kurier di meja isihan dan semasa membaca peta.
 *
 * Panel gudang atau peta ialah skrin telefon itu. Kurier mengangkat telefon, kamera bergerak melepasi bahunya ke paras mata,
 * dan telefon 3D duduk tepat di belakang panel supaya tangannya kelihatan memegang panel.
 */
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { isMapOpen } from "@/lib/profile-panel";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { MathUtils, Matrix4, type Object3D, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { useCharacterSet } from "../character-style";
import { solveTwoBoneIK } from "../rider-ik";
import { playerMutable as s } from "./state";

const NAIK = 0.55;
const TURUN = 0.4;
const FOV = 38;
const ARAS_MATA = 1.6;
/** Kamera menunduk ke arah telefon dan meja di belakangnya (rad). */
const TUNDUK = 0.4;
/** Tinggi telefon (m); jarak dari mata dikira supaya ia sama tinggi dengan panel. */
const TINGGI = 0.215;
export const PANEL_TELEFON = '.wh-panel[aria-label="Gudang: meja isihan"]';

export const telefon = {
  /** 0 = di dalam poket, 1 = di hadapan mata. */
  t: 0,
  pos: new Vector3(),
  putar: new Quaternion(),
  lebar: 0.09,
  tinggi: TINGGI,
};

const mata = new Vector3();
const depan = new Vector3();
const kanan = new Vector3();
const atas = new Vector3();
const matriks = new Matrix4();
const putarKamera = new Quaternion();
let fovAsal: number | null = null;
let aras = 0;

const meja = DELIVERY_ZONES[0].position;
/** Arah dari kurier ke meja; berdiri tepat di atas titik meja bermakna menghadap ke dalam gudang. */
export const arahMeja = () =>
  Math.hypot(meja.x - s.pos.x, meja.z + 1.2 - s.pos.z) < 0.2 ? 0 : Math.atan2(meja.x - s.pos.x, meja.z + 1.2 - s.pos.z);

function aktif(): boolean {
  const { session } = useDeliveryStore.getState();
  return s.onFoot && !s.transition && (session.panelOpen || isMapOpen()) && !session.carry?.length;
}

/** Arah kurier memegang telefon: ke meja, atau terus ke hadapan semasa membaca peta. */
let kePeta = false;
export const arahTelefon = () => (kePeta ? s.viewYaw : arahMeja());

const senyap = () =>
  useGameStateStore.getState().settings.reducedMotion ||
  (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

/** Bahagian skrin yang diliputi panel; tanpa panel, telefon berada di tengah. */
function bingkaiPanel() {
  const panel = document.querySelector<HTMLElement>(kePeta ? ".peta" : PANEL_TELEFON);
  const { innerWidth: W, innerHeight: H } = window;
  if (!panel?.offsetHeight) return null;
  // `offset*` mengabaikan animasi masuk panel.
  return {
    x: ((panel.offsetLeft + panel.offsetWidth / 2) / W) * 2 - 1,
    y: 1 - ((panel.offsetTop + panel.offsetHeight / 2) / H) * 2,
    lebar: panel.offsetWidth / H,
    tinggi: panel.offsetHeight / H,
    aspek: W / H,
  };
}

let bingkai: NonNullable<ReturnType<typeof bingkaiPanel>> = { x: 0.35, y: 0, lebar: 0.5, tinggi: 0.85, aspek: 1.78 };

/** Kira tempat telefon dan mata, selepas klip kurier dan sebelum kamera. */
function susun(akar: Object3D) {
  if (telefon.t < 0.05 || aras === 0) {
    const kepala = akar.getObjectByName("head");
    aras = kepala ? kepala.getWorldPosition(mata).y - s.pos.y + 0.09 : ARAS_MATA;
  }
  bingkai = bingkaiPanel() ?? bingkai;
  const arah = arahTelefon();
  depan.set(Math.sin(arah) * Math.cos(TUNDUK), -Math.sin(TUNDUK), Math.cos(arah) * Math.cos(TUNDUK));
  kanan.set(-Math.cos(arah), 0, Math.sin(arah));
  atas.crossVectors(kanan, depan);
  mata.set(s.pos.x + Math.sin(arah) * 0.08, s.pos.y + aras, s.pos.z + Math.cos(arah) * 0.08);
  const separuh = Math.tan(MathUtils.degToRad(FOV) / 2);
  const jarak = MathUtils.clamp(TINGGI / (2 * separuh * bingkai.tinggi), 0.3, 0.5);
  telefon.tinggi = 2 * separuh * jarak * bingkai.tinggi;
  telefon.lebar = 2 * separuh * jarak * bingkai.lebar;
  const k = MathUtils.smootherstep(telefon.t, 0, 1);
  telefon.pos
    .copy(mata)
    .addScaledVector(depan, jarak)
    .addScaledVector(kanan, bingkai.x * separuh * bingkai.aspek * jarak)
    .addScaledVector(atas, bingkai.y * separuh * jarak - 0.34 * (1 - k));
  telefon.putar.setFromRotationMatrix(matriks.makeBasis(kanan, atas, depan.clone().negate()));
  putarKamera.copy(telefon.putar);
}

const sasar = new Vector3();
const siku = new Vector3();
const jari = new Vector3();
const tapak = new Vector3();
const songsang = new Quaternion();
const sendi = ["shoulder", "elbow", "wrist"] as const;
let asal: { tulang: Object3D; putar: Quaternion }[] = [];
type Orang = { genggam: [number | null, number | null] };

/** Benar selagi kedua-dua tangan memegang telefon. */
export const pegangTelefon = () => telefon.t > 0;

export function pulihTelefon(akar: Object3D) {
  for (const { tulang, putar } of asal) tulang.quaternion.copy(putar);
  asal = [];
  if (telefon.t === 0) return;
  (akar.userData.watak as Orang | undefined)?.genggam.fill(null);
}

/** Tapak tangan di belakang telefon, jari melintang ke tepi sebelah. */
export function poseTelefon(akar: Object3D, dt: number) {
  const naik = aktif() && useCharacterSet.getState().id === "realistik";
  if (!naik && telefon.t === 0) return;
  if (naik) kePeta = isMapOpen();
  telefon.t = senyap() ? Number(naik) : MathUtils.clamp(telefon.t + (naik ? dt / NAIK : -dt / TURUN), 0, 1);
  susun(akar);
  if (telefon.t === 0) return;
  const orang = akar.userData.watak as Orang | undefined;
  akar.updateWorldMatrix(true, true);
  for (const sisi of [1, -1]) {
    const [bahu, lengan, tangan] = sendi.map((n) => akar.getObjectByName(`${n}${sisi}`));
    if (!bahu || !lengan || !tangan) continue;
    if (!orang) for (const tulang of [bahu, lengan, tangan]) asal.push({ tulang, putar: tulang.quaternion.clone() });
    // Tangan kiri kurier berada di sebelah kiri skrin.
    jari
      .copy(kanan)
      .multiplyScalar(sisi * 0.72)
      .addScaledVector(atas, 0.69);
    sasar
      .copy(telefon.pos)
      .addScaledVector(kanan, -sisi * telefon.lebar * 0.42)
      .addScaledVector(atas, -telefon.tinggi * 0.3)
      .addScaledVector(depan, 0.045)
      .addScaledVector(jari, -0.08);
    akar.localToWorld(siku.set(sisi * 0.55, 0.75, -0.1));
    solveTwoBoneIK(bahu, lengan, tangan, sasar, siku);
    tapak.copy(depan).multiplyScalar(sisi);
    jari.negate();
    matriks.makeBasis(tapak, jari, siku.crossVectors(tapak, jari));
    tangan.quaternion.copy(
      lengan.getWorldQuaternion(songsang).invert().multiply(new Quaternion().setFromRotationMatrix(matriks)),
    );
    if (orang) orang.genggam[sisi === 1 ? 0 : 1] = 0.12;
  }
}

/** FOV susulan dipulangkan sebelum `CameraFollow` mengiranya semula. */
export function pulihKameraTelefon(kamera: PerspectiveCamera) {
  if (fovAsal === null) return;
  kamera.fov = fovAsal;
  kamera.updateProjectionMatrix();
  fovAsal = null;
}

/** Selepas `CameraFollow`: campurkan bingkai susulan dengan pandangan mata kurier, melepasi bahu kanannya. */
export function kameraTelefon(kamera: PerspectiveCamera) {
  if (telefon.t === 0) return;
  const k = MathUtils.smootherstep(telefon.t, 0, 1);
  const lengkung = Math.sin(Math.PI * k);
  kamera.position
    .lerp(mata, k)
    .addScaledVector(kanan, 0.85 * lengkung)
    .setY(kamera.position.y + 0.2 * lengkung);
  kamera.quaternion.slerp(putarKamera, k);
  fovAsal = kamera.fov;
  kamera.fov = MathUtils.lerp(kamera.fov, FOV, k);
  kamera.updateProjectionMatrix();
}
