import { useGameStateStore } from "@/store/gamestate";
import { carBody } from "@/vehicles/car";
import { modelOf } from "@/vehicles/catalog";
import { canMount } from "@/vehicles/motor-state";
import { playerMutable } from "./state";

/** Benar jika seseorang di `p` boleh naik ke kenderaan aktif. */
export function naikDari(p: { x: number; z: number }): boolean {
  const kind = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
  const body = kind === "kereta" || kind === "van" || kind === "lori" ? carBody(kind) : undefined;
  return canMount(p, playerMutable.motor, body);
}

/** Pejalan kaki cukup dekat dengan badan kenderaan aktifnya untuk naik, memuat atau mengambil barang. */
export const dekatKenderaan = (): boolean => naikDari(playerMutable.pos);
