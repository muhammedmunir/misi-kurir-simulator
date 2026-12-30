import { Ikon } from "@/components/Ikon";
import { KongsiKad } from "@/components/KongsiHasil";
import { useGaya } from "@/gaya/gaya";
import { setProfileOpen } from "@/lib/profile-panel";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { Kiraan } from "./LumbaRisalah";
import { formatSkor, kadPendek } from "./kad-pendek";
import { CABARAN, type Cabaran, HENTI, PAGAR, cabaranIni } from "./laluan-pendek";
import { DENDA_KON_MS, halangPendek, mataPendek, mulaPendek, rekodPendek, tamatPendek, usePendek } from "./pendek";
import "./pendek.css";

export const bukaPendek = () => usePendek.setState({ buka: true });

function Bintang({ isi }: { isi: number }) {
  return (
    <span className="pendek__bintang" role="img" aria-label={`${isi} daripada 3 bintang`}>
      {[0, 1, 2].map((i) => (
        <span key={i} data-isi={i < isi || undefined}>
          <Ikon nama="bintang" saiz={18} />
        </span>
      ))}
    </span>
  );
}

const sasaranSeterusnya = (c: Cabaran, bintang: number): string | null => {
  const ambang = c.bintang[bintang];
  if (ambang === undefined) return null;
  const skor = formatSkor(c.id, ambang);
  return c.masa ? `${bintang + 1} bintang: ${skor} atau lebih laju` : `${bintang + 1} bintang: ${skor} mata`;
};

function Baris({ c, halang }: { c: Cabaran; halang: boolean }) {
  const rekod = rekodPendek()[c.id];
  const bintang = rekod === undefined ? 0 : c.bintang.filter((b) => (c.masa ? rekod <= b : rekod >= b)).length;
  return (
    <li className="pendek__baris">
      <div className="pendek__nama">
        <h3>{c.nama}</h3>
        <Bintang isi={bintang} />
      </div>
      <p>{c.ayat}</p>
      <p className="pendek__butir">
        {modelOf(c.kenderaan)?.name} pinjaman
        {rekod !== undefined && ` · Terbaik ${formatSkor(c.id, rekod)}`}
      </p>
      <button
        type="button"
        className="wh-btn wh-btn--primary"
        aria-label={`Mula ${c.nama}`}
        disabled={halang}
        onClick={() => mulaPendek(c.id)}
      >
        Mula
      </button>
    </li>
  );
}

function Keputusan({ c }: { c: Cabaran }) {
  const s = usePendek();
  const nama = useGameStateStore((g) => g.player?.name ?? "Kurier");
  const utama = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => utama.current?.focus({ preventScroll: true }), []);
  const { skor, bintang, gambar } = s;
  // Kad menunggu gambar pemandangan, yang siap satu bingkai selepas tamat.
  const buat = useCallback(
    () => (gambar ? kadPendek({ ...usePendek.getState(), gambar }, nama) : Promise.resolve(null)),
    [gambar, nama],
  );
  const seterusnya = sasaranSeterusnya(c, bintang);
  return (
    <>
      <p className="wh-summary__upah">
        <span>
          {skor === null ? "Masa habis" : s.rekodBaharu ? "Rekod baharu anda" : c.masa ? "Masa anda" : "Mata gaya anda"}
        </span>
        <strong>{skor === null ? (c.id === "hujan" ? "Hujan turun" : "Belum sampai") : formatSkor(c.id, skor)}</strong>
        <span className="cop pendek__cop">
          <Bintang isi={bintang} />
        </span>
      </p>
      {skor === null && (
        <p className="wh-panel__note">
          {c.id === "hujan"
            ? `${s.siap} daripada ${HENTI.length} alamat sempat dihantar.`
            : `${s.siap} daripada ${PAGAR.length} pasang kon dilalui.`}
        </p>
      )}
      {skor !== null && c.id === "lorong" && (
        <p className="wh-panel__note">
          {s.dendaMs
            ? `Termasuk ${s.dendaMs / 1000} saat denda: ${s.jatuh.length} kon jatuh.`
            : "Tiada kon jatuh dan tiada pasangan terlepas."}
        </p>
      )}
      {seterusnya && <p className="wh-panel__note">{seterusnya}</p>}
      <div className="wh-pilihan pendek__pilihan">
        <button ref={utama} type="button" className="wh-btn wh-btn--primary" onClick={() => mulaPendek(c.id)}>
          Cuba lagi
        </button>
        <button
          type="button"
          className="wh-btn"
          onClick={() => {
            tamatPendek();
            bukaPendek();
          }}
        >
          Cabaran lain
        </button>
        <button type="button" className="wh-btn" onClick={tamatPendek}>
          Tutup
        </button>
      </div>
      {skor !== null && bintang > 0 && (
        <KongsiKad buat={buat} teks={`${c.nama} dalam Misi Kurir: ${formatSkor(c.id, skor)}. Boleh kalahkan?`} />
      )}
    </>
  );
}

