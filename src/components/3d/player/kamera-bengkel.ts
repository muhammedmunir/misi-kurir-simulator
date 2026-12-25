/** Semasa panel bengkel terbuka, kamera berayun mengelilingi kenderaan, atau kepala kurier apabila mencuba topi. */
import { cubaTopi } from "@/bengkel/cuba-topi";
import { kenderaanDiBengkel, useTempat } from "@/malam/tempat";
import { useGameStateStore } from "@/store/gamestate";
import { MathUtils, Matrix4, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { handoverAim } from "../camera-framing";
import { playerMutable as s } from "./state";

const MASUK = 0.9;
/** Ayunan kiri dan kanan (rad), dari sisi jalan supaya bangunan bengkel kekal menjadi latar. */
const KENDERAAN = { fov: 42, ayun: 0.85, tempoh: 16 };
const TOPI = { fov: 30, ayun: 1.15, tempoh: 13, jarak: 1.45 };
const ATAS = new Vector3(0, 1, 0);
const mata = new Vector3();
const pusat = new Vector3();
const mataTopi = new Vector3();
const pusatTopi = new Vector3();
const kanan = new Vector3();
const matriks = new Matrix4();
const putar = new Quaternion();

let t = 0;
let masa = 0;
/** 0 = kenderaan, 1 = topi. */
let fokus = 0;

const ayunan = ({ ayun, tempoh }: { ayun: number; tempoh: number }, tegun: boolean) =>
  tegun ? 0.5 : ayun * Math.sin((masa / tempoh) * Math.PI * 2 + 0.6);

/** Selepas `CameraFollow`. `saiz` ialah kotak kenderaan aktif. */
export function kameraBengkel(kamera: PerspectiveCamera, saiz: { h: number; d: number }, dt: number) {
  const topi = cubaTopi.gaya !== null;
  const ada = kenderaanDiBengkel(s.motor);
  const buka = useTempat.getState().buka?.jenis === "bengkel" && s.onFoot && (topi || ada);
  if (!buka && t === 0) return;
  const tegun = useGameStateStore.getState().settings.reducedMotion;
  if (t === 0) {
    masa = 0;
    fokus = Number(topi);
  }
  t = tegun ? Number(buka) : MathUtils.clamp(t + (buka ? dt : -dt) / MASUK, 0, 1);
  // Panel yang ditutup melepaskan kamera dari tempatnya; ia tidak singgah di kenderaan dahulu.
  if (buka) fokus = tegun ? Number(topi) : MathUtils.clamp(fokus + (topi ? dt : -dt) / MASUK, 0, 1);
  if (!tegun) masa += dt;
  const k = MathUtils.smootherstep(t, 0, 1);
  const f = MathUtils.smootherstep(fokus, 0, 1);

  const sudut = ayunan(KENDERAAN, tegun);
  const jarak = saiz.d * 1.15 + 2.1;
  pusat.set(s.motor.x, saiz.h * 0.5, s.motor.z);
  mata.set(pusat.x + Math.sin(sudut) * jarak, saiz.h * 0.55 + 0.75, pusat.z + Math.cos(sudut) * jarak);
  const sudutTopi = ayunan(TOPI, tegun);
  pusatTopi.set(s.pos.x, cubaTopi.aras - 0.03, s.pos.z);
  mataTopi.set(
    pusatTopi.x + Math.sin(sudutTopi) * TOPI.jarak,
    pusatTopi.y + 0.14,
    pusatTopi.z + Math.cos(sudutTopi) * TOPI.jarak,
  );
  if (!ada) {
    mata.copy(mataTopi);
    pusat.copy(pusatTopi);
  } else {
    mata.lerp(mataTopi, f);
    pusat.lerp(pusatTopi, f);
  }

  // Tumpuan duduk di tengah ruang yang tidak diliputi panel.
  const fov = MathUtils.lerp(KENDERAAN.fov, TOPI.fov, ada ? f : 1);
  const { innerWidth: W, innerHeight: H } = window;
  const ruang = handoverAim(W, H, document.querySelector(".wh-tempat")?.getBoundingClientRect() ?? null);
  const separuh = mata.distanceTo(pusat) * Math.tan(MathUtils.degToRad(fov) / 2);
  kanan.set(mata.z - pusat.z, 0, pusat.x - mata.x).normalize();
  pusat.addScaledVector(kanan, (-ruang.x * separuh * W) / H).addScaledVector(ATAS, -ruang.y * separuh);
  putar.setFromRotationMatrix(matriks.lookAt(mata, pusat, ATAS));
  kamera.position.lerp(mata, k);
  kamera.quaternion.slerp(putar, k);
  kamera.fov = MathUtils.lerp(kamera.fov, fov, k);
  kamera.updateProjectionMatrix();
}
