/**
 * Mural sawah pada dinding berbumbung genting. Semua cat berada pada satu satah dan dilukis mengikut turutan, dari
 * langit ke hadapan; bahannya tidak menulis kedalaman, jadi lapisan itu tidak berjalur dan tidak terkeluar dari dinding.
 */
import * as THREE from "three";
import type { Acuan, AcuanRingan } from "./acuan";

const [W, H, DASAR] = [7.8, 2.7, 0.34];
const SATAH = 0.165;
type Titik = readonly [number, number];

export function strukturMural(b: Acuan) {
  b.kotak("konkrit", [8.8, 0.045, 3], [0, 0, 0.7], "#b5ac9b");
  b.kotak("plaster", [8, 3.14, 0.3], [0, 0.04, 0], "#e3dac4");
  for (const x of [-4, 4]) b.kotak("kemas", [0.4, 3.34, 0.5], [x, 0.04, 0], "#8a3a2a");
  for (const s of [-1, 1]) b.kotak("genting", [8.7, 0.07, 0.46], [0, 3.27, s * 0.19], "#a5492f", { putarX: s * 0.5 });
  b.kotak("kemas", [8.7, 0.09, 0.12], [0, 3.36, 0], "#8a3a2a");
}

export function seniMural(b: AcuanRingan) {
  const muka = (bentuk: THREE.Shape, warna: string, atas?: string) => {
    const g = new THREE.ShapeGeometry(bentuk, 20).translate(0, DASAR, SATAH);
    b.cat(g, warna, { atas, nyala: 0.12 });
  };
  const poligon = (warna: string, ...t: Titik[]) =>
    muka(new THREE.Shape(t.map(([x, y]) => new THREE.Vector2(x, y))), warna);
  const bulat = (warna: string, x: number, y: number, r: number) => {
    const s = new THREE.Shape();
    s.absarc(x, y, r, 0, Math.PI * 2);
    muka(s, warna);
  };
  const [k, n] = [-W / 2, W / 2];
  /** Jalur berombak dari kiri ke kanan mural, turun hingga ke bawah. */
  const ombak = (warna: string, y: number, tinggi: number, kerap: number, fasa: number, atas?: string) => {
    const t = Array.from({ length: 41 }, (_, i) => {
      const x = k + (W * i) / 40;
      return new THREE.Vector2(
        x,
        y + Math.sin(x * kerap + fasa) * tinggi + Math.sin(x * kerap * 2.3 + fasa * 2) * tinggi * 0.4,
      );
    });
    muka(new THREE.Shape([new THREE.Vector2(k, 0), ...t, new THREE.Vector2(n, 0)]), warna, atas);
  };

  muka(
    new THREE.Shape([
      new THREE.Vector2(k, 0),
      new THREE.Vector2(k, H),
      new THREE.Vector2(n, H),
      new THREE.Vector2(n, 0),
    ]),
    "#ffd59a",
    "#5fa9c9",
  );
  bulat("#ffe3b0", 1.7, 1.72, 0.52);
  bulat("#ff9f4a", 1.7, 1.72, 0.4);
  ombak("#7fa9a4", 1.5, 0.2, 1.1, 0.4);
  ombak("#4f8579", 1.24, 0.17, 1.5, 2.1);
  ombak("#2f6a4f", 1.04, 0.05, 3.2, 0.5);
  // Petak sawah, semakin luas ke hadapan.
  for (const [warna, y, fasa] of [
    ["#c9c04a", 0.95, 0.2],
    ["#8db845", 0.79, 1.4],
    ["#d6c651", 0.6, 2.6],
    ["#6fa63c", 0.38, 0.9],
  ] as const)
    ombak(warna, y, 0.035, 1.3, fasa);
  poligon("#a8713f", [k, 0], [k, 0.17], [n, 0.24], [n, 0]);

  // Rumah kampung bertiang.
  const rx = -2.35;
  for (const x of [-0.92, -0.32, 0.3, 0.9])
    poligon("#5b3b25", [rx + x, 0.36], [rx + x, 0.78], [rx + x + 0.08, 0.78], [rx + x + 0.08, 0.36]);
  poligon("#b9753f", [rx - 1, 0.76], [rx - 1, 1.42], [rx + 1.04, 1.42], [rx + 1.04, 0.76]);
  for (let i = 0; i < 9; i++) {
    const x = rx - 0.94 + i * 0.22;
    if (i % 2) poligon("#a5662f", [x, 0.78], [x, 1.4], [x + 0.11, 1.4], [x + 0.11, 0.78]);
  }
  for (const x of [-0.72, 0.5]) {
    poligon("#f4ead0", [rx + x, 0.94], [rx + x, 1.3], [rx + x + 0.34, 1.3], [rx + x + 0.34, 0.94]);
    poligon("#2f6f86", [rx + x + 0.04, 0.98], [rx + x + 0.04, 1.26], [rx + x + 0.15, 1.26], [rx + x + 0.15, 0.98]);
    poligon("#2f6f86", [rx + x + 0.19, 0.98], [rx + x + 0.19, 1.26], [rx + x + 0.3, 1.26], [rx + x + 0.3, 0.98]);
  }
  poligon("#4a2c1b", [rx - 0.15, 0.78], [rx - 0.15, 1.32], [rx + 0.2, 1.32], [rx + 0.2, 0.78]);
  poligon("#7d2f24", [rx - 1.28, 1.36], [rx - 0.78, 1.98], [rx + 0.82, 1.98], [rx + 1.32, 1.36]);
  poligon("#a14431", [rx - 0.9, 1.92], [rx - 0.62, 2.2], [rx + 0.66, 2.2], [rx + 0.94, 1.92]);
  poligon("#f4ead0", [rx - 0.24, 0.3], [rx - 0.15, 0.78], [rx + 0.2, 0.78], [rx + 0.3, 0.3]);
  for (let i = 0; i < 4; i++) {
    const y = 0.36 + i * 0.11;
    poligon("#b9753f", [rx - 0.22, y], [rx - 0.21, y + 0.045], [rx + 0.27, y + 0.045], [rx + 0.28, y]);
  }

  // Pokok kelapa di kedua-dua sisi.
  for (const [x, tinggi, condong] of [
    [-3.55, 1.95, 0.2],
    [3.3, 2.05, -0.3],
    [2.95, 1.55, 0.14],
  ] as const) {
    poligon(
      "#7a5433",
      [x, 0.2],
      [x + condong * 0.6 - 0.02, tinggi * 0.6],
      [x + condong, tinggi],
      [x + condong + 0.07, tinggi],
      [x + condong * 0.6 + 0.09, tinggi * 0.6],
      [x + 0.15, 0.2],
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const [cx, sy] = [Math.cos(a), Math.sin(a)];
      const p = 0.62;
      const [ax, ay] = [x + condong + 0.035, tinggi];
      muka(
        (() => {
          const s = new THREE.Shape();
          s.moveTo(ax, ay);
          s.quadraticCurveTo(
            ax + cx * p * 0.55 - sy * 0.12,
            ay + sy * p * 0.4 + 0.2,
            ax + cx * p,
            ay + sy * p * 0.6 - 0.12,
          );
          s.quadraticCurveTo(ax + cx * p * 0.5 + sy * 0.04, ay + sy * p * 0.35 + 0.02, ax, ay);
          return s;
        })(),
        i % 2 ? "#2c6b3c" : "#3f8a48",
      );
    }
    for (const dx of [-0.05, 0.09]) bulat("#c98a2e", x + condong + dx, tinggi - 0.07, 0.06);
  }

  // Kurier berbasikal dengan kotak kuning, menuju ke rumah.
  const [bx, by, r] = [0.45, 0.47, 0.25];
  const batang = (warna: string, tebal: number, [x1, y1]: Titik, [x2, y2]: Titik) => {
    const p = Math.hypot(x2 - x1, y2 - y1);
    const [dx, dy] = [(-(y2 - y1) / p) * (tebal / 2), ((x2 - x1) / p) * (tebal / 2)];
    poligon(
      warna,
      [bx + x1 + dx, by + y1 + dy],
      [bx + x2 + dx, by + y2 + dy],
      [bx + x2 - dx, by + y2 - dy],
      [bx + x1 - dx, by + y1 - dy],
    );
  };
  for (const x of [-0.42, 0.42]) {
    const s = new THREE.Shape();
    s.absarc(bx + x, by, r, 0, Math.PI * 2);
    const lubang = new THREE.Path();
    lubang.absarc(bx + x, by, r - 0.045, 0, Math.PI * 2, true);
    s.holes.push(lubang);
    muka(s, "#23211f");
  }
  const besi = "#c0392b";
  batang(besi, 0.045, [0.42, 0], [0.12, 0.42]);
  batang(besi, 0.045, [0.12, 0.42], [-0.05, 0]);
  batang(besi, 0.045, [-0.05, 0], [0.42, 0]);
  batang(besi, 0.045, [0.12, 0.38], [-0.28, 0.4]);
  batang(besi, 0.045, [-0.28, 0.4], [-0.05, 0]);
  batang(besi, 0.045, [-0.42, 0], [-0.3, 0.56]);
  batang("#23211f", 0.04, [-0.3, 0.56], [-0.42, 0.6]);
  poligon("#ffb80f", [bx + 0.2, by + 0.44], [bx + 0.2, by + 0.86], [bx + 0.64, by + 0.86], [bx + 0.64, by + 0.44]);
  poligon("#151515", [bx + 0.2, by + 0.61], [bx + 0.2, by + 0.68], [bx + 0.64, by + 0.68], [bx + 0.64, by + 0.61]);
  batang("#2b3550", 0.13, [0.1, 0.5], [-0.14, 0.26]);
  batang("#2b3550", 0.1, [-0.14, 0.28], [-0.03, -0.06]);
  batang("#235ca1", 0.24, [0.1, 0.46], [0.0, 0.92]);
  batang("#235ca1", 0.09, [0.0, 0.84], [-0.2, 0.68]);
  batang("#cb9468", 0.07, [-0.2, 0.68], [-0.38, 0.62]);
  bulat("#cb9468", bx - 0.05, by + 1.05, 0.115);
  const topi = new THREE.Shape();
  topi.absarc(bx - 0.04, by + 1.07, 0.15, -0.1, Math.PI + 0.1);
  muka(topi, "#ffb80f");

  // Burung di langit.
  for (const [x, y, s] of [
    [0.2, 2.2, 1],
    [0.62, 2.36, 0.8],
    [-0.35, 2.38, 0.7],
  ] as const)
    poligon("#2f4a56", [x - 0.16 * s, y + 0.07 * s], [x, y - 0.01], [x + 0.16 * s, y + 0.07 * s], [x, y + 0.025]);
}
