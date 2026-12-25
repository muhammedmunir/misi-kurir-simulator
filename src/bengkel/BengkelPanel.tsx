import { KataWatak } from "@/career/PanelWatak";
import { sapaanRaju } from "@/career/cakap-watak";
import { getWorldState } from "@/components/3d/PlayerController";
import { formatRinggit } from "@/lib/utils";
import { Rangka } from "@/malam/Rangka";
import { BENGKEL, kenderaanDiBengkel } from "@/malam/tempat";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { activeVehicleOf } from "@/vehicles/garage";
import { useState } from "react";
import { KedaiTopi } from "./KedaiTopi";
import { SenaraiNaik, namaNaik } from "./SenaraiNaik";
import { PERLU_SERVIS, kosServis } from "./naik-taraf";

export function BengkelPanel() {
  const vehicle = useGameStateStore((s) => activeVehicleOf(s.vehicles, s.activeVehicleId));
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  const [mesej, setMesej] = useState("");
  const [topi, setTopi] = useState(false);
  const model = vehicle && modelOf(vehicle.id);
  const ada = kenderaanDiBengkel(getWorldState().motor);
  const { naikTarafAktif, servisAktif } = useGameStateStore.getState();
  const kos = vehicle ? kosServis(vehicle) : 0;
  const keadaan = Math.round(vehicle?.condition ?? 100);
  return (
    <Rangka
      bengkel={ada || topi}
      tajuk={BENGKEL.nama}
      anak={`${model?.name ?? "Kenderaan"} · Baki ${formatRinggit(money)}`}
    >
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
      <output className="wh-panel__msg" data-empty={!mesej}>
        {mesej}
      </output>
      {!topi && <KataWatak>{sapaanRaju(keadaan, !!vehicle && ada)}</KataWatak>}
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
            <button
              type="button"
              className="wh-btn wh-btn--wide"
              disabled={kos === 0 || money < kos}
              onClick={() => {
                if (servisAktif()) setMesej(`${model.name} sudah diservis`);
              }}
            >
              Servis · {kos === 0 ? "belum perlu" : formatRinggit(kos)}
            </button>
            <SenaraiNaik
              vehicle={vehicle}
              money={money}
              beli={(jenis) => {
                if (naikTarafAktif(jenis)) setMesej(`${namaNaik(jenis, model)} ${model.name} dinaik taraf`);
              }}
            />
          </>
        )
      )}
    </Rangka>
  );
}
