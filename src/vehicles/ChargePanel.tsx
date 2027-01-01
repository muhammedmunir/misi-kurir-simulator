import { formatRinggit } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import { useEffect, useRef } from "react";
import { stopCharging, useCharging } from "./charge-session";
import { CHARGE_RATE, chargeSeconds, swapCost } from "./charging";
import { activeVehicleOf } from "./garage";
import { useIsian } from "./isian";
import { chargeCost } from "./scooter-economy";

export function ChargePanel() {
  const station = useCharging((s) => s.station);
  const charging = useCharging((s) => s.charging);
  const vehicle = useGameStateStore((s) => activeVehicleOf(s.vehicles, s.activeVehicleId));
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  const belum = useIsian((s) => s.belum);
  const menyambung = useIsian((s) => s.menyambung);
  const beraksi = useIsian((s) => s.beraksi);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!station) return;
    const previous = document.activeElement;
    close.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [station]);
  const sibuk = belum > 0 || charging || beraksi;
  // Selepas bayar, panel menjadi jalur nipis; butang yang baru ditekan hilang, jadi fokus berpindah ke Tutup.
  const menukar = belum > 0;
  useEffect(() => {
    if (menukar) close.current?.focus();
  }, [menukar]);
  if (!station || !vehicle) return null;
  const capacity = vehicle.specs.fuelCapacity;
  const fuel = Math.min(capacity, Math.max(0, vehicle.fuel));
  const full = fuel >= capacity;
  const swap = station.kind === "tukar";
  const title = swap ? "Stesen tukar bateri" : "Stesen cas";
  const percent = capacity > 0 ? Math.floor((100 * fuel) / capacity) : 0;
  const kelihatan = capacity > 0 ? Math.floor((100 * Math.max(0, fuel - belum)) / capacity) : 0;
  const seconds = full ? 0 : Math.ceil(chargeSeconds(fuel, capacity, CHARGE_RATE.stesen));
  const cost = swap ? swapCost(fuel, capacity) : chargeCost(fuel, capacity);
  const denied = !full && (swap ? money < cost : money <= 0);
  return (
    <section
      className="wh-panel wh-station"
      data-panel="cas"
      aria-label={title}
      data-sibuk={sibuk || undefined}
      data-tukar={!charging || undefined}
    >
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
      <div className="wh-meter">
        <div className="wh-meter__head">
          <span className="wh-meter__label" id="battery-meter-label">
            Bateri
          </span>
          <span className="wh-meter__value" aria-hidden="true">
            {kelihatan}%
          </span>
        </div>
        <div
          className="wh-meter__track"
          role="meter"
          aria-labelledby="battery-meter-label"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-valuetext={`${percent} peratus`}
        >
          <div className="wh-meter__fill" style={{ width: `${kelihatan}%` }} aria-hidden="true" />
        </div>
        <p className="wh-panel__note">
          {full
            ? belum > 0
              ? "Bateri sedang ditukar"
              : "Penuh"
            : swap
              ? `Tukar bateri hingga penuh · ${formatRinggit(cost)} · serta-merta`
              : charging && menyambung
                ? "Menyambung kabel"
                : `${seconds} s hingga penuh · ${formatRinggit(cost)}`}
        </p>
      </div>
      {denied && <p className="wh-panel__msg">Baki tidak mencukupi.</p>}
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
        {swap
          ? full && belum > 0
            ? "Menukar bateri"
            : `Tukar bateri · ${full ? "penuh" : formatRinggit(cost)}`
          : charging
            ? "Berhenti"
            : "Mula cas"}
      </button>
    </section>
  );
}
