/**
 * Muka panel meter motor. Latar yang tidak berubah dilukis sekali; selepas itu hanya jarum, jalur dan angka ditulis
 * semula, supaya telefon tidak melukis seluruh panel setiap kali laju berubah.
 */
import { Shape } from "three";
import { skalaMeter } from "../Meter";

export interface PanelMeter {
  gaya: "analog" | "lcd" | "tft" | "bulat" | "kereta";
  y: number;
  z: number;
  /** Sudut dari mendatar (rad): 0 menghadap langit. */
  condong: number;
  lebar: number;
  tinggi: number;
  bulat?: boolean;
  /** Melekat pada badan, tidak membelok bersama hendal. */
  tetap?: boolean;
}

export interface BacaanMeter {
  laju: number;
  /** Laju tertinggi model (km/j). */
  had: number;
  /** Baki minyak atau bateri, 0 hingga 1. */
  baki: number;
  elektrik: boolean;
  jam: string;
  /** Jarak sejak panel dihidupkan (km, satu titik perpuluhan). */
  jarak: string;
  malam: boolean;
  /** -1 kiri, 1 kanan. */
  isyarat: number;
}

/** Garis luar muka kapcai dalam ruang -0.5 hingga 0.5: lebar di atas, sempit di bawah, semua penjuru bulat. */
export function garisMeterKapcai(besar = 0): Shape {
  const [w, t, k] = [0.5 + besar, 0.5 + besar * 1.25, 0.41 + besar];
  const s = new Shape();
  s.moveTo(-0.3, -t);
  s.lineTo(0.3, -t);
  s.quadraticCurveTo(k, -t, k + 0.02, -t + 0.13);
  s.lineTo(w, 0.22);
  s.quadraticCurveTo(w + 0.005, t - 0.09, w - 0.12, t - 0.055);
  s.quadraticCurveTo(0, t + 0.045, 0.12 - w, t - 0.055);
  s.quadraticCurveTo(-w - 0.005, t - 0.09, -w, 0.22);
  s.lineTo(-k - 0.02, -t + 0.13);
  s.quadraticCurveTo(-k, -t, -0.3, -t);
  return s;
}

type C = CanvasRenderingContext2D;
const SEMPIT = '"Barlow Condensed", "Barlow Semi Condensed", sans-serif';
const SEMI = '"Barlow Semi Condensed", sans-serif';
const KUNING = "#ffc21a";
const HIJAU = "#35d07f";
const MERAH = "#ff4b36";
const BIRU = "#4aa3ff";
const MALAP = "#2c3338";
const RAD = Math.PI / 180;

/** Bilangan gear motor petrol yang ditunjukkan pada panel. */
export const GEAR = { analog: 4, lcd: 5, tft: 6 } as const;

/** Gear dan putaran enjin (0 hingga 1) daripada laju; permainan sendiri memandu tanpa gear. */
export function gearDan(laju: number, had: number, bilangan: number): { gear: number; putaran: number } {
  if (laju < 1) return { gear: 0, putaran: 0.13 };
  const t = Math.min(0.9999, laju / Math.max(1, had));
  // Gear rendah lebih pendek daripada gear tinggi.
  const sempadan = (g: number) => (g / bilangan) ** 1.25;
  let gear = 1;
  while (gear < bilangan && t >= sempadan(gear)) gear++;
  const [a, c] = [sempadan(gear - 1), sempadan(gear)];
  const dalam = (t - a) / (c - a);
  const mula = gear === 1 ? 0.2 : 0.46;
  return { gear, putaran: mula + (0.88 - mula) * dalam };
}

