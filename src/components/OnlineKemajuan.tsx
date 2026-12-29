import { paparKod, tahapDaripadaXP } from "@/bersama/pemain-kekal";
import { alamatGambar } from "@/lib/gambar-sedia";
import { mintaKekal, pulihKemajuan, useOnline } from "@/lib/online-client";
import { formatRinggit } from "@/lib/utils";
import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { useId, useState } from "react";
import { RUPA_BAHARU } from "./3d/rupa";

async function salin(teks: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(teks);
    return true;
  } catch {
    return false;
  }
}

export function GambarKenderaan({ id }: { id: string }) {
  if (!RUPA_BAHARU) return null;
  return <img src={alamatGambar(`aset/kenderaan/kad/${id}.webp`)} width={320} height={200} loading="lazy" alt="" />;
}

/** Dompet, kenderaan yang boleh dibeli dan kod pemulihan; hanya apabila pelayan menyimpan kemajuan. */
export function KemajuanOnline({ onBeli }: { onBeli: (id: string) => void }) {
  const { profil, wallet, kod, notis, reconnecting } = useOnline();
  const [disalin, setDisalin] = useState(false);
  const tajuk = useId();
  if (!profil || !wallet) return null;
  const tahap = tahapDaripadaXP(wallet.xp);
  const jualan = VEHICLE_CATALOG.filter((m) => !profil.vehicles.includes(m.id));
  return (
    <>
      <p className="online-lobby__dompet">
        <strong>{formatRinggit(wallet.money)}</strong> · Tahap {tahap}
      </p>
      {notis && <p role="alert">{notis}</p>}
      {jualan.length > 0 && (
        <section className="online-lobby__jualan" aria-labelledby={tajuk}>
          <h2 id={tajuk}>Beli kenderaan</h2>
          <ul>
            {jualan.map(({ id, name, price, minLevel = 1 }) => {
              const kurangTahap = tahap < minLevel;
              const kurangWang = wallet.money < price;
              return (
                <li key={id}>
                  <GambarKenderaan id={id} />
                  <span>{name}</span>
                  <span className="online-lobby__harga">
                    {formatRinggit(price)}
                    {kurangTahap ? ` · perlu tahap ${minLevel}` : kurangWang ? " · wang belum cukup" : ""}
                  </span>
                  <button
                    type="button"
                    aria-label={`Beli ${name}`}
                    disabled={reconnecting || kurangTahap || kurangWang}
                    onClick={() => mintaKekal({ t: "kekal", a: "beli", id }) && onBeli(id)}
                  >
                    Beli
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section className="online-lobby__kod">
        <h2>Kod pemulihan</h2>
        <p>Wang, tahap dan kenderaan anda disimpan pada pelayan. Gunakan kod ini untuk membukanya di peranti lain.</p>
        {kod ? (
          <>
            <code>{paparKod(kod)}</code>
            <p>
              Simpan sekarang. Kod ini hanya ditunjukkan sekali, dan sesiapa yang memilikinya boleh mengambil akaun ini.
            </p>
            <button type="button" onClick={async () => setDisalin(await salin(paparKod(kod)))}>
              Salin kod pemulihan
            </button>
            {disalin && <output>Kod disalin</output>}
          </>
        ) : (
          <>
            <button type="button" disabled={reconnecting} onClick={() => mintaKekal({ t: "kekal", a: "kod" })}>
              Jana kod pemulihan
            </button>
            <p>Menjana kod baharu membatalkan kod yang lama.</p>
          </>
        )}
      </section>
    </>
  );
}

/** Borang di luar bilik: tukar identiti peranti ini kepada pemilik kod. */
export function PulihKemajuan({ onPulih, tidakAktif }: { onPulih: (look?: string) => void; tidakAktif: boolean }) {
  const [kod, setKod] = useState("");
  const [keadaan, setKeadaan] = useState<{ jenis: "sibuk" | "ralat" | "siap"; teks: string }>();
  const id = useId();
  const sibuk = keadaan?.jenis === "sibuk";
  return (
    <details className="online-lobby__pulih">
      <summary>Ada kod pemulihan?</summary>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (sibuk) return;
          if (kod.replace(/[\s-]/g, "").length !== 16)
            return setKeadaan({ jenis: "ralat", teks: "Kod pemulihan mesti 16 aksara (huruf dan nombor)." });
          setKeadaan({ jenis: "sibuk", teks: "Mencari kemajuan anda…" });
          const hasil = await pulihKemajuan(kod);
          if ("ralat" in hasil) return setKeadaan({ jenis: "ralat", teks: hasil.ralat });
          setKod("");
          setKeadaan({ jenis: "siap", teks: "Kemajuan dipulihkan. Masuk bandar atau bilik untuk menyambung." });
          onPulih(hasil.look);
        }}
      >
        <label htmlFor={id}>Kod pemulihan</label>
        <input
          id={id}
          name="recovery"
          value={kod}
          maxLength={24}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          disabled={sibuk || tidakAktif}
          aria-invalid={keadaan?.jenis === "ralat" || undefined}
          aria-describedby={`${id}-nota`}
          onChange={(event) => {
            setKod(event.target.value);
            setKeadaan(undefined);
          }}
        />
        <p id={`${id}-nota`}>Kemajuan online yang sedia ada pada peranti ini akan diganti.</p>
        <button type="submit" disabled={sibuk || tidakAktif}>
          Pulihkan kemajuan
        </button>
        {keadaan && (keadaan.jenis === "ralat" ? <p role="alert">{keadaan.teks}</p> : <output>{keadaan.teks}</output>)}
      </form>
    </details>
  );
}
