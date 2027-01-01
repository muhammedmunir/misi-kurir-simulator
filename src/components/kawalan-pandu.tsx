/** Kawalan memandu di telefon: stereng, hendal, pedal dan tuil yang mengikut kenderaan sebenar. */
import type { NamaKenderaan } from "@/vehicles/catalog";

/** Seretan ibu jari (px) dari tempat ia mula menyentuh hingga stereng dipusing penuh. */
const SERET_PENUH = 58;

/** Seretan mendatar kepada stereng −1 … 1. Lebih halus dekat tengah, supaya jalan lurus tidak menggelepar. */
export function stereng(dx: number): number {
  const x = Math.max(-1, Math.min(1, dx / SERET_PENUH));
  return Math.abs(x) < 0.05 ? 0 : Math.sign(x) * Math.abs(x) ** 1.5;
}

export type Tolakan = "gas" | "brek" | null;
/** Tolakan ibu jari (px) ke atas untuk mengayuh, atau ke bawah untuk brek. */
const TOLAK = 14;
/** Tarikan (px) sebelum brek mula menggigit, dan tarikan penuh. */
const TARIK = 26;
const TARIK_PENUH = 60;

/**
 * Hendal basikal dan motor dikawal dengan satu ibu jari: tolak ke atas untuk jalan, tarik ke bawah untuk brek.
 * Sekali ditolak ia kekal, supaya ibu jari bebas meleret ke sisi semasa membelok. Ibu jari melengkung ke bawah apabila
 * meleret, jadi hanya tarikan yang jelas ke bawah melepaskan kayuhan atau menekan brek.
 */
export function tolakHendal(dx: number, dy: number, kini: Tolakan): Tolakan {
  if (dy < -TOLAK) return "gas";
  if (kini === "brek") return dy < TOLAK ? null : kini;
  if (dy < TOLAK || dy < Math.abs(dx)) return kini;
  return dy > TARIK ? "brek" : null;
}

/**
 * Tekanan brek pada hendal sebagai minyak negatif: tarikan kecil memperlahankan (3.5 m/s²), tarikan penuh berhenti
 * dengan tenang (6.6 m/s²). Brek cemas kekal pada pedal.
 */
export const tekananBrek = (dy: number) => 0.16 + 0.14 * Math.max(0, Math.min(1, (dy - TARIK) / (TARIK_PENUH - TARIK)));

export const beroda4 = (jenis: NamaKenderaan) => jenis === "kereta" || jenis === "van" || jenis === "lori";

const GELAP = "rgba(17, 19, 21, 0.86)";
const TEPI = "rgba(255, 255, 255, 0.62)";
const KUNING = "#ffc21a";

/** Lukis stereng (kereta, van, lori) atau hendal (basikal, motor) berpusat di (0, 0), jejari 60 px. */
export function lukisStereng(
  ctx: CanvasRenderingContext2D,
  jenis: NamaKenderaan,
  belok: number,
  dipegang: boolean,
  tolak: Tolakan = null,
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const garis = (lebar: number, warna: string) => {
    ctx.lineWidth = lebar;
    ctx.strokeStyle = warna;
    ctx.stroke();
  };
  if (beroda4(jenis)) {
    ctx.rotate(belok * (jenis === "lori" ? 2.1 : 1.7));
    const r = jenis === "lori" ? 53 : 50;
    const tebal = jenis === "lori" ? 9 : 12;
    // Jejari dahulu, kemudian gelang menutup hujungnya.
    const palang =
      jenis === "lori" ? [0.35, 2.79, 3.9, 5.52] : jenis === "van" ? [0.2, 2.94] : [0, Math.PI / 2, Math.PI];
    ctx.beginPath();
    for (const a of palang) {
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    garis(jenis === "lori" ? 9 : 13, TEPI);
    garis(jenis === "lori" ? 6 : 10, GELAP);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    garis(tebal + 3, dipegang ? KUNING : TEPI);
    garis(tebal, GELAP);
    ctx.beginPath();
    if (jenis === "kereta") ctx.roundRect(-18, -13, 36, 27, 10);
    else ctx.arc(0, 0, jenis === "lori" ? 17 : 19, 0, Math.PI * 2);
    ctx.fillStyle = "#24282b";
    ctx.fill();
    garis(1.5, TEPI);
    // Tanda di atas gelang menunjukkan berapa jauh stereng dipusing.
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2 - 0.13, -Math.PI / 2 + 0.13);
    ctx.lineCap = "butt";
    garis(tebal, KUNING);
    ctx.restore();
    return;
  }
  // Anak panah: atas untuk jalan, bawah untuk brek.
  for (const [arah, nyala] of [
    [-1, tolak === "gas"],
    [1, tolak === "brek"],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(-11, arah * 33);
    ctx.lineTo(0, arah * 44);
    ctx.lineTo(11, arah * 33);
    garis(8, GELAP);
    garis(4.5, nyala ? KUNING : TEPI);
  }
  ctx.rotate(belok * 0.6);
  const basikal = jenis === "basikal";
  const hendal = new Path2D(
    basikal
      ? "M-55 9C-40 9-34-4-20-6L20-6C34-4 40 9 55 9"
      : "M-55 2L-38 2C-28 2-24 12-14 12L14 12C24 12 28 2 38 2L55 2",
  );
  const lorek = (p: Path2D, lebar: number, warna: string) => {
    ctx.lineWidth = lebar;
    ctx.strokeStyle = warna;
    ctx.stroke(p);
  };
  // Tuil brek di hadapan genggaman.
  for (const s of [-1, 1]) {
    const tuil = new Path2D(`M${s * 27} ${basikal ? -7 : -3}L${s * 34}-13L${s * 54}-9`);
    lorek(tuil, 6, GELAP);
    lorek(tuil, 3, "#c9ced2");
  }
  lorek(hendal, 10, TEPI);
  lorek(hendal, 7, basikal ? "#aeb5ba" : "#30363a");
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 40, basikal ? 6 : 2);
    ctx.lineTo(s * 56, basikal ? 9 : 2);
    garis(17, dipegang ? KUNING : TEPI);
    garis(14, "#17191b");
  }
  ctx.fillStyle = "#24282b";
  if (basikal) {
    ctx.beginPath();
    ctx.arc(0, -6, 9, 0, Math.PI * 2);
    ctx.fill();
    garis(1.5, TEPI);
    // Loceng.
    ctx.beginPath();
    ctx.arc(19, -13, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = "#d5dadd";
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.roundRect(-19, -17, 38, 28, 11);
    ctx.fill();
    garis(1.5, TEPI);
    ctx.beginPath();
    ctx.arc(0, -1, 8.5, Math.PI * 0.85, Math.PI * 2.15);
    garis(2, "#e8ebed");
  }
  ctx.beginPath();
  ctx.moveTo(0, basikal ? -11 : -8);
  ctx.lineTo(0, basikal ? -6 : -1);
  garis(3, KUNING);
  ctx.restore();
}

