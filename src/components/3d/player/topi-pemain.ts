/** Topi kurier sendiri: gaya yang dibeli, dan topi yang sedang dicuba di kedai semasa berjalan kaki. */
import { cubaTopi } from "@/bengkel/cuba-topi";
import { KOD_ASAL } from "@/online/gaya-topi";
import { useGameStateStore } from "@/store/gamestate";
import { type Object3D, Vector3 } from "three";
import { type JenisTopi, jenisTopi } from "../jenis-topi";
import { pakaiTopiRingan } from "../topi-ringan";
import { playerMutable } from "./state";

export const gayaTopiPemain = (): string => useGameStateStore.getState().player?.topi?.gaya ?? KOD_ASAL;

const titik = new Vector3();
/** Selepas pose kurier yang berjalan kaki. Topi keledar kekal di kepala dari jatuh hingga kembali ke kenderaan. */
export function poseCubaTopi(akar: Object3D): void {
  const { transition } = playerMutable;
  const mengangkat = transition?.kind === "mounting" && !!transition.angkat;
  const terjatuh = !!playerMutable.jatuh || playerMutable.rebah !== 0 || mengangkat;
  const pakai = terjatuh ? jenisTopi(useGameStateStore.getState().activeVehicleId) : undefined;
  const { gaya, jenis } = pakai ? { gaya: gayaTopiPemain(), jenis: pakai } : cubaTopi;
  const orang = akar.userData.watak as { topi: false | JenisTopi; gayaTopi: string } | undefined;
  if (orang) {
    orang.topi = gaya !== null && jenis;
    if (gaya !== null) orang.gayaTopi = gaya;
  } else pakaiTopiRingan(akar, gaya === null ? undefined : jenis, gaya ?? undefined);
  if (gaya === null) return;
  const topi = akar.getObjectByName("topi");
  if (topi) cubaTopi.aras = topi.getWorldPosition(titik).y;
}
