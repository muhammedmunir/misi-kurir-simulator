/**
 * Kontrak pakej UI: lutut menghala ke hadapan, paha tidak rapat semasa berlari, dan parsel dimasukkan ke dalam
 * peti basikal atau motor dengan tangan.
 * Ditulis oleh perancang.
 */
import { muatan, mulaMuatan, parselDiTangan, stepMuatan } from "@/components/3d/player/muatan";
import { playerMutable } from "@/components/3d/player/state";
import { MathUtils, Object3D, Quaternion, Vector3 } from "three";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error alat .mjs tanpa jenis
import { bacaGlb } from "../../sudut/alat/rangka.mjs";

const SAMPEL = 24;

interface Langkah {
  /** Bengkok lutut, condong betis ke belakang dan tinggi jari bagi kaki kiri dan kanan. */
  bengkok: number[];
  betis: number[];
  jari: number[];
  jarakLutut: number;
  arahLutut: number[];
  jarakTapak: number;
}

/** Pose kaki sepanjang satu kitaran klip, dalam ruang badan (+z ke hadapan). */
function kitaran(jantina: "l" | "p", klip: string): Langkah[] {
  const badan = bacaGlb(`public/aset/orang/kurier-${jantina}.glb`);
  const gerak = bacaGlb(`public/aset/orang/gerak-${jantina}.glb`);
  const nod: Object3D[] = badan.g.nodes.map((n: { name: string; translation?: number[] }) => {
    const o = new Object3D();
    o.name = n.name;
    if (n.translation) o.position.fromArray(n.translation);
    return o;
  });
  badan.g.nodes.forEach((n: { children?: number[] }, i: number) => {
    for (const c of n.children ?? []) nod[i].add(nod[c]);
  });
  const cari = (nama: string) => nod.find((o) => o.name === nama) as Object3D;
  const a = gerak.g.animations.find((x: { name: string }) => x.name === klip);
  const trek = a.channels.map((c: { sampler: number; target: { node: number; path: string } }) => ({
    o: cari(gerak.g.nodes[c.target.node].name),
    jalur: c.target.path,
    t: gerak.nombor(a.samplers[c.sampler].input) as number[],
    v: gerak.nombor(a.samplers[c.sampler].output) as number[],
  }));
  const tempoh = Math.max(...trek.map((s: { t: number[] }) => s.t[s.t.length - 1]));
  return Array.from({ length: SAMPEL }, (_, i) => {
    const t = (i / SAMPEL) * tempoh;
    for (const { o, jalur, t: ts, v } of trek) {
      if (!o) continue;
      let k = 0;
      while (k < ts.length - 2 && ts[k + 1] < t) k++;
      const f = MathUtils.clamp((t - ts[k]) / (ts[k + 1] - ts[k] || 1), 0, 1);
      if (jalur === "rotation")
        o.quaternion
          .fromArray(v, k * 4)
          .normalize()
          .slerp(new Quaternion().fromArray(v, k * 4 + 4).normalize(), f);
      else if (jalur === "translation") o.position.fromArray(v, k * 3).lerp(new Vector3().fromArray(v, k * 3 + 3), f);
    }
    cari("pelvis").updateWorldMatrix(true, true);
    const di = (n: string) => cari(n).getWorldPosition(new Vector3());
    const sisi = <T>(f: (s: number) => T) => [1, -1].map(f);
    const antara = (a: string, b: string) => di(b).sub(di(a));
    return {
      bengkok: sisi((s) => MathUtils.radToDeg(antara(`hip${s}`, `knee${s}`).angleTo(antara(`knee${s}`, `ankle${s}`)))),
      betis: sisi((s) => {
        const v = antara(`knee${s}`, `ankle${s}`);
        return MathUtils.radToDeg(Math.atan2(-v.z, -v.y));
      }),
      jari: sisi((s) => di(`toe${s}`).y),
      jarakLutut: di("knee1").x - di("knee-1").x,
      jarakTapak: di("ankle1").x - di("ankle-1").x,
      arahLutut: [1, -1].map((s) => {
        const paksi = di(`ankle${s}`)
          .sub(di(`hip${s}`))
          .normalize();
        const paha = di(`knee${s}`).sub(di(`hip${s}`));
        paha.addScaledVector(paksi, -paha.dot(paksi));
        return MathUtils.radToDeg(Math.atan2(s * paha.x, paha.z));
      }),
    };
  });
}