export type JenisPedal = "gas" | "brek";

/** Perkataan pada pedal gas: basikal dikayuh, motor elektrik tiada minyak. */
export function labelGas(jenis: NamaKenderaan, elektrik: boolean): string {
  return jenis === "basikal" ? "KAYUH" : elektrik ? "KUASA" : "MINYAK";
}

/** Gambar pedal: tapak getah untuk kereta, pulas dan tuil untuk motor, engkol untuk basikal. */
export function GambarPedal({ jenis, pedal }: { jenis: NamaKenderaan; pedal: JenisPedal }) {
  if (beroda4(jenis))
    return pedal === "gas" ? (
      <svg viewBox="0 0 48 60" aria-hidden="true" className="pedal__gambar">
        <path d="M15 3h18q4 0 4.4 4l3 45q.3 5-4.6 5H12.2q-4.9 0-4.6-5l3-45q.4-4 4.4-4z" className="pedal__logam" />
        <path d="M17 13h14M16.4 21h15.2M15.8 29h16.4M15.2 37h17.6M14.6 45h18.8" className="pedal__alur" />
      </svg>
    ) : (
      <svg viewBox="0 0 60 60" aria-hidden="true" className="pedal__gambar">
        <path d="M26 2h8v16h-8z" className="pedal__tangkai" />
        <rect x="4" y="16" width="52" height="36" rx="7" className="pedal__logam" />
        <path d="M15 24v20M22.5 24v20M30 24v20M37.5 24v20M45 24v20" className="pedal__alur" />
      </svg>
    );
  if (pedal === "brek")
    return (
      <svg viewBox="0 0 60 60" aria-hidden="true" className="pedal__gambar">
        <path d="M6 44h48" className="pedal__batang" />
        <path d="M24 44h30" className="pedal__getah" />
        <path d="M10 38l5-16q2-5 7-4l31 7" className="pedal__tuil" />
        <circle cx="11" cy="37" r="4.5" className="pedal__logam" />
      </svg>
    );
  if (jenis === "basikal")
    return (
      <svg viewBox="0 0 60 60" aria-hidden="true" className="pedal__gambar">
        <circle cx="30" cy="30" r="13" className="pedal__gigi" />
        <g className="pedal__engkol">
          <path d="M30 30V9M30 30v21" className="pedal__tuil" />
          <path d="M20 8h20M20 52h20" className="pedal__getah" />
        </g>
        <circle cx="30" cy="30" r="4" className="pedal__logam" />
      </svg>
    );
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true" className="pedal__gambar">
      <path d="M2 38h14" className="pedal__batang" />
      <rect x="13" y="27" width="43" height="22" rx="6" className="pedal__logam" />
      <path d="M21 27v22M28 27v22M35 27v22M42 27v22M49 27v22" className="pedal__alur" />
      <path d="M19 17q15-11 29-1M48 7v9.5h-9.5" className="pedal__arah" />
    </svg>
  );
}
