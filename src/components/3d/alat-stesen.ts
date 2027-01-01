/** Bentuk dan skrin stesen yang bergerak atau berubah: skrin pam, pembaca kad, pintu kabinet dan penutup tangki. */
import { formatRinggit } from "@/lib/utils";
import { PETROL_PRICE_PER_L } from "@/vehicles/catalog";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RUPA_BAHARU } from "./rupa";

export function cat(g: THREE.BufferGeometry, hex: string) {
  const warna = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const isi = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) warna.toArray(isi, i * 3);
  return g.setAttribute("color", new THREE.BufferAttribute(isi, 3));
}
export const kotak = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string) =>
  cat(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
const gabung = (g: THREE.BufferGeometry[]) => {
  const hasil = mergeGeometries(g.map((x) => x.toNonIndexed()));
  for (const x of g) x.dispose();
  return hasil;
};

/** Pintu kabinet yang dibuka, setempat kepada stesen tukar: pusat pintu, saiznya dan muka kabinet. */
export const PINTU = RUPA_BAHARU
  ? { x: 0.75, y: 0.82, w: 0.98, h: 0.52, z: -2.4, cat: "#1f7a69" }
  : { x: 0.7, y: 0.9, w: 0.6, h: 0.6, z: -2.4, cat: "#1f8a78" };
export const DALAM_SLOT = 0.46;

/** Daun pintu dengan engsel di tepi kiri (asalan), menghadap +z. */
export function daunPintu(): THREE.BufferGeometry {
  const { w, h, cat: warna } = PINTU;
  return gabung([
    kotak(w, h, 0.035, w / 2, 0, 0.02, warna),
    kotak(w - 0.06, h - 0.06, 0.02, w / 2, 0, -0.004, "#39413f"),
    kotak(0.045, h * 0.46, 0.04, w - 0.11, 0, 0.056, "#c9cdca"),
    ...[-1, 1].map((s) => kotak(0.03, 0.09, 0.03, 0.03, s * h * 0.34, 0.046, "#4a5458")),
    ...[0, 1, 2, 3].map((i) => kotak(w * 0.4, 0.012, 0.01, w * 0.42, -h * 0.28 + i * 0.045, 0.041, "#1a4d42")),
  ]);
}

/** Ruang slot: dinding dalam, rel dan palam sesentuh. Asalan di pusat bukaan. */
export function ruangSlot(): THREE.BufferGeometry {
  const { w, h } = PINTU;
  const d = DALAM_SLOT;
  const t = 0.02;
  const bahagian = [
    kotak(w, h, t, 0, 0, -d, "#171c1c"),
    kotak(w, t, d, 0, -h / 2, -d / 2, "#2b3231"),
    kotak(w, t, d, 0, h / 2, -d / 2, "#1d2322"),
    ...[-1, 1].map((s) => kotak(t, h, d, (s * w) / 2, 0, -d / 2, "#232a29")),
    ...[-1, 1].map((s) => kotak(0.02, 0.03, d * 0.9, s * 0.11, -0.13, -d / 2, "#8d9698")),
    kotak(0.12, 0.05, 0.03, 0, -0.02, -d + 0.03, "#c9973f"),
  ];
  return gabung(bahagian);
}

/** Pembaca kad; asalan pada mukanya, menghadap −z (ke arah kurier apabila alat menghala +z). */
export function pembaca(): THREE.BufferGeometry {
  return gabung([
    kotak(0.11, 0.17, 0.05, 0, 0, 0.03, "#1b1e20"),
    kotak(0.085, 0.06, 0.006, 0, 0.042, 0.003, "#9fe3c6"),
    ...[0, 1, 2].flatMap((i) =>
      [-1, 0, 1].map((k) => kotak(0.018, 0.013, 0.006, k * 0.026, -0.012 - i * 0.02, 0.003, "#8d9698")),
    ),
  ]);
}

const MUKA_PAM = { y: RUPA_BAHARU ? 1.64 : 1.48, z: RUPA_BAHARU ? 0.238 : 0.234, w: 0.42, h: 0.28 };
export const X_PAM = 2.05;

/** Dua muka skrin satu pam; `bil` memilih separuh tekstur bersama (pam 1 di kiri, pam 2 di kanan). */
export function mukaSkrin(pam: 0 | 1, tunggal: boolean): THREE.BufferGeometry {
  const muka = [1, -1].map((s) => {
    const g = new THREE.PlaneGeometry(MUKA_PAM.w, MUKA_PAM.h);
    if (!tunggal) {
      const { uv } = g.attributes;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + pam * 0.5);
    }
    if (s < 0) g.rotateY(Math.PI);
    return g.translate(pam ? X_PAM : -X_PAM, MUKA_PAM.y, s * (MUKA_PAM.z + 0.004));
  });
  return mergeGeometries(muka);
}

export const LEBAR_SKRIN = 384;
export const TINGGI_SKRIN = 256;
export interface IsiSkrin {
  nombor: number;
  liter: number;
  keadaan: "sedia" | "diterima" | "mengisi" | "siap";
}
const TEKS: Record<IsiSkrin["keadaan"], string> = {
  sedia: "Sedia",
  diterima: "Diterima",
  mengisi: "Mengisi",
  siap: "Terima kasih",
};