const tulis = (
  c: C,
  teks: string,
  x: number,
  y: number,
  fon: string,
  warna: string,
  rata: CanvasTextAlign = "center",
) => {
  c.font = fon;
  c.fillStyle = warna;
  c.textAlign = rata;
  c.textBaseline = "middle";
  c.fillText(teks, x, y);
};
const lengkung = (c: C, x: number, y: number, r: number, dari: number, ke: number, tebal: number, warna: string) => {
  c.lineWidth = tebal;
  c.strokeStyle = warna;
  c.beginPath();
  c.arc(x, y, r, dari * RAD, ke * RAD);
  c.stroke();
};
const jejari = (c: C, x: number, y: number, sudut: number, r0: number, r1: number, tebal: number, warna: string) => {
  const [k, s] = [Math.cos(sudut * RAD), Math.sin(sudut * RAD)];
  c.lineWidth = tebal;
  c.strokeStyle = warna;
  c.beginPath();
  c.moveTo(x + k * r0, y + s * r0);
  c.lineTo(x + k * r1, y + s * r1);
  c.stroke();
};

/** Anak panah isyarat membelok. */
function panah(c: C, x: number, y: number, arah: number, s: number, warna: string) {
  c.fillStyle = warna;
  c.beginPath();
  c.moveTo(x + arah * s, y);
  c.lineTo(x, y - s * 0.8);
  c.lineTo(x, y - s * 0.36);
  c.lineTo(x - arah * s * 0.85, y - s * 0.36);
  c.lineTo(x - arah * s * 0.85, y + s * 0.36);
  c.lineTo(x, y + s * 0.36);
  c.lineTo(x, y + s * 0.8);
  c.fill();
}
/** Lampu tinggi: kanta separuh bulat dengan empat jalur cahaya. */
function lampu(c: C, x: number, y: number, s: number, warna: string) {
  c.fillStyle = warna;
  c.beginPath();
  c.arc(x, y, s * 0.75, -Math.PI / 2, Math.PI / 2);
  c.quadraticCurveTo(x - s * 0.35, y, x, y - s * 0.75);
  c.fill();
  c.strokeStyle = warna;
  c.lineWidth = s * 0.17;
  for (const d of [-0.51, -0.17, 0.17, 0.51]) {
    c.beginPath();
    c.moveTo(x - s * 0.4, y + d * s);
    c.lineTo(x - s * 1.15, y + d * s);
    c.stroke();
  }
}
function pam(c: C, x: number, y: number, s: number, warna: string, elektrik: boolean) {
  c.fillStyle = warna;
  if (elektrik) {
    c.beginPath();
    c.moveTo(x + s * 0.2, y - s);
    c.lineTo(x - s * 0.55, y + s * 0.15);
    c.lineTo(x - s * 0.02, y + s * 0.15);
    c.lineTo(x - s * 0.2, y + s);
    c.lineTo(x + s * 0.55, y - s * 0.2);
    c.lineTo(x + s * 0.02, y - s * 0.2);
    c.fill();
    return;
  }
  c.fillRect(x - s * 0.7, y - s * 0.9, s, s * 1.8);
  c.fillRect(x - s * 0.85, y + s * 0.75, s * 1.3, s * 0.2);
  c.lineWidth = s * 0.18;
  c.strokeStyle = warna;
  c.beginPath();
  c.moveTo(x + s * 0.3, y - s * 0.1);
  c.lineTo(x + s * 0.62, y - s * 0.1);
  c.lineTo(x + s * 0.62, y + s * 0.6);
  c.lineTo(x + s * 0.88, y + s * 0.6);
  c.lineTo(x + s * 0.88, y - s * 0.35);
  c.lineTo(x + s * 0.55, y - s * 0.75);
  c.stroke();
  c.fillStyle = "#07090b";
  c.fillRect(x - s * 0.5, y - s * 0.65, s * 0.6, s * 0.5);
}

/** Jalur minyak atau bateri menegak atau mendatar; bertukar merah apabila hampir habis. */
function jalur(c: C, x: number, y: number, w: number, h: number, n: number, baki: number) {
  const penuh = Math.max(baki > 0 ? 1 : 0, Math.round(baki * n));
  for (let i = 0; i < n; i++) {
    c.fillStyle = i < penuh ? (baki < 0.2 ? MERAH : "#e9eced") : MALAP;
    if (w > h) c.fillRect(x + (i * w) / n, y, w / n - 4, h);
    else c.fillRect(x, y + h - ((i + 1) * h) / n, w, h / n - 4);
  }
}

