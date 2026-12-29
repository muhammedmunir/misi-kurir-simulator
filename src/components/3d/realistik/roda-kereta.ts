import * as THREE from "three";
import { TELEFON } from "../rupa";

/** Muka rim asal disimpan sehingga pecahan jejari ini; selebihnya ialah tayar baharu. */
const MUKA = 0.8;
const RUAS = TELEFON ? 24 : 36;
const ALUR = 0.006;

const persentil = (a: number[], k: number) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * k))];

/**
 * Bahagian tayar yang terlindung oleh ambang roda tidak pernah wujud dalam model asal; tepinya bergerigi dan
 * lubangnya kelihatan apabila roda berpusing. Muka rim dikekalkan, tayar dan dinding dalam dibina semula.
 * `sisi` ialah arah luar pada paksi x: 1 bagi roda kiri, -1 bagi roda kanan. `jauh`: tanpa alur tapak.
 */
export function kemasRoda(g: THREE.BufferGeometry, sisi: 1 | -1, jauh = false): THREE.BufferGeometry {
  const p = g.attributes.position;
  const jejari = (i: number) => Math.hypot(p.getY(i), p.getZ(i));
  // Separuh bawah roda sentiasa lengkap; semua ukuran diambil dari situ.
  const bawah: number[] = [];
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0 && Math.abs(p.getZ(i)) < -p.getY(i)) bawah.push(i);
  const r = persentil(bawah.map(jejari), 0.98);
  const luar = (i: number) => p.getX(i) * sisi;
  const tapak = bawah.filter((i) => jejari(i) > r * 0.93);
  const xDalam = persentil(tapak.map(luar), 0.04);
  const xLuar = persentil(tapak.map(luar), 0.96);
  const lebar = xLuar - xDalam;
  const muka = (dari: number, hingga: number) => {
    const x = bawah.filter((i) => jejari(i) >= r * dari && jejari(i) < r * hingga && luar(i) > xLuar - lebar * 0.4);
    return x.length ? persentil(x.map(luar), 0.5) : xLuar;
  };

  const n = g.index ? g.index.count : p.count;
  const bucu = (k: number) => (g.index ? g.index.getX(k) : k);
  const simpan: number[] = [];
  for (let k = 0; k < n; k += 3) {
    const t = [bucu(k), bucu(k + 1), bucu(k + 2)];
    if (t.some((i) => jejari(i) < r * MUKA) && t.every((i) => jejari(i) < r * 0.97 && luar(i) > xDalam + 0.036))
      simpan.push(...t);
  }

  const c = Math.min(0.03, lebar * 0.16);
  const xTepi = muka(0.74, MUKA) + 0.001;
  // [jejari, x] dari hab dalam, mengelilingi tapak, ke bawah muka rim.
  const garis: [number, number][] = [
    [0, xDalam + 0.024],
    [r * 0.6, xDalam + 0.024],
    [r * 0.68, xDalam + 0.004],
    [r * 0.88, xDalam],
    [r * 0.965, xDalam + c * 0.4],
    [r, xDalam + c],
  ];
  const dari = xDalam + c;
  const jarak = lebar - 2 * c;
  for (const k of jauh ? [] : [0.25, 0.5, 0.75]) {
    const x = dari + jarak * k;
    garis.push([r, x - 0.008], [r - ALUR, x - 0.005], [r - ALUR, x + 0.005], [r, x + 0.008]);
  }
  garis.push(
    [r, xLuar - c],
    [r * 0.965, xLuar - c * 0.4],
    [r * 0.88, xLuar],
    // Turun curam di bawah muka asal supaya tepi rim tidak ditindih, kemudian tong dan dinding gelap di belakang jejari.
    [r * MUKA, xTepi],
    [r * 0.76, muka(0.7, 0.78) - 0.022],
    [r * 0.7, xDalam + 0.034],
    [0, xDalam + 0.034],
  );
  const tayar = new THREE.LatheGeometry(
    garis.map(([j, x]) => new THREE.Vector2(j, x)),
    jauh ? 20 : RUAS,
  );
  // Lathe berputar pada paksi y; paksi roda ialah x.
  tayar.applyMatrix4(new THREE.Matrix4().set(0, sisi, 0, 0, 1, 0, 0, 0, 0, 0, -sisi, 0, 0, 0, 0, 1));
  const ti = tayar.index as THREE.BufferAttribute;

  // Getah diambil daripada satu titik tapak di bawah roda.
  const contoh = tapak.reduce((a, i) => {
    const nilai = (k: number) => Math.abs(luar(k) - (xDalam + xLuar) / 2) + Math.abs(p.getZ(k));
    return nilai(i) < nilai(a) ? i : a;
  }, tapak[0]);
  const baharu = new THREE.BufferGeometry();
  const urutan = new Map<number, number>();
  for (const i of simpan) if (!urutan.has(i)) urutan.set(i, urutan.size);
  const asal = [...urutan.keys()];
  const jumlah = asal.length + tayar.attributes.position.count;
  for (const [nama, a] of Object.entries(g.attributes)) {
    const s = a.itemSize;
    const isi = new (a.array.constructor as new (n: number) => THREE.TypedArray)(jumlah * s);
    const b = new THREE.BufferAttribute(isi, s, a.normalized);
    const ganti = nama === "position" || nama === "normal" ? tayar.attributes[nama] : null;
    for (let i = 0; i < jumlah; i++)
      for (let k = 0; k < s; k++)
        b.setComponent(
          i,
          k,
          i < asal.length
            ? a.getComponent(asal[i], k)
            : ganti
              ? ganti.getComponent(i - asal.length, k)
              : a.getComponent(contoh, k),
        );
    baharu.setAttribute(nama, b);
  }
  // Segi tiga yang merentas sempadan ditarik ke bulatan yang tepat, jadi pinggir rim tidak bergerigi.
  const q = baharu.attributes.position;
  for (const [i, a] of asal.entries()) {
    const j = jejari(a);
    if (j > r * MUKA) q.setXYZ(i, xTepi * sisi, (p.getY(a) * r * MUKA) / j, (p.getZ(a) * r * MUKA) / j);
  }
  baharu.setIndex([
    ...simpan.map((i) => urutan.get(i) as number),
    ...Array.from({ length: ti.count }, (_, k) => ti.getX(k) + asal.length),
  ]);
  tayar.dispose();
  return baharu;
}
