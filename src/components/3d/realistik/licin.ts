import * as THREE from "three";

/** Kunci satu milimeter; muat dalam integer tepat kerana kenderaan tidak melebihi 8 m dari pusatnya. */
const kunci = (x: number, y: number, z: number) =>
  ((Math.round(x * 1000) + 8192) * 16384 + Math.round(y * 1000) + 8192) * 16384 + Math.round(z * 1000) + 8192;

/**
 * Ratakan normal badan kenderaan supaya pantulan mengalir licin pada panel. Kedudukan bucu tidak berubah, dan jiran yang
 * menghadap terlalu lain (`had` = kosinus sudut) tidak dikira, jadi lipatan panel dan tepi lampu kekal tajam.
 */
export function licinkanNormal(g: THREE.BufferGeometry, pusingan = 3, had = 0.95): void {
  const { position: p, normal } = g.attributes;
  if (!normal) return;
  const n = p.count;
  const kini = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = normal.getX(i);
    const y = normal.getY(i);
    const z = normal.getZ(i);
    const l = Math.hypot(x, y, z) || 1;
    kini[i * 3] = x / l;
    kini[i * 3 + 1] = y / l;
    kini[i * 3 + 2] = z / l;
  }
  g.setAttribute("normal", new THREE.BufferAttribute(kini, 3));
  if (!pusingan) return;
  if (!g.index) throw new Error("Badan kenderaan tanpa indeks");
  const segi = g.index.array;
  // Bucu yang dipisahkan oleh jahitan UV disambung dalam gelung, supaya jahitan tidak kelihatan pada pantulan.
  const kembar = new Int32Array(n);
  const pertama = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const k = kunci(p.getX(i), p.getY(i), p.getZ(i));
    const j = pertama.get(k);
    if (j === undefined) {
      pertama.set(k, i);
      kembar[i] = i;
    } else {
      kembar[i] = kembar[j];
      kembar[j] = i;
    }
  }
  const asal = kini.slice();
  const jumlah = new Float32Array(n * 3);
  const tambah = (i: number, j: number) => {
    const a = i * 3;
    const b = j * 3;
    if (asal[a] * kini[b] + asal[a + 1] * kini[b + 1] + asal[a + 2] * kini[b + 2] < had) return;
    jumlah[a] += kini[b];
    jumlah[a + 1] += kini[b + 1];
    jumlah[a + 2] += kini[b + 2];
  };
  for (let k = 0; k < pusingan; k++) {
    jumlah.set(kini);
    for (let s = 0; s < segi.length; s += 3) {
      const a = segi[s];
      const b = segi[s + 1];
      const c = segi[s + 2];
      tambah(a, b);
      tambah(a, c);
      tambah(b, a);
      tambah(b, c);
      tambah(c, a);
      tambah(c, b);
    }
    for (let i = 0; i < n; i++) {
      const a = i * 3;
      let x = jumlah[a];
      let y = jumlah[a + 1];
      let z = jumlah[a + 2];
      for (let j = kembar[i]; j !== i; j = kembar[j]) {
        const b = j * 3;
        if (asal[a] * asal[b] + asal[a + 1] * asal[b + 1] + asal[a + 2] * asal[b + 2] < had) continue;
        x += jumlah[b];
        y += jumlah[b + 1];
        z += jumlah[b + 2];
      }
      const l = Math.hypot(x, y, z) || 1;
      kini[a] = x / l;
      kini[a + 1] = y / l;
      kini[a + 2] = z / l;
    }
  }
}
