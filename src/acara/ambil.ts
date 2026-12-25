/** Barang acara memakai aliran pesanan makanan: penerima menunggu di pintu, dan manifest ditutup di alamat terakhir. */
import type { CargoLimits } from "@/delivery/manifest";
import { advance, createPacket } from "@/delivery/packet";
import type { DeliverySession, DeliveryZone } from "@/types/delivery";
import { dispatch, loadOntoVehicle } from "@/warehouse/warehouse-logic";
import { namaPenerima } from "@/world/premises";
import type { Acara } from "./acara";

export function ambilBarang(
  s: DeliverySession,
  acara: Acara,
  alamat: readonly DeliveryZone[],
  had: CargoLimits,
  createId: () => string,
  now: number,
): { ok: true; session: DeliverySession } | { ok: false; error: string } {
  if (s.phase !== "idle" || s.cargo.some((p) => p.status === "out_for_delivery"))
    return { ok: false, error: "Selesaikan parsel gudang dahulu" };
  let muatan = s;
  for (const zon of alamat) {
    const id = createId();
    const parsel = {
      ...createPacket({
        id,
        trackingNumber: `ACR${id.slice(-6).toUpperCase()}`,
        senderAddress: acara.tempat,
        receiverName: namaPenerima(zon.id),
        receiverAddress: zon.name,
        areaCode: zon.areaCode,
        weight: 1.5,
        volume: 4,
        now,
      }),
      makanan: acara.upah,
      acara: acara.musim,
    };
    const siap = advance(parsel, ["sorting", "ready_to_dispatch"], `Diambil di ${acara.tempat}`, now);
    const muat = loadOntoVehicle(
      { ...muatan, inbound: [siap, ...muatan.inbound], targets: { ...muatan.targets, [id]: zon.id } },
      id,
      had,
      createId,
      now,
    );
    if (!muat.ok) {
      if (muatan === s) return muat;
      break;
    }
    muatan = muat.session;
  }
  return dispatch(muatan, now);
}
