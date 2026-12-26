import type { CSSProperties } from "react";

/** Sapuan jarum pada meter kenderaan (darjah). */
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

/** Kenderaan tanpa enjin petrol memakai skrin digital; yang lain memakai jarum. */
export const meterDigital = (model: { energy?: string } | undefined) => model?.energy !== "petrol";

/** Bilangan petak jalur kelajuan pada skrin digital. */
export const PETAK = 10;

/** Laju dalam pandangan belakang, segaya dengan meter pada kenderaan yang sedang dipandu. */
export function Meter({ laju, had, digital }: { laju: number; had: number; digital: boolean }) {
  return (
    <div className="meter" data-gaya={digital ? "digital" : "jarum"}>
      {digital ? (
        <span
          className="meter__jalur"
          style={{ "--isi": Math.round(Math.min(1, laju / Math.max(1, had)) * PETAK) } as CSSProperties}
        />
      ) : (
        <Jarum laju={laju} had={had} />
      )}
      <p>
        <b>{laju}</b> km/j
      </p>
    </div>
  );
}

/** Separuh dail: angka setiap `angka` km/j dan jarum untuk pandangan sekilas. */
function Jarum({ laju, had }: { laju: number; had: number }) {
  const { penuh, angka } = skalaMeter(had);
  const sudut = (v: number) => (v / penuh - 0.5) * 180;
  const nilai = Array.from({ length: penuh / angka + 1 }, (_, i) => i * angka);
  // Dail kecil: pada skala yang panjang hanya selang satu angka ditulis.
  const tulis = nilai.length > 6 ? 2 : 1;
  return (
    <svg viewBox="0 0 200 112" aria-hidden="true">
      <path className="meter__lengkung" d="M8 100a92 92 0 0 1 184 0" />
      <path d={nilai.map((v) => `M${titik(sudut(v), 92)}L${titik(sudut(v), 78)}`).join("")} />
      {nilai.map((v, i) => {
        if (i % tulis) return null;
        // Angka hujung dinaikkan supaya jarum yang berehat tidak menutupnya.
        const hujung = i === 0 || v === penuh;
        const [x, y] = titik(sudut(v) * (hujung ? 0.84 : 1), 62).split(" ");
        return (
          <text key={v} x={x} y={y}>
            {v}
          </text>
        );
      })}
      <path
        className="meter__jarum"
        d="M96 108 98.4 18h3.2L104 108Z"
        style={{ transform: `rotate(${sudut(Math.min(penuh, laju))}deg)` }}
      />
      <circle cx="100" cy="100" r="8" />
    </svg>
  );
}
