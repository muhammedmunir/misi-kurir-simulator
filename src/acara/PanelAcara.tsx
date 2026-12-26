import { Ikon } from "@/components/Ikon";
import { pendingCargo } from "@/lib/delivery-system";
import { useOnlineWorld } from "@/lib/online-world";
import { formatRinggit } from "@/lib/utils";
import { Rangka } from "@/malam/Rangka";
import { dataran, useTempat } from "@/malam/tempat";
import { IsiMinggu, useMingguAktif } from "@/minggu/PanelMinggu";
import { ACARA_MINGGU, mingguAktif } from "@/minggu/minggu";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { useTutorial } from "@/tutorial/simpanan";
import { namaPenerima } from "@/world/premises";
import { create } from "zustand";
import {
  ALAMAT_ACARA,
  type Acara,
  JUMLAH_ACARA,
  acaraKini,
  alamatSeterusnya,
  kemajuanAcara,
  namaKenangan,
} from "./acara";
import "./acara.css";

/**
 * Panel acara dalam telefon kurier; di Dataran panel yang sama dibuka melalui `useTempat`.
 * `minggu` memaparkan acara hujung minggu sahaja, apabila dibuka daripada notisnya semasa musim.
 */
export const useAcara = create<{ buka: boolean; minggu: boolean }>(() => ({ buka: false, minggu: false }));
const tutup = () => useAcara.setState({ buka: false, minggu: false });

const useKemajuan = (acara: Acara) => {
  const career = useGameStateStore((s) => s.career);
  return kemajuanAcara(career, acara.musim);
};

/** Acara dimainkan solo, selepas tutorial, dan butangnya hilang apabila acara tamat. */
export function useAcaraAktif(): Acara | null {
  const online = useOnlineWorld((s) => s.active);
  const belajar = useTutorial((s) => s.mula && !s.selesai);
  const acara = acaraKini();
  const tamat = useGameStateStore((s) => !!acara && kemajuanAcara(s.career, acara.musim).tamat === true);
  return online || belajar || tamat ? null : acara;
}

export function ButangAcara({ disabled }: { disabled: boolean }) {
  const acara = useAcaraAktif();
  const minggu = useMingguAktif();
  const tajuk = acara?.tajuk ?? (minggu && ACARA_MINGGU[minggu.jenis].tajuk);
  if (!tajuk) return null;
  return (
    <button type="button" title={tajuk} disabled={disabled} onClick={() => useAcara.setState({ buka: true })}>
      <Ikon nama="hadiah" />
      <span>Acara</span>
    </button>
  );
}

function Isi({ acara, diSini }: { acara: Acara; diSini: boolean }) {
  const kemajuan = useKemajuan(acara);
  const lapang = useDeliveryStore((s) => s.session.phase === "idle");
  const dibawa = useDeliveryStore((s) => pendingCargo(s.session).filter((p) => p.acara).length);
  const semua = kemajuan.siap.length >= JUMLAH_ACARA;
  const seterusnya = alamatSeterusnya(kemajuan.siap);
  const halangan = dibawa
    ? `Hantar ${dibawa} ${acara.barang} yang anda bawa dahulu.`
    : !lapang
      ? "Selesaikan parsel gudang dahulu."
      : null;
  const tunjuk = () => {
    useTempat.setState({ tuju: dataran() });
    tutup();
  };
  return (
    <div className="acara">
      <div>
        {(!diSini || semua) && <p>{kemajuan.tamat ? acara.tutup.siap : semua ? acara.tutup.ayat : acara.ajakan}</p>}
        <p className="acara__hadiah">
          <Ikon nama="hadiah" saiz={18} />
          <span>
            {kemajuan.tamat ? "Anda menerima " : "Ganjaran: "}
            {formatRinggit(acara.hadiah.wang)}, {acara.hadiah.nama}
            {kemajuan.tamat ? ". Pakai corak itu di Bengkel Motor Raju." : ` dan kenangan ${namaKenangan(kemajuan.id)}`}
          </span>
        </p>
      </div>
      <div>
        <p className="acara__kira">
          {kemajuan.siap.length} daripada {JUMLAH_ACARA} {acara.kira}
        </p>
        <ol className="acara__lampu">
          {ALAMAT_ACARA.map((z) => {
            const siap = kemajuan.siap.includes(z.id);
            return (
              <li key={z.id} data-siap={siap || undefined}>
                <span>
                  {namaPenerima(z.id)}
                  {siap && <span className="acara__dibaca">, sudah sampai</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      {!kemajuan.tamat && (
        <div className="acara__tindakan">
          {!semua && diSini && !halangan && (
            <p>
              Perjalanan ini: {seterusnya.map((z) => namaPenerima(z.id)).join(", ")}. Upah {formatRinggit(acara.upah)}{" "}
              setiap satu.
            </p>
          )}
          {!semua && halangan && <p className="wh-panel__note">{halangan}</p>}
          {diSini ? (
            <button
              type="button"
              className="wh-btn wh-btn--primary wh-btn--wide"
              disabled={!semua && halangan !== null}
              onClick={() => {
                if (semua) useGameStateStore.getState().tamatAcara();
                else useDeliveryStore.getState().ambilAcara(Date.now());
              }}
            >
              {semua ? acara.tutup.butang : `${acara.butang} (${seterusnya.length})`}
            </button>
          ) : (
            (semua || !halangan) && (
              <button type="button" className="wh-btn wh-btn--primary wh-btn--wide" onClick={tunjuk}>
                Tunjuk jalan ke {acara.tempat}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

export function PanelAcara({ diSini = false }: { diSini?: boolean }) {
  const musim = useAcaraAktif();
  const minggu = diSini ? null : mingguAktif();
  const mingguSahaja = useAcara((s) => s.minggu);
  if (minggu && (!musim || mingguSahaja))
    return (
      <Rangka tajuk={ACARA_MINGGU[minggu.jenis].tajuk} anak="Acara hujung minggu" onTutup={tutup} telefon>
        <IsiMinggu kini={minggu} />
      </Rangka>
    );
  const acara = acaraKini();
  if (!acara) return null;
  return (
    <Rangka
      tajuk={acara.tajuk}
      anak={diSini ? "Dataran" : `${acara.tempat} di Dataran, sebelah gudang`}
      bengkel={diSini}
      {...(!diSini && { onTutup: tutup, telefon: true })}
    >
      <Isi acara={acara} diSini={diSini} />
      {minggu && <IsiMinggu kini={minggu} bertajuk />}
    </Rangka>
  );
}
