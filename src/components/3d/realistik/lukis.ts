/** Badan kenderaan dua roda yang dilukis dengan kod, untuk pemain, pemain lain dan bilik pameran. */
import type * as THREE from "three";
import { buatBasikal } from "./basikal-moden";
import type { BadanDua } from "./bentuk";
import { buatESkuter } from "./e-skuter";
import { buatKapcai } from "./kapcai";
import { buatKapcai150 } from "./kapcai-150";
import { buatMotoElektrik } from "./moto-elektrik";
import { satukanBahan } from "./satu-bahan";
import { buatSport250 } from "./sport-250";

export const LUKIS: Record<string, () => BadanDua> = {
  basikal: () => buatBasikal(),
  "e-skuter": () => buatESkuter(),
  "kapcai-110": () => buatKapcai(),
  "kapcai-150": () => buatKapcai150(),
  "sport-250": () => buatSport250(),
  "e-moto-prestasi": () => buatMotoElektrik(),
};

/** `bahan`: bahan sendiri untuk bahagian yang disatukan, apabila badan ini boleh memudar. */
export function lukisBadan(nama: string, bahan?: THREE.Material, asingPelana = false): BadanDua | null {
  const kod = LUKIS[nama]?.();
  if (!kod) return null;
  const pelana = asingPelana ? kod.tetap.getObjectByName("pelana") : undefined;
  if (pelana) {
    kod.tetap.remove(pelana);
    kod.pelana = pelana as BadanDua["pelana"];
  }
  for (const g of [kod.tetap, kod.hendal]) satukanBahan(g, bahan);
  if (bahan) kod.bahan.push(bahan);
  return kod;
}
