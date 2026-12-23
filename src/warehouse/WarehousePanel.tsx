import { Ikon } from "@/components/Ikon";
import { isBulk } from "@/delivery/bulk";
import { isPallet } from "@/delivery/pallet";
import { distinctReceiverName } from "@/delivery/receiver-display";
import { useOnline } from "@/lib/online-client";
import { useOnlineWorld } from "@/lib/online-world";
import { useEsc } from "@/lib/use-esc";
import { formatRinggit } from "@/lib/utils";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { Packet, Vehicle } from "@/types/game";
import { SCOOTER_ID, modelOf, sebutKenderaan } from "@/vehicles/catalog";
import { stopCharging, useCharging } from "@/vehicles/charge-session";
import { CHARGE_RATE, chargeSeconds } from "@/vehicles/charging";
import { activeVehicleOf } from "@/vehicles/garage";
import {
  BATTERY_PER_KM,
  SCOOTER_UPGRADES,
  type ScooterUpgradeKind,
  applyScooterUpgrade,
  cargoLimitsOf,
  chargeCost,
  upgradeLevel,
} from "@/vehicles/scooter-economy";
import { TEKS_TUTUP, menerima, syif } from "@/world/waktu-kerja";
import { useEffect, useState } from "react";
import { Dealer } from "./Dealer";
import { cargoUsage } from "./warehouse-logic";

const STATUS_LABEL: Partial<Record<Packet["status"], string>> = {
  received: "Belum imbas",
  sorting: "Sedang diisih",
  ready_to_dispatch: "Sedia dimuat",
  loaded: "Dalam motor",
};

function PacketRow({
  packet,
  zoneName,
  action,
  needsVan,
  needsLori,
  tutup,
}: {
  packet: Packet;
  zoneName: string;
  action: React.ReactNode;
  needsVan?: boolean;
  needsLori?: boolean;
  tutup?: boolean;
}) {
  const kenderaan = useGameStateStore((s) => s.activeVehicleId);
  const receiver = distinctReceiverName(zoneName, packet.receiverName);
  return (
    <li className="wh-row">
      <div className="wh-row__info">
        <span className="wh-row__dest">
          {zoneName}
          {receiver ? ` · ${receiver}` : ""}{" "}
          {packet.priority === "express" && <span className="express-badge">EKSPRES</span>}
          {isPallet(packet) && <span className="bulk-badge">Palet</span>}
          {needsLori && <span className="wh-row__tag">Perlu lori</span>}
          {tutup && <span className="wh-row__tag">{TEKS_TUTUP}</span>}
          {isBulk(packet) && (
            <>
              <span className="bulk-badge">Pukal</span>
              {needsVan && (
                <span className="bulk-badge" data-tag="perlu-van">
                  Perlu van
                </span>
              )}
            </>
          )}
        </span>
        <span className="wh-row__meta">
          {packet.trackingNumber}
          {isBulk(packet) || isPallet(packet)
            ? ` · ${packet.volume} L · ${packet.weight} kg`
            : ` · ${packet.weight} kg · ${packet.volume} unit`}
          {packet.paymentMethod === "cod" ? ` · COD ${formatRinggit(packet.codAmount)}` : ""}
        </span>
        <span className="wh-row__status" data-status={packet.status}>
          {sebutKenderaan(STATUS_LABEL[packet.status] ?? packet.status, kenderaan)}
        </span>
      </div>
      {action}
    </li>
  );
}

const WORKSHOP_LABEL = { kapasiti: "Kapasiti", pecutan: "Pecutan", bateri: "Bateri" };
const WORKSHOP_KINDS = ["kapasiti", "pecutan", "bateri"] as const;

function upgradeEffect(kind: ScooterUpgradeKind, before: Vehicle["specs"], after: Vehicle["specs"]) {
  switch (kind) {
    case "kapasiti":
      return `Muatan ${before.cargoCapacity} → ${after.cargoCapacity} unit · ${before.cargoWeight} → ${after.cargoWeight} kg`;
    case "pecutan":
      return `Memecut ${Math.round((after.acceleration / before.acceleration - 1) * 100)}% lebih pantas`;
    case "bateri":
      return `Julat penuh ${before.fuelCapacity / BATTERY_PER_KM} → ${after.fuelCapacity / BATTERY_PER_KM} km`;
  }
}

