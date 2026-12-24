/**
 * Kamera menu (Pakej UI). Semasa pentas aktif, kamera berdiri di hadapan kurier. Apabila permainan bermula ia
 * mengayun ke belakang kurier; jika kurier berada di tempat lain, ia turun dari atas bandar.
 */
import { useGameStateStore } from "@/store/gamestate";
import { type Sudut, TEMPAT_PENTAS, ambilPembukaan, usePentas } from "@/store/pentas";
import { MathUtils, type PerspectiveCamera, Vector3 } from "three";
import { cameraObstacles, containing, occluders } from "./camera-collision";
import { RUPA_BAHARU } from "./rupa";

interface Bingkai {
  /** Sudut mengelilingi kurier (rad): 0 = di belakangnya, π = di hadapannya. */
  sudut: number;
  jejari: number;
  tinggi: number;
  /** Titik pandang: anjakan ke kanan skrin (bahagian lebar) dan aras. */
  geser: number;
  aras: number;
  fov: number;
}

/** `geser` positif meletakkan kurier di sebelah kanan skrin, supaya menu di kiri tidak menutupnya. */
const LEBAR: Record<Sudut, Bingkai> = {
  menu: { sudut: Math.PI + 0.42, jejari: 5.7, tinggi: 1.5, geser: 0.05, aras: 1.1, fov: 42 },
  watak: { sudut: Math.PI + 0.12, jejari: 4.1, tinggi: 1.35, geser: 0.2, aras: 0.98, fov: 32 },
  sisi: { sudut: Math.PI + 0.42, jejari: 5.7, tinggi: 1.5, geser: 0.1, aras: 1.1, fov: 42 },
};
/** Potret: kurier di separuh atas, kandungan di bawah. */
const TEGAK: Record<Sudut, Bingkai> = {
  menu: { sudut: Math.PI - 1, jejari: 4.9, tinggi: 1.6, geser: -0.12, aras: 0.25, fov: 55 },
  watak: { sudut: Math.PI + 0.12, jejari: 5.2, tinggi: 1.5, geser: 0, aras: -0.35, fov: 46 },
  sisi: { sudut: Math.PI - 1, jejari: 4.9, tinggi: 1.6, geser: -0.12, aras: 0.25, fov: 55 },
};

const AYUN = 1.9;
const TURUN = 2.4;
/** Permainan baharu: kamera melayang turun dari atas bandar. Mana-mana kekunci atau ketikan melangkaunya. */
const SINEMATIK = 4;
const DEKAT = 6;

const kini: Bingkai = { ...LEBAR.menu };
const pandang = new Vector3();
const dari = new Vector3();
const arah = new Vector3();
let hidup = false;
let campur = 1;
let tempoh = AYUN;
let jangan: (() => void) | null = null;
let mula: { sudut: number; jejari: number; tinggi: number; pandang: Vector3; fov: number } | null = null;

/** HUD memudar semasa pembukaan (`hud.css`); ia kekal dalam DOM. */
function mulaSinematik() {
  const { dataset } = document.documentElement;
  dataset.sinematik = "";
  const langkau = () => tamatCampur();
  window.addEventListener("keydown", langkau);
  window.addEventListener("pointerdown", langkau);
  jangan = () => {
    document.documentElement.removeAttribute("data-sinematik");
    window.removeEventListener("keydown", langkau);
    window.removeEventListener("pointerdown", langkau);
    jangan = null;
  };
}

/** Kamera terus berada di tempat permainannya. */
export function tamatCampur(): void {
  campur = 1;
  jangan?.();
}

