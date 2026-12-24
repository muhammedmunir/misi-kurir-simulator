import { useMemo } from "react";

/** Sapuan jarum (darjah), sama pada HUD dan pada kenderaan. */
export const SAPU = 240;
/** Titik pada dail 200×200; 0° di atas, ikut arah jam. */
const titik = (sudut: number, r: number) => {
  const a = (sudut * Math.PI) / 180;
  return [100 + r * Math.sin(a), 100 - r * Math.cos(a)].map((n) => n.toFixed(1)).join(" ");
};

/** Skala penuh dan jarak angka: basikal 0 hingga 30, motor dan kereta setiap 20 km/j. */
export function skalaMeter(had: number): { penuh: number; angka: number } {
  const angka = had <= 40 ? 10 : 20;
  return { penuh: Math.ceil((had * 1.05) / angka) * angka, angka };
}

/** Meter laju seperti pada papan pemuka motosikal: jarum untuk pandangan sekilas, angka untuk nilai tepat. */
export function Meter({ laju, had }: { laju: number; had: number }) {
  const { penuh, angka } = skalaMeter(had);
  const muka = useMemo(() => {
    const sudut = (v: number) => (v / penuh - 0.5) * SAPU;
    const nilai = Array.from({ length: penuh / angka + 1 }, (_, i) => i * angka);
    const halus = Array.from({ length: (penuh / angka) * 4 + 1 }, (_, i) => (i * angka) / 4);
    return (
      <>
        <path
          className="meter__halus"
          d={halus.map((v) => `M${titik(sudut(v), 92)}L${titik(sudut(v), 86)}`).join("")}
        />
        <path
          className="meter__kasar"
          d={nilai.map((v) => `M${titik(sudut(v), 92)}L${titik(sudut(v), 80)}`).join("")}
        />
        {nilai.map((v) => {
          const [x, y] = titik(sudut(v), 65).split(" ");
          return (
            <text key={v} x={x} y={y}>
              {v}
            </text>
          );
        })}
      </>
    );
  }, [penuh, angka]);
  return (
    <div className="meter">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {muka}
        <path
          className="meter__jarum"
          d="M97 112 98.6 20h2.8L103 112Z"
          style={{ transform: `rotate(${(Math.min(1, laju / penuh) - 0.5) * SAPU}deg)` }}
        />
        <circle cx="100" cy="100" r="9" />
      </svg>
      <p>
        <b>{laju}</b> km/j
      </p>
    </div>
  );
}
