import { kod39 } from "@/lib/kod39";
import { type ReactNode, useMemo } from "react";

export function KodBar({ teks }: { teks: string }) {
  const { d, lebar } = useMemo(() => kod39(teks), [teks]);
  return (
    <svg className="kod-bar" viewBox={`0 0 ${lebar} 1`} preserveAspectRatio="none" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Cop getah. Teksnya mengulang keadaan yang sudah tertulis, jadi pembaca skrin melangkaunya. */
export function Cop({ children }: { children: ReactNode }) {
  return (
    <span className="cop" aria-hidden="true">
      {children}
    </span>
  );
}