/** Satu muka skrin pam: nombor pam, jumlah ringgit, liter dan harga seliter. */
export function lukisSkrin(c: CanvasRenderingContext2D, kiri: number, { nombor, liter, keadaan }: IsiSkrin): void {
  const L = LEBAR_SKRIN;
  c.fillStyle = "#0c1715";
  c.fillRect(kiri, 0, L, TINGGI_SKRIN);
  const hijau = keadaan === "diterima" || keadaan === "siap";
  c.fillStyle = hijau ? "#0f7a4c" : "#173e35";
  c.fillRect(kiri, 0, L, 52);
  c.textBaseline = "middle";
  c.fillStyle = "#ffffff";
  c.textAlign = "left";
  c.font = "700 38px 'Barlow Condensed', sans-serif";
  c.fillText(TEKS[keadaan], kiri + 16, 28);
  c.textAlign = "right";
  c.fillText(`Pam ${nombor}`, kiri + L - 16, 28);
  c.fillStyle = "#b9f3d6";
  c.font = "700 84px 'Barlow Condensed', sans-serif";
  c.fillText(formatRinggit(liter * PETROL_PRICE_PER_L), kiri + L - 16, 104);
  c.font = "700 58px 'Barlow Condensed', sans-serif";
  c.fillText(`${liter.toFixed(2)} L`, kiri + L - 16, 176);
  c.fillStyle = "#ffd27a";
  c.font = "700 32px 'Barlow Condensed', sans-serif";
  c.fillText(`${formatRinggit(PETROL_PRICE_PER_L)} / L`, kiri + L - 16, 230);
}

/** Muka skrin pengecas dan kabinet bateri, setempat kepada stesen; menghadap petak. */
export const SKRIN_CAS = RUPA_BAHARU
  ? { x: [-1.82, 1.68], y: 1.56, z: -3.345, w: 0.33, h: 0.3 }
  : { x: [-1.75, 1.75], y: 1.54, z: -3.37, w: 0.36, h: 0.22 };
export const SKRIN_TUKAR = RUPA_BAHARU
  ? { x: [0], y: 2.37, z: -2.325, w: 1.2, h: 0.36 }
  : { x: [0], y: 2.28, z: -2.355, w: 0.86, h: 0.48 };

const KABINET = {
  sedia: "Tukar bateri",
  letak: "Letak bateri lama",
  ambil: "Ambil bateri penuh",
  siap: "Terima kasih",
};
/** Skrin kabinet bateri: arahan semasa dan bilangan bateri yang penuh. */
export function lukisKabinet(c: CanvasRenderingContext2D, arahan: keyof typeof KABINET): void {
  const { width: L, height: T } = c.canvas;
  c.fillStyle = "#0c1715";
  c.fillRect(0, 0, L, T);
  c.fillStyle = arahan === "sedia" ? "#173e35" : "#0f7a4c";
  c.fillRect(0, 0, 18, T);
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.fillStyle = "#ffffff";
  c.font = "700 92px 'Barlow Condensed', sans-serif";
  c.fillText(KABINET[arahan], 48, T * 0.36, L - 72);
  c.fillStyle = "#b9f3d6";
  c.font = "700 56px 'Barlow Condensed', sans-serif";
  c.fillText(arahan === "siap" ? "100%" : "7 bateri penuh", 48, T * 0.74);
}

/** Skrin pengecas: peratus bateri besar, bar dan keadaan. */
export function lukisCas(
  c: CanvasRenderingContext2D,
  peratus: number | null,
  keadaan: "sambung" | "cas" | "penuh",
): void {
  const { width: L, height: T } = c.canvas;
  c.fillStyle = "#0c1715";
  c.fillRect(0, 0, L, T);
  c.fillStyle = peratus === null ? "#173e35" : "#0f7a4c";
  c.fillRect(0, 0, L, 56);
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.fillStyle = "#ffffff";
  c.font = "700 40px 'Barlow Condensed', sans-serif";
  const tajuk = { sambung: "Sambung kabel", cas: "Mengecas", penuh: "Penuh" }[keadaan];
  c.fillText(peratus === null ? "Sedia" : tajuk, 16, 30);
  c.fillStyle = "#b9f3d6";
  c.textAlign = "center";
  c.font = `700 ${peratus === null ? 64 : 128}px 'Barlow Condensed', sans-serif`;
  c.fillText(peratus === null ? "Cas bateri" : `${peratus}%`, L / 2, T * 0.5, L - 32);
  c.fillStyle = "#24413a";
  c.fillRect(16, T - 50, L - 32, 30);
  c.fillStyle = "#3fd08f";
  c.fillRect(16, T - 50, ((L - 32) * (peratus ?? 0)) / 100, 30);
}

/** Pintu kecil tangki kereta; engsel di tepi hadapan (asalan), muka luar menghadap +x. */
export function pintuTangki(warna: string): THREE.BufferGeometry {
  return gabung([
    kotak(0.008, 0.16, 0.17, 0.004, 0, -0.085, warna),
    kotak(0.01, 0.13, 0.14, -0.004, 0, -0.085, "#2b3032"),
  ]);
}
/** Mulut tangki: bekas gelap dan leher logam; asalan di pusat mulut, menghadap +x. */
export function mulutTangki(): THREE.BufferGeometry {
  const cakera = (r: number, tebal: number, x: number, hex: string) =>
    cat(new THREE.CylinderGeometry(r, r, tebal, 20).rotateZ(Math.PI / 2).translate(x, 0, 0), hex);
  return gabung([
    kotak(0.006, 0.16, 0.17, 0.001, 0, 0, "#121516"),
    cakera(0.045, 0.014, 0.006, "#8d9698"),
    cakera(0.032, 0.004, 0.014, "#050606"),
  ]);
}
/** Penutup yang dipulas keluar; asalan di pusatnya, paksi sepanjang +x. */
export function penutupTangki(): THREE.BufferGeometry {
  const badan = cat(new THREE.CylinderGeometry(0.041, 0.044, 0.026, 18).rotateZ(Math.PI / 2), "#1b1e20");
  return gabung([badan, kotak(0.016, 0.07, 0.016, 0.02, 0, 0, "#2e3336")]);
}
