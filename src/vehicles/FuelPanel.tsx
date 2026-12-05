import { getWorldState } from "@/components/3d/PlayerController";
import { formatRinggit } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "./catalog";
import { refillCost } from "./energy";
import { stationWithin, useFuelStation } from "./fuel-stations";
import { activeVehicleOf } from "./garage";

export function FuelPanel() {
  const station = useFuelStation((s) => s.station);
  const vehicle = useGameStateStore((s) => activeVehicleOf(s.vehicles, s.activeVehicleId));
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  if (!station) return null;
  const model = vehicle && modelOf(vehicle.id);
  const parked = stationWithin(getWorldState().motor) === station;
  const service = vehicle && model && model.energy !== "manusia";
  const cost = service ? refillCost(model, vehicle.fuel, vehicle.specs.fuelCapacity) : 0;
  const full = service && vehicle.fuel >= vehicle.specs.fuelCapacity;
  const action = model?.energy === "elektrik" ? "Cas" : "Isi minyak";
  return (
    <section className="wh-panel" aria-labelledby="fuel-title">
      <header className="wh-panel__head">
        <div>
          <h2 className="wh-panel__title" id="fuel-title">
            Isi minyak / Cas
          </h2>
          <p className="wh-panel__usage">
            {station.name} · Baki {formatRinggit(money)}
          </p>
        </div>
        <button
          type="button"
          className="wh-btn wh-btn--ghost"
          onClick={() => useFuelStation.setState({ station: null })}
        >
          Tutup
        </button>
      </header>
      {!parked ? (
        <output className="wh-panel__msg">Bawa kenderaan ke pam</output>
      ) : !service ? (
        <p>Basikal tidak memerlukan minyak atau cas.</p>
      ) : (
        <>
          <p>
            {model.name} · {full ? "Penuh" : `Kos penuh ${formatRinggit(cost)}`}
          </p>
          <button
            type="button"
            className="wh-btn wh-btn--primary wh-btn--wide"
            disabled={full || (money < 0.01 && cost > 0)}
            onClick={() => {
              const world = getWorldState();
              if (world.onFoot && stationWithin(world.motor) === station)
                useGameStateStore.getState().refillActive(true);
            }}
          >
            {action}
            {money < cost
              ? ` separa · ${formatRinggit(Math.floor(money * 100 + 1e-9) / 100)}`
              : ` · ${formatRinggit(cost)}`}
          </button>
        </>
      )}
    </section>
  );
}
