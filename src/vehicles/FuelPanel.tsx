import { getWorldState } from "@/components/3d/PlayerController";
import { useEsc } from "@/lib/use-esc";
import { formatRinggit } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import { useEffect, useRef } from "react";
import { PETROL_PRICE_PER_L, modelOf } from "./catalog";
import { type FuelChoice, type FuelQuote, fuelQuote, refillCost } from "./energy";
import { stationWithin, useFuelStation } from "./fuel-stations";
import { activeVehicleOf } from "./garage";
import { useIsian } from "./isian";

const SUDAH_PENUH = "penuh";

const QUICK_AMOUNTS = [10, 20] as const;

function denyReason(quote: FuelQuote, fullCost: number, capacity: number, fuel: number, choice: FuelChoice) {
  // Tangki penuh diberitahu sekali di bawah butang utama, bukan di bawah setiap pilihan.
  if (quote.allowed || (fuel >= capacity && choice !== "penuh")) return null;
  if (fuel >= capacity) return "Tangki penuh";
  if (choice !== "penuh" && fullCost <= choice) return "Melebihi ruang tangki";
  return "Wang tidak mencukupi";
}

const tutup = () => {
  useFuelStation.setState({ station: null });
  // Minyak yang sudah dibayar masuk terus, supaya panel yang dibuka semula tidak lagi dalam keadaan mengisi.
  useIsian.setState({ belum: 0, beraksi: false });
};

export function FuelPanel() {
  const station = useFuelStation((s) => s.station);
  const vehicle = useGameStateStore((s) => activeVehicleOf(s.vehicles, s.activeVehicleId));
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  const { belum, beraksi } = useIsian();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!station) return;
    const previous = document.activeElement;
    close.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [station]);
  useEsc(station ? tutup : null);
  const sibuk = belum > 0 || beraksi;
  // Selepas bayar, panel menjadi jalur nipis; butang yang baru ditekan hilang, jadi fokus berpindah ke Tutup.
  useEffect(() => {
    if (sibuk) close.current?.focus();
  }, [sibuk]);
  if (!station) return null;
  const model = vehicle && modelOf(vehicle.id);
  const parked = stationWithin(getWorldState().motor) === station;
  const service = vehicle && model && model.energy === "petrol" ? { vehicle, model } : null;
  const capacity = service?.vehicle.specs.fuelCapacity ?? 0;
  const fuel = service ? Math.min(capacity, Math.max(0, service.vehicle.fuel)) : 0;
  const fullCost = service ? refillCost(service.model, fuel, capacity) : 0;
  const quote = (choice: FuelChoice): FuelQuote =>
    service ? fuelQuote(service.model, fuel, capacity, money, choice) : { cost: 0, litres: 0, allowed: false };
  const quick = { 10: quote(10), 20: quote(20) };
  const full = quote("penuh");
  const litresNow = Number(fuel.toFixed(1));
  // Bar dan angka naik bersama minyak yang mengalir; pembaca skrin diberi jumlah akhir terus.
  const kelihatan = Math.max(0, fuel - belum);
  const percent = capacity > 0 ? Math.min(100, (kelihatan / capacity) * 100) : 0;
  const sebabPenuh = belum > 0 ? null : denyReason(full, fullCost, capacity, fuel, "penuh");
  const buy = (choice: FuelChoice) => {
    const world = getWorldState();
    if (!world.onFoot || stationWithin(world.motor) !== station) return;
    useGameStateStore.getState().refillActive(true, choice === "penuh" ? undefined : choice);
  };
  return (
    <section className="wh-panel wh-station" aria-labelledby="fuel-title" data-sibuk={sibuk || undefined}>
      <header className="wh-panel__head">
        <div>
          <h2 className="wh-panel__title" id="fuel-title">
            Isi minyak / Cas
          </h2>
          <p className="wh-panel__usage">
            {station.name} · Baki {formatRinggit(money)}
          </p>
        </div>
        <button ref={close} type="button" className="wh-btn wh-btn--ghost" onClick={tutup}>
          Tutup
        </button>
      </header>
      {!parked ? (
        <output className="wh-panel__msg">Bawa kenderaan ke pam</output>
      ) : !service ? (
        <p>Kenderaan ini tidak menggunakan petrol.</p>
      ) : (
        <>
          <div className="wh-station__details">
            <p className="wh-fuel__vehicle">{service.model.name}</p>
            <div className="wh-meter">
              <div className="wh-meter__head">
                <span className="wh-meter__label" id="fuel-tank-label">
                  Tangki
                </span>
                <span className="wh-meter__value" aria-hidden="true">
                  {kelihatan.toFixed(1)} / {capacity} L
                </span>
              </div>
              <div
                className="wh-meter__track"
                role="meter"
                aria-labelledby="fuel-tank-label"
                aria-valuemin={0}
                aria-valuemax={capacity}
                aria-valuenow={litresNow}
                aria-valuetext={`${litresNow.toFixed(1)} daripada ${capacity} liter`}
              >
                <div className="wh-meter__fill" style={{ width: `${percent}%` }} aria-hidden="true" />
              </div>
              <p className="wh-panel__note">Harga petrol {formatRinggit(PETROL_PRICE_PER_L)} seliter</p>
            </div>
          </div>
          <div className="wh-station__actions">
            <div className="wh-fuel__choices">
              {QUICK_AMOUNTS.map((amount) => {
                const q = quick[amount];
                const reason = denyReason(q, fullCost, capacity, fuel, amount);
                return (
                  <div className="wh-fuel__choice" key={amount}>
                    <button type="button" className="wh-btn" disabled={!q.allowed} onClick={() => buy(amount)}>
                      Isi RM{amount} · {(amount / PETROL_PRICE_PER_L).toFixed(1)} L
                    </button>
                    {reason && <span className="wh-fuel__reason">{reason}</span>}
                  </div>
                );
              })}
            </div>
            <div className="wh-fuel__choice">
              <button
                type="button"
                className="wh-btn wh-btn--primary wh-btn--wide"
                disabled={!full.allowed}
                onClick={() => buy("penuh")}
              >
                {`Isi minyak · ${fuel < capacity ? formatRinggit(full.cost) : belum > 0 ? "sedang mengisi" : SUDAH_PENUH}`}
              </button>
              {sebabPenuh && <span className="wh-fuel__reason">{sebabPenuh}</span>}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
