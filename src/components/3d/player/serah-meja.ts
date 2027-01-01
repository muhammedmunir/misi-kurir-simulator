/** Meletak parsel pulangan di atas meja isihan. Meja sudah menerimanya; di sini hanya badan dan slip bergerak. */
import { bipPengimbas } from "@/audio/sound";
import { kiraSlip, terlaluBerat } from "@/delivery/pemulangan";
import { copSlip, mulaSlip } from "@/delivery/slip-pulangan";
import { useOnlineWorld } from "@/lib/online-world";
import type { Packet } from "@/types/game";
import { Object3D } from "three";
import { RUPA_BAHARU } from "../rupa";
import { mulaMuatan } from "./muatan";
import { MEJA } from "./petak-gudang";

const titikMeja = new Object3D();
titikMeja.position.set(MEJA.kosong[0], MEJA.atas, MEJA.letakZ);

export function serahDiMeja(perlu: readonly Packet[], tangan: readonly string[]): void {
  const diMeja = perlu.filter((p) => tangan.includes(p.id) && !terlaluBerat(p)).length;
  const bergerak = RUPA_BAHARU && mulaMuatan("masuk", diMeja, titikMeja, copSlip);
  mulaSlip({ ...kiraSlip(perlu, useOnlineWorld.getState().active), diMeja }, bergerak, bipPengimbas);
}
