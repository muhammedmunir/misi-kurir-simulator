/** Semasa Raju menunda, kamera di tengah jalan mengikut lori perlahan-lahan sehingga lori itu mendahuluinya. */
import { diatasKatil, tempatLori, tunda, useTunda } from "@/bengkel/tunda";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import type { PerspectiveCamera } from "three";

/** Dari pusat lori ketika mula: kanan, tinggi dan belakang (m), dan titik yang dipandang. Kanan 3.9 m ialah tengah
 * jalan, di luar badan kereta yang datang dari hadapan. */
const KATIL = { kanan: 3.9, tinggi: 2.9, belakang: 6, pandang: 0.5, aras: 1.15 };
const PALANG = { kanan: 3.9, tinggi: 2.3, belakang: 12, pandang: 3.6, aras: 0.75 };
const IKUT = 0.62;

export function kameraTunda(kamera: PerspectiveCamera): boolean {
  const { jalur } = useTunda.getState();
  if (!jalur || !tunda.sedia) return false;
  const c = diatasKatil(modelOf(useGameStateStore.getState().activeVehicleId)?.kind) ? KATIL : PALANG;
  const lori = tempatLori(jalur);
  const [sin, cos] = [Math.sin(jalur.heading), Math.cos(jalur.heading)];
  const x = jalur.x + (lori.x - jalur.x) * IKUT;
  const z = jalur.z + (lori.z - jalur.z) * IKUT;
  kamera.position.set(x - sin * c.belakang - cos * c.kanan, c.tinggi, z - cos * c.belakang + sin * c.kanan);
  kamera.fov = 46;
  kamera.updateProjectionMatrix();
  kamera.lookAt(lori.x - sin * c.pandang, c.aras, lori.z - cos * c.pandang);
  return true;
}
