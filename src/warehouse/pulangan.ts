/** Di mana parsel pulangan sekarang: dalam kenderaan, di tangan kurier, atau sudah dipunggah pekerja. */
import { getWorldState } from "@/components/3d/player/world-state";
import { isBulk } from "@/delivery/bulk";
import { TAKE_RADIUS, inHand } from "@/delivery/carry";
import { MEJA_ISIHAN, terlaluBerat, untukPulang, wajibPulang } from "@/delivery/pemulangan";
import { useOnlineWorld } from "@/lib/online-world";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { Packet } from "@/types/game";
import { modelOf } from "@/vehicles/catalog";

export const pulangan = {
  /** `auto`: ditawarkan apabila ada alamat yang sudah tutup. Kurier boleh memintanya di meja, atau membatalkannya. */
  tawar: "auto" as "auto" | "ya" | "tidak",
  /** Id parsel yang sudah diambil oleh pekerja gudang. */
  dipunggah: new Set<string>(),
};

export interface PulanganKini {
  perlu: readonly Packet[];
  /** Masih dalam kenderaan, termasuk kotak pukal. */
  dalam: readonly Packet[];
  /** Mesti dibawa ke meja dahulu sebelum meja menerima pulangan. */
  baki: readonly Packet[];
  /** Boleh diangkat sekarang oleh kurier yang berdiri di sebelah kenderaannya. */
  ambil: readonly Packet[];
  tawar: boolean;
  /** Semuanya sudah keluar dari kenderaan di halaman gudang: tinggal disahkan di meja. */
  sedia: boolean;
}
const TIADA: PulanganKini = { perlu: [], dalam: [], baki: [], ambil: [], tawar: false, sedia: false };

export function pulanganKini(): PulanganKini {
  const { motor, onFoot } = getWorldState();
  // Naik semula ke kenderaan bermaksud perjalanan baharu, jadi pilihan di meja tadi tidak lagi berkuat kuasa.
  if (!onFoot) pulangan.tawar = "auto";
  const { session } = useDeliveryStore.getState();
  const { worldMinutes, activeVehicleId } = useGameStateStore.getState();
  const perlu = untukPulang(session, worldMinutes, modelOf(activeVehicleId)?.kind, useOnlineWorld.getState().active);
  if (perlu.length === 0) {
    // Parsel yang disimpan untuk esok membawa id yang sama, jadi catatan semalam dibuang sebaik diterima di meja.
    pulangan.dipunggah.clear();
    return TIADA;
  }
  const tangan = inHand(session);
  const diHalaman = Math.hypot(motor.x - MEJA_ISIHAN.x, motor.z - MEJA_ISIHAN.z) <= TAKE_RADIUS;
  const dalam = perlu.filter((p) => !tangan.includes(p.id) && !pulangan.dipunggah.has(p.id));
  const baki = dalam.filter((p) => !(diHalaman && terlaluBerat(p)));
  const tawar = pulangan.tawar === "auto" ? wajibPulang(session, perlu, worldMinutes) : pulangan.tawar === "ya";
  const pukalDiTangan = session.cargo.some((p) => tangan.includes(p.id) && isBulk(p));
  const ambil = diHalaman && tawar && !pukalDiTangan ? baki.filter((p) => !terlaluBerat(p)) : [];
  return { perlu, dalam, baki, ambil, tawar, sedia: tawar && diHalaman && baki.length === 0 };
}
