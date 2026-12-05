import { inHand } from "@/delivery/carry";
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
import { playerMutable } from "./state";

/** Klip animasi kurier berjalan kaki setiap frame. */
export function pickCourierClip() {
  return courierClip(
    {
      riding: false,
      speed: playerMutable.footSpeed,
      carrying: inHand(useDeliveryStore.getState().session).length > 0,
    },
    useCharacterSet.getState().id,
  );
}
