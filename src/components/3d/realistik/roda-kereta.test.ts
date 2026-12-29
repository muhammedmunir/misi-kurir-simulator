import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { kemasRoda } from "./roda-kereta";

const R = 0.32;

/** Roda ringkas pada paksi x yang separuh atas tapaknya hilang, seperti model asal. */
function rosak(sisi: 1 | -1) {
  const g = new THREE.CylinderGeometry(R, R, 0.2, 48, 4).rotateZ(-Math.PI / 2).translate(-0.05 * sisi, 0, 0);
  const p = g.attributes.position;
  const i = g.index as THREE.BufferAttribute;
  const ada: number[] = [];
  for (let k = 0; k < i.count; k += 3) {
    const t = [i.getX(k), i.getX(k + 1), i.getX(k + 2)];
    const atas = t.some((v) => p.getY(v) > R * 0.5);
    if (!atas) ada.push(...t);
  }
  g.setIndex(ada);
  return g;
}

/** Bilangan arah (daripada 24) yang sinar jejari dari luar mengenai tapak tayar. */
function kena(g: THREE.BufferGeometry, x: number) {
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
  const s = new THREE.Raycaster();
  let n = 0;
  for (let k = 0; k < 24; k++) {
    const a = ((k + 0.5) / 24) * Math.PI * 2;
    const arah = new THREE.Vector3(0, Math.cos(a), Math.sin(a));
    s.set(arah.clone().multiplyScalar(1).setX(x), arah.clone().negate());
    const h = s.intersectObject(m)[0];
    if (h && h.distance < 1 - R * 0.95) n++;
  }
  return n;
}

describe("roda kereta", () => {
  for (const sisi of [1, -1] as const)
    it(`tapak tayar lengkap di sekeliling roda sisi ${sisi}, dan menghadap ke luar`, () => {
      const asal = rosak(sisi);
      expect(kena(asal, -0.05 * sisi)).toBeLessThan(24);
      const g = kemasRoda(asal, sisi);
      expect(kena(g, -0.05 * sisi)).toBe(24);
      g.computeBoundingBox();
      expect((g.boundingBox as THREE.Box3).min.y).toBeCloseTo(-R, 2);
      expect((g.boundingBox as THREE.Box3).max.y).toBeCloseTo(R, 2);
    });

  it("mengekalkan jenis atribut supaya badan dan roda masih boleh dicantum", () => {
    const asal = rosak(1);
    const g = kemasRoda(asal, 1);
    expect(Object.keys(g.attributes).sort()).toEqual(Object.keys(asal.attributes).sort());
    for (const [n, a] of Object.entries(g.attributes)) {
      expect(a.array.constructor).toBe(asal.attributes[n].array.constructor);
      expect(a.normalized).toBe(asal.attributes[n].normalized);
      expect(Array.from(a.array).every(Number.isFinite)).toBe(true);
    }
  });
});
