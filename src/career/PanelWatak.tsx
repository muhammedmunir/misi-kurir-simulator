import { formatRinggit } from "@/lib/utils";
import { Rangka } from "@/malam/Rangka";
import { WATAK } from "@/malam/watak";
import { useGameStateStore } from "@/store/gamestate";
import { Dealer } from "@/warehouse/Dealer";
import { GudangNaik } from "@/warehouse/GudangNaik";
import { KurierUpahan } from "@/warehouse/KurierUpahan";
import { useId } from "react";
import { useSasaran } from "./GarisSasaran";
import { nasihatDin, sapaanPenjual } from "./cakap-watak";
import { SASARAN, bakiSasaran, kenderaanPameran, sudahDicapai } from "./sasaran";

/** Bilangan pilihan sasaran yang ditawarkan sekali gus. */
const PILIHAN = 4;

export function KataWatak({ children }: { children: string }) {
  return <p className="kata-watak">{children}</p>;
}

function PilihSasaran() {
  const id = useId();
  const kini = useSasaran()?.sasaran;
  const player = useGameStateStore((s) => s.player);
  const vehicles = useGameStateStore((s) => s.vehicles);
  const cawangan = useGameStateStore((s) => s.career.pasukan?.cawangan ?? 0);
  if (!player || !kini) return null;
  const belum = SASARAN.filter((s) => !sudahDicapai(s, { player, vehicles, cawangan }));
  const dekat = belum.slice(0, PILIHAN);
  const senarai = dekat.includes(kini) ? dekat : [...dekat.slice(0, -1), kini];
  return (
    <fieldset className="pilih-sasaran">
      <legend>Sasaran saya</legend>
      {senarai.map((s) => {
        const baki = bakiSasaran(s, player);
        return (
          <label key={s.id} className="pilih-sasaran__baris">
            <input
              type="radio"
              name={id}
              checked={s === kini}
              onChange={() => useGameStateStore.getState().updatePlayer(() => ({ sasaran: s.id }))}
            />
            <span>
              <strong>{s.penuh}</strong>
              <span className="wh-row__meta">{s.sebab}</span>
              <span className="wh-row__meta">{baki.length ? baki.join(" · ") : "Sedia"}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

export function PanelDin() {
  const kini = useSasaran();
  const { nama, kerja } = WATAK.din;
  return (
    <Rangka bengkel tajuk={nama} anak={kerja}>
      <KataWatak>{nasihatDin(kini)}</KataWatak>
      <PilihSasaran />
      <h3>Naik taraf gudang</h3>
      <GudangNaik />
      <KurierUpahan />
    </Rangka>
  );
}

export function PanelPenjual() {
  const player = useGameStateStore((s) => s.player);
  const vehicles = useGameStateStore((s) => s.vehicles);
  const cawangan = useGameStateStore((s) => s.career.pasukan?.cawangan ?? 0);
  const { nama, kerja } = WATAK.penjual;
  if (!player) return null;
  const model = kenderaanPameran({ player, vehicles, cawangan });
  const milik = vehicles.some((v) => v.id === model.id && v.owned);
  return (
    <Rangka bengkel tajuk={nama} anak={`${kerja} · Baki ${formatRinggit(player.money)}`}>
      <KataWatak>{sapaanPenjual(model, player, milik)}</KataWatak>
      <Dealer dahulu={model.id} />
    </Rangka>
  );
}
