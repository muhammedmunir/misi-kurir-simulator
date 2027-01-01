import { KataWatak } from "@/career/PanelWatak";
import { sapaanRaju } from "@/career/cakap-watak";
import { getWorldState } from "@/components/3d/PlayerController";
import { useOnlineWorld } from "@/lib/online-world";
import { formatRinggit } from "@/lib/utils";
import { Rangka } from "@/malam/Rangka";
import { BENGKEL, kenderaanDiBengkel } from "@/malam/tempat";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { activeVehicleOf } from "@/vehicles/garage";
import { useState } from "react";
import { KedaiTopi } from "./KedaiTopi";
import { SenaraiNaik, namaNaik } from "./SenaraiNaik";
import { baikiPercuma, bolehBaikiPercuma } from "./bantuan";
import { type Kerja, mulaKerja, useKerjaRaju } from "./kerja-raju";
import { PERLU_SERVIS, kosServis } from "./naik-taraf";
import { resitServis } from "./rosak";

export function BengkelPanel() {
  const vehicle = useGameStateStore((s) => activeVehicleOf(s.vehicles, s.activeVehicleId));
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  const [mesej, setMesej] = useState("");
  const [topi, setTopi] = useState(false);
  const model = vehicle && modelOf(vehicle.id);
  const online = useOnlineWorld((s) => s.active);
  const ada = kenderaanDiBengkel(getWorldState().motor);
  const { naikTarafAktif, servisAktif } = useGameStateStore.getState();
  const kos = vehicle ? kosServis(vehicle) : 0;
  const kerja = useKerjaRaju();
  const [dari, setDari] = useState(100);
  const sebenar = vehicle?.condition ?? 100;
  // Semasa Raju bekerja, meter naik dari keadaan lama mengikut tangannya.
  const keadaan = Math.round(kerja.jenis === "servis" ? dari + (sebenar - dari) * kerja.siap : sebenar);
  const resit = vehicle ? resitServis(vehicle) : [];
  const mula = (jenis: Kerja, siap: string) => {
    mulaKerja(jenis);
    setMesej(siap);
  };
  return (
    <Rangka
      bengkel={ada || topi}
      tajuk={BENGKEL.nama}
      anak={`${model?.name ?? "Kenderaan"} · Baki ${formatRinggit(money)}`}
    >
      {/* Topi dan naik taraf milik permainan solo; bilik hanya menyimpan keadaan dan tenaga. */}
      {!online && (
        <nav className="wh-panel__row wh-tab" aria-label="Bahagian bengkel">
          {[false, true].map((t) => (
            <button
              key={String(t)}
              type="button"
              className="wh-btn"
              aria-pressed={topi === t}
              onClick={() => {
                setTopi(t);
                setMesej("");
              }}
            >
              {t ? "Topi keledar" : "Kenderaan"}
            </button>
          ))}
        </nav>
      )}
      <output className="wh-panel__msg" data-empty={!mesej && !kerja.jenis}>
        {kerja.jenis && model
          ? kerja.jenis === "servis"
            ? `Raju sedang servis ${model.name}`
            : `Raju sedang memasang ${namaNaik(kerja.jenis, model).toLowerCase()} baharu`
          : mesej}
      </output>
      {!topi && <KataWatak>{sapaanRaju(kerja.jenis === "servis" ? dari : sebenar, !!vehicle && ada)}</KataWatak>}
      {topi ? (
        <KedaiTopi money={money} beritahu={setMesej} />
      ) : (
        vehicle &&
        model &&
        ada && (
          <>
            <div className="wh-meter">
              <div className="wh-meter__head">
                <span className="wh-meter__label" id="bengkel-keadaan">
                  Keadaan
                </span>
                <span className="wh-meter__value" aria-hidden="true">
                  {keadaan}%
                </span>
              </div>
              <div
                className="wh-meter__track"
                role="meter"
                aria-labelledby="bengkel-keadaan"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={keadaan}
              >
                <div className="wh-meter__fill" style={{ width: `${keadaan}%` }} aria-hidden="true" />
              </div>
              <p className="wh-panel__note">
                {keadaan < PERLU_SERVIS
                  ? "Pecutan sudah berkurang. Servis memulihkannya."
                  : `Pecutan berkurang apabila keadaan di bawah ${PERLU_SERVIS}%.`}
              </p>
            </div>
            {bolehBaikiPercuma() && (
              <button
                type="button"
                className="wh-btn wh-btn--wide wh-btn--primary"
                onClick={() => {
                  setDari(sebenar);
                  if (baikiPercuma())
                    mula("servis", `${model.name} boleh ditunggang semula. Servis penuh apabila wang cukup.`);
                }}
              >
                Minta Raju tolong dulu · percuma
              </button>
            )}
            {resit.length > 0 && (
              <dl className="resit-servis">
                {resit.map(({ nama, harga }) => (
                  <div key={nama}>
                    <dt>{nama}</dt>
                    <dd>{formatRinggit(harga)}</dd>
                  </div>
                ))}
              </dl>
            )}
            <button
              type="button"
              className={`wh-btn wh-btn--wide${kos > 0 && keadaan < PERLU_SERVIS ? " wh-btn--primary" : ""}`}
              disabled={kos === 0 || money < kos}
              onClick={() => {
                setDari(sebenar);
                if (servisAktif()) mula("servis", `${model.name} sudah diservis`);
              }}
            >
              {kerja.jenis === "servis"
                ? "Sedang diservis"
                : `Servis · ${kos === 0 ? "belum perlu" : formatRinggit(kos)}`}
            </button>
            {!online && (
              <SenaraiNaik
                vehicle={vehicle}
                money={money}
                beli={(jenis) => {
                  if (naikTarafAktif(jenis)) mula(jenis, `${namaNaik(jenis, model)} ${model.name} dinaik taraf`);
                }}
              />
            )}
          </>
        )
      )}
    </Rangka>
  );
}
