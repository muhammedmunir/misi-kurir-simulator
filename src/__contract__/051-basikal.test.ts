/**
 * Kontrak Pelan 051 — basikal Mini: kayuhan munasabah, roda tidak berkelip ke belakang, tayar gemuk gaya dunia.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Punca (diukur perancang pada master 3b0910e, 2026-12-15):
 * - Engkol berputar separuh kelajuan roda (`advanceBicycle`: crank += turn / 2). Roda Mini 0.24 m pada laju
 *   puncak basikal 6.5 m/s → 129 rpm. Kaki kelihatan berpusing laju.
 * - Roda 12 jejari setebal ~4 mm. Pada 30 FPS dan 6.5 m/s roda berpusing 0.90 rad sebingkai, melebihi separuh
 *   jarak jejari (0.26 rad), jadi jejari kelihatan berpusing perlahan ke belakang atau berkelip. Pada laju
 *   puncak hanya ≤ 3 jejari (atau cakera penuh) lulus.
 * - Tayar setebal 3.2 cm dan tiub rangka 1–2 cm: basikal kelihatan seperti dawai halus di bawah watak Mini
 *   yang tebal dan berbentuk blok.
 *
 * Kontrak e2e pasangan: `tests/contract/e2e/basikal-gaya.spec.ts`.
 */
import { buildBicycle } from "@/components/3d/bicycle-geometry";
import { advanceBicycle, bicyclePedal, bicycleSetFor } from "@/components/3d/bicycle-motion";
import { STARTER_VEHICLE_ID, VEHICLE_CATALOG } from "@/vehicles/catalog";
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";

const mini = bicycleSetFor(true);
const bike = VEHICLE_CATALOG.find((v) => v.id === STARTER_VEHICLE_ID);
const TOP = bike?.topSpeed ?? 0;

/** rpm engkol pada laju v (m/s), diukur melalui advanceBicycle dalam langkah kecil. */
function rpm(v: number) {
  let crank = 0;
  let wheel = 0;
  let total = 0;
  for (let i = 0; i < 100; i++) {
    const next = advanceBicycle(wheel, crank, v * 0.01, mini);
    let d = next.crank - crank;
    if (d < 0) d += 2 * Math.PI;
    total += d;
    crank = next.crank;
    wheel = next.wheel;
  }
  return (total / (2 * Math.PI)) * 60;
}

/** Corak liputan roda pada bulatan jejari r: sinar selari gandar (paksi x) pada 120 sudut. */
function ringHits(r: number) {
  const g = buildBicycle(mini).wheel;
  const mesh = new Mesh(g, new MeshBasicMaterial({ side: DoubleSide }));
  const ray = new Raycaster();
  const hits: boolean[] = [];
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * 2 * Math.PI;
    ray.set(new Vector3(-1, r * Math.sin(a), r * Math.cos(a)), new Vector3(1, 0, 0));
    hits.push(ray.intersectObject(mesh).length > 0);
  }
  g.dispose();
  return hits;
}

/** Bilangan larian "kena" berasingan dalam corak bulat (jejari kelihatan). */
function runs(hits: boolean[]) {
  if (hits.every(Boolean)) return 0;
  let n = 0;
  for (let i = 0; i < hits.length; i++) if (hits[i] && !hits[(i + hits.length - 1) % hits.length]) n++;
  return n;
}

