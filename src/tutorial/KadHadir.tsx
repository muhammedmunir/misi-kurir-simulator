import { UPAH_HADIR } from "@/career/hadir";
import { Ikon } from "@/components/Ikon";
import type { CSSProperties } from "react";
import "./kad-hadir.css";

/** Kotak kadbod dengan pita dan label; penutupnya bahagian berasingan supaya ia boleh terbuka. */
function Bungkusan({ besar }: { besar: boolean }) {
  return (
    <svg className="bungkus" viewBox="0 0 64 56" aria-hidden="true">
      <path className="bungkus__dalam" d="M6 20 32 12l26 8-26 9z" />
      <path className="bungkus__kiri" d="M6 20 32 29v24L6 43z" />
      <path className="bungkus__kanan" d="M58 20 32 29v24l26-10z" />
      <path className="bungkus__label" d="m38 35 14-5v9l-14 5z" />
      <path className="bungkus__garis" d="m40 37 9-3.2M40 40l6-2.1" />
      <g className="bungkus__tutup">
        <path className="bungkus__atas" d="M4 18 32 8l28 10-28 10z" />
        <path className="bungkus__bibir" d="M4 18 32 28v5L4 23zM60 18 32 28v5l28-10z" />
        <path className="bungkus__pita" d="m15 14 28 10v5l5-2v-4.7L20 12.3z" />
        {besar && <path className="bungkus__reben" d="M32 18c-3-8-12-9-12-4s7 5 12 4c5 1 12 1 12-4s-9-4-12 4z" />}
      </g>
    </svg>
  );
}

const KEPING = Array.from({ length: 12 }, (_, i) => i);

/** Tujuh bungkusan. `menunggu`: bungkusan seterusnya boleh dibuka sekarang. `dibuka`: ia sedang dibuka. */
export function KadHadir({
  terkumpul,
  menunggu = false,
  dibuka = false,
}: { terkumpul: number; menunggu?: boolean; dibuka?: boolean }) {
  return (
    <ol className="kad-hadir" aria-label={`${terkumpul} daripada ${UPAH_HADIR.length} cop terkumpul`}>
      {UPAH_HADIR.map((upah, i) => {
        const kini = i === terkumpul;
        const cop = i < terkumpul ? "ada" : kini && dibuka ? "buka" : kini && menunggu ? "kini" : undefined;
        return (
          <li key={upah} data-cop={cop}>
            <span className="kad-hadir__hari">Hari {i + 1}</span>
            <Bungkusan besar={i === UPAH_HADIR.length - 1} />
            <b>RM{upah}</b>
            {cop === "ada" && (
              <span className="kad-hadir__cop">
                <Ikon nama="siap" saiz={18} />
              </span>
            )}
            {cop === "buka" &&
              KEPING.map((k) => <i key={k} style={{ "--k": k } as CSSProperties} className="kad-hadir__keping" />)}
          </li>
        );
      })}
    </ol>
  );
}
