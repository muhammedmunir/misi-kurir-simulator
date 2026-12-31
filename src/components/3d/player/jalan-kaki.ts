/** Laluan kaki pendek di sekeliling bangunan dan pagar: carian petak kecil, dikira sekali apabila diminta. */
import { type Rect, resolveCircle } from "../world-collision";

type Titik = { x: number; z: number };

const PETAK = 0.6;
/** Ruang tambahan di luar jarak terus, supaya kurier boleh mengelilingi sebuah rumah. */
const LEBIH = 12;
const JIRAN = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

const jarak = (a: Titik, b: Titik) => Math.hypot(a.x - b.x, a.z - b.z);

/** Benar jika orang berjejari `r` boleh berjalan lurus dari `a` ke `b`. */
export function lurusLapang(a: Titik, b: Titik, r: number, halangan: readonly Rect[]): boolean {
  const n = Math.ceil(jarak(a, b) / (PETAK / 2));
  for (let i = 1; i < n; i++)
    if (resolveCircle({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n }, r, halangan).hit)
      return false;
  return true;
}

/**
 * Titik-titik dari `dari` hingga dalam jarak `sampai` dari `ke`, tanpa titik mula; `null` jika terhalang.
 * Titik yang tidak perlu dibuang supaya orang berjalan lurus, bukan mengikut petak.
 */
export function cariJalanKaki(
  dari: Titik,
  ke: Titik,
  r: number,
  halangan: readonly Rect[],
  sampai: (p: Titik) => boolean,
): Titik[] | null {
  if (lurusLapang(dari, ke, r, halangan)) return [ke];
  const had = Math.ceil((jarak(dari, ke) + LEBIH) / PETAK);
  const n = had * 2 + 1;
  const titik = (k: number): Titik => ({
    x: dari.x + ((k % n) - had) * PETAK,
    z: dari.z + (Math.floor(k / n) - had) * PETAK,
  });
  const asal = new Int32Array(n * n).fill(-1);
  const kos = new Float32Array(n * n).fill(Number.POSITIVE_INFINITY);
  const mula = had * n + had;
  asal[mula] = mula;
  kos[mula] = 0;
  // Baldi mengikut anggaran jarak penuh: A* tanpa timbunan.
  const baldi: number[][] = [];
  const masuk = (k: number, f: number) => {
    const i = Math.floor(f / PETAK);
    baldi[i] ??= [];
    baldi[i].push(k);
  };
  masuk(mula, jarak(dari, ke));
  for (let i = 0; i < baldi.length; i++) {
    const b = baldi[i];
    if (!b) continue;
    for (let k = b.pop(); k !== undefined; k = b.pop()) {
      const p = titik(k);
      if (sampai(p)) {
        const jalan = [p];
        for (let j = k; asal[j] !== j; j = asal[j]) jalan.push(titik(asal[j]));
        jalan.reverse();
        const kemas: Titik[] = [];
        for (let a = 0; a < jalan.length - 1; ) {
          let z = jalan.length - 1;
          while (z > a + 1 && !lurusLapang(jalan[a], jalan[z], r, halangan)) z--;
          kemas.push(jalan[z]);
          a = z;
        }
        return kemas;
      }
      const [kx, kz] = [k % n, Math.floor(k / n)];
      for (const [dx, dz] of JIRAN) {
        const [x, z] = [kx + dx, kz + dz];
        if (x < 0 || z < 0 || x >= n || z >= n) continue;
        const j = z * n + x;
        const g = kos[k] + PETAK * Math.hypot(dx, dz);
        if (g >= kos[j] - 1e-4) continue;
        const q = titik(j);
        if (resolveCircle(q, r, halangan).hit) continue;
        asal[j] = k;
        kos[j] = g;
        // Anggaran tidak pernah menurun di sepanjang laluan, jadi baldi yang sudah dilalui tidak diisi semula.
        masuk(j, Math.max(i * PETAK, g + jarak(q, ke)));
      }
    }
  }
  return null;
}
