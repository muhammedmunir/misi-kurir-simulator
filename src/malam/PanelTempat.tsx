import { PanelAcara } from "@/acara/PanelAcara";
import { BengkelPanel } from "@/bengkel/BengkelPanel";
import { PanelBantuan } from "@/bengkel/PanelBantuan";
import { PanelDin, PanelPenjual } from "@/career/PanelWatak";
import { CIRI } from "@/career/ciri";
import { kirimanDari } from "@/cerita/cerita";
import { MASA_MAKANAN_MS } from "@/delivery/express";
import { kenderaanPesanan, waktuPesanan, waktuPesananTeks } from "@/delivery/makanan";
import { PanelRupa } from "@/kedai-rupa/PanelRupa";
import { SetRupa } from "@/kedai-rupa/SetRupa";
import { pendingCargo, zoneById } from "@/lib/delivery-system";
import { useOnlineWorld } from "@/lib/online-world";
import { formatRinggit } from "@/lib/utils";
import { saveBackends } from "@/save/backend";
import { saveNow } from "@/save/save-game";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { START_MINUTES } from "@/world/daytime";
import { namaPenerima } from "@/world/premises";
import { menerima, syif } from "@/world/waktu-kerja";
import { Rangka } from "./Rangka";
import { kunciMakanan, pesananGerai } from "./pesanan";
import { useTamat } from "./tamat";
import { type Tempat, useTempat } from "./tempat";

const HARGA_MAKAN = 6;

export function PanelTempat() {
  const buka = useTempat((s) => s.buka);
  if (!buka) return null;
  if (buka.jenis === "bengkel") return <BengkelPanel />;
  if (buka.jenis === "bantuan") return <PanelBantuan />;
  if (buka.jenis === "gunting" || buka.jenis === "butik") return <PanelRupa jenis={buka.jenis} />;
  if (buka.jenis === "din") return <PanelDin />;
  if (buka.jenis === "penjual") return <PanelPenjual />;
  if (buka.jenis === "acara") return <PanelAcara diSini />;
  if (buka.jenis === "kiriman") return <AmbilKiriman tempat={buka} />;
  return buka.jenis === "rumah" ? <Rumah /> : <Gerai tempat={buka} />;
}

function AmbilKiriman({ tempat }: { tempat: Tempat }) {
  const zon = tempat.zon ?? "";
  const buka = useGameStateStore((s) => menerima(zon, s.worldMinutes));
  const lapang = useDeliveryStore((s) => s.session.phase === "idle");
  const kiriman = kirimanDari(zon);
  if (!kiriman) return null;
  const halangan = !buka
    ? "Alamat ini menerima tetamu dari 8 pagi hingga 8 malam."
    : !lapang
      ? "Selesaikan parsel gudang dahulu."
      : null;
  return (
    <Rangka tajuk={tempat.nama} anak={zoneById(zon)?.name}>
      <p>
        {kiriman.barang} untuk {namaPenerima(kiriman.ke)} di {zoneById(kiriman.ke)?.name}.
      </p>
      {halangan && <p className="wh-panel__note">{halangan}</p>}
      <button
        type="button"
        className="wh-btn wh-btn--primary wh-btn--wide"
        disabled={halangan !== null}
        onClick={() => useDeliveryStore.getState().ambilKiriman(zon, Date.now())}
      >
        Ambil kiriman · {formatRinggit(kiriman.upah)}
      </button>
    </Rangka>
  );
}

function Rumah() {
  const malam = useGameStateStore((s) => syif(s.worldMinutes) === "malam");
  const baki = useDeliveryStore((s) => pendingCargo(s.session).length);
  const makanan = useDeliveryStore((s) => pendingCargo(s.session).some((p) => p.makanan));
  return (
    <Rangka tajuk="Bilik sewa anda" anak="Flat Sri Mawar">
      <p>
        {malam
          ? "Tidur di sini untuk memulakan hari kerja yang baharu."
          : "Anda boleh tidur di sini selepas kerja tamat pukul 9 malam."}
      </p>
      {makanan && <p className="wh-panel__note">Selesaikan hantaran anda dahulu.</p>}
      {malam && baki > 0 && !makanan && (
        <p className="wh-panel__note">{baki} muatan kilang dalam kenderaan anda masih boleh dihantar esok.</p>
      )}
      <button
        type="button"
        className="wh-btn wh-btn--primary wh-btn--wide"
        disabled={!malam || makanan}
        onClick={() => {
          useGameStateStore.getState().tidurKePagi();
          useTempat.setState({ buka: null, tuju: null });
          useTamat.setState({ ringkasan: null, pagi: true });
          void saveNow(saveBackends.current, Date.now());
        }}
      >
        Tidur hingga 8 pagi
      </button>
      <SetRupa pilih={(kod) => useGameStateStore.getState().pakaiRupa(kod)} bolehSimpan />
    </Rangka>
  );
}

