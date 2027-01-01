/** Jalur hos dari pam ke alat: turun dari pam, berbaring di atas lantai stesen, kemudian naik ke tangan atau kenderaan. */
import { CatmullRomCurve3, type Quaternion, Vector3 } from "three";
import { arasHos, elakTiang } from "./lantai-stesen";

export const JEJARI_HOS = 0.017;
export const RUAS_HOS = 40;
/** Panjang hos (m); lebihannya melendut ke lantai. */
const PANJANG = 4.6;

export interface PuncaHos {
  saluran: Vector3;
  luar: Vector3;
}

const lengkung = new CatmullRomCurve3(
  Array.from({ length: 6 }, () => new Vector3()),
  false,
  "centripetal",
);
const ekor = new Vector3();
const arah = new Vector3();
const tinggi = new Float32Array(RUAS_HOS + 1);

/** Isi `out` (RUAS_HOS + 1 titik). Tiada titik di bawah permukaan stesen atau di dalam tiang. */
export function jalurHos(p: PuncaHos, pos: Vector3, putar: Quaternion, out: readonly Vector3[]): void {
  ekor.set(0, 0, -0.11).applyQuaternion(putar).add(pos);
  const [a, b, c, d, e, f] = lengkung.points;
  const jarak = p.saluran.distanceTo(ekor);
  const tergantung = jarak < 0.6;
  const lendut = tergantung ? 0.62 : Math.sqrt(Math.max(0, PANJANG ** 2 - jarak ** 2)) * 0.42;
  a.copy(p.saluran);
  b.copy(a).addScaledVector(p.luar, tergantung ? 0.16 : 0.2);
  b.y = a.y - (tergantung ? 0.32 : 0.45);
  f.copy(ekor);
  e.copy(ekor).add(arah.set(0, 0, -0.2).applyQuaternion(putar));
  e.y -= 0.16;
  c.lerpVectors(b, e, 0.3);
  d.lerpVectors(b, e, 0.72);
  c.y = d.y = Math.min(a.y, ekor.y) - lendut;
  if (tergantung) {
    c.addScaledVector(p.luar, 0.1);
    d.addScaledVector(p.luar, 0.12);
  }
  for (let i = 0; i <= RUAS_HOS; i++) {
    const q = lengkung.getPoint(i / RUAS_HOS, out[i]);
    // Kedua-dua hujung terikat pada pam dan alat.
    if (i > 0 && i < RUAS_HOS) elakTiang(q, JEJARI_HOS + 0.01);
    tinggi[i] = arasHos(q.x, q.z) + JEJARI_HOS;
  }
  for (let i = 1; i < RUAS_HOS; i++) out[i].y = Math.max(out[i].y, tinggi[i]);
}
