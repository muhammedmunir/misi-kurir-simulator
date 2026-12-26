import { deringTelefon } from "@/audio/sound";
import { kunciCiri } from "@/career/ciri";
import { playerState } from "@/components/3d/player/world-state";
import { Ikon } from "@/components/Ikon";
import { useMasaNotis } from "@/components/masa-notis";
import { ialahMakanan } from "@/delivery/carry";
import { MASA_MAKANAN_MS } from "@/delivery/express";
import { kenderaanPesanan, waktuPesanan } from "@/delivery/makanan";
import { pendingCargo } from "@/lib/delivery-system";
import { getar } from "@/lib/getar";
import { formatJam, formatRinggit } from "@/lib/utils";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { useEffect, useState } from "react";
import { create } from "zustand";
import { Rangka } from "./Rangka";
import { type Tawaran, kerjaDahulu, tawaran } from "./pesanan";
import { useTempat } from "./tempat";
import "./pesanan.css";

export const usePesanan = create<{ buka: boolean }>(() => ({ buka: false }));
const tutup = () => usePesanan.setState({ buka: false });

/** App hanya untuk basikal dan motor, pada waktu gerai menerima pesanan. Kurier baharu menghabiskan serahan pertamanya dahulu. */
const bolehPesan = ({ player, worldMinutes, activeVehicleId }: ReturnType<typeof useGameStateStore.getState>) =>
  (player?.successfulDeliveries ?? 0) > 0 &&
  !kunciCiri(player, "makanan") &&
  waktuPesanan(worldMinutes) &&
  kenderaanPesanan(modelOf(activeVehicleId)?.kind);

export function ButangPesanan({ disabled }: { disabled: boolean }) {
  const boleh = useGameStateStore(bolehPesan);
  if (!boleh) return null;
  return (
    <button
      type="button"
      title="Pesanan makanan"
      disabled={disabled}
      onClick={() => usePesanan.setState({ buka: true })}
    >
      <Ikon nama="gerai" />
      <span>Pesanan</span>
    </button>
  );
}

const meter = (m: number) => `${Math.round(m / 10) * 10} m`;

function Baris({ t, halang }: { t: Tawaran; halang: boolean }) {
  const diterima = useTempat((s) => s.pesanan?.gerai === t.gerai && s.pesanan.pesanan.zon.id === t.pesanan.zon.id);
  return (
    <li className="app-pesanan__baris" data-diterima={diterima || undefined}>
      <div>
        <h3>{t.gerai.nama}</h3>
        <p>
          Hantar ke {t.pesanan.zon.name}
          <small>
            {meter(t.keGerai)} ke gerai, {meter(t.pesanan.jarak)} ke rumah
          </small>
        </p>
      </div>
      <strong>{formatRinggit(t.pesanan.upah)}</strong>
      <button
        type="button"
        className={`wh-btn ${diterima ? "" : "wh-btn--primary"}`}
        disabled={halang}
        aria-label={`${diterima ? "Batal" : "Terima"}: ${t.gerai.nama} ke ${t.pesanan.zon.name}`}
        onClick={() => {
          useTempat.setState(
            diterima
              ? { pesanan: null, tuju: null }
              : { pesanan: { gerai: t.gerai, pesanan: t.pesanan }, tuju: t.gerai },
          );
          if (!diterima) tutup();
        }}
      >
        {diterima ? "Batal" : "Terima"}
      </button>
    </li>
  );
}

export function PanelPesanan() {
  const boleh = useGameStateStore(bolehPesan);
  const jam = useGameStateStore((s) => Math.floor(s.worldMinutes) % 1440);
  const nombor = useGameStateStore((s) => s.player?.totalDeliveries ?? 0);
  const dahulu = useDeliveryStore((s) => kerjaDahulu(s.session));
  // Kurier berdiri diam selagi panel terbuka, jadi jaraknya dikira sekali sahaja.
  const [dari] = useState(() => playerState.getPosition());
  return (
    <Rangka
      tajuk="Pesanan makanan"
      anak={`${formatJam(jam)} · Tambah 50% jika sampai dalam ${MASA_MAKANAN_MS / 60_000} minit`}
      onTutup={tutup}
      telefon
    >
      {!boleh && <p className="wh-panel__note">Gerai sudah berhenti menerima pesanan. Buka semula malam esok.</p>}
      {boleh && dahulu && <p className="wh-panel__note">{dahulu}</p>}
      {boleh && (
        <ul className="app-pesanan">
          {tawaran(dari, nombor).map((t) => (
            <Baris key={`${t.gerai.nama}-${t.pesanan.zon.id}`} t={t} halang={dahulu !== null} />
          ))}
        </ul>
      )}
    </Rangka>
  );
}

const TEKS = {
  buka: "Pesanan makanan dibuka",
  lagi: "Pesanan seterusnya sudah masuk",
};

/** Telefon berbunyi apabila pesanan dibuka semasa bermain, dan apabila satu hantaran makanan selesai. */
export function NotisPesanan() {
  const [papar, setPapar] = useState<keyof typeof TEKS>();
  useEffect(() => {
    let lama = bolehPesan(useGameStateStore.getState());
    let waktu = waktuPesanan(useGameStateStore.getState().worldMinutes);
    const henti = useGameStateStore.subscribe((s) => {
      const kini = bolehPesan(s);
      const buka = waktuPesanan(s.worldMinutes);
      // Menukar kepada basikal pada tengah malam tidak membunyikan telefon; hanya pukul 7 yang berbunyi.
      if (kini && !lama && buka && !waktu) {
        deringTelefon();
        getar("panggil");
        setPapar("buka");
      }
      if (waktu && !buka) {
        const { pesanan, tuju } = useTempat.getState();
        if (pesanan) useTempat.setState({ pesanan: null, tuju: tuju === pesanan.gerai ? null : tuju });
        setPapar(undefined);
      }
      lama = kini;
      waktu = buka;
    });
    // Stor mengosongkan muatan selepas serahan dikira, jadi hantaran diingat sehingga kurier benar-benar lapang.
    let menghantar = false;
    const hentiSerah = useDeliveryStore.subscribe(({ session }) => {
      if (pendingCargo(session).some(ialahMakanan)) menghantar = true;
      else if (menghantar && session.phase === "idle") {
        menghantar = false;
        if (bolehPesan(useGameStateStore.getState())) setPapar("lagi");
      }
    });
    // Senarai yang dibuka terus dari butang Telefon juga menjawab notis ini.
    const hentiPanel = usePesanan.subscribe((s) => {
      if (s.buka) setPapar(undefined);
    });
    return () => {
      henti();
      hentiSerah();
      hentiPanel();
    };
  }, []);
  const kelihatan = useMasaNotis(papar, setPapar, 9000);
  if (!kelihatan) return null;
  return (
    <output className="notis notis--waktu">
      {TEKS[kelihatan]}
      <button
        type="button"
        className="notis__tekan"
        onClick={() => {
          setPapar(undefined);
          usePesanan.setState({ buka: true });
        }}
      >
        Lihat
      </button>
    </output>
  );
}
