import { formatRinggit } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import { PETROL_PRICE_PER_L, VEHICLE_CATALOG } from "@/vehicles/catalog";
import { rangeKm } from "@/vehicles/energy";
import { useState } from "react";

const groups = { manusia: "Kuasa kayuhan", elektrik: "Elektrik", petrol: "Petrol" } as const;

export function Dealer() {
  const vehicles = useGameStateStore((s) => s.vehicles);
  const active = useGameStateStore((s) => s.activeVehicleId);
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  const [message, setMessage] = useState("");
  const { buyVehicle, switchVehicle } = useGameStateStore.getState();

  return (
    <div className="wh-dealer">
      {/* biome-ignore lint/a11y/useSemanticElements lint/a11y/noRedundantRoles: Pelan 036 menetapkan atribut role secara eksplisit. */}
      <output className="wh-panel__msg" role="status" data-empty={!message}>
        {message}
      </output>
      {Object.entries(groups).map(([energy, title]) => (
        <section key={energy}>
          <h3>{title}</h3>
          <ul className="wh-list">
            {VEHICLE_CATALOG.filter((m) => m.energy === energy)
              .sort((a, b) => a.tier - b.tier)
              .map((m) => {
                const owned = vehicles.some((v) => v.id === m.id && v.owned);
                const shortfall = Math.max(0, m.price - money);
                const cost = m.perKm * (m.energy === "petrol" ? PETROL_PRICE_PER_L : 1);
                return (
                  <li className="wh-row" key={m.id}>
                    <div className="wh-row__info">
                      <strong>
                        {m.name} · {formatRinggit(m.price)}
                      </strong>
                      <span className="wh-row__meta">
                        {Math.round(m.topSpeed * 3.6)} km/j ·{" "}
                        {m.perKm ? `${rangeKm(m, m.capacity).toFixed(1)} km` : "Jarak tanpa had tenaga"} · RM{" "}
                        {cost.toFixed(2)}/km
                      </span>
                      <span className="wh-row__meta">
                        Muatan {m.cargo.maxVolume} L / {m.cargo.maxWeight} kg
                      </span>
                      {!owned && shortfall > 0 && (
                        <span className="wh-row__meta">Kurang {formatRinggit(shortfall).replace(/^RM/, "RM ")}</span>
                      )}
                    </div>
                    {active === m.id ? (
                      <span className="wh-row__tag">Sedang digunakan</span>
                    ) : (
                      <button
                        type="button"
                        className="wh-btn"
                        disabled={!owned && shortfall > 0}
                        aria-label={`${owned ? "Guna" : "Beli"} ${m.name}`}
                        onClick={() => {
                          const result = owned ? switchVehicle(m.id) : buyVehicle(m.id);
                          setMessage(result.ok ? `${m.name} ${owned ? "sedang digunakan" : "dibeli"}` : result.reason);
                        }}
                      >
                        {owned ? "Guna" : "Beli"}
                      </button>
                    )}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}
