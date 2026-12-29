import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { licinkanNormal } from "./licin";

const sudut = (g: THREE.BufferGeometry, i: number, ke: THREE.Vector3) =>
  new THREE.Vector3().fromBufferAttribute(g.attributes.normal, i).angleTo(ke);

describe("licinkanNormal", () => {
  it("meratakan gelombang kecil pada panel yang rata", () => {
    const g = new THREE.PlaneGeometry(1, 1, 10, 10);
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) {
      const v = new THREE.Vector3(i % 2 ? 0.12 : -0.12, 0, 1).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
    const sebelum = sudut(g, 60, new THREE.Vector3(0, 0, 1));
    licinkanNormal(g);
    expect(sudut(g, 60, new THREE.Vector3(0, 0, 1))).toBeLessThan(sebelum / 3);
  });

  it("mengekalkan tepi tajam sebuah kotak dan kedudukan bucunya", () => {
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3);
    const normal = [...g.attributes.normal.array];
    const kedudukan = [...g.attributes.position.array];
    licinkanNormal(g);
    [...g.attributes.normal.array].forEach((v, i) => expect(v).toBeCloseTo(normal[i], 5));
    expect([...g.attributes.position.array]).toEqual(kedudukan);
  });

  it("pusingan 0 hanya menukar jenis kepada Float32", () => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    const int8 = Int8Array.from(g.attributes.normal.array, (v) => v * 127);
    g.setAttribute("normal", new THREE.BufferAttribute(int8, 3, true));
    licinkanNormal(g, 0);
    expect(g.attributes.normal.array).toBeInstanceOf(Float32Array);
    expect(g.attributes.normal.getX(0)).toBeCloseTo(1, 5);
  });
});
