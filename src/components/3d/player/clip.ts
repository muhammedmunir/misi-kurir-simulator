import { useDeliveryStore } from "@/store/delivery";
import { useCharacterSet } from "../character-style";
/**
 * Klip animasi kurier berjalan kaki (Pelan 039).
 *
 * Klip dipilih setiap frame daripada laju kaki, sama ada barang dipegang, dan
 * set watak semasa. Fail ini membaca stor, jadi ia bukan daun — tetapi ia
 * hanya membaca, tidak menulis keadaan pemain.
 */
import { courierClip } from "../courier-anim";
import { laluanMuatan, muatan, parselDiTangan } from "./muatan";
import { playerMutable } from "./state";

const MINI_PICKUP_MS = 480;

export function miniPickupPhase(): number {
  return Math.min(1, (performance.now() - playerMutable.miniPickupStarted) / MINI_PICKUP_MS);
}

/** Klip animasi kurier berjalan kaki setiap frame. */
export function pickCourierClip() {
  const set = useCharacterSet.getState().id;
  const carrying = parselDiTangan() > 0 && (!muatan.aktif || laluanMuatan().pegang);
  if (set === "realistik" && carrying && miniPickupPhase() < 1)
    return { clip: "pickup" as const, timeScale: 850 / MINI_PICKUP_MS };
  if (set === "mini" && carrying && miniPickupPhase() < 1) return { clip: "pickup" as const, timeScale: 0.7 };
  if (set === "realistik" && carrying && useDeliveryStore.getState().session.handover)
    return { clip: "take" as const, timeScale: 1 };
  return courierClip(
    {
      riding: false,
      speed: playerMutable.footSpeed,
      carrying,
    },
    set,
  );
}