const useBolehPesanan = () =>
  useGameStateStore(
    (s) =>
      !kunciMakanan(s.player) && waktuPesanan(s.worldMinutes) && kenderaanPesanan(modelOf(s.activeVehicleId)?.kind),
  );

function PesananMakanan({ tempat }: { tempat: Tempat }) {
  const buka = useGameStateStore((s) => waktuPesanan(s.worldMinutes));
  const jenis = useGameStateStore((s) => modelOf(s.activeVehicleId)?.kind);
  const nombor = useGameStateStore((s) => s.player?.totalDeliveries ?? 0);
  const lapang = useDeliveryStore((s) => s.session.phase === "idle");
  const diterima = useTempat((s) => (s.pesanan?.gerai === tempat ? s.pesanan.pesanan : null));
  const pesanan = diterima ?? pesananGerai(tempat, nombor);
  const kunci = useGameStateStore((s) => kunciMakanan(s.player));
  const halangan = kunci
    ? `Kerja ini dibuka pada Lv.${CIRI.makanan.level}.`
    : !buka
      ? `Pesanan dibuka ${waktuPesananTeks()}.`
      : !kenderaanPesanan(jenis)
        ? "Pesanan makanan untuk basikal dan motor sahaja."
        : !lapang
          ? "Selesaikan parsel gudang dahulu."
          : null;
  return (
    <section className="pesanan">
      <h3>{diterima ? "Pesanan anda sudah siap" : "Hantar makanan"}</h3>
      <p>
        {halangan ??
          `${pesanan.zon.name}, ${Math.round(pesanan.jarak / 10) * 10} m. Upah ${formatRinggit(pesanan.upah)}, tambah 50% jika sampai dalam ${MASA_MAKANAN_MS / 60_000} minit.`}
      </p>
      {!halangan && (
        <button
          type="button"
          className="wh-btn wh-btn--primary wh-btn--wide"
          onClick={() => useDeliveryStore.getState().ambilMakanan(pesanan, tempat.nama, Date.now())}
        >
          Ambil pesanan
        </button>
      )}
    </section>
  );
}

function Gerai({ tempat }: { tempat: Tempat }) {
  const online = useOnlineWorld((s) => s.active);
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  // Syarat yang sama dengan makan() dalam stor: makan semula tidak memanjangkan kesan.
  const sudah = useGameStateStore(
    ({ career, worldMinutes }) => (career.kenyang ?? -1) >= career.day + (worldMinutes >= START_MINUTES ? 1 : 0),
  );
  const harga = online ? 0 : HARGA_MAKAN;
  const adaPesanan = useBolehPesanan() && !online;
  return (
    <Rangka tajuk={tempat.nama} anak={online ? "Percuma dalam main bersama" : `Baki ${formatRinggit(money)}`}>
      {!online && <PesananMakanan tempat={tempat} />}
      <section className="pesanan">
        <h3>Makan di sini</h3>
        <p>Roti canai dan teh tarik. Tenaga lari anda susut 40% lebih perlahan hingga hujung hari kerja berikutnya.</p>
        <output className="wh-panel__msg" data-empty={!sudah}>
          {sudah && "Anda kenyang. Tenaga lebih tahan esok."}
        </output>
        <button
          type="button"
          className={`wh-btn wh-btn--wide ${adaPesanan ? "" : "wh-btn--primary"}`}
          disabled={sudah || money < harga}
          onClick={() => useGameStateStore.getState().makan(harga)}
        >
          {online ? "Makan" : `Makan · ${formatRinggit(harga)}`}
        </button>
      </section>
    </Rangka>
  );
}
