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
import { RUPA_BAHARU } from "../rupa";
import { jenisDiTangan, laluanMuatan, muatan, parselDiTangan } from "./muatan";
import { playerMutable } from "./state";
import { kemajuanAngkat } from "./transition";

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
  const angkat = kemajuanAngkat();
  if (set === "realistik" && !RUPA_BAHARU && angkat > 0 && angkat < 1) return { clip: "pickup" as const, timeScale: 1 };
  if (set === "mini" && carrying && miniPickupPhase() < 1) return { clip: "pickup" as const, timeScale: 0.7 };
  // Klip serahan rupa ringan menghulur dua tangan; beg makanan dihulur dengan satu tangan sahaja.
  const satuTangan = !RUPA_BAHARU && jenisDiTangan() === "beg";
  if (set === "realistik" && carrying && !satuTangan && useDeliveryStore.getState().session.handover)
    return { clip: "take" as const, timeScale: 1 };
  return courierClip(
    {
      riding: false,
      speed: playerMutable.footSpeed,
      // Beg makanan tergantung pada satu tangan: badan berjalan seperti biasa kecuali semasa memuatkannya.
      carrying: carrying && (!!muatan.aktif || jenisDiTangan() !== "beg"),
    },
    set,
  );
}
