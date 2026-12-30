import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { DATA, type NamaModel } from "./kenderaan";
import { buatKokpit, panelKokpit, tapisGeometri } from "./kokpit";

const MOTOR = Object.keys(DATA).filter((n) => DATA[n as NamaModel].genggam) as NamaModel[];

const kotakUji = () => new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2).translate(0, 1.02, 0.35));

describe("kokpit motor", () => {
  it.each(MOTOR)("%s: ada kokpit yang sah, ringan dan disorok di luar pandangan penunggang", (nama) => {
    const k = buatKokpit(nama, null, null);
    if (!k) throw new Error("tiada kokpit");
    expect(k.hendal.visible || k.badan.visible).toBe(false);
    let segiTiga = 0;
    let jaring = 0;
    for (const o of [...k.hendal.children, ...k.badan.children] as THREE.Mesh[]) {
      const { position: p, normal: n } = o.geometry.attributes;
      jaring++;
      segiTiga += (o.geometry.index?.count ?? p.count) / 3;
      if (!n) o.geometry.computeVertexNormals();
      const arah = o.geometry.attributes.normal;
      let rosak = 0;
      for (let i = 0; i < p.count; i++) {
        if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) rosak++;
        // Arah cahaya sifar menjadi NaN pada GPU telefon dan menghitamkan skrin.
        if (!(Math.hypot(arah.getX(i), arah.getY(i), arah.getZ(i)) > 0.5)) rosak++;
      }
      expect(rosak).toBe(0);
    }
    expect(jaring).toBeLessThanOrEqual(3);
    if (process.env.KIRA) process.stdout.write(`${nama} ${segiTiga}\n`);
    expect(segiTiga).toBeLessThan(36_000);
    // Hujung genggaman kekal di tempat tangan memegang.
    k.hendal.visible = true;
    const g = DATA[nama].genggam as { x: number; y: number; z: number };
    const kotak = new THREE.Box3().setFromObject(k.hendal);
    expect(kotak.max.x).toBeGreaterThan(g.x + 0.05);
    expect(kotak.max.x).toBeLessThan(g.x + 0.12);
    expect(kotak.min.x).toBeCloseTo(-kotak.max.x, 2);
    k.buang();
  });

  it("menukar geometri model hanya dalam pandangan penunggang dan memulangkannya", () => {
    const [badan, stereng] = [kotakUji(), kotakUji()];
    const asal = badan.geometry;
    const k = buatKokpit("sport-250", badan, stereng);
    k?.tunjuk(true);
    expect(badan.geometry).not.toBe(asal);
    expect(badan.geometry.attributes.position).toBe(asal.attributes.position);
    expect(k?.hendal.visible).toBe(true);
    k?.tunjuk(false);
    expect(badan.geometry).toBe(asal);
    k?.tunjuk(true);
    k?.buang();
    expect(badan.geometry).toBe(asal);
  });

  it("tapisan membuang segi tiga yang pusatnya dipilih sahaja", () => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    expect(tapisGeometri(g, (_, y) => y > 0.45).index?.count).toBe(30);
    expect(tapisGeometri(g.toNonIndexed(), () => false).index?.count).toBe(36);
  });

  it("panel meter menghadap mata penunggang", () => {
    for (const nama of MOTOR) {
      const p = panelKokpit(nama);
      if (!p) continue;
      expect(p.condong).toBeGreaterThan(0.6);
      expect(p.condong).toBeLessThan(1.2);
    }
  });
});
