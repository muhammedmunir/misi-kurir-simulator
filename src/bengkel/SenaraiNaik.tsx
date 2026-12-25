import { kunciCiri } from "@/career/ciri";
import { formatRinggit } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import type { Vehicle } from "@/types/game";
import { type VehicleModel, modelOf } from "@/vehicles/catalog";
import { rangeKm } from "@/vehicles/energy";
import { JENIS_NAIK, type JenisNaik, naikTaraf, tahapKini, tahapNaik } from "./naik-taraf";

/** Nama bahagian yang ditukar pada setiap jenis kenderaan. */
export function namaNaik(jenis: JenisNaik, model: VehicleModel): string {
  if (jenis === "bateri") return model.energy === "elektrik" ? "Bateri" : "Tangki";
  const basikal = model.kind === "basikal";
  if (jenis === "pecutan") return basikal ? "Gear" : "Pecutan";
  return basikal ? "Bakul" : "Kapasiti";
}

function kesan(jenis: JenisNaik, model: VehicleModel, a: Vehicle["specs"], b: Vehicle["specs"]): string {
  if (jenis === "pecutan") return `Memecut ${Math.round((b.acceleration / a.acceleration - 1) * 100)}% lebih pantas`;
  if (jenis === "bateri") {
    const km = (n: number) => Math.round(rangeKm(model, n));
    return `Julat penuh ${km(a.fuelCapacity)} → ${km(b.fuelCapacity)} km`;
  }
  const unit = model.kind === "van" || model.kind === "lori" ? "L" : "unit";
  return `Muatan ${a.cargoCapacity} → ${b.cargoCapacity} ${unit} · ${a.cargoWeight} → ${b.cargoWeight} kg`;
}

/** Senarai naik taraf; tanpa `beli` ia hanya menunjukkan kesan dan harga. */
export function SenaraiNaik({
  vehicle,
  money,
  beli,
}: { vehicle: Vehicle; money: number; beli?: (jenis: JenisNaik) => void }) {
  const kunci = useGameStateStore((s) => kunciCiri(s.player, "naikKenderaan"));
  const model = modelOf(vehicle.id);
  if (!model) return null;
  return (
    <ul className="wh-list">
      {JENIS_NAIK.map((jenis) => {
        const max = tahapNaik(model, jenis).length;
        if (max === 0) return null;
        const tahap = tahapKini(vehicle, jenis);
        const lepas = naikTaraf(vehicle, jenis);
        const nama = namaNaik(jenis, model);
        return (
          <li className="wh-row" key={jenis}>
            <div className="wh-row__info">
              <span className="wh-row__dest">
                {nama}{" "}
                <span aria-hidden="true">
                  {"●".repeat(tahap)}
                  {"○".repeat(max - tahap)}
                </span>
              </span>
              <span className="wh-row__meta">
                Tahap {tahap}/{max} · {lepas.ok ? kesan(jenis, model, vehicle.specs, lepas.vehicle.specs) : "Maksimum"}
              </span>
              {lepas.ok && (
                <span className="wh-row__meta">
                  {formatRinggit(lepas.price)}
                  {beli && !kunci && money < lepas.price && ` · Kurang ${formatRinggit(lepas.price - money)}`}
                </span>
              )}
            </div>
            {beli && (
              <button
                type="button"
                className="wh-btn"
                aria-label={`${kunci ?? "Naik taraf"} ${nama.toLowerCase()}`}
                disabled={kunci !== null || !lepas.ok || money < lepas.price}
                onClick={() => beli(jenis)}
              >
                {kunci ?? "Naik taraf"}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
