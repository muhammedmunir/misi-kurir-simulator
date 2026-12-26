/** Acara hujung minggu dalam panel Acara, dan notis kecilnya sekali sehari. */
import { useAcara } from "@/acara/PanelAcara";
import { HAD_GOTONG, peringkatDicapai } from "@/bersama/gotong";
import { useMasaNotis } from "@/components/masa-notis";
import { formatRinggit } from "@/lib/utils";
import { PASAR, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { useTutorial } from "@/tutorial/simpanan";
import { musimKini } from "@/world/musim";
import { useEffect, useState } from "react";
import { type MingguIni, mingguDepan } from "./giliran";
import { selaraskanGotong, useGotong } from "./gotong-klien";
import { ACARA_MINGGU, SYARAT_GOTONG, idMinggu, kemajuanMinggu, mingguAktif, mingguSelesai } from "./minggu";

/** Acara yang masih boleh dimainkan; `null` selepas semua bonus diterima. */
export function useMingguAktif(): MingguIni | null {
  useTutorial((s) => s.mula && !s.selesai);
  const kini = mingguAktif();
  const selesai = useGameStateStore((s) => !!kini && mingguSelesai(kemajuanMinggu(s.career, kini), kini));
  return selesai ? null : kini;
}

function Bandar({ siap }: { siap: number }) {
  const { keadaan, jumlah, kurier } = useGotong();
  useEffect(() => void selaraskanGotong(), []);
  return (
    <>
      <p className="acara__kira">
        {keadaan === "ada" ? `${jumlah} hantaran daripada ${kurier} kurier` : "Kiraan bandar"}
      </p>
      <p>
        Sumbangan anda: {siap}
        {siap >= HAD_GOTONG ? " (had setiap kurier)" : ""}.{" "}
        {siap < SYARAT_GOTONG && `Tinggal ${SYARAT_GOTONG - siap} lagi untuk berkongsi hadiah.`}
      </p>
      {keadaan === "luar" && (
        <p className="wh-panel__note">
          Pelayan tidak dapat dihubungi. Sumbangan anda disimpan dan dihantar apabila talian kembali.
        </p>
      )}
      {keadaan === "memuat" && <p className="wh-panel__note">Mengambil kiraan bandar…</p>}
    </>
  );
}

export function IsiMinggu({ kini, bertajuk }: { kini: MingguIni; bertajuk?: boolean }) {
  const acara = ACARA_MINGGU[kini.jenis];
  const career = useGameStateStore((s) => s.career);
  const k = kemajuanMinggu(career, kini);
  const bandar = useGotong((s) => (s.minggu === kini.minggu ? s.jumlah : 0));
  const gotong = kini.jenis === "gotong";
  const dicapai = gotong ? Math.max(k.dibayar, peringkatDicapai(bandar)) : k.dibayar;
  return (
    <section className="acara minggu" aria-label={acara.tajuk}>
      <div>
        {bertajuk && <h3>{acara.tajuk}</h3>}
        <p>{acara.ajakan}</p>
      </div>
      <div>
        {gotong ? (
          <Bandar siap={k.siap} />
        ) : (
          <p className="acara__kira">
            {k.siap} {acara.kira}
          </p>
        )}
        <ol className="acara__lampu">
          {acara.tahap.map((t, i) => (
            <li key={t.perlu} data-siap={i < dicapai || undefined}>
              <span>
                {t.perlu} hantaran
                <small>{formatRinggit(t.wang)}</small>
                {i < dicapai && <span className="acara__dibaca">, sudah dicapai</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <p className="wh-panel__note">
        Hingga Ahad tengah malam. Hujung minggu depan: {ACARA_MINGGU[mingguDepan(Date.now())].tajuk}.
      </p>
      {kini.jenis === "pasar" && (
        <button
          type="button"
          className="wh-btn wh-btn--primary wh-btn--wide"
          onClick={() => {
            useTempat.setState({ tuju: PASAR });
            useAcara.setState({ buka: false, minggu: false });
          }}
        >
          Tunjuk jalan ke Pasar Malam
        </button>
      )}
    </section>
  );
}

const KUNCI = "mks-minggu";
const hariIni = () => new Date().toDateString();
function sudahDiumum(id: string): boolean {
  try {
    return localStorage.getItem(KUNCI) === `${id} ${hariIni()}`;
  } catch {
    return false;
  }
}

/** Sekali sehari. Notis musim didahulukan, jadi yang ini menunggu sehingga ia hilang. */
export function NotisMinggu({ halang }: { halang: boolean }) {
  const kini = useMingguAktif();
  const id = kini && idMinggu(kini);
  const [papar, setPapar] = useState<true>();
  useEffect(() => {
    if (!id || sudahDiumum(id)) return;
    const buka = window.setTimeout(
      () => {
        try {
          localStorage.setItem(KUNCI, `${id} ${hariIni()}`);
        } catch {
          // Storan disekat: notis muncul sekali setiap lawatan.
        }
        setPapar(true);
      },
      musimKini() ? 17_000 : 2_500,
    );
    return () => window.clearTimeout(buka);
  }, [id]);
  const kelihatan = useMasaNotis(papar, setPapar, 9_000);
  if (!kelihatan || !kini) return null;
  return (
    <output className="notis notis--waktu">
      {ACARA_MINGGU[kini.jenis].notis}
      <button
        type="button"
        className="notis__tekan"
        aria-label={`Lihat acara ${ACARA_MINGGU[kini.jenis].tajuk}`}
        disabled={halang}
        onClick={() => {
          setPapar(undefined);
          useAcara.setState({ buka: true, minggu: true });
        }}
      >
        Lihat
      </button>
    </output>
  );
}

/** Sumbangan dihantar apabila muatan habis atau halaman kembali kelihatan, bukan bagi setiap parsel. */
export function SelarasGotong() {
  useEffect(() => {
    const hantar = () => void selaraskanGotong();
    // Permulaan permainan sudah sibuk; kiraan bandar boleh menunggu.
    const mula = window.setTimeout(hantar, 8_000);
    let lama = useDeliveryStore.getState().session.phase;
    const henti = useDeliveryStore.subscribe(({ session }) => {
      if (session.phase !== lama && ["returning", "complete", "idle"].includes(session.phase)) hantar();
      lama = session.phase;
    });
    const nampak = () => document.visibilityState === "visible" && hantar();
    document.addEventListener("visibilitychange", nampak);
    return () => {
      window.clearTimeout(mula);
      henti();
      document.removeEventListener("visibilitychange", nampak);
    };
  }, []);
  return null;
}
