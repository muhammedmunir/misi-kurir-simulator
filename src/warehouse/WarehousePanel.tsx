import { SenaraiNaik } from "@/bengkel/SenaraiNaik";
import { kenderaanPameran } from "@/career/sasaran";
import { Ikon } from "@/components/Ikon";
import { KodBar } from "@/components/KodBar";
import { isBulk } from "@/delivery/bulk";
import { mudahPecah } from "@/delivery/mudah-pecah";
import { isPallet } from "@/delivery/pallet";
import { distinctReceiverName } from "@/delivery/receiver-display";
import { useOnline } from "@/lib/online-client";
import { useOnlineWorld } from "@/lib/online-world";
import { useEsc } from "@/lib/use-esc";
import { formatRinggit } from "@/lib/utils";
import { BENGKEL, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { Packet, Vehicle } from "@/types/game";
import { modelOf, namaKenderaan, sebutKenderaan } from "@/vehicles/catalog";
import { stopCharging, useCharging } from "@/vehicles/charge-session";
import { CHARGE_RATE, chargeSeconds } from "@/vehicles/charging";
import { activeVehicleOf } from "@/vehicles/garage";
import { cargoLimitsOf, chargeCost } from "@/vehicles/scooter-economy";
import { sebut } from "@/vehicles/sebutan";
import { MINIT_SYIF, TEKS_TUTUP, bolehMuat, kenderaanMalam, syif } from "@/world/waktu-kerja";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "@/malam/telefon.css";
import { Dealer } from "./Dealer";
import { GudangNaik } from "./GudangNaik";
import { KurierUpahan } from "./KurierUpahan";
import { bertolak, siapaMuat } from "./muat-gudang";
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
          {mudahPecah(packet) && <span className="wh-row__tag">Mudah pecah</span>}
          {packet.semalam && <span className="wh-row__tag">Dari semalam</span>}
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
          <span className="wh-row__jejak">{packet.trackingNumber} · </span>
          {isBulk(packet) || isPallet(packet)
            ? `${packet.volume} L · ${packet.weight} kg`
            : `${packet.weight} kg · ${packet.volume} unit`}
          {packet.paymentMethod === "cod" ? ` · COD ${formatRinggit(packet.codAmount)}` : ""}
        </span>
        <span className="wh-row__status" data-status={packet.status}>
          {sebutKenderaan(STATUS_LABEL[packet.status] ?? packet.status, kenderaan)}
        </span>
        <span className="wh-row__kod">
          <KodBar teks={packet.trackingNumber} />
        </span>
      </div>
      {action}
    </li>
  );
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

