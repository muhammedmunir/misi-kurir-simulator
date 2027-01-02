import { Ikon } from "@/components/Ikon";
import { zoneById } from "@/lib/delivery-system";
import { formatRinggit } from "@/lib/utils";
import { Rangka } from "@/malam/Rangka";
import { kirimanDi, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { namaPenerima } from "@/world/premises";
import { useMemo } from "react";
import { create } from "zustand";
import { type Mesej, mesejMenunggu } from "./cerita";
import "./mesej.css";

export const useMesej = create<{ buka: boolean }>(() => ({ buka: false }));
const tutup = () => useMesej.setState({ buka: false });

/** Kiriman yang sudah diterima tidak ditawarkan lagi; ia menunggu di pintu penghantarnya. */
function useMenunggu(): Mesej[] {
  const langganan = useGameStateStore((s) => s.career.langganan);
  const cerita = useGameStateStore((s) => s.career.cerita);
  const diterima = useTempat((s) => s.kiriman?.zon);
  const dibawa = useDeliveryStore((s) => s.session.cargo.find((p) => p.khas && p.status !== "delivered")?.khas);
  return useMemo(
    () => mesejMenunggu(langganan, cerita).filter((m) => !m.kiriman || (m.dari !== diterima && m.dari !== dibawa)),
    [langganan, cerita, diterima, dibawa],
  );
}

export function ButangMesej({ disabled }: { disabled: boolean }) {
  const bil = useMenunggu().length;
  if (!bil) return null;
  return (
    <button type="button" title="Mesej pelanggan" disabled={disabled} onClick={() => useMesej.setState({ buka: true })}>
      <Ikon nama="mesej" />
      <span>Mesej {bil}</span>
    </button>
  );
}

export function PanelMesej() {
  const menunggu = useMenunggu();
  const sibuk = useTempat((s) => s.kiriman !== null);
  const m = menunggu[0];
  if (!m)
    return (
      <Rangka tajuk="Mesej" onTutup={tutup} telefon>
        <p>Tiada mesej baharu. Pelanggan menulis selepas anda beberapa kali menghantar ke alamat mereka.</p>
      </Rangka>
    );
  const { kiriman } = m;
  const balas = () => {
    if (kiriman) {
      const tempat = kirimanDi(m.dari, m.nama);
      useTempat.setState({ kiriman: tempat, tuju: tempat });
      tutup();
      return;
    }
    useGameStateStore.getState().tamatBab(m.dari, m.hadiah);
    if (menunggu.length === 1) tutup();
  };
  return (
    <Rangka
      tajuk={m.nama}
      anak={`${zoneById(m.dari)?.name ?? ""}${menunggu.length > 1 ? ` · ${menunggu.length - 1} mesej lagi` : ""}`}
      onTutup={tutup}
      telefon
    >
      <blockquote className="mesej__isi">{m.mesej}</blockquote>
      {kiriman && (
        <p>
          {kiriman.barang} untuk {namaPenerima(kiriman.ke)} di {zoneById(kiriman.ke)?.name}. Upah{" "}
          {formatRinggit(kiriman.upah)}, tambah 50% jika sampai dalam 3 minit selepas diambil.
        </p>
      )}
      {m.hadiah && <p>{formatRinggit(m.hadiah)} disertakan.</p>}
      {kiriman && sibuk && <p className="wh-panel__note">Ambil kiriman yang sudah anda terima dahulu.</p>}
      <button
        type="button"
        className="wh-btn wh-btn--primary wh-btn--wide"
        disabled={!!kiriman && sibuk}
        onClick={balas}
      >
        {m.balas}
      </button>
    </Rangka>
  );
}
