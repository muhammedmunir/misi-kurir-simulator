import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pecah, ringkas } from "./ringkas";

const segi = (g: THREE.BufferGeometry) => (g.index?.count ?? 0) / 3;

describe("ringkas", () => {
  it("mengurangkan segi tiga, berkongsi bucu dan mengekalkan ukuran", () => {
    const asal = new THREE.SphereGeometry(1, 64, 48);
    asal.computeBoundingBox();
    const g = ringkas(asal, 0.25);
    expect(segi(g)).toBeLessThan(segi(asal) / 5);
    expect(segi(g)).toBeGreaterThan(80);
    expect(g.attributes.position).toBe(asal.attributes.position);
    const kotak = new THREE.Box3();
    const p = g.attributes.position;
    for (const i of g.index?.array ?? []) kotak.expandByPoint(new THREE.Vector3().fromBufferAttribute(p, i));
    const saiz = kotak.getSize(new THREE.Vector3());
    for (const s of [saiz.x, saiz.y, saiz.z]) expect(s).toBeGreaterThan(1.7);
  });
});

describe("ringkas pada watak", () => {
  it("mengekalkan ekspresi muka dan berat tulang supaya shader yang sama digunakan", () => {
    const asal = new THREE.SphereGeometry(0.12, 48, 32);
    const n = asal.attributes.position.count;
    asal.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
    asal.morphAttributes.position = [new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)];
    asal.morphTargetsRelative = true;
    const g = ringkas(asal, 0.04);
    expect(g.attributes.skinIndex).toBe(asal.attributes.skinIndex);
    expect(g.morphAttributes.position).toBe(asal.morphAttributes.position);
    expect(g.morphTargetsRelative).toBe(true);
    expect(segi(g)).toBeLessThan(segi(asal) / 3);
  });
});

describe("pecah", () => {
  it("mengekalkan setiap segi tiga dan memberi setiap petak sempadannya sendiri", () => {
    const asal = new THREE.PlaneGeometry(100, 100, 20, 20).rotateX(-Math.PI / 2);
    const petak = pecah(asal, 50);
    expect(petak).toHaveLength(4);
    expect(petak.reduce((a, g) => a + segi(g), 0)).toBe(segi(asal));
    for (const g of petak) expect(g.boundingSphere?.radius).toBeLessThan(40);
  });
});
