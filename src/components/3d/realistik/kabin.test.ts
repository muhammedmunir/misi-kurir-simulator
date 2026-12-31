import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { cerminKemas } from "./cermin";
import { binaKabin } from "./kabin";
import { BUKAAN, MODEL } from "./kenderaan";
import { ukuranTunggang } from "./kenderaan-ukuran";

const KERETA = ["hatchback-13", "sedan-16", "van-kargo", "lori-kargo"];
const jejaring = (akar: THREE.Object3D) => {
  const m: THREE.Mesh[] = [];
  akar.traverse((o) => (o as THREE.Mesh).isMesh && m.push(o as THREE.Mesh));
  return m;
};

describe("kabin yang dilukis dengan kod", () => {
  it.each(KERETA)("%s: semua bahagian tergabung, sah dan ringan", (id) => {
    const kabin = ukuranTunggang(id).cabin;
    if (!kabin) throw new Error("tiada kabin");
    const { akar, pintu } = binaKabin(kabin, MODEL[id]);
    const semua = jejaring(akar);
    expect(semua).toHaveLength(8);
    expect([...pintu.keys()]).toEqual([1, -1]);
    let segi = 0;
    for (const { geometry } of semua) {
      const p = geometry.attributes.position;
      expect([...p.array].every(Number.isFinite)).toBe(true);
      expect([...geometry.attributes.normal.array].every(Number.isFinite)).toBe(true);
      segi += p.count / 3;
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox as THREE.Box3;
      // Tidak menembusi badan kereta.
      expect(Math.max(-min.x, max.x)).toBeLessThan(kabin.edge);
    }
    // Panel tengah, bolong angin dan suis setiap kelas; semuanya masih dalam lapan panggilan lukisan.
    expect(segi).toBeLessThan(18_000);
  });

  it.each(KERETA)("%s: papan pemuka tidak menutup pandangan ke jalan", (id) => {
    const kabin = ukuranTunggang(id).cabin;
    if (!kabin) throw new Error("tiada kabin");
    const { akar } = binaKabin(kabin, MODEL[id]);
    akar.updateMatrixWorld(true);
    // Mata pemandu di atas dan di belakang stereng, memandang lurus ke hadapan melalui cermin depan.
    const { depan } = BUKAAN[MODEL[id]];
    const mata = new THREE.Vector3(kabin.x, kabin.wheelY + 0.3, kabin.wheelZ - 0.4);
    expect(mata.y).toBeGreaterThan(depan[0]);
    const sinar = new THREE.Raycaster(mata, new THREE.Vector3(0, -0.06, 1).normalize());
    expect(sinar.intersectObject(akar, true)).toHaveLength(0);
  });
});

it.each(["hatchback", "sedan", "van", "lori"])(
  "%s: kaca cermin sisi menghadap ke belakang dan condong ke arah pemandu",
  (nama) => {
    for (const sisi of [1, -1]) {
      const { kaca } = cerminKemas(nama, sisi);
      const p = kaca.attributes.position;
      const [a, b, c] = [0, 1, 2].map((i) => new THREE.Vector3().fromBufferAttribute(p, i));
      const n = b.sub(a).cross(c.sub(a)).normalize();
      expect(n.z).toBeLessThan(-0.9);
      expect(n.x * sisi).toBeLessThan(0);
    }
  },
);
