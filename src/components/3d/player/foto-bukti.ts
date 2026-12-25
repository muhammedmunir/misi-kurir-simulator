/** Kamera telefon semasa "Ambil bukti": pandangan mata kurier ke arah penerima, kemudian gambar kanvas disimpan. */
import { worldAudio } from "@/audio/sound";
import { lupakanFoto, useFoto } from "@/store/foto";
import { useGameStateStore } from "@/store/gamestate";
import { addAfterEffect } from "@react-three/fiber";
import { MathUtils, Matrix4, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { playerMutable as s } from "./state";

const MASUK = 0.4;
const TAHAN = 0.35;
const KELUAR = 0.45;
/** Lebar seperti kamera telefon: muka penerima dan parsel di tangannya sama-sama masuk. */
const FOV = 68;
const ARAS_MATA = 1.6;
const ATAS = new Vector3(0, 1, 0);
const mata = new Vector3();
const hala = new Vector3();
const matriks = new Matrix4();
const putar = new Quaternion();

let masa = -1;
let kunci: string | null = null;
let membidikDahulu = false;

/** Potong 4:3 dari tengah kanvas. Dipanggil sebaik bingkai dilukis, sementara penimbalnya masih ada. */
function rakam(kanvas: HTMLCanvasElement) {
  const buang = addAfterEffect(() => {
    buang();
    if (!useFoto.getState().membidik) return;
    const salinan = document.createElement("canvas");
    salinan.width = 960;
    salinan.height = 720;
    const h = Math.min(kanvas.height, kanvas.width * 0.75);
    const w = h / 0.75;
    salinan
      .getContext("2d")
      ?.drawImage(kanvas, (kanvas.width - w) / 2, (kanvas.height - h) / 2, w, h, 0, 0, salinan.width, salinan.height);
    const gambar = salinan.toDataURL("image/jpeg", 0.82);
    useFoto.setState({ membidik: false, gambar, terakhir: gambar });
    const bunyi = worldAudio();
    bunyi?.rustle(3200, 0.12, 0.05);
    bunyi?.rustle(1900, 0.14, 0.09);
  });
}

/** Selepas kamera serah terima diletakkan. `penerima` ialah tapak penerima di dunia. */
export function kameraFoto(kamera: PerspectiveCamera, kanvas: HTMLCanvasElement, penerima: Vector3, dt: number) {
  const foto = useFoto.getState();
  // Serahan yang dibatalkan lalu dibuka semula memakai kunci parsel yang sama.
  if (foto.membidik && (foto.kunci !== kunci || !membidikDahulu)) {
    kunci = foto.kunci;
    masa = 0;
  }
  membidikDahulu = foto.membidik;
  if (foto.kunci === null) kunci = null;
  if (masa < 0) return;
  const sebelum = masa;
  masa += dt;
  const tegun = useGameStateStore.getState().settings.reducedMotion;
  const t = tegun ? Number(masa < MASUK + TAHAN) : Math.min(1, masa / MASUK, (MASUK + TAHAN + KELUAR - masa) / KELUAR);
  if (t <= 0 && masa > MASUK) {
    masa = -1;
    return;
  }
  const k = MathUtils.smootherstep(t, 0, 1);
  hala.set(penerima.x - s.pos.x, 0, penerima.z - s.pos.z).normalize();
  mata.set(s.pos.x + hala.x * 0.04, s.pos.y + ARAS_MATA, s.pos.z + hala.z * 0.04);
  hala.set(penerima.x, penerima.y + 1.36, penerima.z);
  putar.setFromRotationMatrix(matriks.lookAt(mata, hala, ATAS));
  // Melepasi sisi kurier, bukan menembusi badannya.
  hala.sub(mata).cross(ATAS).normalize();
  const sisi = Math.sign(kamera.position.clone().sub(mata).dot(hala)) || 1;
  kamera.position.lerp(mata, k).addScaledVector(hala, sisi * 0.6 * Math.sin(Math.PI * k));
  kamera.quaternion.slerp(putar, k);
  kamera.fov = MathUtils.lerp(kamera.fov, FOV, k);
  kamera.updateProjectionMatrix();
  const rakaman = MASUK + TAHAN * 0.6;
  if (sebelum < rakaman && masa >= rakaman) rakam(kanvas);
}

/** Serahan selesai atau dibatalkan. */
export const hentiFoto = () => {
  masa = -1;
  membidikDahulu = false;
  lupakanFoto();
};
