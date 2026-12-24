import { BengkelPanel } from "@/bengkel/BengkelPanel";
import { pendingCargo } from "@/lib/delivery-system";
import { useOnlineWorld } from "@/lib/online-world";
import { formatRinggit } from "@/lib/utils";
import { saveBackends } from "@/save/backend";
import { saveNow } from "@/save/save-game";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { START_MINUTES } from "@/world/daytime";
import { syif } from "@/world/waktu-kerja";
import { Rangka } from "./Rangka";
import { useTamat } from "./tamat";
import { type Tempat, useTempat } from "./tempat";

const HARGA_MAKAN = 6;

export function PanelTempat() {
  const buka = useTempat((s) => s.buka);
  if (!buka) return null;
  if (buka.jenis === "bengkel") return <BengkelPanel />;
  return buka.jenis === "rumah" ? <Rumah /> : <Gerai tempat={buka} />;
}

function Rumah() {
  const malam = useGameStateStore((s) => syif(s.worldMinutes) === "malam");
  const baki = useDeliveryStore((s) => pendingCargo(s.session).length);
  return (
    <Rangka tajuk="Bilik sewa anda" anak="Flat Sri Mawar">
      <p>
        {malam
          ? "Tidur di sini untuk memulakan hari kerja yang baharu."
          : "Anda boleh tidur di sini selepas kerja tamat pukul 9 malam."}
      </p>
      {malam && baki > 0 && (
        <p className="wh-panel__note">{baki} muatan kilang dalam kenderaan anda masih boleh dihantar esok.</p>
      )}
      <button
        type="button"
        className="wh-btn wh-btn--primary wh-btn--wide"
        disabled={!malam}
        onClick={() => {
          useGameStateStore.getState().tidurKePagi();
          useTempat.setState({ buka: null, tuju: null });
          useTamat.setState({ ringkasan: null, pagi: true });
          void saveNow(saveBackends.current, Date.now());
        }}
      >
        Tidur hingga 8 pagi
      </button>
    </Rangka>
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
  return (
    <Rangka tajuk={tempat.nama} anak={online ? "Percuma dalam main bersama" : `Baki ${formatRinggit(money)}`}>
      <p>Roti canai dan teh tarik. Tenaga lari anda susut 40% lebih perlahan hingga hujung hari kerja berikutnya.</p>
      <output className="wh-panel__msg" data-empty={!sudah}>
        {sudah && "Anda kenyang. Tenaga lebih tahan esok."}
      </output>
      <button
        type="button"
        className="wh-btn wh-btn--primary wh-btn--wide"
        disabled={sudah || money < harga}
        onClick={() => useGameStateStore.getState().makan(harga)}
      >
        {online ? "Makan" : `Makan · ${formatRinggit(harga)}`}
      </button>
    </Rangka>
  );
}