function WarehouseCharge({ vehicle, money }: { vehicle: Vehicle; money: number }) {
  const charging = useCharging((s) => s.charging && !s.station);
  useEffect(() => () => stopCharging(), []);
  const capacity = vehicle.specs.fuelCapacity;
  const full = vehicle.fuel >= capacity;
  return (
    <>
      {charging && (
        <p>
          Bateri {Math.floor((100 * vehicle.fuel) / capacity)}% ·{" "}
          {Math.ceil(chargeSeconds(vehicle.fuel, capacity, CHARGE_RATE.gudang))} s hingga penuh
        </p>
      )}
      <button
        type="button"
        className="wh-btn wh-btn--wide"
        disabled={full || (!charging && money <= 0)}
        onClick={() => (charging ? stopCharging() : useCharging.setState({ charging: true }))}
      >
        {charging
          ? "Berhenti cas"
          : `Cas bateri · RM ${chargeCost(vehicle.fuel, capacity).toFixed(2)}${full ? " (penuh)" : ""}`}
      </button>
    </>
  );
}

function ScooterService({ scooter, money }: { scooter: Vehicle; money: number }) {
  const { buyScooterUpgrade } = useGameStateStore.getState();
  return (
    <div className="wh-workshop">
      <WarehouseCharge vehicle={scooter} money={money} />
      <ul className="wh-list">
        {WORKSHOP_KINDS.map((kind) => {
          const level = upgradeLevel(scooter, kind);
          const max = SCOOTER_UPGRADES[kind].length;
          const next = applyScooterUpgrade(scooter, kind);
          return (
            <li className="wh-row" key={kind}>
              <div className="wh-row__info">
                <span className="wh-row__dest">
                  {WORKSHOP_LABEL[kind]}{" "}
                  <span aria-hidden="true">
                    {"●".repeat(level)}
                    {"○".repeat(max - level)}
                  </span>
                </span>
                <span className="wh-row__meta">
                  Tahap {level}/{max} · {next.ok ? upgradeEffect(kind, scooter.specs, next.vehicle.specs) : "Maksimum"}
                </span>
                {next.ok && <span className="wh-row__meta">{formatRinggit(next.price)}</span>}
              </div>
              <button
                type="button"
                className="wh-btn"
                aria-label={`Naik taraf ${WORKSHOP_LABEL[kind].toLowerCase()}`}
                disabled={!next.ok || money < next.price}
                onClick={() => buyScooterUpgrade(kind)}
              >
                Naik taraf
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Dua bar muatan; angkanya sudah tertulis di kepala panel. */
function Muatan({ usage }: { usage: ReturnType<typeof cargoUsage> }) {
  const bar = [
    ["Berat", usage.weight / usage.maxWeight],
    ["Ruang", usage.volume / usage.maxVolume],
  ] as const;
  return (
    <div className="muatan" aria-hidden="true">
      {bar.map(([nama, isi]) => (
        <div key={nama} data-penuh={isi > 0.9 || undefined}>
          {nama}
          <span>
            <span style={{ transform: `scaleX(${Math.min(1, isi || 0)})` }} />
          </span>
        </div>
      ))}
    </div>
  );
}

/** Sorting desk: scan (simulated), load within cargo limits, then dispatch. */
export function WarehousePanel() {
  const open = useDeliveryStore((s) => s.session.panelOpen);
  return open ? <WarehouseContents /> : null;
}

function WarehouseContents() {
  const online = useOnlineWorld((s) => s.active);
  const pending = useOnline((s) => s.pending === "load") && online;
  const [page, setPage] = useState<"sortir" | "bengkel" | "pengedar">("sortir");
  const session = useDeliveryStore((s) => s.session);
  const vehicle = useGameStateStore((s) => activeVehicleOf(s.vehicles, s.activeVehicleId));
  const model = vehicle && modelOf(vehicle.id);
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  const zones = useDeliveryStore((s) => s.zones);
  const { scan, load, dispatch, closePanel } = useDeliveryStore.getState();
  useEsc(closePanel);

  const malam = useGameStateStore((s) => syif(s.worldMinutes) === "malam");
  const zoneName = (p: Packet) => zones.find((z) => z.id === session.targets[p.id])?.name ?? "Alamat tidak diketahui";
  const usage = cargoUsage(session, cargoLimitsOf(vehicle));
  // Kotak pukal hanya muat dalam van (Pelan 042): tanda "Perlu van" bila kenderaan aktif bukan van.
  const needsVan = (p: Packet) => isBulk(p) && model?.kind !== "van";

  return (
    <section className="wh-panel" aria-label="Gudang: meja isihan">
      <header className="wh-panel__head">
        <div>
          <h2 className="wh-panel__title">Meja Isihan</h2>
          <p className="wh-panel__usage">
            {model?.name ?? "Kenderaan"}: {usage.packets} parsel · {usage.weight}/{usage.maxWeight} kg · {usage.volume}/
            {usage.maxVolume} {model?.kind === "van" || model?.kind === "lori" ? "L" : "unit"}
          </p>
        </div>
        <button type="button" className="wh-btn wh-btn--ghost" onClick={closePanel}>
          Tutup
        </button>
      </header>

      {session.interactionMessage && <p className="wh-panel__msg">{session.interactionMessage}</p>}

      {!online && (
        <nav className="wh-panel__row wh-tab" aria-label="Bahagian gudang">
          <button
            type="button"
            className="wh-btn"
            aria-pressed={page === "sortir"}
            onClick={() => {
              stopCharging();
              setPage("sortir");
            }}
          >
            Isihan
          </button>
          {model?.energy === "elektrik" && (
            <button
              type="button"
              className="wh-btn"
              aria-pressed={page === "bengkel"}
              onClick={() => setPage("bengkel")}
            >
              Bengkel
            </button>
          )}
          <button
            type="button"
            className="wh-btn"
            aria-pressed={page === "pengedar"}
            onClick={() => {
              stopCharging();
              setPage("pengedar");
            }}
          >
            Pengedar
          </button>
        </nav>
      )}
      {!online && page === "pengedar" && <Dealer />}
      <div className="wh-isihan" hidden={page !== "sortir"}>
        <Muatan usage={usage} />
        <p className="wh-panel__note">
          {malam
            ? "Syif malam: kedai, klinik dan kilang masih menerima, dengan bayaran +50%. Alamat lain buka semula 8 pagi."
            : "Imbas setiap parsel, muat ke kenderaan, kemudian bertolak."}
        </p>

        <ul className="wh-list">
          {session.inbound.map((p) => (
            <PacketRow
              key={p.id}
              packet={p}
              zoneName={zoneName(p)}
              needsVan={needsVan(p)}
              tutup={!menerima(session.targets[p.id], malam ? 0 : undefined)}
              needsLori={isPallet(p) && model?.kind !== "lori"}
              action={
                p.status === "received" ? (
                  <button type="button" className="wh-btn" onClick={() => scan(p.id, Date.now())}>
                    Imbas
                  </button>
                ) : (
                  <button
                    type="button"
                    className="wh-btn wh-btn--terang"
                    disabled={pending || (isPallet(p) && model?.kind !== "lori")}
                    onClick={() => load(p.id, Date.now())}
                  >
                    Muat
                  </button>
                )
              }
            />
          ))}
          {session.cargo.map((p) => (
            <PacketRow
              key={p.id}
              packet={p}
              zoneName={zoneName(p)}
              needsVan={needsVan(p)}
              tutup={!menerima(session.targets[p.id], malam ? 0 : undefined)}
              action={
                <span className="wh-row__tag wh-row__tag--siap">
                  <Ikon nama="siap" saiz={16} /> Dimuat
                </span>
              }
            />
          ))}
          {session.inbound.length === 0 && session.cargo.length === 0 && (
            <li className="wh-empty">Tiada parsel di gudang.</li>
          )}
        </ul>

        <button
          type="button"
          className="wh-btn wh-btn--primary wh-btn--wide wh-bertolak"
          disabled={pending || session.cargo.length === 0}
          onClick={() => dispatch(Date.now())}
        >
          {session.cargo.length === 0 ? "Muat parsel untuk bertolak" : `Bertolak (${session.cargo.length} parsel)`}
        </button>
      </div>
      {!online && vehicle && model?.energy === "elektrik" && (
        <div hidden={page !== "bengkel"}>
          {vehicle.id === SCOOTER_ID ? (
            <ScooterService scooter={vehicle} money={money} />
          ) : (
            <WarehouseCharge vehicle={vehicle} money={money} />
          )}
        </div>
      )}
    </section>
  );
}