/** Harga dan kesan boleh dilihat di sini; kerja dibuat di bengkel dengan membawa kenderaan itu. */
function BengkelGudang({ vehicle, money }: { vehicle: Vehicle; money: number }) {
  const elektrik = modelOf(vehicle.id)?.energy === "elektrik";
  return (
    <div className="wh-workshop">
      {elektrik && <WarehouseCharge vehicle={vehicle} money={money} />}
      <p className="wh-panel__note">
        Naik taraf dan servis dibuat di {BENGKEL.nama}. Bawa kenderaan anda ke sana. Keadaan sekarang{" "}
        {Math.round(vehicle.condition)}%.
      </p>
      <button
        type="button"
        className="wh-btn wh-btn--wide"
        onClick={() => {
          useTempat.setState({ tuju: BENGKEL });
          useDeliveryStore.getState().closePanel();
        }}
      >
        Tunjuk jalan ke bengkel
      </button>
      <SenaraiNaik vehicle={vehicle} money={money} />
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

/** Siapa yang mengangkat muatan ini, dan apa yang perlu dibuat supaya pekerja dapat membantu. */
function NotaPekerja() {
  const kenderaan = useGameStateStore((s) => namaKenderaan(s.activeVehicleId));
  const pekerja = siapaMuat();
  if (!pekerja) return null;
  return (
    <p className="wh-panel__note">
      {pekerja.diPetak
        ? `${pekerja.orang} pekerja akan memasukkan barang ini ke dalam ${sebut(kenderaan)} anda.`
        : `Pekerja hanya memuat di petak bertanda di hadapan gudang. Letak ${sebut(kenderaan)} di situ, atau angkat sendiri.`}
    </p>
  );
}

/** Sorting desk: scan (simulated), load within cargo limits, then dispatch. */
export function WarehousePanel() {
  const open = useDeliveryStore((s) => s.session.panelOpen);
  return open ? <WarehouseContents /> : null;
}

/** Bar status telefon: jam dan hari permainan. HUD di belakangnya menunjukkan perkara yang sama kepada pembaca skrin. */
function BarStatus() {
  const jam = useGameStateStore((s) => Math.floor(s.worldMinutes) % 1440);
  const hari = useGameStateStore((s) => s.career.day + 1);
  const dua = (n: number) => String(n).padStart(2, "0");
  return (
    <div className="wh-telefon" aria-hidden="true">
      <span>
        {dua(Math.floor(jam / 60))}:{dua(jam % 60)}
      </span>
      <span>Hari {hari}</span>
    </div>
  );
}

function WarehouseContents() {
  const online = useOnlineWorld((s) => s.active);
  const pending = useOnline((s) => s.pending === "load") && online;
  const [page, setPage] = useState<"sortir" | "gudang" | "bengkel" | "pengedar">("sortir");
  const pameran = useGameStateStore(
    (s) =>
      s.player &&
      kenderaanPameran({ player: s.player, vehicles: s.vehicles, cawangan: s.career.pasukan?.cawangan ?? 0 }).id,
  );
  const isi = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: setiap tab bermula dari atas.
  useLayoutEffect(() => {
    if (isi.current) isi.current.scrollTop = 0;
  }, [page]);
  const session = useDeliveryStore((s) => s.session);
  const vehicle = useGameStateStore((s) => activeVehicleOf(s.vehicles, s.activeVehicleId));
  const model = vehicle && modelOf(vehicle.id);
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  const zones = useDeliveryStore((s) => s.zones);
  const { scan, load, closePanel } = useDeliveryStore.getState();
  useEsc(closePanel);

  const kini = useGameStateStore((s) => syif(s.worldMinutes));
  const minit = MINIT_SYIF[kini];
  const tutup = (p: Packet) => !bolehMuat(session.targets[p.id], minit, model?.kind);
  const zoneName = (p: Packet) => zones.find((z) => z.id === session.targets[p.id])?.name ?? "Alamat tidak diketahui";
  const usage = cargoUsage(session, cargoLimitsOf(vehicle));
  // Kotak pukal hanya muat dalam van (Pelan 042): tanda "Perlu van" bila kenderaan aktif bukan van.
  const needsVan = (p: Packet) => isBulk(p) && model?.kind !== "van";

  return (
    <section className="wh-panel wh-app" data-panel="gudang" aria-label="Gudang: meja isihan">
      <BarStatus />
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
            <Ikon nama="parsel" saiz={22} />
            Isihan
          </button>
          <button
            type="button"
            className="wh-btn"
            aria-pressed={page === "gudang"}
            onClick={() => {
              stopCharging();
              setPage("gudang");
            }}
          >
            <Ikon nama="gudang" saiz={22} />
            Gudang
          </button>
          <button type="button" className="wh-btn" aria-pressed={page === "bengkel"} onClick={() => setPage("bengkel")}>
            <Ikon nama="sepana" saiz={22} />
            Bengkel
          </button>
          <button
            type="button"
            className="wh-btn"
            aria-pressed={page === "pengedar"}
            onClick={() => {
              stopCharging();
              setPage("pengedar");
            }}
          >
            <Ikon nama="motor" saiz={22} />
            Pengedar
          </button>
        </nav>
      )}
      <div className="wh-isi" ref={isi}>
        {!online && page === "pengedar" && <Dealer dahulu={pameran ?? undefined} />}
        {!online && page === "gudang" && (
          <>
            <GudangNaik />
            <KurierUpahan />
          </>
        )}
        <div className="wh-isihan" hidden={page !== "sortir"}>
          <Muatan usage={usage} />
          <p className="wh-panel__note">
            {kini === "siang"
              ? "Imbas setiap parsel, muat ke kenderaan, kemudian bertolak."
              : kini === "akhir"
                ? "Rumah dan kedai sudah tutup. Parsel baharu tiba pukul 8 pagi."
                : kenderaanMalam(model?.kind)
                  ? "Kerja malam: kilang dan stor masih menerima, dengan bayaran +50%."
                  : "Gudang menerima parsel semula pukul 8 pagi. Kerja malam hanya untuk van dan lori."}
          </p>

          <NotaPekerja />
          <ul className="wh-list">
            {session.inbound.map((p) => (
              <PacketRow
                key={p.id}
                packet={p}
                zoneName={zoneName(p)}
                needsVan={needsVan(p)}
                tutup={tutup(p)}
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
                      disabled={pending || tutup(p) || needsVan(p) || (isPallet(p) && model?.kind !== "lori")}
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
                tutup={tutup(p)}
                action={
                  <span className="wh-row__tag wh-row__tag--siap">
                    <Ikon nama="siap" saiz={16} /> Dimuat
                  </span>
                }
              />
            ))}
            {session.inbound.length === 0 && session.cargo.length === 0 && (
              <li className="wh-empty">
                {kini === "siang" ? "Tiada parsel di gudang." : "Alamat sudah tutup. Parsel baharu tiba pukul 8 pagi."}
              </li>
            )}
          </ul>

          <button
            type="button"
            className="wh-btn wh-btn--primary wh-btn--wide wh-bertolak"
            disabled={pending || session.cargo.length === 0}
            onClick={() => bertolak(Date.now())}
          >
            {session.cargo.length === 0 ? "Muat parsel untuk bertolak" : `Bertolak (${session.cargo.length} parsel)`}
          </button>
        </div>
        {!online && vehicle && page === "bengkel" && <BengkelGudang vehicle={vehicle} money={money} />}
      </div>
    </section>
  );
}
