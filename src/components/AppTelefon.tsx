import { type ReactNode, useEffect, useRef, useState } from "react";
import { Ikon } from "./Ikon";

/**
 * Acara, Mesej, Pesanan, Lumba dan Kamera. Pada komputer semuanya berada dalam bar atas; pada telefon, dua atau lebih
 * dikumpulkan di bawah satu butang (hud.css), supaya bandar tidak dilindungi deretan ikon tanpa nama.
 * Bonus berada di luar: ganjaran yang menunggu mesti kelihatan tanpa membuka apa-apa.
 */
export function AppTelefon({ children }: { children: ReactNode }) {
  const [buka, setBuka] = useState(false);
  const kotak = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!buka) return;
    const tutup = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !kotak.current?.contains(e.target as Node)) setBuka(false);
    };
    window.addEventListener("pointerdown", tutup);
    window.addEventListener("keydown", tutup);
    return () => {
      window.removeEventListener("pointerdown", tutup);
      window.removeEventListener("keydown", tutup);
    };
  }, [buka]);
  return (
    <div className="hud-app" data-buka={buka || undefined} ref={kotak}>
      <button
        type="button"
        className="hud-app__butang"
        aria-expanded={buka}
        aria-label="Telefon"
        onClick={() => setBuka(!buka)}
      >
        <Ikon nama="telefon" />
      </button>
      {/* Memilih mana-mana butang menutup senarai. */}
      <div className="hud-app__isi" onClickCapture={() => setBuka(false)}>
        {children}
      </div>
    </div>
  );
}