const senyap = () =>
  useGameStateStore.getState().settings.reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function tetapFov(camera: PerspectiveCamera, fov: number) {
  if (Math.abs(camera.fov - fov) < 0.01) return;
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

/** Benar apabila menu memegang kamera; `CameraFollow` melangkau susulannya. */
export function kameraPentas(camera: PerspectiveCamera, masa: number, dt: number): boolean {
  const { aktif, sudut } = usePentas.getState();
  if (aktif) jangan?.();
  if (!aktif) {
    if (hidup) {
      hidup = false;
      // Rupa ringan: gambar menu pudar terus ke permainan, jadi kamera sudah berada di tempatnya.
      campur = senyap() || !RUPA_BAHARU ? 1 : 0;
      mula = null;
    }
    return false;
  }
  const sasar = (camera.aspect < 0.9 ? TEGAK : LEBAR)[sudut];
  const k = hidup && !senyap() ? 1 - Math.exp(-3.2 * dt) : 1;
  for (const n of Object.keys(kini) as (keyof Bingkai)[]) kini[n] += (sasar[n] - kini[n]) * k;
  hidup = true;
  // Hanyut perlahan supaya gambar tidak kelihatan beku; dimatikan oleh "Kurangkan pergerakan".
  const hanyut = senyap() ? 0 : 0.035 * Math.sin(masa * 0.22);
  const { x, z } = TEMPAT_PENTAS.pos;
  const a = kini.sudut + hanyut;
  camera.position.set(x - Math.sin(a) * kini.jejari, kini.tinggi, z - Math.cos(a) * kini.jejari);
  pandang.set(x, kini.aras, z);
  // Geser pandangan ke kiri skrin sebanyak bahagian lebar bingkai pada jarak kurier.
  arah.subVectors(pandang, camera.position).setY(0).normalize();
  const lebar = 2 * kini.jejari * Math.tan(MathUtils.degToRad(kini.fov) / 2) * camera.aspect;
  pandang.x += arah.z * kini.geser * lebar;
  pandang.z -= arah.x * kini.geser * lebar;
  camera.lookAt(pandang);
  tetapFov(camera, kini.fov);
  return true;
}

interface Silinder {
  sudut: number;
  jejari: number;
  tinggi: number;
}
const ATAS_BANDAR = { jejari: 95, tinggi: 62 };

/** Pusingan mula (rad) yang membawa kamera turun tanpa menembusi bangunan, dan paling jarang terlindung olehnya. */
export function arahTerbang(kurier: { x: number; y: number; z: number }, akhir: Silinder, kotak = cameraObstacles()) {
  let baik = { pusing: 1.2, kos: Number.POSITIVE_INFINITY };
  for (let i = 0; i < 26; i++) {
    const pusing = (i % 2 ? -1 : 1) * (0.5 + 0.1 * (i >> 1));
    let kos = 0;
    for (let j = 0; j <= 40; j++) {
      const t = j / 40;
      const a = akhir.sudut + pusing * (1 - t);
      const jejari = MathUtils.lerp(ATAS_BANDAR.jejari, akhir.jejari, t);
      const p = {
        x: kurier.x + Math.sin(a) * jejari,
        y: MathUtils.lerp(ATAS_BANDAR.tinggi, akhir.tinggi, t),
        z: kurier.z + Math.cos(a) * jejari,
      };
      kos += containing(p, kotak).length * 50 + occluders(kurier, p, kotak).length;
    }
    if (kos < baik.kos) baik = { pusing, kos };
  }
  return baik.pusing;
}

/** Selepas `CameraFollow` meletakkan kamera: campurkan dari bingkai menu dalam koordinat silinder kurier. */
export function campurPentas(
  camera: PerspectiveCamera,
  kurier: { x: number; y: number; z: number },
  lihat: Vector3,
  dt: number,
): void {
  if (campur >= 1) return;
  const keliling = (p: Vector3) => ({
    sudut: Math.atan2(p.x - kurier.x, p.z - kurier.z),
    jejari: Math.hypot(p.x - kurier.x, p.z - kurier.z),
    tinggi: p.y,
  });
  const akhir = keliling(camera.position);
  if (!mula) {
    const { x, z } = TEMPAT_PENTAS.pos;
    const jauh = Math.hypot(kurier.x - x, kurier.z - z) > DEKAT;
    const baharu = ambilPembukaan();
    tempoh = baharu ? SINEMATIK : jauh ? TURUN : AYUN;
    if (baharu) {
      const sudut = akhir.sudut + arahTerbang(kurier, akhir);
      mula = { sudut, ...ATAS_BANDAR, pandang: lihat.clone(), fov: 40 };
      mulaSinematik();
    } else if (jauh) mula = { sudut: akhir.sudut - 0.5, jejari: 24, tinggi: 34, pandang: lihat.clone(), fov: 46 };
    else {
      dari.set(x - Math.sin(kini.sudut) * kini.jejari, kini.tinggi, z - Math.cos(kini.sudut) * kini.jejari);
      mula = { ...keliling(dari), pandang: pandang.clone(), fov: kini.fov };
    }
  }
  // Bingkai pertama selepas skrin muat boleh tertangguh; langkah kecil mengekalkan ayunan penuh.
  campur = Math.min(1, campur + Math.min(dt, 0.05) / tempoh);
  const t = campur * campur * campur * (campur * (campur * 6 - 15) + 10);
  const beza = Math.atan2(Math.sin(akhir.sudut - mula.sudut), Math.cos(akhir.sudut - mula.sudut));
  const a = mula.sudut + beza * t;
  const r = MathUtils.lerp(mula.jejari, akhir.jejari, t);
  camera.position.set(
    kurier.x + Math.sin(a) * r,
    MathUtils.lerp(mula.tinggi, akhir.tinggi, t),
    kurier.z + Math.cos(a) * r,
  );
  arah.lerpVectors(mula.pandang, lihat, t);
  camera.lookAt(arah);
  tetapFov(camera, MathUtils.lerp(mula.fov, camera.fov, t));
  if (campur >= 1) jangan?.();
}
