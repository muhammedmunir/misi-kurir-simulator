import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { KunciKaki } from "./gerak";

const LAJU = 1.25;
const TEMPOH = 1.1;

function kaki() {
  const akar = new THREE.Object3D();
  const t: Record<string, THREE.Object3D> = {};
  const tulang = (nama: string, induk: THREE.Object3D, x: number, y: number, z = 0) => {
    const o = new THREE.Object3D();
    o.name = nama;
    o.position.set(x, y, z);
    induk.add(o);
    t[nama] = o;
    return o;
  };
  const pinggul = tulang("pelvis", akar, 0, 0.93);
  for (const s of [1, -1]) {
    const paha = tulang(`hip${s}`, pinggul, 0.09 * s, 0);
    const lutut = tulang(`knee${s}`, paha, 0, -0.43);
    const buku = tulang(`ankle${s}`, lutut, 0, -0.42);
    tulang(`toe${s}`, buku, 0, -0.06, 0.13);
  }
  return { akar, t, kunci: new KunciKaki(t) };
}

/** Jarak terjauh bebola kaki bergerak di dunia sepanjang setiap pijakan. */
function gelongsor(silapLaju: number, belok = 0) {
  const { akar, t, kunci } = kaki();
  const dt = 1 / 60;
  const mula: (THREE.Vector3 | null)[] = [null, null];
  let maks = 0;
  let pijakan = 0;
  for (let i = 0; i < 400; i++) {
    akar.rotation.y += belok * dt;
    akar.position.x += Math.sin(akar.rotation.y) * LAJU * silapLaju * dt;
    akar.position.z += Math.cos(akar.rotation.y) * LAJU * silapLaju * dt;
    const fasa = ((i * dt) / TEMPOH) % 1;
    t.pelvis.position.y = 0.9;
    for (const [j, s] of [1, -1].entries()) {
      const f = 2 * Math.PI * (fasa - j * 0.5);
      t[`hip${s}`].rotation.set(-0.36 * Math.cos(f), 0, 0);
      t[`knee${s}`].rotation.set(0.12 + 0.5 * Math.max(0, -Math.sin(f)), 0, 0);
      t[`ankle${s}`].rotation.set(0, 0, 0);
    }
    akar.updateMatrixWorld(true);
    kunci.kemas(dt, fasa, [
      [0.05, 0.42],
      [0.55, 0.92],
    ]);
    for (const [j, titik] of kunci.titik().entries()) {
      const jari = t[`toe${j === 0 ? 1 : -1}`].getWorldPosition(new THREE.Vector3());
      const awal = mula[j];
      if (!titik) mula[j] = null;
      else if (!awal) {
        mula[j] = jari;
        pijakan++;
      } else maks = Math.max(maks, Math.hypot(jari.x - awal.x, jari.z - awal.z));
    }
  }
  return { maks, pijakan };
}

describe("kunci kaki", () => {
  it("kaki yang memijak tidak menggelongsor lebih 2 cm walaupun kelajuan tidak sepadan dengan klip", () => {
    for (const [silap, belok] of [
      [1, 0],
      [1.15, 0],
      [0.85, 0],
      [1, 0.8],
    ]) {
      const { maks, pijakan } = gelongsor(silap, belok);
      expect(pijakan).toBeGreaterThan(8);
      expect(maks, `silap ${silap}, belok ${belok}`).toBeLessThan(0.02);
    }
  });

  it("berpusing di tempat melangkah semula, bukan memusing tapak di atas tanah", () => {
    const { akar, t, kunci } = kaki();
    const berdiri = () => {
      t.pelvis.position.y = 0.92;
      for (const s of [1, -1]) {
        t[`hip${s}`].rotation.set(-0.08, 0, 0);
        t[`knee${s}`].rotation.set(0.16, 0, 0);
        t[`ankle${s}`].rotation.set(-0.08, 0, 0);
      }
    };
    berdiri();
    akar.updateMatrixWorld(true);
    kunci.kemas(1 / 60, 0, null);
    let terangkat = 0;
    const rehat = t.toe1.getWorldPosition(new THREE.Vector3()).y;
    for (let i = 0; i < 150; i++) {
      berdiri();
      akar.rotation.y = Math.min(Math.PI / 2, i * 0.03);
      akar.updateMatrixWorld(true);
      kunci.kemas(1 / 60, 0, null);
      for (const s of [1, -1])
        terangkat = Math.max(terangkat, t[`toe${s}`].getWorldPosition(new THREE.Vector3()).y - rehat);
    }
    expect(terangkat).toBeGreaterThan(0.02);
    const arah = t.toe1.getWorldPosition(new THREE.Vector3()).sub(t.ankle1.getWorldPosition(new THREE.Vector3()));
    expect(Math.atan2(arah.x, arah.z)).toBeGreaterThan(1);
  });
});

describe("badan merendah", () => {
  it.each([0.13, 0.24])("tapak kaki kekal di tanah apabila pinggul turun %f m", (rendah) => {
    const { akar, t, kunci } = kaki();
    const letak = (turun: number) => {
      t.pelvis.position.y = 0.92 - turun;
      for (const s of [1, -1]) {
        t[`hip${s}`].rotation.set(-0.08, 0, 0);
        t[`knee${s}`].rotation.set(0.16, 0, 0);
        t[`ankle${s}`].rotation.set(-0.08, 0, 0);
      }
      akar.updateMatrixWorld(true);
      kunci.kemas(1 / 60, 0.26, null, undefined, turun);
      akar.updateMatrixWorld(true);
      return t.ankle1.getWorldPosition(new THREE.Vector3()).y;
    };
    const berdiri = letak(0);
    for (let i = 1; i <= 30; i++) expect(letak((rendah * i) / 30)).toBeCloseTo(berdiri, 2);
    expect(t.knee1.quaternion.angleTo(new THREE.Quaternion())).toBeGreaterThan(0.6);
  });
});
