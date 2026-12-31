/** Sekali tekan: kurier berjalan sendiri ke kenderaannya, kemudian naik. Sebarang tolakan kayu kawalan membatalkannya. */
import { inHand } from "@/delivery/carry";
import { labelNaik } from "@/lib/interact-button";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { namaKenderaan } from "@/vehicles/catalog";
import { PLAYER_RADIUS } from "../world-collision";
import { COLLIDERS } from "./colliders";
import { dekatKenderaan, naikDari } from "./dekat-kenderaan";
import type { PlayerInput } from "./input";
import { interactPaused, performInteract, readActionButton } from "./interact";
import { cariJalanKaki } from "./jalan-kaki";
import { playerMutable as s } from "./state";

/** Lebih jauh daripada ini, papan arah dan peta lebih berguna daripada berjalan sendiri. */
export const JARAK_PANGGIL = 40;
/** Berlari apabila masih jauh, kemudian berjalan ke sisi kenderaan. */
const LARI_DARI = 7;
const TERSEKAT_S = 1.2;

let laluan: { x: number; z: number }[] | null = null;
let kemajuan = { baki: 0, t: 0 };

const jauhnya = () => Math.hypot(s.motor.x - s.pos.x, s.motor.z - s.pos.z);

export const sedangKeKenderaan = () => laluan !== null;
export const batalKeKenderaan = () => {
  laluan = null;
};

/** Jarak (m) ke kenderaan jika butang itu patut ditawarkan sekarang; `null` jika tidak. */
export function jarakKenderaan(): number | null {
  if (!s.onFoot || interactPaused() || dekatKenderaan()) return null;
  const d = jauhnya();
  return d <= JARAK_PANGGIL ? d : null;
}

/** Mula berjalan. `false` jika tiada laluan kaki ke sana. */
export function keKenderaan(): boolean {
  if (laluan) {
    laluan = null;
    return true;
  }
  if (jarakKenderaan() === null) return false;
  laluan = cariJalanKaki(s.pos, s.motor, PLAYER_RADIUS + 0.05, COLLIDERS, naikDari);
  kemajuan = { baki: Number.POSITIVE_INFINITY, t: 0 };
  if (!laluan)
    useDeliveryStore.setState(({ session }) => ({
      session: { ...session, interactionMessage: "Laluan ke motor terhalang. Cuba dari sisi lain." },
    }));
  return laluan !== null;
}

/** Input bingkai ini, atau langkah ke kenderaan jika pemain sudah memintanya. */
export function inputKeKenderaan(input: PlayerInput, dt: number): PlayerInput {
  if (!laluan) return input;
  if (!s.onFoot || interactPaused() || Math.hypot(input.forward, input.right) > 0.15) {
    laluan = null;
    return input;
  }
  if (dekatKenderaan()) {
    laluan = null;
    const b = readActionButton();
    // Memegang barang atau di stesen: butang yang betul sudah terpapar, dan pemain memilihnya sendiri.
    if (b.enabled && b.label === labelNaik(namaKenderaan(useGameStateStore.getState().activeVehicleId)))
      performInteract();
    return input;
  }
  while (laluan.length > 1 && Math.hypot(laluan[0].x - s.pos.x, laluan[0].z - s.pos.z) < 0.5) laluan.shift();
  const baki = laluan.reduce(({ d, p }, q) => ({ d: d + Math.hypot(q.x - p.x, q.z - p.z), p: q }), {
    d: 0,
    p: { x: s.pos.x, z: s.pos.z },
  }).d;
  kemajuan = baki < kemajuan.baki - 0.3 ? { baki, t: 0 } : { baki: kemajuan.baki, t: kemajuan.t + dt };
  if (kemajuan.t > TERSEKAT_S) {
    laluan = null;
    return input;
  }
  const beza = s.viewYaw - Math.atan2(laluan[0].x - s.pos.x, laluan[0].z - s.pos.z);
  const pegang = inHand(useDeliveryStore.getState().session).length > 0;
  return { forward: Math.cos(beza), right: Math.sin(beza), sprint: !pegang && baki > LARI_DARI, brake: false };
}
