import { ingatWatak } from "@/data/watak-online";
import { idKlienGoogle } from "@/lib/akaun-google";
import { ringkasSimpanan, useAwan } from "@/lib/awan";
import { bukaPermainanLama, keluarGoogle } from "@/lib/awan-urus";
import { onlineUrl } from "@/lib/online-client";
import { terpautGoogle } from "@/lib/online-identity";
import { TEMPOH_LAMA_MS, bacaLama } from "@/lib/simpanan-lama";
import { formatRinggit } from "@/lib/utils";
import { saveBackends } from "@/save/backend";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { Scene } from "@/types/scene";
import { useEffect, useState } from "react";
import { AkaunGoogle } from "./AkaunGoogle";
import { Helaian } from "./Helaian";
import { PulihKemajuan } from "./OnlineKemajuan";
import { PadamData, PadamOnline } from "./PadamKemajuan";
import { Pautan } from "./Pautan";
import { waktuSimpan } from "./PilihPermainan";
import "./akaun.css";

function StatusGoogle() {
  const { sebab, masa, konflik } = useAwan();
  return (
    <div className="akaun__status">
      <strong>
        {sebab === "versi"
          ? "Permainan perlu dikemas kini"
          : sebab === "keluar"
            ? "Log masuk semula diperlukan"
            : konflik
              ? "Pilih satu permainan dahulu"
              : masa
                ? `Disimpan ${waktuSimpan(masa)}`
                : "Belum ada simpanan"}
      </strong>
      <p>
        {sebab === "versi"
          ? "Simpanan anda ditulis oleh versi yang lebih baharu. Muat semula halaman ini untuk membukanya."
          : sebab === "keluar"
            ? "Akaun ini dibuka di banyak peranti lain, jadi peranti ini tidak lagi menyimpan ke dalamnya."
            : konflik
              ? "Akaun dan peranti ini memegang permainan berlainan. Permainan di sini belum disimpan ke Google; pilih satu di menu utama."
              : "Permainan disimpan setiap dua minit semasa anda bermain, dan apabila anda keluar ke menu."}
      </p>
    </div>
  );
}

/** Permainan yang tidak dipilih semasa menyambung akaun. Membukanya menukar tempat kedua-dua permainan. */
function PermainanLama() {
  const awan = useAwan();
  const [lama, setLama] = useState(() => bacaLama());
  const [sibuk, setSibuk] = useState(false);
  const [mesej, setMesej] = useState("");
  // Log masuk pada skrin ini juga boleh menyimpan permainan lama.
  // biome-ignore lint/correctness/useExhaustiveDependencies: keadaan akaun ialah isyarat untuk membaca semula.
  useEffect(() => setLama(bacaLama()), [awan]);
  if (!lama && !mesej) return null;
  const r = lama && ringkasSimpanan(lama.simpanan);
  return (
    <>
      {r && lama && (
        <div className="tetap">
          <span>
            {`Permainan lama: ${r.nama}`}
            <small>
              {`Hari ${r.hari + 1}, tahap ${r.tahap}, ${formatRinggit(r.wang)}. Disimpan pada peranti ini hingga ${waktuSimpan(lama.pada + TEMPOH_LAMA_MS)}.`}
            </small>
          </span>
          <button
            type="button"
            className="wh-btn"
            disabled={sibuk}
            onClick={async () => {
              setSibuk(true);
              const ok = await bukaPermainanLama();
              setSibuk(false);
              setLama(bacaLama());
              setMesej(
                ok
                  ? "Permainan lama dibuka. Permainan yang tadi kini disimpan di sini."
                  : "Permainan lama tidak dapat dibuka. Tutup tab permainan lain dan cuba lagi.",
              );
            }}
          >
            {sibuk ? "Membuka…" : "Buka semula"}
          </button>
        </div>
      )}
      {mesej && <output className="wh-panel__msg">{mesej}</output>}
    </>
  );
}

/** Semua tentang pemain dan kemajuannya di satu tempat: Google, kod pemulihan, permainan baharu dan pemadaman. */
export function PanelProfil() {
  const navigate = useSceneStore((s) => s.navigate);
  const dalamMemori = useGameStateStore((s) => s.player !== null);
  const [diPeranti, setDiPeranti] = useState(false);
  const ada = dalamMemori || diPeranti;
  const [terpaut, setTerpaut] = useState(terpautGoogle);
  const [sibuk, setSibuk] = useState(false);
  const [keluar, setKeluar] = useState(false);
  const [pulihan, setPulihan] = useState(0);
  useEffect(() => {
    let hidup = true;
    saveBackends.current
      .read()
      .then((simpanan) => hidup && setDiPeranti(simpanan != null))
      .catch(() => {});
    return () => {
      hidup = false;
    };
  }, []);
  return (
    <Helaian tajuk="Profil" onKembali={() => navigate(Scene.MENU)}>
      {idKlienGoogle() && (
        <>
          {terpaut && <StatusGoogle key={pulihan} />}
          {!terpaut && (
            <p className="akaun__hadiah">Hadiah simpan: corak topi Cop pos, percuma untuk dipakai di bengkel.</p>
          )}
          {keluar && !terpaut && <output>Anda sudah log keluar. Permainan pada peranti ini masih ada.</output>}
          <AkaunGoogle key={`${keluar}-${pulihan}`} skrin onTerpaut={() => setTerpaut(true)} />
          {terpaut && (
            <button type="button" className="wh-btn wh-btn--primary" onClick={() => navigate(Scene.MENU)}>
              Ke menu utama
            </button>
          )}
          {terpaut && (
            <button
              type="button"
              className="wh-btn wh-btn--ghost"
              disabled={sibuk}
              onClick={async () => {
                setSibuk(true);
                await keluarGoogle();
                setSibuk(false);
                setTerpaut(false);
                setKeluar(true);
              }}
            >
              {sibuk ? "Menyimpan…" : "Log keluar pada peranti ini"}
            </button>
          )}
          <p className="nota">
            Baca <Pautan ke="privasi">Dasar Privasi</Pautan> untuk data yang disimpan.
          </p>
        </>
      )}
      <section className="tetap__bahagian">
        <h3>Permainan</h3>
        {ada && (
          <div className="tetap">
            <span>
              Kurier baharu
              <small>Anda akan ditanya sebelum permainan sekarang diganti.</small>
            </span>
            <button type="button" className="wh-btn" onClick={() => navigate(Scene.LOAD_SAVE)}>
              Permainan Baru
            </button>
          </div>
        )}
        <PermainanLama />
        <PadamData />
        <PadamOnline />
      </section>
      {onlineUrl() && (
        <div className="online-lobby__kemajuan">
          <PulihKemajuan
            tidakAktif={sibuk}
            onPulih={(look) => {
              if (look) ingatWatak(look);
              setTerpaut(terpautGoogle());
              setPulihan((n) => n + 1);
            }}
          />
        </div>
      )}
    </Helaian>
  );
}
