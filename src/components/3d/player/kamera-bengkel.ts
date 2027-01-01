/** Semasa panel bengkel terbuka, kamera berayun mengelilingi kenderaan, atau kepala kurier apabila mencuba topi. Kedai
 * gunting dan butik memakai kamera yang sama dari arah jalan. */
import { cubaTopi } from "@/bengkel/cuba-topi";
import { raju, useKerjaRaju } from "@/bengkel/kerja-raju";
import { kenderaanDiBengkel, useTempat } from "@/malam/tempat";
import { useGameStateStore } from "@/store/gamestate";
import { MathUtils, Matrix4, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { handoverAim } from "../camera-framing";
import { playerMutable as s } from "./state";

const MASUK = 0.9;
/** Ayunan kiri dan kanan (rad), dari sisi jalan supaya bangunan bengkel kekal menjadi latar. */
const KENDERAAN = { fov: 42, ayun: 0.85, tempoh: 16 };
const TOPI = { fov: 30, ayun: 1.15, tempoh: 13, jarak: 1.45 };
const RUPA = {
  gunting: { fov: 30, ayun: 0.32, tempoh: 15, jarak: 1.75, aras: 1.62 },
  butik: { fov: 34, ayun: 0.3, tempoh: 15, jarak: 3.1, aras: 1.12 },
} as const;
const ATAS = new Vector3(0, 1, 0);
const mata = new Vector3();
const pusat = new Vector3();
const mataTopi = new Vector3();
const pusatTopi = new Vector3();
const kanan = new Vector3();
const matriks = new Matrix4();
const putar = new Quaternion();

/** Kurier di kedai membelakangi matahari; dedahan dinaikkan seperti kamera potret. */
export const potret = { dedah: 1 };
const DEDAH_POTRET = 1.55;

let t = 0;
let masa = 0;
/** 0 = kenderaan, 1 = topi. */
let fokus = 0;
/** 0 = mengelilingi kenderaan, 1 = menghadap tangan Raju. */
let kerja = 0;
const mataKerja = new Vector3();
const pusatKerja = new Vector3();

/** Kekal semasa kamera kembali, supaya ia tidak melompat apabila panel ditutup. */
let rupa: (typeof RUPA)[keyof typeof RUPA] | null = null;

const ayunan = ({ ayun, tempoh }: { ayun: number; tempoh: number }, tegun: boolean) =>
  tegun ? 0.5 : ayun * Math.sin((masa / tempoh) * Math.PI * 2 + 0.6);

/** Selepas `CameraFollow`. `saiz` ialah kotak kenderaan aktif. */
export function kameraBengkel(kamera: PerspectiveCamera, saiz: { h: number; d: number }, dt: number) {
  const jenis = useTempat.getState().buka?.jenis;
  if (jenis === "gunting" || jenis === "butik") rupa = RUPA[jenis];
  else if (t === 0) rupa = null;
  const topi = cubaTopi.gaya !== null || rupa !== null;
  const ada = kenderaanDiBengkel(s.motor);
  const buka = s.onFoot && (rupa ? jenis === "gunting" || jenis === "butik" : jenis === "bengkel" && (topi || ada));
  if (!buka && t === 0) {
    potret.dedah = 1;
    return;
  }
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
  potret.dedah = rupa ? MathUtils.lerp(1, DEDAH_POTRET, k) : 1;

  const sudut = ayunan(KENDERAAN, tegun);
  const jarak = saiz.d * 1.15 + 2.1;
  pusat.set(s.motor.x, saiz.h * 0.5, s.motor.z);
  mata.set(pusat.x + Math.sin(sudut) * jarak, saiz.h * 0.55 + 0.75, pusat.z + Math.cos(sudut) * jarak);
  const { tempat } = raju;
  const bekerja = buka && !topi && !!tempat && useKerjaRaju.getState().jenis !== null;
  kerja = tegun ? Number(bekerja) : MathUtils.clamp(kerja + (bekerja ? dt : -dt) / 0.8, 0, 1);
  if (tempat && kerja > 0) {
    // Dari hadapan-sisi Raju, pada sebelah yang menghadap jalan: muka, tangan dan bahagian itu kelihatan serentak.
    const asas = tempat.arah + Math.PI;
    const arah = Math.cos(asas + 1) > Math.cos(asas - 1) ? 1 : -1;
    const a = asas + arah * 1;
    const jauh = 2.5 + saiz.d * 0.22;
    pusatKerja.set(
      MathUtils.lerp(tempat.x, tempat.tangan.x, 0.5),
      tempat.cangkung ? 0.62 : 1.02,
      MathUtils.lerp(tempat.z, tempat.tangan.z, 0.5),
    );
    mataKerja.set(pusatKerja.x + Math.sin(a) * jauh, tempat.cangkung ? 1.15 : 1.5, pusatKerja.z + Math.cos(a) * jauh);
    const g = MathUtils.smootherstep(kerja, 0, 1);
    mata.lerp(mataKerja, g);
    pusat.lerp(pusatKerja, g);
  }
  const tumpu = rupa ?? TOPI;
  const sudutTopi = ayunan(tumpu, tegun) + (rupa ? Math.PI : 0);
  pusatTopi.set(s.pos.x, rupa ? rupa.aras : cubaTopi.aras - 0.03, s.pos.z);
  mataTopi.set(
    pusatTopi.x + Math.sin(sudutTopi) * tumpu.jarak,
    pusatTopi.y + 0.14,
    pusatTopi.z + Math.cos(sudutTopi) * tumpu.jarak,
  );
  if (!ada) {
    mata.copy(mataTopi);
    pusat.copy(pusatTopi);
  } else {
    mata.lerp(mataTopi, f);
    pusat.lerp(pusatTopi, f);
  }

  // Tumpuan duduk di tengah ruang yang tidak diliputi panel.
  const fov = MathUtils.lerp(KENDERAAN.fov, tumpu.fov, ada ? f : 1);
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
