import { keSen } from "@/lib/utils";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { create } from "zustand";
import type { ChargeStation } from "./charge-stations";
import { CHARGE_RATE } from "./charging";
import { activeVehicleOf } from "./garage";
import { useIsian } from "./isian";

export const useCharging = create<{
  station: ChargeStation | null;
  charging: boolean;
  spent: boolean;
  /** Stesen yang panelnya baru ditutup; pemain boleh naik kenderaannya walaupun bateri belum penuh. */
  ditolak: ChargeStation | null;
}>(() => ({ station: null, charging: false, spent: false, ditolak: null }));

export function stopCharging(close = false) {
  const { spent, station } = useCharging.getState();
  useCharging.setState({ charging: false, spent: false, ...(close && { station: null, ditolak: station }) });
  // Satu titik simpan selepas sesi, bukan satu tulisan IndexedDB setiap bingkai.
  // Cas menolak pecahan sen setiap bingkai; baki dibundarkan sebaik sesi tamat.
  if (spent)
    useGameStateStore.setState((s) => ({
      vehicleSaveRevision: s.vehicleSaveRevision + 1,
      player: s.player && { ...s.player, money: keSen(s.player.money) },
    }));
}

export function advanceCharging(delta: number) {
  const { station, charging, spent } = useCharging.getState();
  if (!charging || !(delta > 0)) return;
  if (station ? station.kind !== "cas" : !useDeliveryStore.getState().session.panelOpen) {
    stopCharging();
    return;
  }
  if (station && useIsian.getState().menyambung) return;
  const rate = station ? CHARGE_RATE.stesen : CHARGE_RATE.gudang;
  const cost = useGameStateStore.getState().chargeActive(rate, Math.min(delta, 0.25));
  if (cost > 0 && !spent) useCharging.setState({ spent: true });
  const { vehicles, activeVehicleId, player } = useGameStateStore.getState();
  const vehicle = activeVehicleOf(vehicles, activeVehicleId);
  if (cost === 0 || !player?.money || (vehicle && vehicle.fuel >= vehicle.specs.fuelCapacity)) stopCharging();
}
