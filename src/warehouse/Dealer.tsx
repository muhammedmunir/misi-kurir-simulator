import { modelBermuatan } from "@/bengkel/naik-taraf";
import { RUPA_BAHARU } from "@/components/3d/rupa";
import { KadSimpan } from "@/components/KadSimpan";
import { alamatGambar } from "@/lib/gambar-sedia";
import { formatRinggit } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import type { VehicleModel } from "@/vehicles/catalog";
import { PETROL_PRICE_PER_L, VEHICLE_CATALOG, modelOf } from "@/vehicles/catalog";
import { rangeKm } from "@/vehicles/energy";
import { activeVehicleOf } from "@/vehicles/garage";
import { inboundBatchFor } from "@/warehouse/warehouse-logic";
import { useState } from "react";

/**
 * Kumpulan Pengedar ikut jenis kenderaan (Pelan 041): Basikal, Motor elektrik,
 * Motor petrol, kemudian Kereta. Kereta dikumpul berasingan daripada motor
 * petrol walaupun kedua-duanya petrol.
 */
const GROUPS: { title: string; match: (m: VehicleModel) => boolean }[] = [
  { title: "Kuasa kayuhan", match: (m) => m.kind === "basikal" },
  { title: "Motor elektrik", match: (m) => m.kind === "motor" && m.energy === "elektrik" },
  { title: "Motor petrol", match: (m) => m.kind === "motor" && m.energy === "petrol" },
  { title: "Kereta", match: (m) => m.kind === "kereta" },
  { title: "Van", match: (m) => m.kind === "van" },
  { title: "Lori", match: (m) => m.kind === "lori" },
];

/** Apa yang berubah berbanding kenderaan yang sedang digunakan. */
export function beza(m: VehicleModel, kini: VehicleModel): string[] {
  const kmj = (x: VehicleModel) => Math.round(x.topSpeed * 3.6);
  const baris: [string, number, number, string][] = [
    ["Laju", kmj(kini), kmj(m), "km/j"],
    ["Muatan", kini.cargo.maxVolume, m.cargo.maxVolume, "L"],
    ["Parsel sekali jalan", inboundBatchFor(kini), inboundBatchFor(m), ""],
  ];
  return baris
    .filter(([nama, a, b]) => a !== b && !(nama.startsWith("Parsel") && (m.kind === "van" || m.kind === "lori")))
    .map(([nama, a, b, unit]) => `${nama} ${a} → ${b}${unit && ` ${unit}`}`);
}

/** `dahulu`: kenderaan yang dipamerkan, diletakkan di atas senarai. */
export function Dealer({ dahulu }: { dahulu?: string }) {
  const vehicles = useGameStateStore((s) => s.vehicles);
  const active = useGameStateStore((s) => s.activeVehicleId);
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  const level = useGameStateStore((s) => s.player?.level ?? 1);
  const [message, setMessage] = useState("");
  const kini = modelBermuatan(activeVehicleOf(vehicles, active)) ?? modelOf(active);
  const { buyVehicle, switchVehicle } = useGameStateStore.getState();
  const [dibeli, setDibeli] = useState(false);

  return (
    <div className="wh-dealer">
      {/* biome-ignore lint/a11y/useSemanticElements lint/a11y/noRedundantRoles: Pelan 036 menetapkan atribut role secara eksplisit. */}
      <output className="wh-panel__msg" role="status" data-empty={!message}>
        {message}
      </output>
      {dibeli && <KadSimpan />}
      {[
        ...(dahulu ? [{ title: "Di halaman sekarang", match: (m: VehicleModel) => m.id === dahulu }] : []),
        ...GROUPS,
      ].map(({ title, match }, i) => {
        const models = VEHICLE_CATALOG.filter((m) => match(m) && (m.id !== dahulu || i === 0)).sort(
          (a, b) => a.tier - b.tier,
        );
        if (models.length === 0) return null;
        return (
          <section key={title}>
            <h3>{title}</h3>
            <ul className="wh-list">
              {models.map((m) => {
                const owned = vehicles.some((v) => v.id === m.id && v.owned);
                const shortfall = Math.max(0, m.price - money);
                const required =
                  !owned && m.minLevel !== undefined && level < m.minLevel ? `Perlu Lv.${m.minLevel}` : null;
                const cost = m.perKm * (m.energy === "petrol" ? PETROL_PRICE_PER_L : 1);
                const batch = inboundBatchFor(m);
                return (
                  <li className="wh-row" key={m.id} data-aktif={active === m.id || undefined}>
                    {RUPA_BAHARU && (
                      <img
                        src={alamatGambar(`aset/kenderaan/kad/${m.id}.webp`)}
                        width={320}
                        height={200}
                        loading="lazy"
                        alt=""
                      />
                    )}
                    <div className="wh-row__info">
                      <strong>
                        {m.name} <span className="wh-dealer__price">{formatRinggit(m.price)}</span>
                      </strong>
                      <span className="wh-row__meta">
                        {Math.round(m.topSpeed * 3.6)} km/j ·{" "}
                        {m.perKm ? `${rangeKm(m, m.capacity).toFixed(1)} km` : "Jarak tanpa had tenaga"} · RM{" "}
                        {cost.toFixed(2)}/km
                      </span>
                      <span className="wh-row__meta">
                        Muatan {m.cargo.maxVolume} L / {m.cargo.maxWeight} kg
                        {m.kind === "kereta" ? ` · Parsel sekali jalan: ${batch}` : ""}
                        {m.kind === "van" ? " · Kerja pukal" : ""}
                        {m.kind === "lori" ? " · Kerja palet" : ""}
                      </span>
                      {kini && active !== m.id && !owned && (
                        <span className="wh-row__meta wh-dealer__beza">{beza(m, kini).join(" · ")}</span>
                      )}
                      {m.minLevel !== undefined && (
                        <span className="wh-row__meta">
                          Tahap anda: Lv.{level} · Syarat: Lv.{m.minLevel}
                        </span>
                      )}
                      {!owned && !required && shortfall > 0 && (
                        <span className="wh-row__meta">Kurang {formatRinggit(shortfall).replace(/^RM/, "RM ")}</span>
                      )}
                    </div>
                    {active === m.id ? (
                      <span className="wh-row__tag wh-row__tag--siap">Sedang digunakan</span>
                    ) : (
                      <button
                        type="button"
                        className={owned ? "wh-btn" : "wh-btn wh-btn--terang"}
                        disabled={required !== null || (!owned && shortfall > 0)}
                        aria-label={`${required ?? (owned ? "Guna" : "Beli")} ${m.name}`}
                        onClick={() => {
                          const beli = owned ? null : buyVehicle(m.id);
                          if (beli && !beli.ok) return setMessage(beli.reason);
                          if (beli) setDibeli(true);
                          // Kenderaan baharu terus digunakan. Jika tangan atau bakul masih berisi, sebabnya dinyatakan.
                          const guna = switchVehicle(m.id);
                          if (guna.ok)
                            setMessage(`${m.name} ${beli ? "dibeli dan sedia di halaman" : "sedang digunakan"}`);
                          else setMessage(beli ? `${m.name} dibeli. ${guna.reason}` : guna.reason);
                        }}
                      >
                        {required ?? (owned ? "Guna" : "Beli")}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
