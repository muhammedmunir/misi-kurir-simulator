import { useAwan } from "@/lib/awan";
import { keluarGoogle } from "@/lib/awan-urus";
import { terpautGoogle } from "@/lib/online-identity";
import { useSceneStore } from "@/store/game";
import { Scene } from "@/types/scene";
import { useState } from "react";
import { AkaunGoogle } from "./AkaunGoogle";
import { Helaian } from "./Helaian";
import { Pautan } from "./Pautan";
import { waktuSimpan } from "./PilihPermainan";

export function PanelAkaun() {
  const navigate = useSceneStore((s) => s.navigate);
  const { sebab, masa, konflik } = useAwan();
  const [terpaut, setTerpaut] = useState(terpautGoogle);
  const [sibuk, setSibuk] = useState(false);
  const [keluar, setKeluar] = useState(false);
  return (
    <Helaian tajuk="Akaun Google" onKembali={() => navigate(Scene.MENU)}>
      {terpaut && (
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
      )}
      {keluar && !terpaut && <output>Anda sudah log keluar. Permainan pada peranti ini masih ada.</output>}
      <AkaunGoogle key={keluar ? "keluar" : "masuk"} skrin onTerpaut={() => setTerpaut(true)} />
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
    </Helaian>
  );
}
