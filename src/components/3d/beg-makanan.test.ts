import { stowCarry } from "@/delivery/carry";
import type { DeliverySession } from "@/types/delivery";
import { Group, Matrix4, Object3D, Quaternion, Vector3 } from "three";
import { expect, it } from "vitest";
import { TINGGI_BEG, begMakananGeometry } from "./beg-makanan";
import { bindParcelRig, tapakBeg } from "./parcel-pose";

it("beg tergantung di bawah genggaman, dengan normal yang sah dan menghala ke luar", () => {
  const g = begMakananGeometry();
  g.computeBoundingBox();
  expect(g.boundingBox?.min.y).toBeCloseTo(-TINGGI_BEG, 2);
  expect(g.boundingBox?.max.y).toBeLessThan(0.012);
  const { position, normal } = g.attributes;
  for (let i = 0; i < normal.count; i++) {
    expect(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))).toBeCloseTo(1, 2);
    if (position.getY(i) > -0.35 && position.getY(i) < -0.2)
      expect(normal.getX(i) * position.getX(i) + normal.getZ(i) * position.getZ(i)).toBeGreaterThan(0);
  }
});

it("tapak tangan menghala ke bawah semasa menghulur, dan jari ke tanah semasa tergantung", () => {
  const jari = (turun: number) => new Vector3(0, -1, 0).applyQuaternion(tapakBeg(1, turun, new Quaternion()));
  expect(jari(1).y).toBeCloseTo(-1);
  expect(jari(0).z).toBeGreaterThan(0.95);
});

it("beg mengikut tangan kiri dan tangan kanan tidak digerakkan", () => {
  const badan = new Group();
  const tulang = (nama: string, induk: Object3D, x: number, y: number) => {
    const b = Object.assign(new Object3D(), { type: "Bone", name: nama });
    b.position.set(x, y, 0);
    induk.add(b);
    return b;
  };
  tulang("spine", badan, 0, 1.2);
  const lengan = [1, -1].map((s) => {
    const bahu = tulang(`shoulder${s}`, badan, s * 0.2, 1.41);
    return { bahu, tangan: tulang(`wrist${s}`, tulang(`elbow${s}`, bahu, 0, -0.28), 0, -0.26) };
  });
  const rig = bindParcelRig(badan, "realistik");
  const m = new Matrix4();
  for (const raih of [0, 1]) {
    badan.updateMatrixWorld(true);
    expect(rig?.update(badan, m, "beg", raih ? "take" : "carry", 1, 1, raih)).toBe(true);
    const genggaman = new Vector3().setFromMatrixPosition(m);
    expect(genggaman.distanceTo(lengan[0].tangan.getWorldPosition(new Vector3()))).toBeLessThan(0.1);
    expect(genggaman.z > 0.3).toBe(raih === 1);
    expect(lengan[1].bahu.quaternion.w).toBeCloseTo(1);
    rig?.reset();
  }
});

it("mesej menyebut makanan, bukan parsel", () => {
  const s = { carry: ["a"], cargo: [{ id: "a", makanan: 8 }] } as unknown as DeliverySession;
  expect(stowCarry(s, 0).interactionMessage).toBe("Makanan diletak dalam motor");
  s.cargo[0].khas = "zone-delivery-1";
  expect(stowCarry(s, 0).interactionMessage).toBe("Parsel diletak dalam motor");
});
