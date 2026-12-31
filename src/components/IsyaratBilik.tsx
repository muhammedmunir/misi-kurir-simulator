import { useIsyarat } from "@/lib/isyarat";
import { hantarIsyarat, useOnline } from "@/lib/online-client";
import { ISYARAT } from "@/online/protocol";
import { useEffect, useRef } from "react";
import { Ikon } from "./Ikon";

export function ButangIsyarat({ id, buka, onBuka }: { id: string; buka: boolean; onBuka: (v: boolean) => void }) {
  return (
    <button type="button" title="Isyarat" aria-expanded={buka} aria-controls={id} onClick={() => onBuka(!buka)}>
      <Ikon nama="tangan" />
      <span>Isyarat</span>
    </button>
  );
}

export function PilihIsyarat({ id, onTutup }: { id: string; onTutup: () => void }) {
  const kotak = useRef<HTMLDivElement>(null);
  useEffect(() => {
    kotak.current?.querySelector("button")?.focus();
  }, []);
  return (
    <div
      ref={kotak}
      id={id}
      className="online-isyarat"
      // biome-ignore lint/a11y/useSemanticElements: `fieldset` membawa gaya borang yang tidak diperlukan di atas dunia.
      role="group"
      aria-label="Isyarat kepada pemain lain"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onTutup();
      }}
    >
      {ISYARAT.map((teks, k) => (
        <button
          key={teks}
          type="button"
          onClick={() => {
            hantarIsyarat(k);
            onTutup();
          }}
        >
          {teks}
        </button>
      ))}
    </div>
  );
}

export function NotisIsyarat() {
  const senarai = useIsyarat((s) => s.senarai);
  const { players, you } = useOnline();
  return senarai.map(({ no, id, k }) => {
    const nama = id === you ? "Anda" : players.find((p) => p.id === id)?.name;
    return (
      nama && (
        <output key={no} className="notis">
          {nama}: {ISYARAT[k]}
        </output>
      )
    );
  });
}