describe.each(["l", "p"] as const)("kaki watak %s", (j) => {
  it.each(["jalan", "santai", "lari"])("lutut klip %s sentiasa menghala ke hadapan", (klip) => {
    for (const { arahLutut } of kitaran(j, klip))
      for (const sudut of arahLutut) expect(Math.abs(sudut), `${klip} ${sudut.toFixed(1)}°`).toBeLessThan(25);
  });

  // Pemilik 2026-12-22: "bawah lutut bila berlari jadi pelik". Lutut dahulu 52° hingga 73° sepanjang pijakan.
  it("lutut menyerap, menolak dan mengayun seperti pelari sebenar", () => {
    const k = kitaran(j, "lari");
    const di = (fasa: number, sisi: number) => k[Math.round((fasa + sisi / 2) * SAMPEL) % SAMPEL];
    for (const s of [0, 1]) {
      const bengkok = (fasa: number) => di(fasa, s).bengkok[s];
      expect(bengkok(0)).toBeLessThan(25);
      expect(bengkok(0.125)).toBeGreaterThan(35);
      expect(bengkok(0.125)).toBeLessThan(55);
      expect(Math.min(...[0.25, 0.29, 0.33].map(bengkok))).toBeLessThan(28);
      expect(Math.max(...k.map((x) => x.bengkok[s]))).toBeGreaterThan(85);
      expect(Math.max(...k.map((x) => x.bengkok[s]))).toBeLessThan(115);
      // Betis tidak tergantung melintang di belakang lebih daripada satu perenam kitaran (klip lama: satu pertiga).
      expect(k.filter((x) => x.betis[s] > 78).length).toBeLessThanOrEqual(4);
      // Bebola kaki rata di tanah sepanjang pijakan.
      const tanah = Math.min(...k.map((x) => x.jari[s]));
      for (const fasa of [0.08, 0.125, 0.17, 0.21, 0.25]) expect(di(fasa, s).jari[s] - tanah).toBeLessThan(0.02);
    }
  });

  it("paha dan tapak tidak bersilang semasa berlari", () => {
    for (const { jarakLutut, jarakTapak } of kitaran(j, "lari")) {
      expect(jarakLutut).toBeGreaterThan(0.22);
      expect(jarakTapak).toBeGreaterThan(0.17);
    }
  });
});

describe("meletak parsel ke dalam peti", () => {
  const dt = 1 / 60;
  beforeEach(() => {
    const peti = new Object3D();
    peti.position.set(playerMutable.motor.x, 0.8, playerMutable.motor.z);
    peti.updateMatrixWorld();
    muatan.peti = peti;
    muatan.aktif = null;
    muatan.tudung = 0;
    playerMutable.onFoot = true;
    playerMutable.pos.set(peti.position.x + 1.6, 0, peti.position.z + 0.6);
  });
  afterEach(() => {
    muatan.peti = null;
    muatan.aktif = null;
  });

  it("kurier melangkah ke peti, tudung terbuka dahulu, parsel hilang dari tangan apabila selesai", () => {
    expect(mulaMuatan("masuk", 2)).toBe(true);
    let masa = 0;
    while (muatan.aktif && masa < 6) {
      expect(parselDiTangan()).toBe(2);
      stepMuatan(dt);
      if (muatan.aktif && muatan.aktif.t > 0) expect(muatan.tudung).toBeGreaterThan(0.5);
      masa += dt;
    }
    expect(masa).toBeLessThan(3.5);
    expect(parselDiTangan()).toBe(0);
    const { x, z } = (muatan.peti as Object3D).position;
    expect(Math.hypot(playerMutable.pos.x - x, playerMutable.pos.z - z)).toBeCloseTo(0.66, 1);
    for (let i = 0; i < 90; i++) stepMuatan(dt);
    expect(muatan.tudung).toBeLessThan(0.02);
  });

  it("kenderaan tanpa peti tidak menggerakkan kurier", () => {
    muatan.peti = null;
    expect(mulaMuatan("masuk", 1)).toBe(false);
    expect(stepMuatan(dt)).toBeNull();
  });

  it("gerakan dibatalkan apabila kurier menaiki kenderaan", () => {
    mulaMuatan("keluar", 1);
    playerMutable.onFoot = false;
    expect(stepMuatan(dt)).toBeNull();
    expect(muatan.aktif).toBeNull();
    playerMutable.onFoot = true;
  });
});
