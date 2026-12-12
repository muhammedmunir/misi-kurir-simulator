import { formatRinggit } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import { useEffect, useRef } from "react";
import { stopCharging, useCharging } from "./charge-session";
import { CHARGE_RATE, chargeSeconds, swapCost } from "./charging";
import { activeVehicleOf } from "./garage";

export function ChargePanel() {
  const station = useCharging((s) => s.station);
  const charging = useCharging((s) => s.charging);
  const vehicle = useGameStateStore((s) => activeVehicleOf(s.vehicles, s.activeVehicleId));
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!station) return;
    const previous = document.activeElement;
    close.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [station]);
  if (!station || !vehicle) return null;
  const capacity = vehicle.specs.fuelCapacity;
  const full = vehicle.fuel >= capacity;
  const swap = station.kind === "tukar";
  const title = swap ? "Stesen tukar bateri" : "Stesen cas";
  const cost = swapCost(vehicle.fuel, capacity);
  return (
    <section className="wh-panel" aria-label={title}>
      <header className="wh-panel__head">
        <div>
          <h2 className="wh-panel__title">{title}</h2>
          <p className="wh-panel__usage">
            {station.name} · Baki {formatRinggit(money)}
          </p>
        </div>
        <button ref={close} type="button" className="wh-btn wh-btn--ghost" onClick={() => stopCharging(true)}>
          Tutup
        </button>
      </header>
      <p>
        Bateri {Math.floor((100 * vehicle.fuel) / capacity)}%
        {full
          ? " · Penuh"
          : !swap && ` · ${Math.ceil(chargeSeconds(vehicle.fuel, capacity, CHARGE_RATE.stesen))} s hingga penuh`}
      </p>
      {!full && (swap ? money < cost : money <= 0) && <p className="wh-panel__msg">Baki tidak mencukupi.</p>}
      <button
        type="button"
        className="wh-btn wh-btn--primary wh-btn--wide"
        disabled={full || (swap ? money < cost : !charging && money <= 0)}
        onClick={() => {
          if (swap) useGameStateStore.getState().swapBattery();
          else if (charging) stopCharging();
          else useCharging.setState({ charging: true });
        }}
      >
        {swap ? `Tukar bateri · ${formatRinggit(cost)}` : charging ? "Berhenti" : "Mula cas"}
      </button>
    </section>
  );
}
