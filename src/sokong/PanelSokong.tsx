import { HEX_TOPI, aksenTopi } from "@/components/3d/cat-topi";
import { Helaian } from "@/components/Helaian";
import { alamatSokongan } from "@/lib/sokongan";
import { useSceneStore } from "@/store/game";
import { Scene } from "@/types/scene";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { adaHadiahPenyokong, salinKod, semakKod, usePenyokong } from "./penyokong";
import "@/bengkel/kedai-topi.css";
import "./sokong.css";

const MESEJ = {
  sah: "Terima kasih! Corak topi Hati sudah menjadi milik anda.",
  belum: "Kod ini belum diterima. Sumbangan boleh mengambil beberapa minit untuk sampai.",
  gagal: "Tidak dapat menghubungi pelayan. Semak internet anda, kemudian cuba lagi.",
  format: "Kod itu tidak lengkap. Contoh: SK-7F3K-2Q9M.",
};

export function PanelSokong() {
  const navigate = useSceneStore((s) => s.navigate);
  const { kod, sah, disalin } = usePenyokong();
  const [mesej, setMesej] = useState("");
  const [menyemak, setMenyemak] = useState(false);
  const [lain, setLain] = useState("");
  const alamat = alamatSokongan();
  const refMesej = useRef<HTMLOutputElement>(null);
  // Pada telefon melintang mesej berada di bawah lipatan.
  useEffect(() => {
    if (mesej) refMesej.current?.scrollIntoView?.({ block: "nearest" });
  }, [mesej]);

  const semak = useCallback(async (kodLain?: string) => {
    setMenyemak(true);
    setMesej("Menyemak kod…");
    setMesej(MESEJ[await semakKod(kodLain)]);
    setMenyemak(false);
  }, []);
  // Pemain yang kembali dari halaman sumbangan tidak perlu menekan apa-apa.
  useEffect(() => {
    if (sah || !disalin) return;
    const pulang = () => document.visibilityState === "visible" && void semak();
    document.addEventListener("visibilitychange", pulang);
    return () => document.removeEventListener("visibilitychange", pulang);
  }, [sah, disalin, semak]);

  const salin = async () => setMesej((await salinKod()) ? "Kod disalin." : "Tekan lama pada kod untuk menyalinnya.");
  const cat = HEX_TOPI.merah;

  return (
    <Helaian tajuk="Sokong" kelas="sokong" onKembali={() => navigate(Scene.MENU)}>
      <p>Suka permainan ini? Belanja pembuatnya secawan kopi.</p>
      {adaHadiahPenyokong() ? (
        <>
          <div className="sokong__hadiah">
            <span
              aria-hidden="true"
              className="kedai-topi__contoh"
              data-corak="hati"
              style={{ "--cat": cat, "--aksen": aksenTopi(cat, "hati") } as CSSProperties}
            />
            <p>
              <strong>{sah ? "Anda penyokong Misi Kurir" : "Tanda terima kasih: corak topi Hati"}</strong>
              {sah
                ? "Pakai corak Hati di kedai topi, Bengkel Motor Raju."
                : "Hiasan sahaja, tanpa kelebihan dalam permainan."}
            </p>
          </div>
          <div className="sokong__kod">
            <p>
              {sah ? "Kod anda" : "Tampal kod ini dalam mesej sumbangan"}
              <strong>{kod}</strong>
            </p>
            <button type="button" className="wh-btn" onClick={() => void salin()}>
              Salin kod
            </button>
          </div>
          <div className="sokong__butang">
            <a
              className={sah ? "wh-btn" : "wh-btn wh-btn--primary"}
              href={alamat ?? undefined}
              target="_blank"
              rel="noreferrer noopener"
              onClick={() => void salin()}
            >
              {sah ? "Sokong lagi" : "Salin kod dan buka SociaBuzz"}
            </a>
            {!sah && (
              <button type="button" className="wh-btn" disabled={menyemak} onClick={() => void semak()}>
                Semak kod
              </button>
            )}
          </div>
          <output ref={refMesej} className="sokong__mesej">
            {mesej}
          </output>
          {!sah && (
            <p className="sokong__syarat">
              Penyumbang mesti berumur 18 tahun ke atas. Mesej anda boleh dilihat orang lain di SociaBuzz.
            </p>
          )}
          {!sah && (
            <form
              className="medan sokong__lain"
              onSubmit={(e) => {
                e.preventDefault();
                void semak(lain);
              }}
            >
              <label htmlFor="sokong-lain">Sudah ada kod dari peranti lain?</label>
              <div>
                <input
                  id="sokong-lain"
                  value={lain}
                  onChange={(e) => setLain(e.target.value)}
                  placeholder="SK-7F3K-2Q9M"
                  autoComplete="off"
                  autoCapitalize="characters"
                  maxLength={16}
                />
                <button type="submit" className="wh-btn" disabled={menyemak || !lain.trim()}>
                  Guna kod
                </button>
              </div>
            </form>
          )}
        </>
      ) : (
        alamat && (
          <a className="wh-btn wh-btn--primary" href={alamat} target="_blank" rel="noreferrer noopener">
            Buka SociaBuzz
          </a>
        )
      )}
    </Helaian>
  );
}