/** Kilauan kaca yang tetap, supaya muka panel tidak kelihatan seperti pelekat. */
function kaca(c: C, w: number, h: number) {
  const g = c.createLinearGradient(0, 0, w * 0.75, h);
  g.addColorStop(0, "rgba(255,255,255,0.13)");
  g.addColorStop(0.32, "rgba(255,255,255,0.05)");
  g.addColorStop(0.33, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

interface Muka {
  w: number;
  h: number;
  latar: (c: C, had: number, elektrik: boolean) => void;
  hidup: (c: C, b: BacaanMeter) => void;
}

const A = { x: 196, y: 262, r: 140, dari: 194, ke: 346 };
const sudutA = (t: number) => A.dari + (A.ke - A.dari) * t;
const F = { x: 420, y: 250, r: 58, dari: 212, ke: 328 };
/**
 * Kapcai: bekas yang melebar di atas, dengan jalur lampu isyarat, skala jarum yang lebar, tolok minyak di kanan
 * dan plat berjalur di bawah kaca.
 */
const analog: Muka = {
  w: 512,
  h: 400,
  latar(c, had) {
    c.fillStyle = "#101214";
    c.fillRect(0, 0, 512, 400);
    // Jalur lampu di atas, tingkap dail di tengah.
    const j = c.createLinearGradient(0, 0, 0, 88);
    j.addColorStop(0, "#22262a");
    j.addColorStop(1, "#131517");
    c.fillStyle = j;
    c.fillRect(0, 0, 512, 88);
    const g = c.createLinearGradient(0, 96, 0, 306);
    g.addColorStop(0, "#090a0b");
    g.addColorStop(1, "#1c1f22");
    c.fillStyle = g;
    c.fillRect(0, 92, 512, 214);
    c.fillStyle = "#3a4045";
    c.fillRect(0, 89, 512, 3);
    c.fillRect(0, 306, 512, 3);

    const { penuh, angka } = skalaMeter(had);
    lengkung(c, A.x, A.y, A.r + 8, A.dari, A.ke, 3, "#d7dadb");
    // Jalur kuning gear rendah dan jalur merah had laju, seperti cetakan pada dail lama.
    lengkung(c, A.x, A.y, A.r - 25, sudutA(0.18), sudutA(0.42), 6, "#e3b52a");
    lengkung(c, A.x, A.y, A.r - 25, sudutA(0.84), sudutA(1), 6, "#c22a1c");
    for (let v = 0; v <= penuh; v += angka / 4) {
      const besar = v % angka === 0;
      const a = sudutA(v / penuh);
      jejari(c, A.x, A.y, a, A.r - (besar ? 17 : 7), A.r + 8, besar ? 5 : 2.5, besar ? "#fff" : "#c3c8ca");
      if (besar)
        tulis(
          c,
          String(v),
          A.x + Math.cos(a * RAD) * (A.r - 50),
          A.y + Math.sin(a * RAD) * (A.r - 50),
          `700 33px ${SEMI}`,
          "#fff",
        );
    }
    tulis(c, "km/j", 330, 138, `500 21px ${SEMI}`, "#c3c8ca");
    lengkung(c, F.x, F.y, F.r, F.dari, F.ke, 3, "#d7dadb");
    lengkung(c, F.x, F.y, F.r - 4, F.dari, F.dari + 20, 8, "#c22a1c");
    for (const t of [0, 0.5, 1]) jejari(c, F.x, F.y, F.dari + (F.ke - F.dari) * t, F.r - 10, F.r + 5, 4, "#fff");
    tulis(c, "E", 374, 270, `700 24px ${SEMI}`, "#fff");
    tulis(c, "F", 468, 270, `700 24px ${SEMI}`, "#fff");
    pam(c, F.x, 165, 12, "#c3c8ca", false);

    // Plat bawah: aluminium berjalur serong.
    c.fillStyle = "#1a1c1e";
    c.fillRect(0, 309, 512, 91);
    const p = c.createLinearGradient(0, 322, 0, 378);
    p.addColorStop(0, "#c9cdcf");
    p.addColorStop(1, "#8f9598");
    c.fillStyle = p;
    for (const [x0, x1] of [
      [84, 112],
      [124, 152],
      [164, 428],
    ]) {
      c.beginPath();
      c.moveTo(x0 + 24, 324);
      c.lineTo(x1 + 24, 324);
      c.lineTo(x1, 376);
      c.lineTo(x0, 376);
      c.fill();
    }
    tulis(c, "KAPCAI 110", 306, 351, `italic 800 34px ${SEMPIT}`, "#1a1c1e");
  },
  hidup(c, b) {
    const { gear } = gearDan(b.laju, b.had, GEAR.analog);
    panah(c, 92, 50, -1, 21, b.isyarat < 0 ? HIJAU : "#31533f");
    lampu(c, 178, 50, 15, b.malam ? BIRU : "#2c4058");
    tulis(c, "N", 256, 51, `800 40px ${SEMI}`, gear ? "#31533f" : HIJAU);
    tulis(c, gear ? String(gear) : "1", 334, 51, `800 40px ${SEMI}`, gear ? KUNING : "#564a25");
    panah(c, 420, 50, 1, 21, b.isyarat > 0 ? HIJAU : "#31533f");
    // Odometer mekanikal: gelendong putih atas hitam, digit terakhir terbalik.
    const digit = b.jarak.replace(".", "").padStart(6, "0").slice(-6);
    for (let i = 0; i < 6; i++) {
      const akhir = i === 5;
      c.fillStyle = akhir ? "#e6e8e8" : "#050607";
      c.fillRect(135 + i * 21, 272, 19, 27);
      tulis(c, digit[i], 144.5 + i * 21, 287, `600 23px ${SEMPIT}`, akhir ? "#111" : "#fff");
    }
    const jarum = (x: number, y: number, a: number, r: number, tebal: number) => {
      jejari(c, x + 3, y + 5, a, -r * 0.12, r, tebal + 2, "rgba(0,0,0,0.45)");
      jejari(c, x, y, a, -r * 0.12, r, tebal, "#ff4a1c");
    };
    jarum(F.x, F.y, F.dari + (F.ke - F.dari) * b.baki, F.r - 6, 5);
    const { penuh } = skalaMeter(b.had);
    jarum(A.x, A.y, sudutA(Math.min(1, b.laju / penuh)), A.r - 4, 6);
    for (const [x, y, r] of [
      [A.x, A.y, 15],
      [F.x, F.y, 10],
    ]) {
      const h = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      h.addColorStop(0, "#4b5257");
      h.addColorStop(1, "#15181a");
      c.fillStyle = h;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  },
};

/** Motor 150: skrin LCD gelap dengan jalur RPM bertingkat di atas. */
const lcd: Muka = {
  w: 512,
  h: 303,
  latar(c, _had, elektrik) {
    c.fillStyle = "#080a0c";
    c.fillRect(0, 0, 512, 303);
    for (let i = 0; i <= 10; i++)
      tulis(c, String(i), 34 + i * 44.4, 92 - i * 1.6, `600 19px ${SEMI}`, i > 8 ? "#ff7a68" : "#9aa1a5");
    tulis(c, "x1000 rpm", 34, 118, `500 15px ${SEMI}`, "#6d757a", "left");
    tulis(c, "km/j", 366, 214, `500 24px ${SEMI}`, "#aeb4b8", "left");
    tulis(c, "GEAR", 70, 148, `600 17px ${SEMI}`, "#8b9297");
    c.strokeStyle = "#343b40";
    c.lineWidth = 2;
    c.strokeRect(27, 134, 86, 106);
    c.fillStyle = "#343b40";
    c.fillRect(24, 254, 464, 2);
    pam(c, 446, 148, 13, "#aeb4b8", elektrik);
  },
  hidup(c, b) {
    const { gear, putaran } = gearDan(b.laju, b.had, GEAR.lcd);
    const n = 30;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const tinggi = 26 + 26 * t ** 1.4;
      c.fillStyle = t < putaran ? (t > 0.8 ? MERAH : t > 0.62 ? KUNING : "#e9eced") : MALAP;
      c.fillRect(28 + i * 15.2, 76 - tinggi - t * 10, 11.5, tinggi);
    }
    tulis(c, gear ? String(gear) : "N", 70, 197, `800 78px ${SEMPIT}`, gear ? "#fff" : HIJAU);
    tulis(c, String(b.laju), 350, 186, `800 142px ${SEMPIT}`, "#fff", "right");
    jalur(c, 428, 168, 36, 74, 6, b.baki);
    tulis(c, b.jam, 28, 279, `600 27px ${SEMI}`, "#dfe3e5", "left");
    tulis(c, `${b.jarak} km`, 256, 279, `600 25px ${SEMI}`, "#aeb4b8");
    panah(c, 146, 160, -1, 15, b.isyarat < 0 ? HIJAU : MALAP);
    panah(c, 386, 160, 1, 15, b.isyarat > 0 ? HIJAU : MALAP);
    lampu(c, 476, 279, 13, b.malam ? BIRU : MALAP);
  },
};

const T = { x: 188, y: 176, r: 130, dari: 135, ke: 400 };
const sudutT = (t: number) => T.dari + (T.ke - T.dari) * t;
/** Motor sport dan elektrik prestasi: TFT berwarna dengan lengkung putaran. */
const tft: Muka = {
  w: 512,
  h: 302,
  latar(c, _had, elektrik) {
    const g = c.createLinearGradient(0, 0, 0, 302);
    g.addColorStop(0, "#10161b");
    g.addColorStop(1, "#05070a");
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 302);
    for (let i = 0; i <= 12; i += 2) {
      const a = sudutT(i / 12) * RAD;
      tulis(
        c,
        elektrik ? String(Math.round((i / 12) * 100)) : String(i),
        T.x + Math.cos(a) * 98,
        T.y + Math.sin(a) * 98,
        `600 20px ${SEMI}`,
        i > 9 ? "#ff7a68" : "#aeb4b8",
      );
    }
    tulis(c, "km/j", T.x, 232, `500 23px ${SEMI}`, "#aeb4b8");
    tulis(c, elektrik ? "MOD" : "GEAR", 424, 62, `600 19px ${SEMI}`, "#8b9297");
    c.fillStyle = "#2b3237";
    c.fillRect(364, 170, 122, 2);
    pam(c, 376, 200, 13, "#aeb4b8", elektrik);
  },
  hidup(c, b) {
    const { gear, putaran } = b.elektrik
      ? { gear: 0, putaran: Math.min(1, b.laju / Math.max(1, b.had)) }
      : gearDan(b.laju, b.had, GEAR.tft);
    lengkung(c, T.x, T.y, T.r, T.dari, T.ke, 22, MALAP);
    if (!b.elektrik) lengkung(c, T.x, T.y, T.r, sudutT(0.82), T.ke, 22, "#4a1712");
    if (putaran > 0) {
      lengkung(c, T.x, T.y, T.r, T.dari, sudutT(putaran), 22, putaran > 0.82 && !b.elektrik ? MERAH : KUNING);
      jejari(c, T.x, T.y, sudutT(putaran), 114, 146, 5, "#fff");
    }
    tulis(c, String(b.laju), T.x, 176, `800 104px ${SEMPIT}`, "#fff");
    if (b.elektrik)
      tulis(
        c,
        b.laju > b.had * 0.6 ? "SPORT" : "ECO",
        424,
        112,
        `800 54px ${SEMPIT}`,
        b.laju > b.had * 0.6 ? KUNING : HIJAU,
      );
    else tulis(c, gear ? String(gear) : "N", 424, 122, `800 104px ${SEMPIT}`, gear ? "#fff" : HIJAU);
    tulis(c, `${Math.round(b.baki * 100)}%`, 486, 201, `700 30px ${SEMPIT}`, b.baki < 0.2 ? MERAH : "#fff", "right");
    jalur(c, 364, 222, 122, 15, 8, b.baki);
    tulis(c, b.jam, 364, 266, `600 27px ${SEMI}`, "#dfe3e5", "left");
    tulis(c, b.jarak, 486, 266, `600 24px ${SEMI}`, "#aeb4b8", "right");
    panah(c, 34, 30, -1, 16, b.isyarat < 0 ? HIJAU : MALAP);
    panah(c, 342, 30, 1, 16, b.isyarat > 0 ? HIJAU : MALAP);
    lampu(c, 482, 28, 13, b.malam ? BIRU : MALAP);
  },
};

/** Skuter elektrik: TFT bulat, bateri pada lengkung bawah dan laju di tengah. */
const bulat: Muka = {
  w: 384,
  h: 384,
  latar(c, had) {
    const g = c.createRadialGradient(192, 192, 20, 192, 192, 192);
    g.addColorStop(0, "#141a1e");
    g.addColorStop(1, "#05070a");
    c.fillStyle = g;
    c.fillRect(0, 0, 384, 384);
    const { penuh, angka } = skalaMeter(had);
    for (let v = 0; v <= penuh; v += angka) {
      const a = (150 + (240 * v) / penuh) * RAD;
      tulis(c, String(v), 192 + Math.cos(a) * 124, 192 + Math.sin(a) * 124, `600 21px ${SEMI}`, "#aeb4b8");
    }
    tulis(c, "km/j", 192, 246, `500 24px ${SEMI}`, "#aeb4b8");
    pam(c, 150, 292, 13, "#aeb4b8", true);
  },
  hidup(c, b) {
    const { penuh } = skalaMeter(b.had);
    const n = 36;
    for (let i = 0; i < n; i++) {
      const nyala = i / n < b.laju / penuh;
      const a = 150 + (240 * (i + 0.12)) / n;
      lengkung(c, 192, 192, 164, a, a + (240 / n) * 0.72, 26, nyala ? (i / n > 0.8 ? "#ff8a1f" : KUNING) : MALAP);
    }
    tulis(c, String(b.laju), 192, 184, `800 122px ${SEMPIT}`, "#fff");
    tulis(c, `${Math.round(b.baki * 100)}%`, 170, 293, `700 34px ${SEMPIT}`, b.baki < 0.2 ? MERAH : HIJAU, "left");
    jalur(c, 132, 318, 124, 12, 8, b.baki);
    tulis(c, b.jam, 192, 104, `600 27px ${SEMI}`, "#dfe3e5");
    panah(c, 118, 128, -1, 13, b.isyarat < 0 ? HIJAU : MALAP);
    panah(c, 266, 128, 1, 13, b.isyarat > 0 ? HIJAU : MALAP);
    lampu(c, 196, 352, 11, b.malam ? BIRU : MALAP);
  },
};

const KR = { x: 130, y: 134, r: 104 };
const KL = { x: 430, y: 134, r: 112 };
const sudutK = (t: number) => 140 + 260 * t;
/** Kereta, van dan lori: putaran enjin di kiri, laju di kanan dan skrin kecil di antaranya. */
const kereta: Muka = {
  w: 580,
  h: 264,
  latar(c, had) {
    c.fillStyle = "#08090a";
    c.fillRect(0, 0, 580, 264);
    const { penuh, angka } = skalaMeter(had);
    for (const [d, n, langkah, merah, label, bahagi] of [
      [KR, 7, 1, 0.84, "x1000 rpm", 1],
      [KL, penuh, angka, 2, "km/j", 1],
    ] as const) {
      const g = c.createRadialGradient(d.x, d.y, 10, d.x, d.y, d.r + 12);
      g.addColorStop(0, "#1f2327");
      g.addColorStop(0.75, "#101214");
      g.addColorStop(1, "#060708");
      c.fillStyle = g;
      c.beginPath();
      c.arc(d.x, d.y, d.r + 12, 0, Math.PI * 2);
      c.fill();
      lengkung(c, d.x, d.y, d.r + 13, 0, 360, 4, "#8d9498");
      lengkung(c, d.x, d.y, d.r + 9, 0, 360, 2, "#33393d");
      if (merah < 1) lengkung(c, d.x, d.y, d.r - 3, sudutK(merah), sudutK(1), 9, "#c22a1c");
      const kecil = langkah / 4;
      for (let v = 0; v <= n + 0.001; v += kecil) {
        const besar = Math.abs(v / langkah - Math.round(v / langkah)) < 0.01;
        jejari(c, d.x, d.y, sudutK(v / n), d.r - (besar ? 16 : 8), d.r + 2, besar ? 5 : 2, besar ? "#fff" : "#9aa1a5");
        if (besar) {
          const a = sudutK(v / n) * RAD;
          const t = String(Math.round(v / bahagi));
          tulis(c, t, d.x + Math.cos(a) * (d.r - 36), d.y + Math.sin(a) * (d.r - 36), `700 29px ${SEMI}`, "#fff");
        }
      }
      tulis(c, label, d.x, d.y + 74, `500 18px ${SEMI}`, "#aeb4b8");
    }
  },
  hidup(c, b) {
    const { gear, putaran } = gearDan(b.laju, b.had, GEAR.lcd);
    panah(c, 256, 40, -1, 16, b.isyarat < 0 ? HIJAU : MALAP);
    panah(c, 306, 40, 1, 16, b.isyarat > 0 ? HIJAU : MALAP);
    c.fillStyle = "#0c1a1f";
    c.fillRect(250, 70, 62, 116);
    tulis(c, gear ? "D" : "P", 281, 98, `800 46px ${SEMPIT}`, "#dff3f7");
    tulis(c, b.jam, 281, 138, `600 25px ${SEMI}`, "#a9d4de");
    tulis(c, b.jarak, 281, 168, `600 21px ${SEMI}`, "#a9d4de");
    pam(c, 262, 210, 9, "#aeb4b8", b.elektrik);
    jalur(c, 278, 204, 36, 12, 4, b.baki);
    lampu(c, 284, 242, 11, b.malam ? BIRU : MALAP);
    const { penuh } = skalaMeter(b.had);
    for (const [d, t] of [
      [KR, putaran * 0.8],
      [KL, Math.min(1, b.laju / penuh)],
    ] as const) {
      const a = sudutK(t);
      jejari(c, d.x + 3, d.y + 4, a, -16, d.r - 14, 8, "rgba(0,0,0,0.5)");
      jejari(c, d.x, d.y, a, -16, d.r - 12, 6, "#ff4a1c");
      const g = c.createRadialGradient(d.x - 6, d.y - 6, 2, d.x, d.y, 20);
      g.addColorStop(0, "#4b5257");
      g.addColorStop(1, "#111315");
      c.fillStyle = g;
      c.beginPath();
      c.arc(d.x, d.y, 19, 0, Math.PI * 2);
      c.fill();
    }
  },
};

const MUKA: Record<PanelMeter["gaya"], Muka> = { analog, lcd, tft, bulat, kereta };

/** Lebar kanvas dalam piksel: telefon memakai separuh piksel, dan panelnya masih lebih halus daripada skrinnya. */
export const saizPanel = (gaya: PanelMeter["gaya"], telefon: boolean) => {
  const { w, h } = MUKA[gaya];
  const k = telefon ? 0.75 : 1.25;
  return { w: Math.round(w * k), h: Math.round(h * k), k };
};

/** Pelukis bagi satu panel; latarnya disimpan pada kanvas sendiri. */
export function buatPelukis(gaya: PanelMeter["gaya"], telefon: boolean) {
  const { w, h, k } = saizPanel(gaya, telefon);
  const kanvas = document.createElement("canvas");
  const latar = document.createElement("canvas");
  kanvas.width = latar.width = w;
  kanvas.height = latar.height = h;
  const c = kanvas.getContext("2d");
  const l = latar.getContext("2d");
  const m = MUKA[gaya];
  let siap = "";
  return {
    kanvas,
    lukis(b: BacaanMeter) {
      if (!c || !l) return;
      // Fon laman mungkin tiba selepas lukisan pertama, jadi latar dilukis semula sekali apabila ia sedia.
      const kunci = `${b.had}|${b.elektrik}|${document.fonts?.status ?? ""}`;
      if (kunci !== siap) {
        siap = kunci;
        l.setTransform(k, 0, 0, k, 0, 0);
        m.latar(l, b.had, b.elektrik);
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(latar, 0, 0);
      c.setTransform(k, 0, 0, k, 0, 0);
      m.hidup(c, b);
      kaca(c, m.w, m.h);
    },
  };
}