describe("051 kayuhan basikal Mini", () => {
  it("katalog: basikal permulaan wujud dengan laju puncak", () => {
    expect(TOP).toBeGreaterThan(0);
  });

  it("kadar kayuhan pada laju puncak 70–95 rpm, dan ≥ 45 rpm pada 5 m/s (kaki masih kelihatan mengayuh)", () => {
    const top = rpm(TOP);
    expect(top, `rpm pada ${TOP} m/s = ${top.toFixed(0)}`).toBeGreaterThanOrEqual(70);
    expect(top, `rpm pada ${TOP} m/s = ${top.toFixed(0)}`).toBeLessThanOrEqual(95);
    expect(rpm(5)).toBeGreaterThanOrEqual(45);
  });

  it("engkol dan roda masih berkadar dengan jarak (berhenti → tiada putaran; undur → putaran songsang)", () => {
    expect(advanceBicycle(1, 1, 0, mini)).toEqual({ wheel: 1, crank: 1 });
    const fwd = advanceBicycle(1, 1, 0.1, mini);
    const back = advanceBicycle(1, 1, -0.1, mini);
    expect(fwd.wheel).toBeGreaterThan(1);
    expect(back.wheel).toBeLessThan(1);
    expect(fwd.crank).toBeGreaterThan(1);
    expect(back.crank).toBeLessThan(1);
  });

  // Pindaan perancang 2026-12-15 (aduan pemilik: "kenapa dia kayuh basikal terbalik").
  // Hadapan basikal ialah +z. Bergerak ke hadapan: pedal hadapan turun, pedal atas ke hadapan.
  // Keselarian dengan engkol yang dilukis dijaga oleh `pedalGap()` dalam skala-mini dan basikal-gaya.
  it("arah kayuhan ke hadapan: pedal hadapan turun, pedal atas ke hadapan, pedal belakang naik (kedua-dua set)", () => {
    for (const set of [mini, bicycleSetFor(false)])
      for (const side of [1, -1])
        for (let i = 0; i < 72; i++) {
          const c = (i / 72) * 2 * Math.PI;
          const a = bicyclePedal(side, c, set);
          const b = bicyclePedal(side, advanceBicycle(0, c, 0.01, set).crank, set);
          const y = a.y - set.crank.y;
          const z = a.z - set.crank.z;
          // Momen putaran pada satah y-z: positif = atas → hadapan → bawah.
          expect(y * (b.z - a.z) - z * (b.y - a.y), `sisi ${side}, sudut ${i * 5}°`).toBeGreaterThan(0);
        }
  });

  it("pedal kekal dalam jangkauan kaki Mini dan di atas tanah (041d tidak dilonggarkan)", () => {
    expect(mini.crankArm).toBeGreaterThanOrEqual(0.07);
    for (let i = 0; i < 36; i++)
      for (const side of [1, -1])
        expect(bicyclePedal(side, (i / 36) * 2 * Math.PI, mini).y).toBeGreaterThanOrEqual(0.04);
  });
});

describe("051 roda basikal Mini", () => {
  it("tayar gemuk: lebar tayar (bucu pada ≥ jejari − 3 cm) ≥ 6 cm", () => {
    const g = buildBicycle(mini).wheel;
    const p = g.getAttribute("position");
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < p.count; i++) {
      if (Math.hypot(p.getY(i), p.getZ(i)) < mini.radius - 0.03) continue;
      lo = Math.min(lo, p.getX(i));
      hi = Math.max(hi, p.getX(i));
    }
    g.dispose();
    expect(hi - lo, `lebar tayar ${(hi - lo).toFixed(3)} m`).toBeGreaterThanOrEqual(0.06);
  });

  it("tiada kesan roda berpusing ke belakang pada 30 FPS hingga laju puncak", () => {
    const perFrame = TOP / mini.radius / 30;
    for (const f of [0.45, 0.6]) {
      const n = runs(ringHits(mini.radius * f));
      if (n === 0) continue; // cakera penuh pada jejari ini
      expect(perFrame, `${n} jejari pada ${f}R: ${perFrame.toFixed(2)} rad/bingkai ≥ separuh jarak`).toBeLessThan(
        Math.PI / n,
      );
    }
  });

  it("bajet geometri: jumlah segi tiga basikal Mini (2 roda) ≤ 3500 (kini 2160)", () => {
    const g = buildBicycle(mini);
    let total = 0;
    for (const [k, part] of Object.entries(g)) {
      const n = (part.index ? part.index.count : part.getAttribute("position").count) / 3;
      total += k === "wheel" ? n * 2 : n;
      part.dispose();
    }
    expect(total).toBeLessThanOrEqual(3500);
  });
});
