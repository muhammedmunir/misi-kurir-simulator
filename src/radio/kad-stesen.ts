/**
 * Kad stesen lukisan sendiri: corak mengikut jenis lagu, dengan nama pendek stesen. Logo sebenar ialah tanda dagangan
 * stesen dan tidak dipakai atau ditiru di sini.
 */
import type { Motif, Stesen } from "./stesen";

type C = CanvasRenderingContext2D;
const FON = '"Barlow Condensed", "Barlow Semi Condensed", sans-serif';

/** Setiap corak dilukis dalam petak 100 × 100; bahagian bawah dibiarkan lapang untuk nama. */
const MOTIF: Record<Motif, (c: C) => void> = {
  irama(c) {
    for (const [i, h] of [18, 34, 50, 28, 58, 40, 24, 46, 16].entries()) c.fillRect(10 + i * 9.2, 62 - h, 5.6, h);
  },
  piring(c) {
    c.lineWidth = 2.6;
    for (const r of [44, 36, 28]) {
      c.beginPath();
      c.arc(50, 36, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    c.arc(50, 36, 15, 0, Math.PI * 2);
    c.arc(50, 36, 3.5, 0, Math.PI * 2, true);
    c.fill();
  },
  ombak(c) {
    c.lineWidth = 6;
    for (const y of [16, 32, 48]) {
      c.beginPath();
      c.moveTo(-10, y);
      for (let x = -10; x < 110; x += 30) c.bezierCurveTo(x + 8, y - 13, x + 22, y + 13, x + 30, y);
      c.stroke();
    }
  },
  suara(c) {
    for (const [i, l] of [62, 80, 46].entries()) c.fillRect(10, 12 + i * 16, l, 8);
  },
  gerbang(c) {
    c.lineWidth = 4;
    for (const s of [1, 0.72, 0.44]) {
      const [w, h] = [34 * s, 52 * s];
      c.beginPath();
      c.moveTo(50 - w, 62);
      c.lineTo(50 - w, 62 - h * 0.5);
      c.quadraticCurveTo(50 - w, 62 - h * 0.86, 50, 62 - h);
      c.quadraticCurveTo(50 + w, 62 - h * 0.86, 50 + w, 62 - h * 0.5);
      c.lineTo(50 + w, 62);
      c.stroke();
    }
  },
  jalur(c) {
    for (let x = -30; x < 110; x += 22) {
      c.beginPath();
      c.moveTo(x, 62);
      c.lineTo(x + 34, 0);
      c.lineTo(x + 45, 0);
      c.lineTo(x + 11, 62);
      c.fill();
    }
  },
  kekisi(c) {
    c.lineWidth = 4;
    for (const x of [8, 38, 68]) {
      c.strokeRect(x, 6, 24, 24);
      c.strokeRect(x + 7, 13, 10, 10);
      c.strokeRect(x, 36, 24, 24);
      c.strokeRect(x + 7, 43, 10, 10);
    }
  },
  kolam(c) {
    c.lineWidth = 3.4;
    for (const [x, y] of [
      [50, 18],
      [32, 34],
      [68, 34],
      [50, 50],
    ]) {
      c.beginPath();
      c.arc(x, y, 14, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(x, y, 3.6, 0, Math.PI * 2);
      c.fill();
    }
  },
};

/** Lukis kad pada (x, y) dengan sisi `saiz`; `redup` untuk stesen yang tidak berbunyi. */
export function lukisKad(c: C, s: Stesen, x: number, y: number, saiz: number, redup = false): void {
  const [latar, corak, tulisan] = s.warna;
  c.save();
  c.translate(x, y);
  c.scale(saiz / 100, saiz / 100);
  c.beginPath();
  c.roundRect(0, 0, 100, 100, 12);
  c.clip();
  c.fillStyle = latar;
  c.fillRect(0, 0, 100, 100);
  c.fillStyle = corak;
  c.strokeStyle = corak;
  MOTIF[s.motif](c);
  c.fillStyle = latar;
  c.fillRect(0, 62, 100, 38);
  c.fillStyle = tulisan;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.font = `800 40px ${FON}`;
  c.fillText(s.pendek, 50, 93, 90);
  if (redup) {
    c.fillStyle = "rgba(12, 15, 17, 0.45)";
    c.fillRect(0, 0, 100, 100);
  }
  c.restore();
}
