import { hantarSembang, useOnline } from "@/lib/online-client";
import { notisSembang, togolSenyap, useSembang } from "@/lib/sembang";
import { SEMBANG_MAKS } from "@/online/tapis-sembang";
import { useEffect, useRef, useState } from "react";
import { Ikon } from "./Ikon";
import "./sembang.css";

export function ButangSembang({ id, buka, onBuka }: { id: string; buka: boolean; onBuka: (v: boolean) => void }) {
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      onBuka(true);
      // Kotak yang sudah terbuka hanya perlu difokus semula.
      document.querySelector<HTMLInputElement>(".sembang input")?.focus();
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, [onBuka]);
  return (
    <button type="button" title="Sembang ( / )" aria-expanded={buka} aria-controls={id} onClick={() => onBuka(!buka)}>
      <Ikon nama="sembang" />
      <span>Sembang</span>
    </button>
  );
}

export function KotakSembang({ id, onTutup }: { id: string; onTutup: () => void }) {
  const { baris, senyap } = useSembang();
  const { players, you } = useOnline();
  const [teks, setTeks] = useState("");
  const [tunggu, setTunggu] = useState(false);
  const medan = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLUListElement>(null);
  const lain = players.filter((p) => p.id !== you);

  useEffect(() => {
    // Pada telefon, papan kekunci menutup separuh skrin; ia naik hanya apabila pemain menekan medan.
    if (matchMedia("(pointer: fine)").matches) medan.current?.focus();
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: baris baharu menatal senarai ke bawah.
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [baris]);

  return (
    <section
      id={id}
      className="sembang"
      aria-label="Sembang bilik"
      onKeyDown={(e) => {
        // Menaip "w" atau "e" di sini tidak boleh menggerakkan kurier.
        e.stopPropagation();
        if (e.key === "Escape") onTutup();
      }}
    >
      <ul ref={log} className="sembang__log" aria-live="polite">
        {baris.length === 0 && (
          <li className="sembang__kosong">Belum ada mesej. Tulis sesuatu kepada rakan sebilik.</li>
        )}
        {baris.map((b) => (
          <li key={b.no} data-saya={b.id === you || undefined}>
            <b>{b.id === you ? "Anda" : b.nama}</b> {b.teks}
          </li>
        ))}
      </ul>
      <form
        className="sembang__tulis"
        onSubmit={(e) => {
          e.preventDefault();
          if (!teks.trim()) return medan.current?.blur();
          if (!hantarSembang(teks)) return setTunggu(true);
          setTeks("");
          setTunggu(false);
          // Selepas menghantar, kekunci kembali mengawal kurier.
          medan.current?.blur();
        }}
      >
        <input
          ref={medan}
          type="text"
          value={teks}
          maxLength={SEMBANG_MAKS}
          autoComplete="off"
          enterKeyHint="send"
          aria-label="Mesej"
          placeholder="Tulis mesej"
          onChange={(e) => {
            setTeks(e.target.value);
            setTunggu(false);
          }}
        />
        <button type="submit">Hantar</button>
      </form>
      {tunggu && <output className="sembang__nota">Tunggu sekejap, kemudian tekan Hantar sekali lagi.</output>}
      <details className="sembang__pemain">
        <summary>Senyapkan pemain</summary>
        <ul>
          {lain.map((p) => (
            <li key={p.id}>
              <span>{p.name}</span>
              <button type="button" aria-pressed={senyap.includes(p.id)} onClick={() => togolSenyap(p.id)}>
                {senyap.includes(p.id) ? "Buka semula" : "Senyapkan"}
              </button>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

/** Mesej yang baru tiba semasa kotak sembang tertutup. */
export function NotisSembang() {
  const baharu = useSembang((s) => s.baharu);
  const you = useOnline((s) => s.you);
  return notisSembang(baharu.filter((b) => b.id !== you)).map((b) => (
    <output key={b.no} className="notis notis--sembang">
      <span>
        <b>{b.nama}</b> {b.teks}
      </span>
    </output>
  ));
}