export function PanelPendek() {
  const fasa = usePendek((s) => s.fasa);
  const id = usePendek((s) => s.id);
  const tamat = fasa === "tamat" && id !== null;
  useLayoutEffect(() => {
    setProfileOpen(true, "pendek");
    const esc = (e: KeyboardEvent) => e.key === "Escape" && tamatPendek();
    window.addEventListener("keydown", esc);
    return () => {
      setProfileOpen(false, "pendek");
      window.removeEventListener("keydown", esc);
    };
  }, []);
  const halang = tamat ? null : halangPendek();
  return (
    <dialog
      open
      className="wh-panel wh-summary wh-tempat pendek"
      data-senarai={!tamat || undefined}
      style={{ pointerEvents: "auto" }}
      aria-labelledby="pendek-tajuk"
    >
      <div className={tamat ? undefined : "wh-panel__head"}>
        <h2 id="pendek-tajuk" className="wh-panel__title">
          {tamat ? cabaranIni(id).nama : "Cabaran pendek"}
        </h2>
        {!tamat && (
          <button type="button" className="wh-btn" onClick={tamatPendek}>
            Tutup
          </button>
        )}
      </div>
      {tamat ? (
        <Keputusan c={cabaranIni(id)} />
      ) : (
        <>
          {halang && <p className="wh-panel__msg">{halang}</p>}
          <ul className="pendek__senarai">
            {CABARAN.map((c) => (
              <Baris key={c.id} c={c} halang={halang !== null} />
            ))}
          </ul>
          <p className="wh-panel__note">
            Kerja anda berhenti sementara cabaran dimainkan. Cabaran tidak memberi wang atau XP.
          </p>
        </>
      )}
    </dialog>
  );
}

/** Menggantikan kad tugasan sepanjang cabaran. Jam ditulis terus ke DOM supaya HUD tidak dilukis semula. */
export function KadPendek() {
  const { id, fasa, mula, siap, dendaMs, jatuh } = usePendek();
  const mata = useGaya(mataPendek);
  const jam = useRef<HTMLSpanElement>(null);
  const c = id ? cabaranIni(id) : null;
  const denda = useRef(dendaMs);
  denda.current = dendaMs;
  useEffect(() => {
    if (!c) return;
    const tulis = () => {
      if (!jam.current) return;
      const ms = fasa === "main" ? performance.now() - mula + denda.current : 0;
      jam.current.textContent = formatSkor("lorong", c.id === "lorong" ? ms : Math.max(0, c.hadMs - ms));
      jam.current.toggleAttribute("data-suntuk", c.id !== "lorong" && c.hadMs - ms < 15_000);
    };
    tulis();
    if (fasa !== "main") return;
    const selang = window.setInterval(tulis, 100);
    return () => window.clearInterval(selang);
  }, [c, fasa, mula]);
  if (!c) return null;
  return (
    <div className="hud-bottom__task lumba-kad pendek-kad" data-aktif>
      <p className="hud-bottom__kira">
        <Ikon nama="piala" saiz={18} />
        <span role="timer" aria-label={c.id === "lorong" ? "Masa cabaran" : "Baki masa cabaran"} ref={jam}>
          0:00.0
        </span>
      </p>
      <p>
        {c.id === "hujan"
          ? `${siap} / ${HENTI.length} alamat${HENTI[siap] ? `: ${HENTI[siap].nama}` : ""}`
          : c.id === "puncak"
            ? `${mata} mata gaya`
            : `${siap} / ${PAGAR.length} pasang kon`}
      </p>
      {jatuh.length > 0 && (
        <output className="pendek-kad__denda" key={jatuh.length}>
          +{DENDA_KON_MS / 1000} saat
        </output>
      )}
      <button type="button" className="lumba-kad__batal" onClick={tamatPendek}>
        Batal
      </button>
    </div>
  );
}

export function KiraanPendek() {
  const fasa = usePendek((s) => s.fasa);
  const mula = usePendek((s) => s.mula);
  return <Kiraan fasa={fasa} mula={mula} />;
}
