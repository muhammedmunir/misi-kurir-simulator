/** Semasa bercakap dengan Abang Din atau Kak Lina, kamera berada di sebelah bahu kurier dan memandang mereka. */
import { useTempat } from "@/malam/tempat";
import { WATAK } from "@/malam/watak";
import { useGameStateStore } from "@/store/gamestate";
import { MathUtils, Matrix4, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { handoverAim } from "../camera-framing";
import { surfaceLift } from "../surface-lift";
import { playerMutable as s } from "./state";

const MASUK = 0.7;
const FOV = 36;
const JARAK = 2.5;
/** Kamera menjauhi garis kurier dengan orang itu supaya badan kurier tidak menutup mukanya. */
const SERONG = 0.72;
/** Kenderaan pameran bermula di sini; kamera kekal di sebelah barat dan menjadikannya latar. */
const HAD_X = 25.2;
const ATAS = new Vector3(0, 1, 0);
const mata = new Vector3();
const pusat = new Vector3();
const kanan = new Vector3();
const matriks = new Matrix4();
const putar = new Quaternion();
let t = 0;

const letakMata = (x: number, z: number, sudut: number) => ({
  x: x + Math.sin(sudut) * JARAK,
  z: z + Math.cos(sudut) * JARAK,
});

export function kameraWatak(kamera: PerspectiveCamera, dt: number) {
  const jenis = useTempat.getState().buka?.jenis;
  const id = jenis === "din" || jenis === "penjual" ? jenis : null;
  if (!id && t === 0) return;
  const tegun = useGameStateStore.getState().settings.reducedMotion;
  if (id) {
    const { x, z } = WATAK[id];
    const ke = Math.atan2(s.pos.x - x, s.pos.z - z);
    const [a, b] = [letakMata(x, z, ke + SERONG), letakMata(x, z, ke - SERONG)];
    // Pilih sisi yang tidak masuk ke dalam kenderaan pameran.
    const m = id === "penjual" && a.x > HAD_X && b.x < a.x ? b : a;
    const y = surfaceLift(x, z);
    mata.set(id === "penjual" ? Math.min(m.x, HAD_X) : m.x, y + 1.62, m.z);
    pusat.set(x, y + 1.36, z);
  }
  t = tegun ? Number(!!id) : MathUtils.clamp(t + (id ? dt : -dt) / MASUK, 0, 1);
  const k = MathUtils.smootherstep(t, 0, 1);
  const { innerWidth: W, innerHeight: H } = window;
  const ruang = handoverAim(W, H, document.querySelector(".wh-tempat")?.getBoundingClientRect() ?? null);
  const separuh = mata.distanceTo(pusat) * Math.tan(MathUtils.degToRad(FOV) / 2);
  kanan.set(mata.z - pusat.z, 0, pusat.x - mata.x).normalize();
  const sasar = pusat.clone().addScaledVector(kanan, (-ruang.x * separuh * W) / H);
  sasar.addScaledVector(ATAS, -ruang.y * separuh);
  putar.setFromRotationMatrix(matriks.lookAt(mata, sasar, ATAS));
  kamera.position.lerp(mata, k);
  kamera.quaternion.slerp(putar, k);
  kamera.fov = MathUtils.lerp(kamera.fov, FOV, k);
  kamera.updateProjectionMatrix();
}
