import { SOLO_START } from "@/components/3d/player/new-game-start";
import { restoreWorld } from "@/components/3d/player/world-state";
import { onlineUrl, padamKemajuanOnline } from "@/lib/online-client";
import { adaIdentiti, terpautGoogle } from "@/lib/online-identity";
import { saveBackends } from "@/save/backend";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { lupakanAsal, usePentas } from "@/store/pentas";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/** Padam simpanan dan permainan dalam memori. Tetapan audio dan paparan milik peranti kekal. */
async function padamPermainan() {
  await saveBackends.current.clear();
  lupakanAsal();
  useGameStateStore.getState().resetGame();
  useDeliveryStore.getState().reset();
  if (!usePentas.getState().aktif) restoreWorld(SOLO_START);
}

function TanyaPadam({
  tajuk,
  isi,
  onBatal,
  onPadam,
}: { tajuk: string; isi: string; onBatal: () => void; onPadam: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const batal = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    batal.current?.focus();
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      className="replace-confirm"
      role="alertdialog"
      aria-labelledby="padam-tajuk"
      aria-describedby="padam-isi"
      onClose={onBatal}
    >
      <h2 id="padam-tajuk">{tajuk}</h2>
      <p id="padam-isi">{isi}</p>
      <div className="replace-confirm__actions">
        <button ref={batal} type="button" className="wh-btn" onClick={onBatal}>
          Batal
        </button>
        <button type="button" className="wh-btn wh-btn--bahaya" onClick={onPadam}>
          Padam
        </button>
      </div>
    </dialog>,
    document.body,
  );
}

export function PadamData() {
  const adaMemori = useGameStateStore((s) => s.player !== null);
  const [ada, setAda] = useState(adaMemori);
  const [tanya, setTanya] = useState(false);
  const [mesej, setMesej] = useState("");
  useEffect(() => {
    let hidup = true;
    saveBackends.current.read().then(
      (d) => hidup && setAda((a) => a || d != null),
      () => {},
    );
    return () => {
      hidup = false;
    };
  }, []);
  return (
    <>
      <div className="tetap">
        <span>
          Data permainan
          <small>
            {ada
              ? "Kurier, wang, kenderaan dan kemajuan pada peranti ini."
              : "Tiada permainan disimpan pada peranti ini."}
          </small>
        </span>
        <button
          type="button"
          className="wh-btn wh-btn--bahaya"
          aria-label="Padam data permainan"
          disabled={!ada}
          onClick={() => setTanya(true)}
        >
          Padam
        </button>
      </div>
      {mesej && <output className="wh-panel__msg">{mesej}</output>}
      {tanya && (
        <TanyaPadam
          tajuk="Padam permainan ini?"
          isi={
            terpautGoogle()
              ? "Permainan pada peranti ini akan hilang. Simpanan Google anda kekal dan akan dibuka semula di menu; untuk membuangnya juga, padam kemajuan online."
              : adaIdentiti()
                ? "Permainan pada peranti ini akan hilang. Tahap, wang dan kenderaan main bersama kekal; untuk membuangnya juga, padam kemajuan online."
                : "Kurier, wang, kenderaan dan kemajuan akan hilang. Ini tidak boleh dibatalkan."
          }
          onBatal={() => setTanya(false)}
          onPadam={() => {
            setTanya(false);
            padamPermainan().then(
              () => {
                setAda(false);
                setMesej("Data permainan dipadam.");
              },
              () => setMesej("Data tidak dapat dipadam. Tutup tab permainan lain dan cuba lagi."),
            );
          }}
        />
      )}
    </>
  );
}

/** Rekod pada pelayan; hanya muncul apabila peranti ini pernah bermain online. */
export function PadamOnline() {
  const [ada, setAda] = useState(adaIdentiti);
  const [tanya, setTanya] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [mesej, setMesej] = useState("");
  if (!onlineUrl() || (!ada && !mesej)) return null;
  return (
    <>
      <div className="tetap">
        <span>
          Kemajuan online
          <small>
            Simpanan Google, wang, tahap, kenderaan, kod pemulihan dan nama anda pada papan pendahulu. Permainan pada
            peranti ini tidak terjejas.
          </small>
        </span>
        <button
          type="button"
          className="wh-btn wh-btn--bahaya"
          aria-label="Padam kemajuan online"
          disabled={!ada || sibuk}
          onClick={() => {
            setMesej("");
            setTanya(true);
          }}
        >
          {sibuk ? "Memadam…" : "Padam"}
        </button>
      </div>
      {mesej && <output className="wh-panel__msg">{mesej}</output>}
      {tanya && (
        <TanyaPadam
          tajuk="Padam kemajuan online?"
          isi="Rekod anda pada pelayan akan hilang dan kod pemulihan tidak lagi berfungsi. Ini tidak boleh dibatalkan."
          onBatal={() => setTanya(false)}
          onPadam={async () => {
            setTanya(false);
            setSibuk(true);
            const ralat = await padamKemajuanOnline();
            setSibuk(false);
            setAda(adaIdentiti());
            setMesej(ralat ?? "Kemajuan online dipadam daripada pelayan.");
          }}
        />
      )}
    </>
  );
}
