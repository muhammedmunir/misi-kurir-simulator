export interface Titik {
  x: number;
  z: number;
}

/** Garis p→q memotong segi empat berpusat asalan. */
function potong(p: Titik, q: Titik, w: number, l: number): boolean {
  let mula = 0;
  let akhir = 1;
  for (const [a, b, h] of [
    [p.x, q.x, w],
    [p.z, q.z, l],
  ]) {
    const d = b - a;
    if (Math.abs(d) < 1e-6) {
      if (Math.abs(a) >= h) return false;
      continue;
    }
    const t1 = (-h - a) / d;
    const t2 = (h - a) / d;
    mula = Math.max(mula, Math.min(t1, t2));
    akhir = Math.min(akhir, Math.max(t1, t2));
  }
  return akhir - mula > 1e-6;
}

/**
 * Titik berjalan dari `dari` ke `ke` mengelilingi badan kenderaan, bukan menembusinya. Titik terakhir ialah `ke`
 * itu sendiri. `w` dan `l` ialah separuh lebar dan separuh panjang badan.
 */
export function elakKenderaan(
  dari: Titik,
  ke: Titik,
  kenderaan: Titik & { heading: number },
  w: number,
  l: number,
): Titik[] {
  const sin = Math.sin(kenderaan.heading);
  const cos = Math.cos(kenderaan.heading);
  const setempat = ({ x, z }: Titik): Titik => {
    const dx = x - kenderaan.x;
    const dz = z - kenderaan.z;
    return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
  };
  const dunia = ({ x, z }: Titik): Titik => ({
    x: kenderaan.x + x * cos + z * sin,
    z: kenderaan.z - x * sin + z * cos,
  });
  const luar = 0.34;
  let a = setempat(dari);
  const b = setempat(ke);
  const laluan: Titik[] = [];
  if (Math.abs(a.x) < w && Math.abs(a.z) < l) {
    a = { x: Math.sign(b.x || 1) * (w + luar), z: a.z };
    laluan.push(a);
  }
  const lepas = (p: Titik, q: Titik) => !potong(p, q, w + 0.2, l + 0.2);
  if (!lepas(a, b)) {
    const bucu = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ x: sx * (w + luar), z: sz * (l + luar) })));
    let pendek = Number.POSITIVE_INFINITY;
    let pilih: Titik[] = [];
    for (const p of bucu)
      for (const q of bucu) {
        const titik = p === q ? [p] : [p, q];
        const penuh = [a, ...titik, b];
        let jarak = 0;
        for (let i = 1; i < penuh.length; i++)
          jarak += lepas(penuh[i - 1], penuh[i])
            ? Math.hypot(penuh[i].x - penuh[i - 1].x, penuh[i].z - penuh[i - 1].z)
            : 1000;
        if (jarak < pendek) [pendek, pilih] = [jarak, titik];
      }
    if (pendek < 1000) laluan.push(...pilih);
  }
  return [...laluan.map(dunia), ke];
}
