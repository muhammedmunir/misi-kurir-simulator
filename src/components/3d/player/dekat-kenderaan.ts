import { useGameStateStore } from "@/store/gamestate";
import { carBody } from "@/vehicles/car";
import { modelOf } from "@/vehicles/catalog";
import { canMount } from "@/vehicles/motor-state";
import { playerMutable } from "./state";

/** Pejalan kaki cukup dekat dengan badan kenderaan aktifnya untuk naik, memuat atau mengambil barang. */
export function dekatKenderaan(): boolean {
  const kind = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
  const body = kind === "kereta" || kind === "van" || kind === "lori" ? carBody(kind) : undefined;
  return canMount(playerMutable.pos, playerMutable.motor, body);
}
