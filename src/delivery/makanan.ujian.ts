/** Pembantu ujian: satu pesanan makanan dari gerai hingga diserahkan. */
import { zoneById } from "@/lib/delivery-system";
import { GERAI } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { pesananDi } from "./makanan";

export function ambilPesananUjian(kini = 1_000) {
  const stor = useDeliveryStore.getState;
  const pesanan = pesananDi(GERAI[0].position, 3);
  useGameStateStore.setState({ worldMinutes: 22 * 60 });
  stor().ambilMakanan(pesanan, GERAI[0].nama, kini);
  stor().setNearbyZone(zoneById(pesanan.zon.id) ?? null);
  stor().interact(kini + 1_000, { onFoot: true, vehicle: "basikal" });
  stor().takeProof();
  stor().confirmHandover(kini + 2_000);
}
