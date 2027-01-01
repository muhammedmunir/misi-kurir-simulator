/** Hadiah sekali bagi pemain yang menyimpan permainannya dalam akaun Google: satu corak topi, hiasan sahaja. */
import { KOD_ASAL } from "@/online/gaya-topi";
import { useGameStateStore } from "@/store/gamestate";
import { idKlienGoogle } from "./akaun-google";
import { terpautGoogle } from "./online-identity";

export const CORAK_AKAUN = "corak:cop";

/** Benar apabila corak baru sahaja diberi. Ia masuk ke dalam simpanan, jadi ia kekal walaupun pemain log keluar. */
export function beriCorakAkaun(): boolean {
  const { player } = useGameStateStore.getState();
  if (!player || !idKlienGoogle() || !terpautGoogle() || player.topi?.milik.includes(CORAK_AKAUN)) return false;
  useGameStateStore.setState(({ vehicleSaveRevision }) => ({
    player: {
      ...player,
      topi: { gaya: player.topi?.gaya ?? KOD_ASAL, milik: [...(player.topi?.milik ?? []), CORAK_AKAUN] },
    },
    vehicleSaveRevision: vehicleSaveRevision + 1,
  }));
  return true;
}
